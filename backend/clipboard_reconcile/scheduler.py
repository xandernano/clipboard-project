"""Daily local reconciliation. Enabled by default and stored in SQLite."""
from __future__ import annotations

from datetime import datetime, timedelta
import hashlib
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import threading
import time

from .database import connect_database, initialize_database
from .settings import ROOT, Settings, load_local_env, remember_local_env, running_tests

OFF = {"0", "false", "no", "off"}
_stop = threading.Event()
_thread: threading.Thread | None = None
_lock = threading.Lock()


def _flag(name: str, default: bool = True) -> bool:
    value = os.getenv(name)
    if value is None or not value.strip():
        return default
    return value.strip().lower() not in OFF


def schedule_enabled() -> bool:
    return _flag("DAILY_SCHEDULE_ENABLED", True)


def schedule_clock() -> tuple[int, int]:
    raw = (os.getenv("DAILY_SCHEDULE_TIME") or "06:00").strip()
    try:
        hour_text, minute_text = raw.split(":", 1)
        hour, minute = int(hour_text), int(minute_text)
        if 0 <= hour <= 23 and 0 <= minute <= 59:
            return hour, minute
    except ValueError:
        pass
    return 6, 0


def schedule_label() -> str:
    hour, minute = schedule_clock()
    suffix = "AM" if hour < 12 else "PM"
    shown = hour % 12 or 12
    return f"Every day at {shown}:{minute:02d} {suffix}"


def latest_slot(moment: datetime | None = None) -> datetime:
    current = moment or datetime.now().astimezone()
    hour, minute = schedule_clock()
    slot = current.replace(hour=hour, minute=minute, second=0, microsecond=0)
    if current < slot:
        slot -= timedelta(days=1)
    return slot


