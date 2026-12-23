# Exercise the real HTTP write adapter against a fake HTTP server. All requests are intercepted on a reserved test host.

"""HTTP-level write-back checks using invented records and an in-memory transport.
No external URL is contacted, even when the explicit write flag is enabled here.
"""
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import httpx
from fastapi.testclient import TestClient

from backend.clipboard_reconcile.api import create_app
from backend.clipboard_reconcile.crm_reader import ASSESSMENT_MAPPING, parse_account
from backend.clipboard_reconcile.execution import ExecutionError, RemoteWriter
from backend.clipboard_reconcile.reconciliation import run_reconciliation
from backend.clipboard_reconcile.scraper import Location, SourceCensus
from backend.clipboard_reconcile.settings import Settings


def raw(id, name, **fields):
    return {'account_id': id, 'name': name, **fields}


# Support realistic pagination, PATCH and multiple POST acknowledgement shapes without any real network calls.
class MockCRM:
    def __init__(self, records, create_response='id', patch_response='empty'):
        self.records = {r['account_id']: dict(r) for r in records}
        self.create_response = create_response
        self.patch_response = patch_response
        self.writes = []

    def handle(self, request):
        assert request.url.host == 'example.test'
        assert request.headers['Authorization'] == 'Bearer invented-token'
        path = request.url.path
        assert path.startswith('/api/v1/accounts')
        if request.method == 'GET':
            if path.endswith('/accounts'):
                p = int(request.url.params['page'])
                size = int(request.url.params['page_size'])
                rows = list(self.records.values())
                return httpx.Response(200, json={'data': rows[(p-1)*size:p*size], 'page': p, 'page_size': size, 'total':len(rows)})
            return httpx.Response(200, json=self.records[path.rsplit('/',1)[-1]])
        fields = json.loads(request.content)
        self.writes.append((request.method, path, fields))
        if request.method == 'POST':
            key = 'created-' + str(len(self.writes))
            self.records[key] = raw(key, **fields, lifetime_revenue=0, outstanding_ar=0)
            if self.create_response == 'timeout':
                raise httpx.ReadTimeout('invented timeout')
            if self.create_response == 'ambiguous':
                self.records['other-new'] = {**self.records[key], 'account_id':'other-new'}
            if self.create_response == 'id':
                return httpx.Response(201, json={'account_id':key})
            if self.create_response == 'envelope':
                return httpx.Response(201, json={'data':{'account_id':key}})
            if self.create_response == 'existing':
                return httpx.Response(201, json={'account_id':'parent'})
            return httpx.Response(201, json={'created':True})
        assert request.method == 'PATCH'
        key=path.rsplit('/',1)[-1]
        self.records[key].update(fields)
        if self.patch_response == 'wrong':
            return httpx.Response(200,json={'account_id':'parent'})
        if self.patch_response == 'envelope':
            return httpx.Response(200,json={'data':self.records[key]})
        return httpx.Response(200,json={'updated':True})


class RemoteWriterTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.config=Settings(Path(self.tmp.name)/'db.sqlite3','https://example.test/api/v1','invented-token')
        self.parent=raw('parent','Example Parent')
        self.old=raw('old','Older Name',parent_id='previous',billing_street='12 Oak St',billing_city='Example',billing_state='OH',billing_zip='12345',care_type='Assisted Living',status='Active',lifetime_revenue=100,outstanding_ar=10,phone='unchanged',created_by_candidate=False)
        self.anchor=raw('anchor','Anchor',parent_id='parent',status='Inactive')
        self.records=[self.parent,raw('previous','Previous Parent'),self.old,self.anchor]
        self.env=patch.dict('os.environ',{'OPERATOR_NAME':'Example Parent','OPERATOR_SOURCE_URL':'https://example.test','CRM_WRITES_ENABLED':'true'})
        self.env.start();self.addCleanup(self.env.stop)
        self.create_fields={'name':'New Name','parent_id':'parent','address':'12 Oak St','city':'Example','state':'OH','postal_code':'12345','care_offerings':['Assisted Living'],'status':'Active'}

    def writer(self,crm):
        w=RemoteWriter(self.config,transport=httpx.MockTransport(crm.handle))
        self.addCleanup(w.close)
        return w

    # The adapter must translate internal field names and verify a newly created identity even with an empty acknowledgement.
    def test_create_translates_fields_and_accepts_id_or_acknowledgement(self):
        for shape in ('id','envelope','ack'):
            with self.subTest(shape=shape):
                crm=MockCRM(self.records,create_response=shape)
                a=self.writer(crm).create(self.create_fields)
                self.assertEqual(a.parent_id,'parent')
                self.assertEqual(a.postal_code,'12345')
                self.assertEqual(len(crm.writes),1)
                method,path,payload=crm.writes[0]
                self.assertEqual((method,path),('POST','/api/v1/accounts'))
                self.assertEqual(payload,{'name':'New Name','parent_id':'parent','billing_street':'12 Oak St','billing_city':'Example','billing_state':'OH','billing_zip':'12345','care_type':'Assisted Living','status':'Active'})

    # Treat ambiguous or timed-out creation as uncertain, not permission to send a second POST.
    def test_uncertain_create_does_not_retry_or_use_existing_id(self):
        for shape in ('timeout','ambiguous','existing'):
            with self.subTest(shape=shape):
                crm=MockCRM(self.records,create_response=shape)
                with self.assertRaises(ExecutionError):
                    self.writer(crm).create(self.create_fields)
                self.assertEqual(len(crm.writes),1)

    def test_patch_acknowledgement_and_wrong_identity(self):
        for shape in ('empty','envelope'):
            crm=MockCRM(self.records,patch_response=shape)
            a=self.writer(crm).patch('old',{'successor_id':'new'})
            self.assertEqual(a.successor_id,'new')
            self.assertEqual(crm.writes[0][2],{'chow_current_account':'new'})
            self.assertEqual(a.parent_id,'previous')
        crm=MockCRM(self.records,patch_response='wrong')
        with self.assertRaises(ExecutionError):
            self.writer(crm).patch('old',{'successor_id':'new'})
        self.assertEqual(len(crm.writes),1)

    def test_writes_are_enabled_by_default(self):
        crm=MockCRM(self.records)
        with patch.dict('os.environ'):
            os.environ.pop('CRM_WRITES_ENABLED',None)
            self.writer(crm).patch('old',{'status':'Active'})
        self.assertEqual(len(crm.writes),1)

    # Prove that writing is disabled by default and the payload allowlist blocks unknown fields before HTTP.
    def test_disabled_and_disallowed_fields_never_send(self):
        crm=MockCRM(self.records)
        with patch.dict('os.environ',{'CRM_WRITES_ENABLED':'false'}):
            with self.assertRaises(ExecutionError):
                self.writer(crm)
        with self.assertRaises(ExecutionError):
            self.writer(crm).patch('old',{'lifetime_revenue':0})
        self.assertEqual(crm.writes,[])

    # Start with a genuine local proposal, approve through FastAPI, verify the protected CHOW sequence, then rerun safely.
    def test_api_approval_executes_real_adapter_on_mock_http_and_reruns(self):
        location=Location('https://example.test/communities/a','New Name','12 Oak St','Example','OH','12345',('Assisted Living',))
        crm=MockCRM(self.records,create_response='ack')
        def accounts():
            return [parse_account(r,ASSESSMENT_MAPPING) for r in crm.records.values()]
        def run():
            return run_reconciliation(self.config,source_loader=lambda _:SourceCensus((location,),2,1,()),account_loader=accounts)
        run()
        with patch('backend.clipboard_reconcile.api.RemoteWriter',side_effect=lambda s:RemoteWriter(s,transport=httpx.MockTransport(crm.handle))):
            with TestClient(create_app(self.config)) as client:
                queue=client.get('/api/v1/proposals').json()['data']
                self.assertEqual(len(queue),1)
                self.assertEqual(queue[0]['classification'],'protected_transition')
                self.assertEqual(crm.writes,[])
                with patch.dict('os.environ',{'CRM_WRITES_ENABLED':'false'}):
                    r=client.post('/api/v1/decisions',json={'revision_id':queue[0]['revision_id'],'decision':'approve'})
                    self.assertEqual(r.status_code,409)
                self.assertEqual(crm.writes,[])
                r=client.post('/api/v1/decisions',json={'revision_id':queue[0]['revision_id'],'decision':'approve'})
                self.assertEqual(r.status_code,201,r.text)
                d=r.json()
                self.assertEqual(d['execution_state'],'applied')
                self.assertEqual([w[0] for w in crm.writes],['POST','PATCH'])
                successor=crm.records['old']['chow_current_account']
                self.assertEqual(crm.records['old'],{**self.old,'chow_current_account':successor})
                self.assertEqual(crm.records[successor]['parent_id'],'parent')
                execution=client.get('/api/v1/executions/'+d['id']).json()
                self.assertEqual([s['status'] for s in execution['steps']],['verified','verified'])
                run()
                self.assertFalse(any(p['decision_state']=='pending' for p in client.get('/api/v1/proposals').json()['data']))
                self.assertEqual(len(crm.writes),2)
