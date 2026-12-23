import os
import tempfile
import unittest
from datetime import datetime, timedelta
from pathlib import Path
from unittest.mock import patch

from backend.clipboard_reconcile.database import connect_database, initialize_database
from backend.clipboard_reconcile.reconciliation import js, now, seed
from backend.clipboard_reconcile.scheduler import daily_due, schedule_clock, schedule_enabled, tick
from backend.clipboard_reconcile.settings import Settings


class SchedulerTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.settings = Settings(Path(self.tmp.name) / "db.sqlite3", "https://example.test/api/v1", "invented-token")
        initialize_database(self.settings)
        conn = connect_database(self.settings)
        try:
            self.operator = seed(conn, "Example Parent", "https://example.test")
        finally:
            conn.close()

    def test_daily_schedule_is_enabled_by_default(self):
        with patch.dict(os.environ):
            os.environ.pop("DAILY_SCHEDULE_ENABLED", None)
            os.environ.pop("DAILY_SCHEDULE_TIME", None)
            self.assertTrue(schedule_enabled())
            self.assertEqual(schedule_clock(), (6, 0))

    def test_daily_run_is_due_until_one_is_saved(self):
        moment = datetime.now().astimezone().replace(hour=7, minute=0, second=0, microsecond=0)
        with patch.dict(os.environ, {"DAILY_SCHEDULE_ENABLED": "true", "DAILY_SCHEDULE_TIME": "06:00"}):
            self.assertTrue(daily_due(self.settings, moment))
            conn = connect_database(self.settings)
            try:
                rule = conn.execute("SELECT id FROM rule_versions").fetchone()["id"]
                stamp = moment.isoformat()
                conn.execute(
                    "INSERT INTO runs VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
                    ("daily-run", self.operator, rule, "daily", "operator", None, "completed", "complete", stamp, stamp, stamp, js({}), js([])),
                )
            finally:
                conn.close()
            self.assertFalse(daily_due(self.settings, moment))
            self.assertTrue(daily_due(self.settings, moment + timedelta(days=1)))

    def test_tick_saves_through_the_shared_pipeline(self):
        calls = []

        def fake_run(settings, **kwargs):
            calls.append(kwargs)
            return "saved-run"

        with patch.dict(os.environ, {"DAILY_SCHEDULE_ENABLED": "true", "GEMINI_DAILY_DIGEST": "false"}), patch("backend.clipboard_reconcile.reconciliation.run_reconciliation", side_effect=fake_run):
            self.assertEqual(tick(self.settings), ["saved-run"])
        self.assertEqual(calls[0]["trigger"], "daily")
        self.assertEqual(calls[0]["operator_id"], self.operator)
