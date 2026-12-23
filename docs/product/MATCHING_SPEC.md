# Entity resolution specification — confirmed architecture

Purpose: establish whether an external location and a CRM commercial account refer to the same physical facility. This is the matching portion of existing R03/R04/R06/R07/R26, F05/F07/F08/F09, M05/M08/M09. It is not a new feature. Numeric weights, thresholds and schema are pending fixture calibration and authorized source discovery.

## Operator procedure
1. Open the facility or proposal and compare the original name, location and address on both sources.
2. Review the candidate ranking and plain-language reason. Expand signal details to inspect normalized values, agreements, unknowns and contradictions.
3. Review historical accounts and alternate candidates. A shared physical address alone does not prove that commercial accounts should be merged or retired.
4. If evidence is insufficient or alternatives are close, do not treat the suggestion as resolved. Select an alternative only if supported; create a revised proposal and submit it for fresh validation and review.
5. Review identity, ownership and proposed-change evidence separately. Hard execution eligibility never follows from a high score alone. AI explanations are advisory.

## Technical flow
- F05: canonicalize names and addresses with deterministic normalization while preserving original values and provenance; represent missing values separately from mismatches.
- F07: retrieve potential facility accounts across all CRM parents rather than limiting to the expected operator. Corporate parent records are not facility candidates. Use existing historical relations as context, not as automatic duplicates.
- F08: compute individual versioned signal scores (name, street address, city, state, ZIP; care offerings as supporting evidence only where available), identify missing and contradictory evidence; rank candidates deterministically. Do not pretend correlated geographic fields are independent evidence or score a missing pair as a match.
- Strong location conflicts and close candidate alternatives are unresolved pending stronger evidence/human adjudication. Define scoring and tie handling in configuration and verify against fixtures, not a model-generated answer.
- F09: return identity outcome and evidence to classification. Ownership evidence and change evidence/confidence are separately derived; billing/authorization policy belongs to M10/M13, never scoring.
- F13: Gemini may explain permitted abstract or synthetic evidence; it does not determine scores, select candidates or authorize actions.

## Acceptance fixtures (planned)
Equivalent address variants; rebranded name at same address; candidate under wrong operator; same name at clearly different address; missing street; competing close candidates; historical protected account and successor; genuine duplicate commercial record; distinct facilities with shared geography; unchanged repeat run with fixed rule version. Verify expected candidate sets, evidence signals, conflict flags and deterministic rankings, not just a final score.

## Safe modification
Nontechnical analyst: use the proposed rule workspace to draft a weight/threshold change, validate, run fixture tests, compare outcomes and explicitly promote only after review. Technical maintainer: exact module location, config field names, code excerpts and commands will be documented after implementation. Hard policy gates cannot be disabled by matching configuration. No new algorithm or infrastructure is required beyond the existing scope.
