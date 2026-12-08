#!/usr/bin/env python3
"""Run web + api together. Ctrl+C stops both process trees.

Run from any directory: python3 /path/to/duelistacademy/dev.py
Uses api/.venv when present, otherwise the Python running this script.
"""
from __future__ import annotations

import argparse
import json
import os
from pathlib import Path
import shutil
import signal
import socket
import subprocess
import sys
import threading
import time
from urllib.error import URLError
from urllib.request import urlopen

ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1"


def port_number(value: str) -> int:
    try:
        port = int(value)
    except ValueError as exc:
        raise argparse.ArgumentTypeError("Port must be an integer") from exc
    if not 1 <= port <= 65535:
        raise argparse.ArgumentTypeError("Port must be between 1 and 65535")
    return port


def api_python() -> Path:
    relative = Path("Scripts/python.exe") if os.name == "nt" else Path("bin/python")
    candidate = ROOT / "api" / ".venv" / relative
    return candidate if candidate.is_file() else Path(sys.executable)


def check_port(port: int) -> None:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as probe:
        # Match Node/Uvicorn on POSIX: a recently closed connection may still be
        # in TIME_WAIT even though no server is listening. This does not allow
        # binding over an active listener. Windows reuse has different semantics.
        if os.name != "nt":
            probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            probe.bind((HOST, port))
        except OSError as exc:
            raise RuntimeError(f"Port {port} is unavailable. Stop its server or choose another port.") from exc


def preflight(python: Path, web_port: int, api_port: int) -> str:
    if web_port == api_port:
        raise RuntimeError("Web and API must use different ports.")
    node = shutil.which("node")
    if not node:
        raise RuntimeError("Node.js is missing. Install Node 22.12+ and run npm --prefix web ci.")
    if not (ROOT / "web/node_modules/vite/bin/vite.js").is_file():
        raise RuntimeError("Web dependencies are missing. Run: npm --prefix web ci")
    check = subprocess.run(
        [str(python), "-c", "import fastapi, uvicorn, sqlalchemy, psycopg, alembic, pydantic_settings, pwdlib, email_validator"],
        capture_output=True, text=True,
    )
    if check.returncode:
        raise RuntimeError(
            "API dependencies are missing. Create api/.venv and install api/requirements-dev.txt.\n"
            "See api/README.md for macOS and Windows setup commands."
        )
    check_port(web_port)
    check_port(api_port)
    return node


def start(command: list[str], cwd: Path, env: dict[str, str]) -> subprocess.Popen:
    options = {"creationflags": subprocess.CREATE_NEW_PROCESS_GROUP} if os.name == "nt" else {"start_new_session": True}
    # Direct Node/Python entry points avoid platform-specific npm shell shims.
    return subprocess.Popen(command, cwd=cwd, env=env, **options)


def group_alive(process: subprocess.Popen) -> bool:
    process.poll()  # Reap a terminated group leader before probing its descendants.
    if os.name == "nt":
        return process.poll() is None
    try:
        os.killpg(process.pid, 0)
        return True
    except ProcessLookupError:
        return False


def stop_all(processes: list[tuple[str, subprocess.Popen]]) -> None:
    if not processes:
        return
    print("\nStopping " + ", ".join(name for name, _ in processes) + "...", flush=True)
    if os.name == "nt":
        # New process groups isolate services from the launcher's Ctrl+C. Kill the
        # entire tree (including reload workers) rather than just its parent PID.
        for _, process in reversed(processes):
            subprocess.run(
                ["taskkill", "/PID", str(process.pid), "/T", "/F"],
                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False,
            )
    else:
        for sig, grace in [(signal.SIGINT, 5), (signal.SIGTERM, 2), (signal.SIGKILL, 1)]:
            for _, process in reversed(processes):
                try:
                    os.killpg(process.pid, sig)
                except ProcessLookupError:
                    pass
            deadline = time.monotonic() + grace
            while time.monotonic() < deadline:
                if not any(group_alive(process) for _, process in processes):
                    break
                time.sleep(0.05)
            if not any(group_alive(process) for _, process in processes):
                break
    for _, process in processes:
        try:
            process.wait(timeout=2)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait(timeout=2)
    print("All owned services stopped.", flush=True)


def responds(url: str) -> bool:
    try:
        with urlopen(url, timeout=0.3) as response:
            return response.status == 200
    except (OSError, URLError):
        return False


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--web-port", type=port_number, default=5173)
    parser.add_argument("--api-port", type=port_number, default=8000)
    parser.add_argument("--no-reload", action="store_true", help="Disable API reload (Vite still supports HMR)")
    args = parser.parse_args(argv)
    processes: list[tuple[str, subprocess.Popen]] = []
    stopping = threading.Event()
    old_handlers = {}

    def request_stop(_signum, _frame):
        stopping.set()

    try:
        python = api_python()
        node = preflight(python, args.web_port, args.api_port)
        for sig in (signal.SIGINT, signal.SIGTERM) + ((signal.SIGBREAK,) if hasattr(signal, "SIGBREAK") else ()):
            old_handlers[sig] = signal.signal(sig, request_stop)
        env = {**os.environ, "PYTHONUNBUFFERED": "1", "DUELIST_API_URL": f"http://{HOST}:{args.api_port}"}
        env["ALLOWED_ORIGINS"] = json.dumps([f"http://{host}:{port}" for host in (HOST, "localhost") for port in (args.web_port, args.api_port)])
        api_command = [str(python), "-m", "uvicorn", "main:app", "--host", HOST, "--port", str(args.api_port)]
        if not args.no_reload:
            api_command += ["--reload", "--reload-dir", str(ROOT / "api")]
        processes.append(("api", start(api_command, ROOT / "api", env)))
        web_command = [node, str(ROOT / "web/node_modules/vite/bin/vite.js"), "--host", HOST, "--port", str(args.web_port), "--strictPort"]
        processes.append(("web", start(web_command, ROOT / "web", env)))
        web_url = f"http://{HOST}:{args.web_port}"
        api_url = f"http://{HOST}:{args.api_port}"
        deadline = time.monotonic() + 30
        ready = False
        while not stopping.is_set():
            for name, process in processes:
                code = process.poll()
                if code is not None:
                    print(f"{name} exited unexpectedly (code {code}).", file=sys.stderr, flush=True)
                    return code if code > 0 else 1
            if not ready:
                if responds(f"{api_url}/api/v1/health") and responds(web_url):
                    ready = True
                    print(f"\nWeb:      {web_url}\nAPI docs: {api_url}/docs\nWeb and API ready. Press Ctrl+C to stop all owned services.\n", flush=True)
                elif time.monotonic() > deadline:
                    raise RuntimeError("Services did not become ready within 30 seconds.")
            stopping.wait(0.1)
        return 0
    except KeyboardInterrupt:
        return 0
    except (OSError, RuntimeError) as exc:
        print(f"Development startup failed: {exc}", file=sys.stderr, flush=True)
        return 1
    finally:
        # Signal handlers stay installed during cleanup; repeated Ctrl+C cannot
        # interrupt it and abandon a reload worker.
        stop_all(processes)
        for sig, handler in old_handlers.items():
            signal.signal(sig, handler)


if __name__ == "__main__":
    raise SystemExit(main())
