# Test review authorization and write orchestration using an in-memory CRM stand-in.

import tempfile, unittest
from pathlib import Path
from unittest.mock import patch
from dataclasses import replace
from backend.clipboard_reconcile.settings import Settings
from backend.clipboard_reconcile.database import connect_database
from backend.clipboard_reconcile.scraper import Location,SourceCensus
from backend.clipboard_reconcile.crm_reader import parse_account,AccountMapping
from backend.clipboard_reconcile.reconciliation import run_reconciliation
from backend.clipboard_reconcile.queries import list_proposals, timeline
from backend.clipboard_reconcile.review import decide,ReviewError,revise,revise_manual,revert_approval
from backend.clipboard_reconcile.execution import execute,ExecutionError


def acct(id,name,**kw):return parse_account({'id':id,'name':name,**kw},AccountMapping())
# Update a local dictionary and record attempted operations so the test can prove what was and was not sent.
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
    # A repeated observation should not bring a rejected revision back to the pending queue.
    def test_reject_stays_decided(self):
        c=connect_database(self.s);rid=list_proposals(c)[0]['revision_id'];decide(c,rid,'reject','Not enough evidence');self.pipeline()
        self.assertEqual(list_proposals(c)[0]['decision_state'],'rejected')
        self.assertEqual(c.execute('select count(*) from proposal_revisions').fetchone()[0],1);c.close()
    # Read back both accounts and verify that the old parent and billing history were preserved.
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
        history=timeline(c,list_proposals(c)[0]['facility_id'])
        self.assertIn('crm_snapshot',{e['kind'] for e in history})
        self.assertIn('execution',{e['kind'] for e in history})
        self.accounts=list(w.records.values());self.pipeline()
        self.assertFalse(any(p['decision_state']=='pending' for p in list_proposals(c)))
        with self.assertRaises(ExecutionError):execute(c,d['id'],w)
        c.close()
    # Manual editing does not inherit approval from a prior revision.
    def test_review_edit_requires_fresh_revision_and_survives_repeat(self):
        c=connect_database(self.s);original=list_proposals(c)[0]
        updated=revise(c,original['id'],original['revision_id'],None,[{'field':'name','value':'Reviewed Name'}],'Reviewed public name',[])
        self.assertNotEqual(updated['revision_id'],original['revision_id'])
        self.assertEqual(updated['revision_number'],2)
        with self.assertRaises(ReviewError):decide(c,original['revision_id'],'reject')
        self.pipeline()
        self.assertEqual(list_proposals(c)[0]['revision_id'],updated['revision_id'])
        c.close()
    def test_manual_fields_are_saved_exactly(self):
        from backend.clipboard_reconcile.queries import get_proposal
        c=connect_database(self.s);original=list_proposals(c)[0]
        detail=get_proposal(c,original['id'],original['revision_id'])
        draft=detail['manual_edit']
        self.assertEqual(draft['action'],'transition')
        fields=dict(draft['fields']);fields['name']='Typed by reviewer';fields['note']='Checked by hand'
        updated=revise_manual(c,original['id'],original['revision_id'],{'action':'transition','account_id':draft['account_id'],'fields':fields},'')
        self.assertEqual(updated['classification'],'protected_transition')
        self.assertEqual(updated['eligibility'],'eligible')
        created={x['field']:x['after'] for x in updated['operations'][0]['changes']}
        self.assertEqual(created['name'],'Typed by reviewer')
        self.assertEqual(created['note'],'Checked by hand')
        self.assertEqual(updated['operations'][1]['changes'][0]['after'],'$created_account_id')
        d=decide(c,updated['revision_id'],'approve',write_available=True);w=FakeWriter(self.accounts)
        self.assertEqual(execute(c,d['id'],w),'applied')
        self.assertEqual(w.records['new'].name,'Typed by reviewer')
        self.assertEqual(w.records['a'].parent_id,'old')
        c.close()
    def test_manual_update_cannot_reparent_protected_account(self):
        from backend.clipboard_reconcile.queries import get_proposal
        c=connect_database(self.s);original=list_proposals(c)[0]
        draft=get_proposal(c,original['id'],original['revision_id'])['manual_edit']
        fields=dict(draft['fields']);fields['parent_id']='p'
        with self.assertRaises(ReviewError):revise_manual(c,original['id'],original['revision_id'],{'action':'update','account_id':'a','fields':fields},'Move it')
        c.close()
    def test_revert_restores_crm_and_reopens_proposal(self):
        c=connect_database(self.s);original=list_proposals(c)[0]
        d=decide(c,original['revision_id'],'approve',write_available=True);w=FakeWriter(self.accounts)
        self.assertEqual(execute(c,d['id'],w),'applied')
        reopened=revert_approval(c,original['id'],original['revision_id'],w,'Undo')
        self.assertEqual(reopened['decision_state'],'pending')
        self.assertEqual(w.records['a'].successor_id,None)
        self.assertEqual(w.records['new'].status,'Inactive')
        listed=[p for p in list_proposals(c) if p['id']==original['id']]
        self.assertEqual(len(listed),1)
        self.assertEqual(listed[0]['revision_id'],reopened['revision_id'])
        self.assertEqual(listed[0]['decision_state'],'pending')
        self.assertEqual(reopened['previous_approvals'][0]['decision_id'],d['id'])
        c.close()
    def test_revert_cancels_rejection_and_reopens_proposal(self):
        c=connect_database(self.s);original=list_proposals(c)[0]
        d=decide(c,original['revision_id'],'reject','Not now')
        reopened=revert_approval(c,original['id'],original['revision_id'],None,'Try again')
        self.assertEqual(reopened['decision_state'],'pending')
        self.assertNotEqual(reopened['revision_id'],original['revision_id'])
        listed=[p for p in list_proposals(c) if p['id']==original['id']]
        self.assertEqual(listed[0]['revision_id'],reopened['revision_id'])
        self.assertEqual(listed[0]['decision_state'],'pending')
        self.assertEqual(reopened['previous_approvals'][0]['decision_id'],d['id'])
        self.assertEqual(reopened['previous_approvals'][0]['decision'],'reject')
        c.close()
    # Change billing state after proposal generation and confirm that the mutation is never attempted.
    def test_stale_blocks_before_write(self):
        c=connect_database(self.s);rid=list_proposals(c)[0]['revision_id'];d=decide(c,rid,'approve',write_available=True)
        w=FakeWriter([replace(a,outstanding_ar=0) if a.id=='a' else a for a in self.accounts])
        self.assertEqual(execute(c,d['id'],w),'blocked');self.assertEqual(w.calls,[]);c.close()
    # An unknown write outcome keeps its lock so another operation cannot blindly replay it.
    def test_partial_holds_lock(self):
        c=connect_database(self.s);rid=list_proposals(c)[0]['revision_id'];d=decide(c,rid,'approve',write_available=True);w=FakeWriter(self.accounts,True)
        self.assertEqual(execute(c,d['id'],w),'recovery_needed')
        self.assertEqual(c.execute('select count(*) from execution_locks').fetchone()[0],2)
        self.assertEqual(c.execute("select count(*) from execution_steps where status='verified'").fetchone()[0],1);c.close()

    def test_approved_absence_remains_decided_after_readback(self):
        absent=acct('absent','Unlisted Site',parent_id='p',address='99 Other Rd',city='Faraway',state='OH',postal_code='99999',status='Active',lifetime_revenue=0,outstanding_ar=0,note='Existing note')
        self.accounts.append(absent);self.pipeline()
        c=connect_database(self.s)
        p=next(p for p in list_proposals(c) if p['classification']=='absence')
        d=decide(c,p['revision_id'],'approve',write_available=True);w=FakeWriter(self.accounts)
        self.assertEqual(execute(c,d['id'],w),'applied')
        self.accounts=list(w.records.values());self.pipeline()
        self.assertFalse(any(p['classification']=='absence' and p['decision_state']=='pending' for p in list_proposals(c)))
        self.assertEqual(w.records['absent'].note.count('Not observed'),1)
        c.close()

    # A selected-facility run cannot determine that other facilities are gone.
    def test_targeted_run_does_not_create_global_absence(self):
        self.accounts.append(acct('absent','Unlisted Site',parent_id='p',address='99 Other Rd',city='Faraway',state='OH',postal_code='99999',status='Active',lifetime_revenue=0,outstanding_ar=0))
        c=connect_database(self.s);p=list_proposals(c)[0];op=p['operator_id']
        rid=run_reconciliation(self.s,operator_id=op,facility_id=p['facility_id'],source_loader=lambda _:SourceCensus((self.loc,),2,1,()),account_loader=lambda:self.accounts)
        row=c.execute('SELECT scope_kind,coverage_state FROM runs WHERE id=?',(rid,)).fetchone()
        self.assertEqual(tuple(row),('facility','complete'))
        self.assertFalse(any(x['classification']=='absence' for x in list_proposals(c)))
        c.close()