def _parse_time(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError:
        return None
    if parsed.tzinfo is None:
        parsed = parsed.astimezone()
    return parsed.astimezone()


def _is_temp_database(settings: Settings) -> bool:
    try:
        path = settings.database_path.expanduser().resolve()
        temp = Path(tempfile.gettempdir()).resolve()
        return temp == path or temp in path.parents
    except OSError:
        return False


def daily_due(settings: Settings, moment: datetime | None = None) -> bool:
    current = moment or datetime.now().astimezone()
    slot = latest_slot(current)
    initialize_database(settings)
    conn = connect_database(settings)
    try:
        rows = conn.execute(
            "SELECT created_at, status FROM runs WHERE trigger_kind='daily' ORDER BY created_at DESC LIMIT 5"
        ).fetchall()
        for row in rows:
            created = _parse_time(row["created_at"])
            if created is None or created < slot:
                continue
            if row["status"] in {"queued", "running", "completed", "degraded"}:
                return False
            if row["status"] == "failed" and current - created < timedelta(minutes=15):
                return False
        inflight = conn.execute("SELECT 1 FROM runs WHERE status IN ('queued','running') LIMIT 1").fetchone()
        return inflight is None
    finally:
        conn.close()


def _release_stale_runs(settings: Settings) -> None:
    from .reconciliation import js, now
    cutoff = datetime.now().astimezone() - timedelta(hours=2)
    conn = connect_database(settings)
    try:
        rows = conn.execute("SELECT id, created_at FROM runs WHERE status IN ('queued','running')").fetchall()
        for row in rows:
            created = _parse_time(row["created_at"])
            if created is not None and created < cutoff:
                conn.execute(
                    "UPDATE runs SET status='failed', coverage_state='failed', finished_at=?, errors_json=? WHERE id=? AND status IN ('queued','running')",
                    (now(), js([{"code": "run_failed", "message": "The run stopped before it finished."}]), row["id"]),
                )
    finally:
        conn.close()


def run_daily(settings: Settings) -> list[str]:
    """Run the daily read-only reconciliation and save it in SQLite."""
    from .reconciliation import run_reconciliation
    load_local_env()
    initialize_database(settings)
    _release_stale_runs(settings)
    conn = connect_database(settings)
    try:
        operators = [row["id"] for row in conn.execute("SELECT id FROM operators WHERE enabled=1 ORDER BY name")]
    finally:
        conn.close()
    if not operators:
        return [run_reconciliation(settings, trigger="daily")]
    results = []
    for operator_id in operators:
        results.append(run_reconciliation(settings, operator_id=operator_id, trigger="daily"))
    if os.getenv("GEMINI_DAILY_DIGEST", "true").strip().lower() not in OFF and settings.gemini_configured:
        from .advice import analyze
        conn = connect_database(settings)
        try:
            for rid in results:
                try:
                    analyze(conn, settings, run_id=rid)
                except Exception:
                    pass
        finally:
            conn.close()
    return results


def _log(message: str) -> None:
    if running_tests():
        return
    folder = ROOT / "logs"
    try:
        folder.mkdir(parents=True, exist_ok=True)
        with (folder / "daily-scheduler.log").open("a", encoding="utf-8") as handle:
            handle.write(f"{datetime.now().astimezone().isoformat()} {message}\n")
    except OSError:
        pass


def tick(settings: Settings, moment: datetime | None = None) -> list[str]:
    if not schedule_enabled() or not settings.crm_configured:
        return []
    if not _lock.acquire(blocking=False):
        return []
    try:
        if not daily_due(settings, moment):
            return []
        conn = connect_database(settings)
        try:
            ready = conn.execute("SELECT 1 FROM operators WHERE enabled=1 LIMIT 1").fetchone()
        finally:
            conn.close()
        if not ready and not (os.getenv("OPERATOR_NAME") and os.getenv("OPERATOR_SOURCE_URL")):
            return []
        _log("Starting the daily reconciliation.")
        results = run_daily(settings)
        _log("Finished the daily reconciliation: " + ", ".join(results))
        return results
    except Exception as exc:
        _log(f"Daily reconciliation could not finish: {type(exc).__name__}")
        return []
    finally:
        _lock.release()


def task_name() -> str:
    digest = hashlib.sha256(str(ROOT).encode("utf-8")).hexdigest()[:10]
    return f"ClipboardReconcileDaily-{digest}"


def _launcher() -> Path:
    return ROOT / "ops" / "run_daily.py"


def install_os_schedule() -> dict:
    """Register the daily reconciliation with the operating system scheduler."""
    if not schedule_enabled() or not _flag("DAILY_OS_SCHEDULE", True):
        return {"installed": False, "reason": "disabled"}
    hour, minute = schedule_clock()
    launcher = _launcher()
    python = sys.executable
    name = task_name()
    try:
        if os.name == "nt":
            command = f'"{python}" "{launcher}"'
            completed = subprocess.run(
                ["schtasks", "/Create", "/F", "/SC", "DAILY", "/ST", f"{hour:02d}:{minute:02d}", "/TN", name, "/TR", command],
                capture_output=True, text=True, timeout=20,
            )
            if completed.returncode != 0:
                return {"installed": False, "reason": (completed.stderr or completed.stdout or "Windows Task Scheduler refused the job.").strip()}
            return {"installed": True, "name": name, "kind": "windows"}
        existing = subprocess.run(["crontab", "-l"], capture_output=True, text=True, timeout=10)
        lines = [] if existing.returncode != 0 else existing.stdout.splitlines()
        marker = f"# {name}"
        kept = [line for line in lines if marker not in line]
        entry = f'{minute} {hour} * * * "{python}" "{launcher}" {marker}'
        kept.append(entry)
        completed = subprocess.run(["crontab", "-"], input="\n".join(kept) + "\n", capture_output=True, text=True, timeout=10)
        if completed.returncode != 0:
            return {"installed": False, "reason": (completed.stderr or "cron refused the job.").strip()}
        return {"installed": True, "name": name, "kind": "cron"}
    except (OSError, subprocess.SubprocessError) as exc:
        return {"installed": False, "reason": type(exc).__name__}


def os_schedule_status() -> dict:
    name = task_name()
    try:
        if os.name == "nt":
            completed = subprocess.run(["schtasks", "/Query", "/TN", name], capture_output=True, text=True, timeout=10)
            return {"installed": completed.returncode == 0, "name": name, "kind": "windows"}
        completed = subprocess.run(["crontab", "-l"], capture_output=True, text=True, timeout=10)
        installed = completed.returncode == 0 and f"# {name}" in completed.stdout
        return {"installed": installed, "name": name, "kind": "cron"}
    except (OSError, subprocess.SubprocessError):
        return {"installed": False, "name": name, "kind": "unavailable"}


def _loop(settings: Settings) -> None:
    while not _stop.is_set():
        tick(settings)
        _stop.wait(30)


def start_scheduler(settings: Settings) -> None:
    global _thread
    if running_tests() or _is_temp_database(settings) or not schedule_enabled() or not settings.crm_configured:
        return
    try:
        remember_local_env(settings)
    except OSError:
        pass
    status = install_os_schedule()
    _log("Operating system daily schedule: " + ("enabled" if status.get("installed") else "unavailable"))
    if _thread and _thread.is_alive():
        return
    _stop.clear()
    _thread = threading.Thread(target=_loop, args=(settings,), name="daily-reconciliation", daemon=True)
    _thread.start()


def stop_scheduler() -> None:
    global _thread
    _stop.set()
    thread = _thread
    _thread = None
    if thread and thread.is_alive() and thread is not threading.current_thread():
        thread.join(timeout=2)


def main() -> int:
    load_local_env()
    settings = Settings.from_env()
    if not settings.crm_configured:
        _log("Daily reconciliation skipped because the CRM is not configured.")
        return 1
    if not daily_due(settings):
        _log("Daily reconciliation already ran for this day.")
        return 0
    results = tick(settings)
    return 0 if results else 1


if __name__ == "__main__":
    raise SystemExit(main())
