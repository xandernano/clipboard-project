# How the application matches a facility

A name can change and two facilities can share a city. A street address can also be stale. Matching compares multiple signals before suggesting which CRM account belongs to a physical facility.

## Read the evidence

Open a proposal and compare name, street, city, state and ZIP. Look at other accounts considered and at conflicting or missing evidence. Ownership, proposed field changes and billing are separate questions. A strong identity ranking does not prove that a parent update is permitted. If two accounts remain plausible, investigate or select a supported alternative; do not guess.

## How scoring works

[matching.py](../../backend/clipboard_reconcile/matching.py) normalizes capitalization and common address abbreviations, retaining the originals in local snapshots. It searches across CRM parents and orders candidates by score and then stable account ID.

Default `MatchRules`:

| Signal | Weight |
|---|---:|
| Exact normalized street | 0.45 |
| Name similarity (SequenceMatcher) | 0.20 |
| Exact city | 0.13 |
| Exact state | 0.10 |
| Exact five-digit ZIP | 0.12 |

The weighted sum is a ranking score, **not a probability**. Exact street/city/state supplies strong physical evidence and a score floor of 0.88. Strong name plus city/state with ZIP or exact name supplies a floor of 0.79. The defaults require a strong signal and threshold 0.79; name-similarity threshold is 0.90 and near-tie margin 0.10. Values are adjustable in the versioned rule editor, but corroboration rules still apply.

Missing fields add no positive evidence. Conflicting available location fields are flagged. The resolver avoids choosing inactive duplicates or linked historic predecessors as current. For same-address candidates it prefers the surviving record with greater outstanding AR, then revenue, score and ID; the policy checks whether a losing copy can actually be marked inactive. Plausible alternatives and near ties can produce an ambiguous proposal instead of a false creation.

## Change it safely

Open Advice and rules, create a draft, change one threshold or weight, and explain why. All weights must sum to 1. Run evaluation and compare baseline/candidate results. Only explicit promotion of a passing, current evaluation changes the active setting. Practice in a separate local test database. Hard billing and authorization rules are not editable here.

For a code example and a test exercise, see [scraping and matching lesson](../learning/P03_P05_RECONCILIATION_SOP.md). Seven invented regression cases help catch basic errors; they do not measure real-world accuracy. Requirements: R03, R04, R06, R26.
