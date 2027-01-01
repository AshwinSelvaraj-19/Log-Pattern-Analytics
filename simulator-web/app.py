#!/usr/bin/env python3
"""Attack Simulator website backend (local Docker lab only).

Serves the simulator-web page and runs the EXISTING simulator scenarios
(simulator/simulator.py) against the local demo site.

Safety rule: the target is FIXED. This server only ever talks to the demo
site inside the Docker network (http://demo-site). There is no way for a
request to choose a different target: any "target"/"url" field sent by a
client is ignored, and the server refuses to start if DEMO_URL points
anywhere except demo-site / localhost.
"""

from __future__ import annotations

import contextlib
import io
import json
import os
import sys
import threading
import time
import uuid
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

BASE = Path(__file__).resolve().parent
STATIC_DIR = BASE / "static"
INDEX_FILE = BASE / "index.html"  # the exact supplied attack-simulator.html
PORT = int(os.environ.get("PORT", "3001"))

# --- reuse the existing simulator logic -------------------------------------
# In Docker, simulator.py is copied next to this file. When running locally
# from the repo, fall back to ../simulator/simulator.py.
sys.path.insert(0, str(BASE))
if not (BASE / "simulator.py").exists():
    sys.path.insert(0, str(BASE.parent / "simulator"))
import simulator  # noqa: E402

ALLOWED_HOSTS = {"demo-site", "localhost", "127.0.0.1", "::1"}
TARGET = os.environ.get("DEMO_URL", "http://demo-site").rstrip("/")
_host = urlparse(TARGET).hostname or ""
if _host not in ALLOWED_HOSTS:
    raise SystemExit(
        f"Refusing to start: DEMO_URL {TARGET!r} is not the local demo site. "
        "This tool only attacks the local Docker demo site."
    )
simulator.TARGET = TARGET  # fixed target, never taken from a request

# scenario key -> display title, expected request count
SCENARIOS = {
    "normal": {"title": "Normal User", "total": 6},
    "brute": {"title": "Brute Force", "total": 10},
    "sqli": {"title": "SQL Injection", "total": 3},
    "xss": {"title": "XSS", "total": 2},
    "scan": {"title": "Scanning", "total": 13},
    "flood": {"title": "Flooding", "total": 120},
}
ALLOWED_SPEEDS = {0.5, 1.0, 2.0, 4.0}


class _Stopped(Exception):
    """Raised inside a running job when the user presses Stop."""


def _gate(job: dict) -> float:
    """Wait while paused, raise _Stopped if stopped, return current speed."""
    while True:
        with _lock:
            if job.get("_stop"):
                raise _Stopped()
            paused = job.get("_paused", False)
            speed = float(job.get("speed", 1.0))
        if not paused:
            return speed
        time.sleep(0.1)


class _SpeedTime:
    """Replacement for simulator.time.sleep so speed/pause/stop also apply
    to the sleeps inside the original simulator scenario functions."""

    def __init__(self, job: dict):
        self._job = job

    def sleep(self, seconds: float) -> None:
        speed = _gate(self._job)
        remaining = seconds / max(speed, 0.1)
        while remaining > 0:
            _gate(self._job)
            chunk = min(0.05, remaining)
            time.sleep(chunk)
            remaining -= chunk

_lock = threading.Lock()
_current_job: dict | None = None
_history: list[dict] = []


def _now() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def _public_job(job: dict | None) -> dict:
    if job is None:
        return {"state": "idle", "lines": [], "done": 0, "total": 0, "progress": 0}
    out = {k: v for k, v in job.items() if not k.startswith("_")}
    if out.get("state") == "running" and job.get("_paused"):
        out["state"] = "paused"
    out["paused"] = bool(job.get("_paused"))
    out["lines"] = job["_buf"].getvalue().splitlines()
    total = job["total"] or 1
    out["progress"] = min(100, round(job["done"] * 100 / total))
    return out


def _run_job(job: dict) -> None:
    original_request = simulator.request
    original_time = simulator.time

    def counting_request(*args, **kwargs):
        speed = _gate(job)  # pause/stop are honoured between every hit
        # pacing scaled by speed: fast scenarios (scan/xss/flood) space their
        # hits out enough that Pause/Stop can actually be pressed mid-attack
        time.sleep(0.12 / max(speed, 0.1))
        _gate(job)
        result = original_request(*args, **kwargs)
        with _lock:
            job["done"] += 1
        return result

    simulator.request = counting_request
    simulator.time = _SpeedTime(job)
    try:
        with contextlib.redirect_stdout(job["_buf"]):
            simulator.SCENARIOS[job["scenario"]]()
            print("Done. Check the CYBER TRACE Live tab.")
    except _Stopped:
        with contextlib.redirect_stdout(job["_buf"]):
            print(f"Stopped by user after {job['done']} hits.")
        job["state"] = "stopped"
    except Exception as exc:  # keep the web server alive, show error in console
        with contextlib.redirect_stdout(job["_buf"]):
            print(f"ERROR: {exc}")
        job["state"] = "error"
    finally:
        simulator.request = original_request
        simulator.time = original_time
        job["finished_at"] = _now()
        if job["state"] == "running":
            job["state"] = "done"
        entry = {k: v for k, v in job.items() if not k.startswith("_")}
        with _lock:
            _history.insert(0, entry)


