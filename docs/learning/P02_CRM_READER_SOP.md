# Read-only CRM connector: operator and developer SOP

## Purpose
Check that the CRM is reachable and every requested account page is present before attempting to reconcile ownership. This package cannot update or create accounts.

## Operator steps
Set the CRM base URL and token through private environment variables, then run `python -m backend.clipboard_reconcile crm-ping` and `python -m backend.clipboard_reconcile crm-census`. A successful census reports the number of records, not the records themselves. A failure means stop and investigate; it is not evidence that facilities disappeared. Never include tokens in screenshots or logs.

## Code walkthrough
Open `backend/clipboard_reconcile/crm_reader.py`.
1. `AccountMapping` translates source keys into our internal vocabulary. Update its mapping only after checking the source API contract privately. Missing billing values remain unknown, not zero.
2. `AccountObservation` describes the normalized record. A dataclass groups fields and provides a reproducible structure.
3. `money_or_unknown` uses Decimal rather than floating-point comparisons. Negative, non-finite and malformed values return unknown. The policy module must block protected operations when billing state is unknown.
4. `parse_account` validates identity and normalizes values while preserving source evidence locally. Do not log raw records.
5. `CrmReader.__init__` sends a bearer header from backend settings, sets a timeout and disables redirects. There are no mutation methods.
6. `_get` accepts successful JSON only and reports a sanitized error. A 401 is an authentication issue; a failed response is not an empty dataset.
7. `all_accounts` verifies page number, page size, total and unique identity; any discrepancy aborts rather than returning a partial census.

## Change exercise
Run `python -m unittest discover -s tests -v`. In `tests/test_crm_reader.py`, change a synthetic page's total or duplicate an ID. Predict why the reader rejects it, run the test, undo the change, and explain the safety consequence. To inspect the public app endpoint, start Uvicorn and open `http://127.0.0.1:8765/api/v1/health`; database readiness is separate from CRM connectivity.

## Limits
The adapter does not yet perform matching, write-back, or live account views. Offline tests validate transport behavior with a test HTTP transport. A real connection requires private local configuration and validation.
