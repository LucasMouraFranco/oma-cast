import QtQuick
import Quickshell

ShellRoot {
  id: probe
  readonly property string scenario: Quickshell.env("OMACAST_TEST_SCENARIO")
  property string snippetId: ""
  property int stage: 0

  Backend { id: backend }

  function check(ok, detail) {
    if (!ok) throw new Error(detail)
  }

  function call(method, data) {
    var result = backend.callSync(method, data)
    check(result.ok, method + ": " + result.error)
    return result.data
  }

  function offered(action) {
    return call("rootSearch.getActions", { id: snippetId }).some(function(a) { return a.id === action })
  }

  function perform(action) {
    return call("rootSearch.performAction", { id: snippetId, action: action })
  }

  function step() {
    var status = call("snippets.expansionStatus")
    if (stage === 0) {
      snippetId = "snippet:" + call("snippets.create", { name: "Signature", text: "Thanks!", keyword: ";sig" }).id
      if (scenario !== "persisted") {
        check(!status.enabled && status.state === "stopped", "fresh store must be opt-in")
        check(offered("enable-expansion"), "enable action missing")
        perform("enable-expansion")
        check(call("snippets.expansionStatus").state === "starting", "permission check must be asynchronous")
      }
      stage = 1
    } else if (stage === 1) {
      if (scenario === "fresh" && status.state === "running") {
        check(offered("disable-expansion"), "expansion did not resume after access")
        finish()
      } else if (scenario === "cancelled" && status.injector === "recheck") {
        check(offered("grant-access"), "manual retry missing after cancelled authorization")
        retryDelay.start()
        stage = 2
      } else if ((scenario === "authorized" && status.injector === "recheck")
                 || (scenario === "persisted" && status.state === "no-access")) {
        check(offered("grant-access"), "manual grant missing when access is unavailable")
        tick.stop()
        settle.start()
      }
    } else if (stage === 3 && status.state === "running") {
      finish()
    }
  }

  function finish() {
    console.log("EXPANSION_PROBE:OK")
    Qt.quit()
  }

  Timer {
    id: tick
    interval: 10
    repeat: true
    running: backend.ready
    onTriggered: {
      try { probe.step() }
      catch (error) { console.error("EXPANSION_PROBE:FAIL " + error); Qt.quit() }
    }
  }
  Timer {
    id: retryDelay
    interval: 200
    onTriggered: {
      try {
        probe.check(probe.call("snippets.expansionStatus").state === "no-access", "authorization retried without user action")
        probe.check(probe.perform("grant-access").toast, "manual retry did not start")
        probe.stage = 3
      } catch (error) { console.error("EXPANSION_PROBE:FAIL " + error); Qt.quit() }
    }
  }
  Timer { id: settle; interval: 200; onTriggered: probe.finish() }
  Timer {
    interval: 4000
    running: true
    onTriggered: {
      console.error("EXPANSION_PROBE:FAIL timed out in stage " + probe.stage
                    + " with status " + JSON.stringify(backend.callSync("snippets.expansionStatus")))
      Qt.quit()
    }
  }
}