def start_job(scenario: str, speed: float = 1.0) -> tuple[dict | None, str | None]:
    """Start one scenario. Returns (job, None) or (None, error message)."""
    global _current_job
    with _lock:
        if _current_job is not None and _current_job["state"] == "running":
            return None, "A scenario is already running. Wait for it to finish."
        job = {
            "id": uuid.uuid4().hex[:8],
            "scenario": scenario,
            "title": SCENARIOS[scenario]["title"],
            "state": "running",
            "done": 0,
            "total": SCENARIOS[scenario]["total"],
            "speed": float(speed),
            "started_at": _now(),
            "finished_at": None,
            "_paused": False,
            "_stop": False,
            "_buf": io.StringIO(),
        }
        _current_job = job
    threading.Thread(target=_run_job, args=(job,), daemon=True).start()
    return job, None


def control_job(action: str | None, speed: float | None) -> tuple[dict | None, str | None]:
    """Apply pause/resume/stop/speed to the currently running job."""
    with _lock:
        job = _current_job
        if job is None or job["state"] != "running":
            return None, "No scenario is running."
        if action == "pause":
            job["_paused"] = True
        elif action == "resume":
            job["_paused"] = False
        elif action == "stop":
            job["_stop"] = True
            job["_paused"] = False  # wake the gate so the job can stop now
        elif action is None and speed is not None:
            job["speed"] = float(speed)
        else:
            return None, "choose action pause|resume|stop, or a new speed"
        return job, None


def _parse_speed(value) -> float | None:
    try:
        speed = float(value)
    except (TypeError, ValueError):
        return None
    return speed if speed in ALLOWED_SPEEDS else None


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):  # keep console clean
        pass

    # -- helpers -------------------------------------------------------------
    def _json(self, obj, status=200):
        body = json.dumps(obj).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _serve_index(self):
        """Serve the exact supplied index.html untouched on disk. The only
        addition at serve time is one <script> tag (wiring.js) inserted just
        before </body>, which connects the page's Run/Pause/Stop/Speed
        buttons to this server's real local-demo API."""
        path = INDEX_FILE if INDEX_FILE.exists() else STATIC_DIR / "index.html"
        try:
            body = path.read_bytes()
        except OSError:
            return self._json({"error": "not found"}, 404)
        if path == INDEX_FILE:
            text = body.decode("utf-8", "replace")
            marker = "</body>"
            idx = text.rfind(marker)
            if idx != -1:
                tag = '<script src="/static/wiring.js"></script>'
                if tag not in text:
                    text = text[:idx] + tag + text[idx:]
                    body = text.encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _file(self, path: Path, content_type: str):
        try:
            body = path.read_bytes()
        except OSError:
            return self._json({"error": "not found"}, 404)
        self.send_response(200)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    # -- routes --------------------------------------------------------------
    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/":
            return self._serve_index()
        if path == "/static/wiring.js":
            return self._file(STATIC_DIR / "wiring.js", "text/javascript; charset=utf-8")
        if path == "/static/style.css":
            return self._file(STATIC_DIR / "style.css", "text/css; charset=utf-8")
        if path == "/static/app.js":
            return self._file(STATIC_DIR / "app.js", "text/javascript; charset=utf-8")
        if path == "/api/health":
            return self._json({
                "status": "ok",
                "target_fixed": TARGET,
                "target_host": _host,
                "scenarios": list(SCENARIOS),
                "note": "Local lab only. Target cannot be changed.",
            })
        if path == "/api/status":
            with _lock:
                return self._json(_public_job(_current_job))
        if path == "/api/history":
            with _lock:
                return self._json({"history": list(_history)})
        return self._json({"error": "not found"}, 404)

    def do_POST(self):
        path = urlparse(self.path).path
        if path not in ("/api/run", "/api/control"):
            return self._json({"error": "not found"}, 404)
        try:
            length = int(self.headers.get("Content-Length", "0"))
            data = json.loads(self.rfile.read(length) or b"{}")
        except (ValueError, json.JSONDecodeError):
            return self._json({"error": "invalid JSON body"}, 400)
        # NOTE: data.get("target") / data.get("url") are deliberately IGNORED.
        # The target is fixed to the local demo site (see top of file).
        if path == "/api/control":
            action = data.get("action")
            speed = None
            if data.get("speed") is not None:
                speed = _parse_speed(data.get("speed"))
                if speed is None:
                    return self._json({"error": f"speed must be one of {sorted(ALLOWED_SPEEDS)}"}, 400)
            job, error = control_job(action, speed)
            if error:
                return self._json({"error": error}, 409)
            return self._json(_public_job(job))
        scenario = data.get("scenario", "")
        if scenario not in SCENARIOS:
            return self._json(
                {"error": f"unknown scenario {scenario!r}; choose one of {sorted(SCENARIOS)}"},
                400,
            )
        speed = _parse_speed(data.get("speed", 1.0))
        if speed is None:
            return self._json({"error": f"speed must be one of {sorted(ALLOWED_SPEEDS)}"}, 400)
        job, error = start_job(scenario, speed)
        if error:
            return self._json({"error": error}, 409)
        return self._json(_public_job(job), 202)


if __name__ == "__main__":
    print(f"Attack Simulator web on port {PORT}, fixed target: {TARGET}", flush=True)
    ThreadingHTTPServer(("0.0.0.0", PORT), Handler).serve_forever()
