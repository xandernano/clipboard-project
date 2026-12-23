# Approval, guarded execution and recovery — confirmed architecture

Scope: existing R07,R08,R10,R11,R13,R23; F11,F14–F19,F27; M11–M13 and M18. No additional feature or service.

## Nontechnical SOP
1. Open a pending proposal revision; inspect source and CRM evidence, exact before/after operations, candidate conflicts and eligibility. For individual approval, the explicit Approve action on this preview is the authorization; no redundant second confirmation. For bulk, select eligible revisions and explicitly approve the exact previewed selection.
2. Reject unsupported changes or select a different candidate/manually enter a permitted proposed field value when justified. Capture supporting rationale, validate on backend, preserve originals and preview the new revision. Rejection records a decision without modifying the CRM. Revised proposals require fresh review.
3. After approval, monitor decision and execution separately. Revalidating/executing/verifying is not proof of application.
4. On stale/blocked, examine updated evidence; do not re-use an approval for a different revision. If material evidence changes, a new validated revision requires fresh approval.
5. On partial, failed or unknown outcome, inspect recorded steps and remote readback evidence. Never blindly repeat account creation or authorize unrelated work. Escalate an uncertain remote outcome rather than guessing.
6. Confirm verified application and audit trail, including each selected bulk item separately.

## Technical sequence
- Persist a canonical semantic proposal fingerprint and immutable revision including operation payload, material evidence, policy version and expected preconditions. Run IDs and incidental timestamps do not cause identical decided items to reappear. Materially revised evidence or operations may require a distinct revision, never revival of the prior decision.
- Atomically persist exact-revision approval or rejection and authorization metadata; rejection performs no remote mutation. Prevent duplicate decision requests and overlapping account/proposal executions with database uniqueness/locking, revalidate after obtaining execution ownership.
- Fetch/validate affected CRM state, billing and fixed business invariants. Stop if preconditions materially differ or required information unavailable. Never edit protected predecessor except for authorized successor relationship.
- Persist attempt/operation intent and checkpoint before remote side effects. Record returned remote ID/outcome durably. If transport fails or result is unknown, inspect real remote state against intended operation; do not assume failure or recreate. Resume only unfinished steps still authorized and validated. An uncertain create cannot safely be repeated without proof of absence or supported idempotency mechanism.
- For protected ownership transition: create successor, record its confirmed remote ID, update predecessor's successor relationship, verify both. If crash occurs between create and checkpoint, treat outcome unknown and inspect remote candidates before deciding whether recovery is safe.
- Compare remote readback with intended changes; record verified applied, partial/failed or unknown execution outcome. Preserve authorization, revision, evidence, attempt checkpoints and before/after values in audit.

## Conceptual state model
Decision: pending → approved or rejected (immutable). Execution (separate): not started → revalidate → blocked/stale OR execute → verify → applied. Failure/unknown → recovery-needed → inspect/revalidate authorized remainder OR stop for reviewer resolution. Exact DTO/status enum names and database transaction design remain pending.

## Planned acceptance
- Unapproved/rejected proposal makes zero writes; duplicate approval click cannot create second mutation.
- Same input and version after decision yields no repeat proposal; material revision does not inherit approval.
- Stale billing blocks ownership changes, including bulk; batch outcomes are per-item.
- Crash before remote call, after remote create before checkpoint, and after checkpoint before predecessor link; resume only when safe. Re-read confirms preservation.
- Concurrent approvals touching same account do not produce competing mutations.
- A successful API response without matching remote readback cannot report applied.
- Retain original evidence and audit on revision, rejection, partial execution and verification. 

Technical maintainer: exact files, function names, lines, test commands and safe modifications will be recorded with actual implementation and commit. Do not manufacture implementation details before code exists.
