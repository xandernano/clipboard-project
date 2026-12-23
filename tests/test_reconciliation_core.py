# Unit tests for discovery, matching and pure business rules. Plans are inspected without executing them.

import unittest
from decimal import Decimal
import httpx
from backend.clipboard_reconcile.scraper import scrape,Location
from backend.clipboard_reconcile.crm_reader import parse_account,AccountMapping
from backend.clipboard_reconcile.matching import resolve
from backend.clipboard_reconcile.policy import facility_plan,duplicate_plan,absence_plan


def account(id='a', **kw):
    d=dict(id=id,name='Example Manor',address='12 Oak St',city='Example',state='OH',postal_code='12345',
           parent_id='p',status='Active',lifetime_revenue=0,outstanding_ar=0,care_offerings=['Assisted Living'])
    d.update(kw)
    return parse_account(d,AccountMapping())


def detail(name,street):
    return f'<h1>{name}</h1><dl><dt>Address</dt><dd>{street}<br>Example, OH 12345</dd><dt>Care Offerings</dt><dd><span>Assisted Living</span><span>Memory Support</span></dd></dl>'


class CoreTests(unittest.TestCase):
    location=Location('https://example.test/communities/a','Example Manor','12 Oak Street','Example','OH','12345',('Assisted Living',))
    def source(self,broken=False):
        def handler(req):
            p=req.url.path
            if p=='/': html='<p>serve 2 communities</p><a href="/communities/b">New</a>'
            elif p=='/communities': html='<p>Page 1 of 1 · 1 communities listed</p><a href="/communities/a">A</a>'
            elif p=='/communities/a': html=detail('A','12 Oak St')
            elif p=='/communities/b' and not broken: html=detail('B','13 Oak St')
            else: return httpx.Response(404)
            return httpx.Response(200,text=html)
        return scrape('https://example.test',transport=httpx.MockTransport(handler))
    # A community can be discoverable from the homepage but omitted from the directory listing.
    def test_scrape_homepage_and_listing(self):
        c=self.source()
        self.assertTrue(c.complete)
        self.assertEqual(len(c.locations),2)
        self.assertEqual(c.locations[0].care_offerings,('Assisted Living','Memory Support'))
    def test_source_partial(self):
        self.assertFalse(self.source(True).complete)
        self.assertIsNone(absence_plan(account(),False))
    # The address can establish continuity after a facility changes its public name.
    def test_rebrand_by_address(self):
        hit,_,_,outcome=resolve(self.location,[account(name='Old Name')])
        self.assertEqual(outcome,'matched')
        self.assertEqual(hit.account.id,'a')
        self.assertEqual(facility_plan(self.location,hit.account,'p').classification,'correction')
    # Positive revenue AND positive receivables must produce a create plus successor-link plan, not a reparent.
    def test_protected(self):
        a=account(parent_id='old',lifetime_revenue=100,outstanding_ar=10)
        p=facility_plan(self.location,a,'p')
        self.assertEqual(p.classification,'protected_transition')
        self.assertEqual(p.operations[1]['fields'],{'successor_id':'$created_account_id'})
        self.assertEqual(p.operations[0]['fields']['parent_id'],'p')
    # A known zero outstanding balance allows a normal parent correction despite past revenue.
    def test_zero_ar_direct(self):
        a=account(parent_id='old',lifetime_revenue=100,outstanding_ar=0)
        self.assertEqual(facility_plan(self.location,a,'p').classification,'reparent')
    # Unknown required billing evidence must not be treated as a safe zero.
    def test_unknown_billing_blocked(self):
        a=account(parent_id='old',lifetime_revenue=None,outstanding_ar=10)
        self.assertEqual(facility_plan(self.location,a,'p').eligibility,'blocked')
    def test_duplicate_preserves_history(self):
        a,b=account('a',lifetime_revenue=100),account('b')
        hit,dups,_,_=resolve(self.location,[b,a])
        self.assertEqual(hit.account.id,'a')
        self.assertEqual(dups[0].account.id,'b')
        self.assertEqual(duplicate_plan(b,a).operations[0]['fields']['duplicate_id'],'a')
    def test_historical_not_current(self):
        hit,dups,_,_=resolve(self.location,[account('old',successor_id='new'),account('new')])
        self.assertEqual(hit.account.id,'new')
        self.assertFalse(dups)
    def test_wrong_state_never_confident(self):
        hit,_,_,_=resolve(self.location,[account(state='MI')])
        self.assertIsNone(hit)
    # A complete source census can support Needs Review, but not assume closure.
    def test_absence_conservative(self):
        self.assertEqual(absence_plan(account(),True).operations[0]['fields']['status'],'Needs Review')
    def test_exact_unchanged(self):
        self.assertIsNone(facility_plan(self.location,account(address=self.location.address),'p'))
        plan=facility_plan(self.location,account(),'p')
        self.assertEqual(plan.operations[0]['fields'],{'address':self.location.address})

if __name__=='__main__': unittest.main()
