# Connect the upstream CRM safely

The upstream CRM is a separate service with its own account fields and permissions. The local application API has a different, stable vocabulary. The connector translates between them.

## Observed read behavior

In private read-only reconnaissance, the documented interface included authenticated identity, paginated account listing, detail read, create and patch. An actual identity and list request succeeded. The list returned a data array with page, page size and total information. Account IDs and ZIP codes were text in the examples; financial fields must be validated instead of assuming they are always valid numbers.

The API documentation did not fully specify mutation bodies/response shapes. **No remote mutation was used to discover the schema.** Live write compatibility is still a release gate. Private source URLs, tokens, raw responses and source instructions remain outside public Git.

## Connector requirements

- Use backend-only HTTPS URL and bearer token; validate every page and ID with a bounded timeout, no redirects and safe errors.
- Map source account attributes into internal names. Keep raw data privately; missing/invalid billing stays unknown. See [crm_reader.py](../../backend/clipboard_reconcile/crm_reader.py).
- The writer lives in [execution.py](../../backend/clipboard_reconcile/execution.py) and can only operate after explicit revision authorization and fresh reads. The isolated HTTP tests verify the mapped fields, success acknowledgements and readback; actual upstream write compatibility still needs a first authorized correction and readback.
- Verify actual remote fields after any authorized write. A timeout or invalid response is not permission to repeat a create. Use recorded checkpoints and investigate the remote state read-only.

## Test without changing remote data

Run the [CRM reader lesson](../learning/P02_CRM_READER_SOP.md) and isolated transport tests. They exercise pagination, invalid/missing financial input, auth failures and malformed responses. Use [isolated HTTP adapter tests](../../tests/test_remote_writer.py) and invented data for mutation and readback tests. A successful PATCH is verified by GET on the known account ID. A successful POST uses a returned account ID, or requires exactly one newly observed account matching every approved field. Ambiguous or uncertain outcomes stop without retry. The [acceptance record](LOCKED_SCOPE_QA.md) separates real reads from isolated write rehearsal.
