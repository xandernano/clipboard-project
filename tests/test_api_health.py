# Test readiness and independent SQLite request connections through the local FastAPI application.

from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from fastapi.testclient import TestClient
from backend.clipboard_reconcile.api import create_app
from backend.clipboard_reconcile.settings import Settings


class HealthTests(unittest.TestCase):
    def test_local_health_and_no_write_route(self):
        with TemporaryDirectory() as d:
            with TestClient(create_app(Settings(Path(d) / "local.sqlite3"))) as client:
                r = client.get("/api/v1/health")
                self.assertEqual(r.status_code, 200)
                self.assertEqual(r.json(), {"status": "ok", "database": "ready", "gemini_configured": False})
                self.assertEqual(client.post("/api/v1/decisions", json={"revision_id":"unknown","decision":"approve"}).status_code, 409)

    def test_concurrent_requests_have_independent_connections(self):
        from concurrent.futures import ThreadPoolExecutor
        with TemporaryDirectory() as d:
            with TestClient(create_app(Settings(Path(d) / "local.sqlite3"))) as client:
                with ThreadPoolExecutor(max_workers=8) as pool:
                    responses = list(pool.map(client.get, ["/api/v1/health", "/api/v1/operators"] * 16))
                self.assertTrue(all(r.status_code == 200 for r in responses))
