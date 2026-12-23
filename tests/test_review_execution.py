import tempfile, unittest
from pathlib import Path
from unittest.mock import patch
from dataclasses import replace
from backend.clipboard_reconcile.settings import Settings
from backend.clipboard_reconcile.database import connect_database
from backend.clipboard_reconcile.scraper import Location,SourceCensus
from backend.clipboard_reconcile.crm_reader import parse_account,AccountMapping
from backend.clipboard_reconcile.reconciliation import run_reconciliation
from backend.clipboard_reconcile.queries import list_proposals
from backend.clipboard_reconcile.review import decide,ReviewError,revise
from backend.clipboard_reconcile.execution import execute,ExecutionError


def acct(id,name,**kw):return parse_account({'id':id,'name':name,**kw},AccountMapping())
class FakeWriter:
    def __init__(self,accounts,fail=False):self.records={a.id:a for a in accounts};self.calls=[];self.fail=fail
    def all_accounts(self):return list(self.records.values())
    def account(self,id):return self.records[id]
    def create(self,f):
        self.calls.append(('create',f))
        self.records['new']=acct('new',**f)
        return self.records['new']
    def patch(self,id,f):
        self.calls.append(('patch',id,f))
        if self.fail:raise RuntimeError('unknown outcome')
        self.records[id]=replace(self.records[id],**f)
        return self.records[id]

class ReviewTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
        self.env=patch.dict('os.environ',{'OPERATOR_NAME':'Example Parent','OPERATOR_SOURCE_URL':'https://example.test'});self.env.start();self.addCleanup(self.env.stop)
        self.s=Settings(Path(self.tmp.name)/'state.sqlite3')
        self.loc=Location('https://example.test/communities/a','New Name','12 Oak St','Example','OH','12345',('Assisted Living',))
        self.parent=acct('p','Example Parent');self.old=acct('old','Old Parent')
        self.account=acct('a','Old Name',parent_id='old',address='12 Oak St',city='Example',state='OH',postal_code='12345',care_offerings=['Assisted Living'],status='Active',lifetime_revenue=100,outstanding_ar=10)
        self.anchor=acct('anchor','Already inactive',parent_id='p',status='Inactive',lifetime_revenue=0,outstanding_ar=0)
        self.accounts=[self.parent,self.old,self.account,self.anchor]
        self.pipeline()
    def pipeline(self):
        return run_reconciliation(self.s,source_loader=lambda _:SourceCensus((self.loc,),2,1,()),account_loader=lambda:self.accounts)
    def test_reject_stays_decided(self):
        c=connect_database(self.s);rid=list_proposals(c)[0]['revision_id'];decide(c,rid,'reject','Not enough evidence');self.pipeline()
        self.assertEqual(list_proposals(c)[0]['decision_state'],'rejected')
        self.assertEqual(c.execute('select count(*) from proposal_revisions').fetchone()[0],1);c.close()
    def test_protected_split_fake_writer(self):
        c=connect_database(self.s);rid=list_proposals(c)[0]['revision_id']
        with self.assertRaises(ReviewError):decide(c,rid,'approve')
        d=decide(c,rid,'approve',write_available=True);w=FakeWriter(self.accounts)
        self.assertEqual(execute(c,d['id'],w),'applied')
        self.assertEqual(w.records['a'].parent_id,'old')
        self.assertEqual(w.records['a'].outstanding_ar,10)
        self.assertEqual(w.records['a'].successor_id,'new')
        self.assertEqual(w.records['new'].parent_id,'p')
        self.assertEqual(len(w.calls),2)
        with self.assertRaises(ExecutionError):execute(c,d['id'],w)
        c.close()
    def test_review_edit_requires_fresh_revision_and_survives_repeat(self):
        c=connect_database(self.s);original=list_proposals(c)[0]
        updated=revise(c,original['id'],original['revision_id'],None,[{'field':'name','value':'Reviewed Name'}],'Reviewed public name',[])
        self.assertNotEqual(updated['revision_id'],original['revision_id'])
        self.assertEqual(updated['revision_number'],2)
        with self.assertRaises(ReviewError):decide(c,original['revision_id'],'reject')
        self.pipeline()
        self.assertEqual(list_proposals(c)[0]['revision_id'],updated['revision_id'])
        c.close()
    def test_stale_blocks_before_write(self):
        c=connect_database(self.s);rid=list_proposals(c)[0]['revision_id'];d=decide(c,rid,'approve',write_available=True)
        w=FakeWriter([replace(a,outstanding_ar=0) if a.id=='a' else a for a in self.accounts])
        self.assertEqual(execute(c,d['id'],w),'blocked');self.assertEqual(w.calls,[]);c.close()
    def test_partial_holds_lock(self):
        c=connect_database(self.s);rid=list_proposals(c)[0]['revision_id'];d=decide(c,rid,'approve',write_available=True);w=FakeWriter(self.accounts,True)
        self.assertEqual(execute(c,d['id'],w),'recovery_needed')
        self.assertEqual(c.execute('select count(*) from execution_locks').fetchone()[0],2)
        self.assertEqual(c.execute("select count(*) from execution_steps where status='verified'").fetchone()[0],1);c.close()
