# Upstream CRM connector contract — public design

The external CRM API is a separate authority from local application DTOs. Connector configuration (URL, token, source field mapping, concrete payload conventions) stays private. No external source URLs, private OpenAPI response, real records or tokens are committed.

## Verified read-only reconnaissance
The supplied interactive documentation was reachable and its generated OpenAPI document described paginated account collection reads, account-detail reads, account creation and patching, and an authenticated identity check. The documented response and write schemas were not fully specified. Authenticated identity and one small account list page returned success. The list used a top-level data array and pagination metadata (page, page size, total); account IDs and postal codes were observed as text, numeric financial observations as integers in the sampled records, and update time as text. Do not assume non-null values or a universal type from two records; validate every response. No write operation was attempted. Concrete private profile and raw response must not be publicly published.

## Connector operations and canonical translation
- Read identity/connectivity; expose only safe readiness status, never identity values or token.
- List all account pages using verified pagination; preserve IDs as opaque strings. Validate count/page metadata, deduplicate by remote ID and stop if pagination/coverage invalid rather than inventing missing records.
- Fetch account by ID before authorization execution. Normalize facility name, address/city/state/postal code, care offerings, current parent and lifecycle into canonical models. Preserve original raw observations privately.
- Map revenue history/outstanding balance into validated numeric values or unknown; never coerce invalid/missing billing into zero. Use local policy predicates and protect historical account relationships.
- Create and patch only through guarded execution. Build permitted source-field payloads in connector; upstream docs alone did not prove writable fields, response body, idempotency support or status enum behavior. Verify mapping in authorized private integration against source instructions before live approval. Never probe writes merely to discover schema. Use mock server for transport and error testing.
- Re-read after a write and compare intended canonical values. Handle timeouts and unknown results with inspection and operation checkpoints, not blind replay.

## Implementation and test gates
Environment-provided base URL and bearer token, explicit HTTPX timeouts, safe logging, no credentials in worktree. Synthetic transport fixtures: pagination envelope, invalid/missing fields, null financials, auth failure, rate limit, malformed values, unknown responses, readback comparison. The reviewed application schema keeps relational state and public interface independent from the external wire format. Live write tests require explicit approval and source-specific mapping verification.
