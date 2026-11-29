const test = require("node:test")
const assert = require("node:assert/strict")
const fs = require("node:fs")
const os = require("node:os")
const path = require("node:path")
const { spawnSync } = require("node:child_process")

const runner = process.env.OMACAST_QML_RUNNER
const fixture = path.join(__dirname, "fixtures/snippet-expansion")

for (const [scenario, trace] of [
  ["fresh", ["run", "setup", "rescan"]],
  ["cancelled", ["run", "setup", "setup", "rescan"]],
  ["authorized", ["run"]],
  ["persisted", ["run"]],
]) {
  test(`keyword expansion access: ${scenario}`, { skip: !runner }, t => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), "omacast-expansion-test-"))
    t.after(() => fs.rmSync(root, { recursive: true, force: true }))

    const env = {
      HOME: root, TMPDIR: root, QT_QPA_PLATFORM: "offscreen", QML_DISABLE_DISK_CACHE: "1",
      OMARCHY_PATH: path.join(root, "omarchy"), QML_IMPORT_PATH: path.join(root, "imports"),
      OMACAST_TEST_SCENARIO: scenario,
    }
    for (const key of ["XDG_CACHE_HOME", "XDG_CONFIG_HOME", "XDG_DATA_HOME", "XDG_STATE_HOME", "XDG_RUNTIME_DIR"]) {
      env[key] = path.join(root, key)
      fs.mkdirSync(env[key], { mode: 0o700 })
    }

    // Load the real backend and service, with no live shell socket, input helper,
    // clipboard processes or authorization commands in the test environment.
    env.PATH = path.join(root, "tools")
    fs.mkdirSync(env.PATH)
    for (const tool of ["bash", "chmod", "find", "mkdir", "mv", "python3"])
      fs.symlinkSync(path.join("/usr/bin", tool), path.join(env.PATH, tool))
    for (const name of ["Backend.qml", "core", "services", "data/emoji.json"])
      fs.cpSync(path.join(__dirname, "..", name), path.join(root, name), { recursive: true })
    fs.mkdirSync(path.join(root, "bin"))
    fs.copyFileSync(path.join(fixture, "fake-expander.py"), path.join(root, "bin/omacast-expander"))
    fs.copyFileSync(path.join(fixture, "shell.qml"), path.join(root, "shell.qml"))
    const commons = path.join(env.QML_IMPORT_PATH, "qs/Commons")
    fs.mkdirSync(commons, { recursive: true })
    fs.writeFileSync(path.join(commons, "qmldir"), "module qs.Commons\nsingleton Util 1.0 Util.qml\n")
    fs.writeFileSync(path.join(commons, "Util.qml"), "pragma Singleton\nimport QtQml\nQtObject {}\n")

    const config = path.join(env.XDG_CONFIG_HOME, "omacast")
    fs.mkdirSync(config)
    fs.writeFileSync(path.join(config, "config.json"), '{"clipboardHistory":false,"currencyRates":false}')
    const cache = path.join(env.XDG_CACHE_HOME, "omacast")
    fs.mkdirSync(cache)
    fs.writeFileSync(path.join(cache, "currencies.json"), JSON.stringify({ fetchedAt: Date.now(), rates: { base: "EUR" } }))
    if (scenario === "persisted") {
      const db = path.join(env.XDG_DATA_HOME, "omacast/db")
      fs.mkdirSync(db, { recursive: true })
      fs.writeFileSync(path.join(db, "snippets.json"), '{"schemaVersion":1,"expansion":true,"snippets":[]}')
    }

    const result = spawnSync(runner, ["-p", path.join(root, "shell.qml")], { cwd: root, env, encoding: "utf8", timeout: 8000 })
    assert.ifError(result.error)
    const output = result.stdout + result.stderr
    assert.equal(result.status, 0, output)
    assert.match(output, /EXPANSION_PROBE:OK/, output)
    assert.doesNotMatch(output, /EXPANSION_PROBE:FAIL|ReferenceError|TypeError/)
    assert.deepEqual(fs.readFileSync(path.join(root, "trace"), "utf8").trim().split("\n"), trace)
  })
}
