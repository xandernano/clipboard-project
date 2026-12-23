"""Pure policy: proposes operations; does not perform any CRM write."""
from dataclasses import dataclass
from .matching import norm, street, zip5


@dataclass(frozen=True)
# A plan describes what a reviewer may authorize. An empty operation list means there is nothing safe to execute yet.
class Plan:
    classification: str
    eligibility: str
    account_id: str | None
    operations: tuple[dict,...]
    reason: str


# Translate the website vocabulary to the CRM vocabulary when deciding whether a care difference is material.
def crm_care(value):
    return {'memory support':'Memory Care','short term rehabilitation nursing':'Skilled Nursing','short term rehabilitation':'Skilled Nursing'}.get(norm(value),value)


def _shown(value):
    return ' '.join(str(value or '').split())


# Only supported fields are placed in the create payload. This CRM offers one care type, so use the first offering.
def new_values(location,parent_id):
    return dict(name=location.name,address=location.address,city=location.city,state=location.state,
                postal_code=location.postal_code,care_offerings=[_shown(x) for x in location.care_offerings[:1] if _shown(x)],parent_id=parent_id,status='Active')


def _material_difference(field, old, desired, location):
    if field=='care_offerings':
        return not (bool(old) and {norm(x) for x in old}.issubset({norm(crm_care(x)) for x in location.care_offerings}))
    if field=='address':
        return street(old)!=street(desired)
    if field=='postal_code':
        return zip5(old)!=zip5(desired)
    if field in ('name','city','state','status'):
        return norm(old)!=norm(desired)
    return old!=desired


def _visible_difference(field, old, desired):
    if field=='care_offerings':
        return bool(desired) and [_shown(x) for x in (old or ())]!=[_shown(x) for x in desired]
    if field=='status':
        return norm(old)!=norm(desired)
    if field=='parent_id':
        return old!=desired
    return _shown(old)!=_shown(desired)


def protected(account):
    # Known zero on either factor proves direct move is allowed; an unknown otherwise blocks it.
    r,a=account.lifetime_revenue,account.outstanding_ar
    if r==0 or a==0: return False
    if r is None or a is None: return None
    return r>0 and a>0


def facility_plan(location,account,parent_id,outcome='matched'):
    # Policy does not invent an account identity if matching is uncertain. The reviewer must resolve it first.
    if outcome=='ambiguous':
            return Plan('ambiguous','review_required',None,(),'More than one CRM account could be this facility, so someone needs to choose the right one.')
    desired=new_values(location,parent_id)
    if account is None:
            return Plan('create','eligible',None,({'kind':'create','fields':desired},),'This facility is on the website, but it does not have a CRM account yet.')
    # Check the CHOW billing rule before assembling any ordinary field or parent correction.
    if account.parent_id!=parent_id:
        gate=protected(account)
        if gate is None:
            return Plan('reparent','blocked',account.id,(),'We cannot tell whether this account has billing history, so its parent will not be changed yet.')
        # CHOW: retain the old parent and billing record; create the current facility and link it once its new ID is known.
        if gate:
            return Plan('protected_transition','eligible',account.id,(
                {'kind':'create','fields':desired},
                {'kind':'patch','account_id':account.id,'fields':{'successor_id':'$created_account_id'}}),
                'This account has billing history and unpaid bills, so it stays with its current parent. A new account will be opened under the correct parent.')
    # Decide whether this account needs a correction using meaningful differences.
    # Once a correction is needed, include every visibly different field in that same update.
    material=any(_material_difference(k, getattr(account,k,None), v, location) for k,v in desired.items())
    if not material: return None
    changes={}
    for k,v in desired.items():
        if _visible_difference(k, getattr(account,k,None), v):
            changes[k]=v
    if not changes: return None
    return Plan('reparent' if 'parent_id' in changes else 'correction','eligible',account.id,
        ({'kind':'patch','account_id':account.id,'fields':changes},),'This facility is listed by this operator, but the CRM account belongs to a different parent company.' if 'parent_id' in changes else 'This is the right facility, but some of its CRM details are out of date.')


def duplicate_plan(loser,survivor):
    if loser.id==survivor.id: raise ValueError('Duplicate cannot link to itself.')
    # Do not retire an account with protected or uncertain billing history. Existing links also require investigation.
    if loser.successor_id or loser.duplicate_id or protected(loser) is not False:
        return Plan('duplicate','review_required',loser.id,(),'This may be a duplicate, but billing history or an existing link means it needs a closer look before anything changes.')
    return Plan('duplicate','eligible',loser.id,({'kind':'patch','account_id':loser.id,'fields':
        {'status':'Inactive','duplicate_id':survivor.id,'note':(loser.note+'\n' if loser.note else '')+'Duplicate facility account. Kept for the audit trail.'}},),'Two CRM accounts describe the same facility. Keep one and mark the extra copy inactive.')


# Website absence is evidence for further review, not proof of closure or a transfer to an unknown parent.
ABSENCE_NOTE='Not observed on complete operator website census; ownership or closure not independently confirmed.'
ABSENCE_NOTE_PLAIN='Not observed on the operator website. We have not confirmed whether it closed or changed owners.'

def absence_plan(account,complete):
    if not complete or account.successor_id or account.duplicate_id or (account.status or '').casefold()=='inactive': return None
    if (account.status or '').casefold()=='needs review' and ({ABSENCE_NOTE, ABSENCE_NOTE_PLAIN} & set((account.note or '').splitlines())): return None
    note=account.note or ''
    if not ({ABSENCE_NOTE, ABSENCE_NOTE_PLAIN} & set(note.splitlines())): note=(note+'\n' if note else '')+ABSENCE_NOTE_PLAIN
    return Plan('absence','eligible',account.id,({'kind':'patch','account_id':account.id,'fields':
        {'status':'Needs Review','note':note}},),'This CRM account is no longer on the website. That alone does not mean the facility closed, so it will be marked for review.')
