# Business rules — confirmed public specification

Purpose: reconcile ownership and account attributes safely while preserving commercial history. Rules are deterministic and apply before any proposed operation and again where relevant immediately before execution. Source-specific field mappings, status enum spellings and private integration material must remain outside public docs.

## Classification and policy ordering

| Outcome | Evidence | Proposed operation |
|---|---|---|
| Correct match | Resolved identity; fields and ownership agree | No mutation |
| Correction | Resolved identity and verified field discrepancy | Change only supported fields, preserving unrelated data |
| Direct ownership correction | Different supported parent and no financial protection | Re-parent same account, preserving its remaining history |
| Missing account | Complete relevant search rules out plausible existing identity | Create facility account |
| Duplicate | Strong evidence of same commercial identity, excluding legitimate historical accounts | Recommend surviving account; link duplicate and retire losing copy using the supported lifecycle mechanism |
| Absent listing | Verified source coverage and absence; no unresolved rename/identity alternative | Propose uncertainty/review status if absence alone; retire only with sufficient evidence. Do not infer closure from listing absence |
| Protected ownership transition | Correct parent differs and both validated billing-protection predicates are true | Preserve historical account, create current successor under correct parent, link old account to it |
| Ambiguous | Missing/conflicting evidence or unresolved candidates | Investigation; no authoritative mutation until resolved |

1. Validate relevant source completeness and CRM evidence. A targeted or failed crawl cannot justify full-operator absence claims.
2. Resolve physical identity; separate current, historical and duplicate commercial records.
3. Evaluate ownership discrepancy and required financial-protection predicates.
4. For a change of parent, evaluate verified revenue-history and outstanding-balance conditions. If both predicates are true, create a successor and link the existing historical account; do not re-parent, retire, or edit unrelated attributes on that historical account. If either condition is false and both required inputs are valid, direct re-parenting is eligible. Missing, invalid or unavailable required billing data blocks the parent change. Re-read immediately before execution; material changes invalidate existing approval.
5. Identify supported remaining field corrections. Group compatible changes affecting one account into one coherent proposed operation group where safe. Keep protected ownership multi-step actions explicit. Do not create competing writes.
6. For duplicates, prefer the legitimate current surviving account considering evidence, commercial history and relationships; unresolved or financially conflicting candidates need review. Never use same address alone as proof of commercial duplication.
7. Generate precise evidence, revision, expected preconditions and allowed operations. Only explicit human authorization of an eligible immutable revision permits guarded execution. Rejection is a recorded decision without a write.
8. Revalidate, execute with checkpoints, read back, and record verified or partial outcomes. Unknown outcome requires inspection, not blind retry.

## Nontechnical review procedure
Review original and canonical evidence, proposal type, exact before/after changes, proposed survivor where applicable, historical account links, financial eligibility and conflicts. Do not approve unsupported conclusions. If another candidate or field value is needed, manually enter only permitted proposed values with evidence/rationale and submit a revision for fresh validation and a new decision. This does not alter the source observations or CRM. Billing/system fields and protected/predecessor relationships cannot be edited directly; ownership selections must use valid account references and policy. If the system lacks billing evidence or source coverage, stop the affected action and investigate. An AI recommendation is not authorization.

## Advisory AI separation
Gemini may analyze permitted evidence independently, flag inconsistencies and possible overlooked candidate conflicts, explain alternatives and risks, suggest reviewer actions or investigation questions, summarize runs, and assist controlled evaluation of historical decisions. Its opinions are labeled advisory and do not create authoritative resolved identities, classifications, eligibility, approvals, CRM mutations, rule edits or promotions. Keep the deterministic policy result visible beside AI advice; disagreement is a reason for human review, not automatic override. Free-tier input restrictions and deterministic fallback apply.

## Technical acceptance (planned)
Fixtures cover correct account, supported field correction, missing account with whole-population search, true duplicate, historical successor versus duplicate, uncertain absence, strong retirement evidence, both true financial predicates, each false predicate, missing required financial input, changed billing between review and execution, and compatible grouped changes. Verify no write during proposal generation or AI assistance; no protected historical attribute edits other than the required successor relationship; no competing authorized field ops. Source-specific exact predicates, API fields, and payloads will be verified against authorized integration material.
