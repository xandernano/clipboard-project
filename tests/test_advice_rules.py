# Gemini and rule version tests use invented aggregates and injected HTTP replies. Advice never has write or promotion authority.

import tempfile,unittest,json
from pathlib import Path
import httpx
from backend.clipboard_reconcile.settings import Settings
from backend.clipboard_reconcile.database import connect_database,initialize_database
from backend.clipboard_reconcile.reconciliation import seed,now,js
from backend.clipboard_reconcile.advice import analyze, ping
from backend.clipboard_reconcile.rules import draft,evaluate,promote
from backend.clipboard_reconcile.matching import MatchRules


class AdviceTests(unittest.TestCase):
    def test_gemini_ping_is_synthetic_and_errors_are_redacted(self):
        settings=Settings(Path('unused.sqlite3'),gemini_api_key='test-key',gemini_model='gemini-test')
        def handle(req):
            self.assertEqual(req.url.host,'generativelanguage.googleapis.com')
            self.assertEqual(req.headers['x-goog-api-key'],'test-key')
            self.assertNotIn('test-key',str(req.url)+req.content.decode())
            self.assertIn('Return only the JSON object',req.content.decode())
            return httpx.Response(200,json={'candidates':[{'content':{'parts':[{'text':'{"ok":true}'}]}}]})
        self.assertEqual(ping(settings,httpx.MockTransport(handle)),{'gemini_reachable':True,'status':'ready'})
        for code in (401,403,404,429,500):
            result=ping(settings,httpx.MockTransport(lambda r:httpx.Response(code,text='test-key')))
            self.assertFalse(result['gemini_reachable'])
            self.assertEqual(result['http_status'],code)
            self.assertNotIn('test-key',str(result))
        result=ping(Settings(Path('unused.sqlite3')))
        self.assertEqual(result['status'],'not_configured')

    # Validate response fields and references and confirm advice does not become a reviewer decision.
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
    # A new version is not active merely because someone drafted or evaluated it.
    def test_rule_explicit_promotion(self):
        with tempfile.TemporaryDirectory() as tmp:
            s=Settings(Path(tmp)/'state.sqlite3');initialize_database(s);c=connect_database(s);seed(c,'Example','https://example.test')
            d=draft(c,'rules-1',{'threshold':.79,'margin':.1,'name_threshold':.9},'Test same rule')
            e=evaluate(c,d['id']);self.assertTrue(e['evaluation']['passed'])
            self.assertEqual(c.execute("select id from rule_versions where status='active'").fetchone()[0],'rules-1')
            p=promote(c,d['id'],'rules-1',e['evaluation']['id'],'Explicit review')
            self.assertEqual(p['status'],'active');c.close()

    def test_weights_reject_invalid_configuration(self):
        self.assertAlmostEqual(MatchRules().street_weight,.45)
        for kwargs in ({'street_weight':.5},{'name_weight':-1},{'threshold':float('nan')},{'margin':True}):
            with self.subTest(kwargs=kwargs),self.assertRaises(ValueError):MatchRules(**kwargs)
        self.assertAlmostEqual(MatchRules(street_weight=.40,name_weight=.25).name_weight,.25)

    # Provider errors or invalid evidence references must not interfere with deterministic review.
    def test_advice_provider_failures_are_non_authoritative(self):
        from dataclasses import replace
        with tempfile.TemporaryDirectory() as tmp:
            s=Settings(Path(tmp)/'state.sqlite3',gemini_api_key='test-key',gemini_model='gemini-test')
            initialize_database(s);c=connect_database(s);op=seed(c,'Example','https://example.test');ts=now()
            c.execute('INSERT INTO runs VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',('r',op,'rules-1','manual','operator',None,'completed','complete',ts,ts,ts,js({'locations':1,'matched':1}),js([])))
            self.assertEqual(analyze(c,replace(s,gemini_api_key=None),run_id='r')['status'],'unavailable')
            def bad(req):raise httpx.ReadTimeout('failure',request=req)
            self.assertEqual(analyze(c,s,run_id='r',transport=httpx.MockTransport(bad))['status'],'unavailable')
            for status in (402,429,503):
                self.assertEqual(analyze(c,s,run_id='r',transport=httpx.MockTransport(lambda _:httpx.Response(status)))['status'],'unavailable')
            def response(finding):
                return httpx.Response(200,json={'candidates':[{'content':{'parts':[{'text':json.dumps({'findings':[finding],'recommendation':'investigate'})}]}}]})
            f={'kind':'evidence','message':'Check evidence','evidence_ids':['invented'],'uncertain':False}
            self.assertEqual(analyze(c,s,run_id='r',transport=httpx.MockTransport(lambda _:response(f)))['status'],'invalid')
            f['evidence_ids']=['run_metrics']
            a=analyze(c,s,run_id='r',transport=httpx.MockTransport(lambda _:response(f)))
            self.assertEqual(a['status'],'ready')
            def no_call(_):self.fail('Validated results must be reused.')
            self.assertEqual(analyze(c,s,run_id='r',transport=httpx.MockTransport(no_call))['id'],a['id'])
            c.execute('UPDATE runs SET metrics_json=? WHERE id=?',(js({'locations':1,'matched':1,'classification_counts':{'private string':1}}),'r'))
            self.assertEqual(analyze(c,s,run_id='r',transport=httpx.MockTransport(no_call))['status'],'blocked')
            self.assertEqual(c.execute('SELECT count(*) FROM decisions').fetchone()[0],0)
            c.close()

    # Controlled learning sends aggregate statistics, not historical reviewer notes or individual records.
    def test_learning_pattern_advice_is_aggregate_only(self):
        with tempfile.TemporaryDirectory() as tmp:
            s=Settings(Path(tmp)/'state.sqlite3',gemini_api_key='test-key',gemini_model='gemini-test')
            initialize_database(s);c=connect_database(s);op=seed(c,'Example','https://example.test');ts=now()
            c.execute('INSERT INTO runs VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)',('r',op,'rules-1','manual','operator',None,'completed','complete',ts,ts,ts,js({'locations':1,'matched':1}),js([])))
            candidate=draft(c,'rules-1',{'threshold':.78},'private-reviewer-rationale')
            evaluate(c,candidate['id'])
            def handle(req):
                data=json.loads(json.loads(req.content)['contents'][0]['parts'][0]['text'].split('\n',1)[1])
                self.assertIn('learning_metrics',data)
                self.assertNotIn('private-reviewer-rationale',str(data))
                self.assertNotIn(candidate['id'],str(data))
                self.assertNotIn('config',str(data))
                return httpx.Response(200,json={'candidates':[{'content':{'parts':[{'text':json.dumps({'findings':[{'kind':'pattern','message':'Synthetic evidence only','evidence_ids':['learning_metrics'],'uncertain':True}],'recommendation':None})}]}}]})
            self.assertEqual(analyze(c,s,run_id='r',transport=httpx.MockTransport(handle))['status'],'ready')
            self.assertEqual(c.execute("SELECT id FROM rule_versions WHERE status='active'").fetchone()[0],'rules-1')
            c.close()
