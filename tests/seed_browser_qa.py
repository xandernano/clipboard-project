# Create a disposable, invented dataset for browser tests against the real local API.
# Run this only with a temporary database path; it is not a CRM import or production seed.

"""Generate synthetic records into the CI temporary database; never access network."""
import os
from backend.clipboard_reconcile.settings import Settings
from backend.clipboard_reconcile.scraper import Location,SourceCensus
from backend.clipboard_reconcile.crm_reader import parse_account,AccountMapping
from backend.clipboard_reconcile.reconciliation import run_reconciliation
os.environ.update(OPERATOR_NAME='QA Parent',OPERATOR_SOURCE_URL='https://example.test')
def account(**raw):return parse_account(raw,AccountMapping())
# Use a renamed facility under the same address so the UI receives a real reconciliation proposal from the pipeline.
location=Location('https://example.test/communities/qa','QA Community','12 Oak St','Example','OH','12345',('Assisted Living',))
accounts=[account(id='parent',name='QA Parent'),account(id='facility',name='Former QA Community',parent_id='parent',address='12 Oak Street',city='Example',state='OH',postal_code='12345',care_offerings=['Assisted Living'],lifetime_revenue=0,outstanding_ar=0,status='Active')]
run_reconciliation(Settings.from_env(),source_loader=lambda _:SourceCensus((location,),2,1,()),account_loader=lambda:accounts)
