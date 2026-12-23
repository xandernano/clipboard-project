# Validate actual local API responses against the curated JSON contract, with upstream writes disabled.

import json,tempfile,unittest
from pathlib import Path
from unittest.mock import patch
from fastapi.testclient import TestClient
from jsonschema import Draft202012Validator
from backend.clipboard_reconcile.api import create_app
from backend.clipboard_reconcile.settings import Settings
from backend.clipboard_reconcile.reconciliation import run_reconciliation
from backend.clipboard_reconcile.scraper import Location,SourceCensus
from backend.clipboard_reconcile.crm_reader import AccountMapping,parse_account


class WireContractTests(unittest.TestCase):
    def test_local_api_contract_and_write_disabled(self):
        with tempfile.TemporaryDirectory() as tmp,patch.dict('os.environ',{'OPERATOR_NAME':'Example Parent','OPERATOR_SOURCE_URL':'https://example.test','CRM_WRITES_ENABLED':'false'}):
            settings=Settings(Path(tmp)/'db.sqlite3')
            loc=Location('https://example.test/communities/a','Example New','1 Oak St','Example','OH','12345',('Assisted Living',))
            parent=parse_account({'id':'p','name':'Example Parent'},AccountMapping())
            account=parse_account({'id':'a','name':'Example Old','parent_id':'p','address':'1 Oak St','city':'Example','state':'OH','postal_code':'12345','status':'Active','care_offerings':['Assisted Living'],'lifetime_revenue':0,'outstanding_ar':0},AccountMapping())
            run_reconciliation(settings,source_loader=lambda _:SourceCensus((loc,),2,1,()),account_loader=lambda:[parent,account])
            schema=json.loads((Path(__file__).parents[1]/'contracts/openapi.json').read_text())
            with TestClient(create_app(settings)) as client:
                def check(path,title):
                    response=client.get('/api/v1'+path);self.assertEqual(response.status_code,200,path)
                    val=response.json();Draft202012Validator({'$ref':'#/components/schemas/'+title,'components':schema['components']}).validate(val);return val
                check('/operators','OperatorPage');check('/runs','RunPage')
                f=check('/facilities','FacilityPage')['data'][0]
                check('/facilities/'+f['id'],'FacilityDetail');check('/facilities/'+f['id']+'/timeline','TimelineEventPage')
                p=check('/proposals','ProposalPage')['data'][0]
                check('/proposals/'+p['id'],'ProposalDetail');check('/audit','AuditEventPage');check('/analytics','Analytics');check('/rules','RuleVersionPage')
                rejected=client.post('/api/v1/decisions',json={'revision_id':p['revision_id'],'decision':'approve'})
                self.assertEqual(rejected.status_code,409)
                Draft202012Validator({'$ref':'#/components/schemas/Error','components':schema['components']}).validate(rejected.json())
                self.assertEqual(check('/proposals/'+p['id'],'ProposalDetail')['decision_state'],'pending')
                bulk=client.post('/api/v1/decisions/bulk-approve',json={'revision_ids':[p['revision_id'],'not-found']}).json()
                self.assertEqual(len(bulk['results']),2)
                self.assertTrue(all(x['decision'] is None for x in bulk['results']))
                self.assertEqual(client.post('/api/v1/operators',json={'name':'Other','adapter_key':'community_directory','config':{'source_url':'https://example.test','secret':'invalid'},'enabled':True}).status_code,422)
                o=client.get('/api/v1/operators').json()['data'][0]
                self.assertEqual(client.patch('/api/v1/operators/'+o['id'],json={'expected_version':-1,'config':{'source_url':'https://example.test'}}).status_code,409)
                self.assertEqual(client.post('/api/v1/ai/analyses',json={'revision_id':p['revision_id']}).json()['status'],'unavailable')
                self.assertEqual(client.post('/api/v1/proposals/'+p['id']+'/revisions',json={'expected_revision_id':p['revision_id'],'field_edits':[{'field':'lifetime_revenue','value':0}],'rationale':'invalid','evidence_ids':[]}).status_code,409)
                self.assertEqual(client.post('/api/v1/decisions',json={'revision_id':p['revision_id'],'decision':'reject'}).status_code,201)
                self.assertEqual(check('/proposals/'+p['id'],'ProposalDetail')['decision_state'],'rejected')

