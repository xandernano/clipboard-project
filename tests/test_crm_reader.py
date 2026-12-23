# Test the upstream read adapter with intercepted HTTP calls and invented records. No live CRM requests are made.

from pathlib import Path
import unittest
import httpx
from backend.clipboard_reconcile.settings import Settings
from backend.clipboard_reconcile.crm_reader import CrmReader, CrmReadError, AccountMapping, parse_account, money_or_unknown


class CrmReaderTests(unittest.TestCase):
    def setUp(self):
        self.config = Settings(Path("unused.sqlite3"), "https://example.test/api/v1", "synthetic-test-token")
        self.records = [{"id": "01", "name": "Example", "postal_code": "00123", "lifetime_revenue": 12, "outstanding_ar": None},
                        {"id": "02", "name": "Example 2"}]

    # Assert the actual request method, authentication and page traversal rather than only checking returned objects.
    def test_readonly_pagination_and_auth(self):
        observed = []
        def handler(request):
            self.assertEqual(request.method, "GET")
            self.assertEqual(request.headers["Authorization"], "Bearer synthetic-test-token")
            observed.append(request.url.path)
            if request.url.path.endswith("/me"):
                return httpx.Response(200, json={"message": "ok"})
            page = int(request.url.params["page"])
            return httpx.Response(200, json={"data": [self.records[page-1]], "total": 2, "page": page, "page_size": 1})
        with CrmReader(self.config, transport=httpx.MockTransport(handler)) as reader:
            self.assertTrue(reader.ping())
            rows = reader.all_accounts(page_size=1)
        self.assertEqual([x.id for x in rows], ["01", "02"])
        self.assertEqual(rows[0].postal_code, "00123")
        self.assertIsNone(rows[0].outstanding_ar)
        self.assertEqual(len(observed), 3)

    # Missing records must prevent the census from being used as evidence of absence.
    def test_incomplete_page_blocks(self):
        def handler(request):
            return httpx.Response(200, json={"data": [], "total": 2, "page": 1, "page_size": 50})
        with CrmReader(self.config, transport=httpx.MockTransport(handler)) as reader:
            with self.assertRaises(CrmReadError):
                reader.all_accounts()

    def test_duplicate_ids_block(self):
        def handler(request):
            return httpx.Response(200, json={"data": [self.records[0], self.records[0]], "total": 2, "page": 1, "page_size": 50})
        with CrmReader(self.config, transport=httpx.MockTransport(handler)) as reader:
            with self.assertRaises(CrmReadError):
                reader.all_accounts()

    # Protect the difference between no outstanding balance and unavailable billing information.
    def test_unknown_money_not_zero(self):
        for value in (None, "broken", "NaN", True, -1):
            self.assertIsNone(money_or_unknown(value))
        self.assertEqual(money_or_unknown("0"), 0)

    def test_mapping(self):
        mapping = AccountMapping({"id": "external_id", "name": "display_name"})
        row = parse_account({"external_id": "A", "display_name": "Example"}, mapping)
        self.assertEqual(row.id, "A")

    def test_http_error_sanitized(self):
        with CrmReader(self.config, transport=httpx.MockTransport(lambda r: httpx.Response(429, text="private response"))) as reader:
            with self.assertRaisesRegex(CrmReadError, "HTTP 429"):
                reader.ping()
