import tempfile,unittest,json
from pathlib import Path
import httpx
from backend.clipboard_reconcile.settings import Settings
from backend.clipboard_reconcile.database import connect_database,initialize_database
from backend.clipboard_reconcile.reconciliation import seed,now,js
from backend.clipboard_reconcile.advice import analyze
from backend.clipboard_reconcile.rules import draft,evaluate,promote


class AdviceTests(unittest.TestCase):
    def test_advice_no_authority_and_validation(self):
        with tempfile.TemporaryDirectory() as tmp:
            s=Settings(Path(tmp)/'state.sqlite3',gemini_api_key='test-key',gemini_model='gemini-test')
            initialize_database(s); c=connect_database(s); op=seed(c,'Example','https://example.test');ts=now()
            c.execute('INSERT INTO runs VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',('r',op,'rules-1','manual','operator',None,'completed','complete',ts,ts,ts,js({'locations':1,'matched':1}),js([])))
            def handle(req):
                self.assertEqual(req.url.host,'generativelanguage.googleapis.com')
                self.assertEqual(req.method,'POST');self.assertNotIn('example.test',req.content.decode())
                return httpx.Response(200,json={'candidates':[{'content':{'parts':[{'text':json.dumps({'findings':[{'kind':'evidence','message':'Review coverage','evidence_ids':['run_metrics'],'uncertain':False}],'recommendation':'investigate'})}]}}]})
            result=analyze(c,s,run_id='r',transport=httpx.MockTransport(handle))
            self.assertEqual(result['status'],'ready');self.assertTrue(result['advisory']);self.assertEqual(c.execute('select count(*) from decisions').fetchone()[0],0)
            c.close()
    def test_rule_explicit_promotion(self):
        with tempfile.TemporaryDirectory() as tmp:
            s=Settings(Path(tmp)/'state.sqlite3');initialize_database(s);c=connect_database(s);seed(c,'Example','https://example.test')
            d=draft(c,'rules-1',{'threshold':.79,'margin':.1,'name_threshold':.9},'Test same rule')
            e=evaluate(c,d['id']);self.assertTrue(e['evaluation']['passed'])
            self.assertEqual(c.execute("select id from rule_versions where status='active'").fetchone()[0],'rules-1')
            p=promote(c,d['id'],'rules-1',e['evaluation']['id'],'Explicit review')
            self.assertEqual(p['status'],'active');c.close()
