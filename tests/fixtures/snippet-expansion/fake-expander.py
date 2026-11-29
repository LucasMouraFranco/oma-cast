"""A delayed expander and simulated authorization. Never opens an input device."""

import json
import os
from pathlib import Path
import sys
import time


def record(command):
    with open("trace", "a", encoding="utf-8") as trace:
        trace.write(command + "\n")


def report(state, injector="simulated"):
    print(json.dumps({"event": "status", "state": state, "injector": injector}), flush=True)


scenario = os.environ["OMACAST_TEST_SCENARIO"]
cancelled = Path("cancelled")
granted = Path("granted")

if sys.argv[1:] == ["setup", "--gui"]:
    record("setup")
    if scenario == "cancelled" and not cancelled.exists():
        cancelled.touch()
        sys.exit(126)
    granted.touch()
    sys.exit(0)

assert sys.argv[1:] == ["run"]
record("run")
time.sleep(0.1)
if scenario == "fresh":
    report("no-keyboards")
    time.sleep(0.05)
report("running" if scenario == "authorized" else "no-access")
if scenario == "cancelled":
    while not cancelled.exists():
        time.sleep(0.01)
    time.sleep(0.2)
    # Simulate another device scan after the dialog has closed.
    report("no-keyboards")
    report("no-access", "recheck")
elif scenario == "authorized":
    time.sleep(0.2)
    report("no-access", "recheck")

for line in sys.stdin:
    if line.strip() == "rescan":
        record("rescan")
        assert granted.exists()
        report("running")
