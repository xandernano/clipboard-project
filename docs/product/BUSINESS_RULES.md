# Business rules — public baseline

- Link physical identity using multiple evidence signals; conflicting strong signals require review.
- A correct match is not a mutation. Proposed updates must name fields and old/new values.
- Missing source listing is not proof of closure. Block absence-driven classification during incomplete or failed ingestion; use an appropriate uncertainty status when evidence is insufficient.
- A duplicate is an explicitly evidenced same-identity commercial record, not simply the same street address. Historical ownership relationships and financial obligations must be checked before recommending duplicate handling.
- For ownership changes, an account protected by the configured billing policy must remain historically intact. Use a current successor relationship rather than rewriting its financially relevant historical identity. Re-evaluate financial eligibility immediately before executing.
- Require human approval of the exact revision; do not auto-approve based on confidence or AI advice.
- Rejection records the decided revision; meaningful new evidence or a material competing revision is a separate decision.
- Retrying unknown or partially successful writes requires remote inspection and checkpoints; never assume a timed-out write failed.
- Verify results through remote reads. Record partial execution as such; never mark applied prematurely.

Concrete source field mappings, account status enums, billing threshold details, operation ordering and API payloads must be specified against authorized private integration material, not copied from confidential sources into this public repository.
