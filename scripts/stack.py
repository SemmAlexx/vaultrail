"""Own and gracefully stop the isolated local chain and application processes."""

import os
import signal
import socket
import subprocess
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def interrupted(signum, frame):
    raise KeyboardInterrupt()


signal.signal(signal.SIGTERM, interrupted)
for port in [8799, 8999]:
    with socket.socket() as probe:
        if probe.connect_ex(("127.0.0.1", port)) == 0:
            raise SystemExit(
                f"Port {port} is in use; existing services are not modified."
            )
directory = ROOT / ".artifacts"
directory.mkdir(mode=0o700, exist_ok=True)
directory.chmod(0o700)
children = []
logs = []
try:
    for name, command in [
        (
            "anvil",
            [
                str(directory / "bin/anvil"),
                "--host",
                "127.0.0.1",
                "--port",
                "8999",
                "--chain-id",
                "31337",
                "--silent",
            ],
        ),
        ("application", ["node", "server/index.mjs"]),
    ]:
        log = (directory / (name + ".log")).open("w")
        os.chmod(log.name, 0o600)
        logs.append(log)
        child = subprocess.Popen(
            command,
            cwd=ROOT,
            stdout=log,
            stderr=subprocess.STDOUT,
            start_new_session=True,
        )
        children.append(child)
        if name == "anvil":
            deadline = time.monotonic() + 20
            while True:
                if child.poll() is not None:
                    raise RuntimeError(
                        "Local Anvil exited; inspect .artifacts/anvil.log."
                    )
                with socket.socket() as probe:
                    if probe.connect_ex(("127.0.0.1", 8999)) == 0:
                        break
                if time.monotonic() > deadline:
                    raise RuntimeError("Local Anvil did not start.")
                time.sleep(0.1)
    print(
        "Exit Window starting at http://127.0.0.1:8799; isolated mock-token chain.",
        flush=True,
    )
    children[-1].wait()
    if children[-1].returncode:
        raise RuntimeError("Application exited; inspect .artifacts/application.log.")
except KeyboardInterrupt:
    pass
finally:
    for child in reversed(children):
        if child.poll() is None:
            os.killpg(child.pid, signal.SIGTERM)
            try:
                child.wait(timeout=10)
            except subprocess.TimeoutExpired:
                os.killpg(child.pid, signal.SIGKILL)
                child.wait()
    for log in logs:
        log.close()
