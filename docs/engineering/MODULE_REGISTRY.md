# Code map

Open any file in the table to see how a business action is implemented. The M numbers are the original design-module IDs, retained so requirements and tests can be traced. Several logical modules share a physical Python file; they are not separately deployed services.

All paths below live under `backend/clipboard_reconcile/`.

| Modules | File | Responsibility and key functions |
|---|---|---|
| M01 | [settings.py](../../backend/clipboard_reconcile/settings.py) | `Settings.from_env`: private configuration |
| M02 | [crm_reader.py](../../backend/clipboard_reconcile/crm_reader.py) | `CrmReader.all_accounts`: identity and complete paging; `parse_account`: normalized observations |
| M03, M04 | [scraper.py](../../backend/clipboard_reconcile/scraper.py) | `Page`, `parse_detail`, `scrape`: supported website discovery, extraction and coverage |
| M05, M08 | [matching.py](../../backend/clipboard_reconcile/matching.py) | `norm`, `street`, `candidate`, `rank`, `resolve`: evidence and match ranking |
| M06 | [database.py](../../backend/clipboard_reconcile/database.py) | `initialize_database`: schema and atomic initialization; `connect_database`: safe connection |
| M07, M11, M16, M18, M20 | [reconciliation.py](../../backend/clipboard_reconcile/reconciliation.py) | `run_reconciliation`: reads, run checks and local state; `persist_proposal`: stable proposal revisions; `audit`: events |
| M09, M10 | [policy.py](../../backend/clipboard_reconcile/policy.py) | `facility_plan`, `duplicate_plan`, `absence_plan`, `protected`: proposed actions and hard billing gate |
| M12, M11 | [review.py](../../backend/clipboard_reconcile/review.py) | `current`, `decide`, `revise`: exact revision checks and explicit human decision |
| M13 | [execution.py](../../backend/clipboard_reconcile/execution.py) | `execute`, `verify_fields`, `RemoteWriter`: guard, write and readback, stop on uncertainty |
| M14 | [advice.py](../../backend/clipboard_reconcile/advice.py) | `safe_data`, `ping`, `analyze`: restricted Gemini requests, validated advice and fallback |
| M15 | [rules.py](../../backend/clipboard_reconcile/rules.py) | `draft`, `evaluate`, `promote`: version control and test evaluations |
| M07, M17, M18 | [queries.py](../../backend/clipboard_reconcile/queries.py) | `active_revisions`, `proposal_view`, `timeline`: SQL-backed views and observed history |
| M19 | [api.py](../../backend/clipboard_reconcile/api.py) | `create_app`: typed HTTP routes, local errors, configuration and analytics |
| M20 | [__main__.py](../../backend/clipboard_reconcile/__main__.py) | `main`: command-line entry for configuration, reads, run and daily digest |

The [SQL schema](../../contracts/schema.sql) and [API contract](../../contracts/openapi.json) describe stored and exchanged data. The [frontend code guide](../../frontend/docs/TECHNICAL.md) traces the browser side. Start with the [learning roadmap](../learning/LEARNING_ROADMAP.md) to work through the implementation in order.
