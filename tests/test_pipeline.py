import tempfile, unittest
from pathlib import Path
from unittest.mock import patch
from backend.clipboard_reconcile.settings import Settings
from backend.clipboard_reconcile.database import connect_database
from backend.clipboard_reconcile.scraper import Location,SourceCensus
from backend.clipboard_reconcile.crm_reader import parse_account,AccountMapping
from backend.clipboard_reconcile.reconciliation import run_reconciliation
from backend.clipboard_reconcile.queries import list_proposals, facility_detail


class PipelineTests(unittest.TestCase):
    def test_persist_and_repeat(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict('os.environ',{'OPERATOR_NAME':'Example Parent','OPERATOR_SOURCE_URL':'https://example.test'}):
            s=Settings(Path(tmp)/'state.sqlite3')
            l=Location('https://example.test/communities/a','New Name','12 Oak St','Example','OH','12345',('Assisted Living',))
            parent=parse_account({'id':'p','name':'Example Parent'},AccountMapping())
            a=parse_account({'id':'a','name':'Old Name','parent_id':'p','address':'12 Oak St','city':'Example','state':'OH','postal_code':'12345','care_offerings':['Assisted Living'],'status':'Active','lifetime_revenue':0,'outstanding_ar':0},AccountMapping())
            source=lambda _:SourceCensus((l,),2,1,())
            accounts=lambda:[parent,a]
            for _ in range(2):run_reconciliation(s,source_loader=source,account_loader=accounts)
            c=connect_database(s)
            rows=list_proposals(c);self.assertEqual(len(rows),1)
            self.assertEqual(rows[0]['classification'],'correction')
            self.assertEqual(c.execute('select count(*) from proposal_revisions').fetchone()[0],1)
            self.assertEqual(len(facility_detail(c,rows[0]['facility_id'])['accounts']),1)
            # Partial ingestion must not activate fresh absence proposals or duplicate revisions.
            run_reconciliation(s,source_loader=lambda _:SourceCensus((),1,1,('detail failed',)),account_loader=accounts)
            latest=c.execute('SELECT coverage_state FROM runs ORDER BY created_at DESC LIMIT 1').fetchone()[0]
            self.assertEqual(latest,'partial')
            self.assertEqual(c.execute('select count(*) from proposal_revisions').fetchone()[0],1)
            c.close()
