# Lesson 3 — Read listings, match facilities and apply policy

## What to check as a reviewer

A directory count is not necessarily the entire website. The first source also has a homepage-only location link. Before trusting a proposal, check that the run is complete and compare the observed name and address against all relevant account alternatives.

## Step through the code

1. [scraper.py](../../backend/clipboard_reconcile/scraper.py): `Page` parses HTML tags and text to discover listing links and detail fields. `parse_detail` constructs a Location. `scrape` follows bounded same-origin links, counts directory and homepage coverage, and fetches detail pages. Partial coverage is not a valid full census.
2. [matching.py](../../backend/clipboard_reconcile/matching.py): `norm` standardizes case and punctuation; `street` maps common abbreviations; `candidate` calculates weighted signals and conflicts; `rank` orders them; `resolve` separates plausible, strong, duplicate and unresolved matches.
3. [policy.py](../../backend/clipboard_reconcile/policy.py): `facility_plan` compares supported fields and returns a plan, not a network call. `duplicate_plan` and `absence_plan` handle those cases conservatively.

A pure function returns a result from its inputs without writing external state. This lets us test a policy safely.

### Read the billing rule line by line

From `protected(account)` in policy.py:

```python
r,a=account.lifetime_revenue,account.outstanding_ar
if r==0 or a==0: return False
if r is None or a is None: return None
return r>0 and a>0
```

The first line reads two values. A proven zero on either factor makes financial protection unnecessary. Otherwise an unknown value cannot determine the outcome. Both positive values mean protection is required. `facility_plan` stops unknown parent moves or creates and links the new account when protected. This is a hard rule, not a similarity threshold.

## Practice

- Run `python -m unittest discover -s tests -p "test_reconciliation_core.py" -v`.
- In a separate test database, use the [rule editor](../product/MATCHING_SPEC.md) to create a threshold draft (for example, 0.79 to 0.84). Predict which lower scores would fail. Evaluate; do not promote automatically.
- In a test fixture, set a parent's account billing to positive revenue with zero receivables, then both positive. Inspect the plan: direct patch versus ordered create and successor link. Restore the fixture and test again.
- Examine a broken detail-page case: the run must not interpret a missing page as closure.

Why not approve every strong match? Identity does not establish ownership, financial safety, or that all fields should be changed.
