"""Deterministic facility resolution, independent of ownership and billing."""
from dataclasses import dataclass
from difflib import SequenceMatcher
import re
import math
import unicodedata
from .scraper import Location
from .crm_reader import AccountObservation


# Comparison uses normalized text; the original source spelling remains available for review and writes.
def norm(value):
    value=unicodedata.normalize('NFKD',value or '').casefold()
    return ' '.join(re.findall(r'[a-z0-9]+',value))


# Add street abbreviation equivalences here. Never normalize away a meaningful house number.
def street(value):
    aliases={'street':'st','road':'rd','avenue':'ave','drive':'dr','boulevard':'blvd','lane':'ln','court':'ct','north':'n','south':'s','east':'e','west':'w','highway':'hwy','parkway':'pkwy','northwest':'nw','northeast':'ne','southwest':'sw','southeast':'se','pk':'pike'}
    return ' '.join(aliases.get(x,x) for x in norm(value).split())


def zip5(value):
    return (value or '').strip()[:5]


@dataclass(frozen=True)
# These are the initial defaults. The Rules workspace can evaluate and promote a different saved version.
class MatchRules:
    threshold: float = .79
    margin: float = .10
    name_threshold: float = .90
    street_weight: float = .45
    name_weight: float = .20
    city_weight: float = .13
    state_weight: float = .10
    postal_weight: float = .12
    # Validate before a rule enters the pipeline. Weights sum to one so scores remain comparable.
    def __post_init__(self):
        values=(self.threshold,self.margin,self.name_threshold,self.street_weight,self.name_weight,self.city_weight,self.state_weight,self.postal_weight)
        if any(isinstance(x,bool) or not isinstance(x,(int,float)) or not math.isfinite(x) for x in values):
            raise ValueError('Matching settings must be finite numeric values.')
        if not (0.5<=self.threshold<=1 and 0<=self.margin<=.5 and .5<=self.name_threshold<=1):
            raise ValueError('Invalid matching thresholds.')
        weights=values[3:]
        if any(x<0 or x>1 for x in weights) or not math.isclose(sum(weights),1.0,abs_tol=1e-8):
            raise ValueError('Matching weights must be between zero and one and sum to one.')


@dataclass(frozen=True)
class Candidate:
    account: AccountObservation
    score: float
    signals: dict
    conflicts: tuple[str,...]
    strong: bool


# Score evidence about physical identity, not ownership. A facility under a wrong parent still needs to be found.
def candidate(location, account, rules=MatchRules()):
    a,b=norm(location.name),norm(account.name)
    name=SequenceMatcher(None,a,b,autojunk=False).ratio()
    addr=bool(street(location.address) and street(location.address)==street(account.address))
    city=bool(norm(location.city) and norm(location.city)==norm(account.city))
    state=bool(location.state and location.state.upper()==(account.state or '').upper())
    postal=bool(zip5(location.postal_code) and zip5(location.postal_code)==zip5(account.postal_code))
    conflict=[]
    if account.state and not state: conflict.append('State differs')
    if account.city and not city: conflict.append('City differs')
    if account.address and not addr: conflict.append('Street differs')
    if account.postal_code and not postal: conflict.append('Postal code differs')
    # Exact location is strong even after rebranding. Similar names alone are weaker; corroborate with geography.
    physical=addr and city and state
    name_geo=name>=rules.name_threshold and city and state and (postal or a==b)
    score=round(rules.street_weight*addr+rules.name_weight*name+rules.city_weight*city+rules.state_weight*state+rules.postal_weight*postal,4)
    # These floors retain strong address or name-plus-geography signals even when other fields have drifted.
    if physical: score=max(score,.88)
    elif name_geo: score=max(score,.79)
    return Candidate(account,score,{'name_similarity':round(name,4),'street_exact':addr,'city_exact':city,'state_exact':state,'postal_exact':postal},tuple(conflict),physical or name_geo)


def rank(location, accounts, rules=MatchRules()):
    # Inactive duplicates and protected historical accounts remain in evidence but cannot be selected as current.
    return sorted((candidate(location,a,rules) for a in accounts if a.address or a.city),key=lambda c:(-c.score,c.account.id))


# Use a lower bar for investigation than automatic resolution. A possible existing account should prevent premature creation.
def plausible_candidate(location,c):
    generic={'living','senior','care','healthcare','of','at','the','nursing','rehabilitation','community','communities','manor','center','centre'}
    shared=(set(norm(location.name).split()) & set(norm(c.account.name).split()))-generic
    return c.signals['state_exact'] and (c.score>=.48 and (c.signals['city_exact'] or c.signals['street_exact']) or c.signals['city_exact'] and c.signals['postal_exact'] and len(shared)>=2)


def resolve(location, accounts, rules=MatchRules()):
    ranked=rank(location,accounts,rules)
    # A linked predecessor or inactive copy is history, not another candidate for the current facility.
    current=[c for c in ranked if (c.account.status or '').casefold()!='inactive' and not c.account.duplicate_id and not c.account.successor_id]
    viable=[c for c in current if c.strong and c.score>=rules.threshold]
    # Distinguish "no credible account" from "might be one, but evidence is weak". Only the former supports creation.
    if not viable:
        plausible=[c for c in current if plausible_candidate(location,c)]
        return None,(),ranked,'ambiguous' if plausible else 'create'
    # Same physical address identifies duplicate candidates, but survivor choice favors preserved history.
    best=viable[0]
    same=[c for c in viable if c.signals['street_exact'] and c.signals['city_exact'] and c.signals['state_exact']]
    if len(same)>1:
        # Preserve the best billing history first, then the match score and stable account ID as tie-breakers.
        def survivor(c):
            a=c.account
            return (-(a.outstanding_ar or 0),-(a.lifetime_revenue or 0),-c.score,a.id)
        best=sorted(same,key=survivor)[0]
        duplicates=tuple(c for c in same if c.account.id!=best.account.id)
        outsiders=[c for c in viable if c not in same]
        if outsiders and outsiders[0].score>=best.score-rules.margin: return None,(),ranked,'ambiguous'
        return best,duplicates,ranked,'matched'
    # A narrow lead between two credible accounts is not enough to make a confident selection.
    if len(viable)>1 and best.score-viable[1].score<rules.margin:
        return None,(),ranked,'ambiguous'
    return best,(),ranked,'matched'
