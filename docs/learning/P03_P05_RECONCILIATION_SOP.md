# Scraping, matching and ownership policy SOP

## Operator intent
A complete directory read makes a website observation, not a legal declaration of ownership. Partial pages never establish absence. Review each candidate and supporting address, name, city, state and billing evidence.

## Developer walkthrough
- `scraper.py`: HTMLParser extracts links, headings, and detail list labels. Same-origin filtering limits traversal; reported directory counts and homepage totals are cross-checked. The bounded thread pool retrieves detail pages without credentials. SourceCensus.complete determines whether absence can be evaluated.
- `matching.py`: normalization standardizes case and common address abbreviations; SequenceMatcher compares names. Exact physical address is the strongest evidence; name and city/state can recover stale streets when other signals agree. Scores rank candidates, not probabilities. MatchRules holds adjustable thresholds. Current/historical/duplicate records are separate. Survivor selection favors billing history; ambiguous candidates require human review.
- `policy.py`: a Plan contains proposed operations only, never writes. Protected transition creates the new account then links the prior account; old billing and parent are preserved. Unknown billing blocks a parent move. A duplicate with protected/unknown billing is held for review. Website absence is proposed as Needs Review rather than assuming closure.

## Exercises
Run `python -m unittest discover -s tests -v`. Change the name-similarity threshold on synthetic cases and predict which candidates become ambiguous. Change a billing example from positive outstanding receivables to zero and verify the proposed operation changes from a split to a direct reparent. Break a directory detail and confirm no absence action is proposed.

## Verification
Read-only website census against the assessment operator returned 35 locations, 40 page requests, matching the expected 35, with no errors. 26 backend tests passed locally. No authenticated CRM write or approval was executed. Matching thresholds remain provisional until evaluated against actual records. All data and credentials stay local.
