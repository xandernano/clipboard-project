# Lesson 2 — Read the CRM safely

The reader retrieves existing accounts. It does not decide which facility matches or permit writes. A failure to fetch a page must not become a false claim that accounts disappeared.

## Use the connection

Set the private environment variables as shown in [setup](../../README.md), keeping writes disabled. Run `python -m backend.clipboard_reconcile crm-ping`, then `python -m backend.clipboard_reconcile crm-census`. Expect a reachable result and count. If authentication or pagination fails, stop and correct the connection. Don't show the key in a screenshot.

## Follow the code

[crm_reader.py](../../backend/clipboard_reconcile/crm_reader.py):

| Function or class | Meaning |
|---|---|
| AccountMapping | Defines how source fields translate into internal names |
| AccountObservation | A typed group of normalized account values plus original evidence |
| money_or_unknown | Converts validated nonnegative amounts to Decimal (exact decimal arithmetic) or None |
| parse_account | Checks identity and fields; retains raw observations privately |
| CrmReader | Uses HTTPX with a bearer token (credential header) and timeout |
| _get | Issues a read request, checks status and JSON response, and returns only validated data |
| all_accounts | Reads each page, validates pagination and total, and rejects repeated IDs or incomplete data |

An HTTP GET reads; POST and PATCH usually create and update. The reader uses GET only. JSON carries structured fields. Pagination means an API returns a limited number of records at a time; the reader must verify all pages rather than assuming one page is the census. See the [CRM connector contract](../engineering/CRM_CONNECTOR_CONTRACT.md).

## Practice

Run `python -m unittest discover -s tests -p "test_crm_reader.py" -v`. In the invented HTTP response in [test_crm_reader.py](../../tests/test_crm_reader.py), change the reported total or repeat an ID; predict why the reader should reject it. Restore the fixture and re-run. A missing financial value is unknown, not zero. Can the local health endpoint be ready while the CRM connection is failing? Yes: the database and external connectivity are separate checks.
