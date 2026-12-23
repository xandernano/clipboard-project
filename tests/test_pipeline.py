# Test run persistence, coverage and semantic repeat suppression using temporary SQLite files and injected source/CRM loaders.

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
    # Same observations should reuse the same revisions. Incomplete ingestion must not activate new changes.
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

    def test_correction_includes_every_visibly_different_field(self):
        from backend.clipboard_reconcile.policy import facility_plan
        loc=Location('https://example.test/communities/a','Bellhaven of Zanesville','2680 Maple Ave','Zanesville','OH','43701',('Short-Term Rehabilitation & Nursing',))
        account=parse_account({'id':'a','name':'Cedar Trail of Zanesville','parent_id':'p','address':'2680 Maple Avenue','city':'Zanesville','state':'OH','postal_code':'43701','care_offerings':['Skilled Nursing'],'status':'Active','lifetime_revenue':0,'outstanding_ar':0},AccountMapping())
        plan=facility_plan(loc,account,'p')
        self.assertEqual(plan.operations[0]['fields'],{
            'name':'Bellhaven of Zanesville',
            'address':'2680 Maple Ave',
            'care_offerings':['Short-Term Rehabilitation & Nursing'],
        })

    # An unrelated account correction must not reopen a previously rejected ambiguous identity. Material changes still require review.
    def test_rejected_ambiguity_ignores_unrelated_candidate_edits(self):
        from dataclasses import replace
        from backend.clipboard_reconcile.review import decide
        with tempfile.TemporaryDirectory() as tmp, patch.dict('os.environ',{'OPERATOR_NAME':'Example Parent','OPERATOR_SOURCE_URL':'https://example.test'}):
            s=Settings(Path(tmp)/'state.sqlite3')
            loc=Location('https://example.test/communities/a','Example at Union Square','118 Oak St','Example','OH','12345',('Assisted Living',))
            def account(**data): return parse_account(data,AccountMapping())
            records=[
                account(id='p',name='Example Parent'),
                account(id='plausible',name='Union Square Senior Living',parent_id='p',address='240 Market St',city='Example',state='OH',postal_code='12345',status='Active'),
                account(id='unrelated',name='Other Facility',parent_id='p',address='10 Pine St',city='Elsewhere',state='OH',postal_code='99999',status='Active'),
            ]
            def run(): return run_reconciliation(s,source_loader=lambda _:SourceCensus((loc,),2,1,()),account_loader=lambda:records)
            run()
            c=connect_database(s)
            try:
                p=next(p for p in list_proposals(c) if p['classification']=='ambiguous')
                decide(c,p['revision_id'],'reject','Identity unconfirmed.')
                records[2]=replace(records[2], name='Other Facility corrected')
                run()
                ambiguous=[p for p in list_proposals(c) if p['classification']=='ambiguous']
                self.assertEqual(len(ambiguous),1)
                self.assertEqual(ambiguous[0]['decision_state'],'rejected')
                # Material changes to the plausible account do still require new review.
                records[1]=replace(records[1],address='241 Market St')
                run()
                self.assertTrue(any(p['classification']=='ambiguous' and p['decision_state']=='pending' for p in list_proposals(c)))
            finally:c.close()

    # Exercise the command used by the scheduler: a degraded run must be visible as a failed command.
    def test_cli_daily_exits_nonzero_on_incomplete_coverage(self):
        import contextlib, io
        from backend.clipboard_reconcile.__main__ import main
        with tempfile.TemporaryDirectory() as tmp, patch.dict('os.environ',{'OPERATOR_NAME':'Example Parent','OPERATOR_SOURCE_URL':'https://example.test','RECONCILE_DB_PATH':str(Path(tmp)/'state.sqlite3')}):
            s=Settings.from_env()
            def account(**data): return parse_account(data,AccountMapping())
            rid=run_reconciliation(s,source_loader=lambda _:SourceCensus((),1,1,('detail failed',)),account_loader=lambda:[account(id='p',name='Example Parent'),account(id='child',name='Child',parent_id='p')])
            with patch('sys.argv',['clipboard_reconcile','daily']),patch('backend.clipboard_reconcile.reconciliation.run_reconciliation',return_value=rid),contextlib.redirect_stdout(io.StringIO()) as out,contextlib.redirect_stderr(io.StringIO()):
                with self.assertRaises(SystemExit) as exc: main()
                self.assertEqual(exc.exception.code,1)
                self.assertIn('"status": "degraded"',out.getvalue())
