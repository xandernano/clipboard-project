# Learn the system by changing one small thing at a time

The goal is to understand, operate and maintain the application without blindly trusting generated code. Start with business purpose, follow a real function, predict its result, test the prediction, and explain what happened. Practice on invented records or a disposable local database, never the assessment CRM.

## Suggested order

| Lesson | Learn | Practice |
|---|---|---|
| [1. Settings and SQLite](P01_FOUNDATION_SOP.md) | Variables, functions, dataclasses, SQL keys and transactions | Initialize a temporary database twice |
| [2. CRM reads](P02_CRM_READER_SOP.md) | HTTP, bearer authentication, JSON, paging, exceptions | Change an invented account page total and see it rejected |
| [3. Source, matching and policy](P03_P05_RECONCILIATION_SOP.md) | HTML parsing, normalization, scoring, pure functions, billing logic | Change a match threshold, test the CHOW cases |
| [4. Pipeline and queries](P06_P07_PIPELINE_SOP.md) | Orchestration, snapshots, hashes, SELECT/JOIN, run health | Re-run unchanged inputs and inspect the proposal count |
| [5. Decisions, execution and learning](P08_P10_REVIEW_EXECUTION_ADVICE_SOP.md) | Immutable revisions, locks, verification, Gemini and rule versions | Test stale billing, interrupted execution and rule promotion |
| [6. Local API](../frontend/API_CONTRACTS.md) | REST, Pydantic validation, OpenAPI and errors | Read /health, then test a bad request on isolated data |
| [7. Frontend](../../frontend/docs/TECHNICAL.md) | TypeScript, React, request and display state | Modify an accent or label and run the frontend tests |
| [8. Operations](OPERATE_AND_WALKTHROUGH.md) | Git, scheduling, QA, logs and recovery | Explain a small change, break a fixture, fix it and re-run |

## How to study a function

Read the function signature first: what inputs does it accept and what does it return? Find the caller in the code map. Read the happy path, then the checks that stop it from proceeding. Run the linked tests. Change one invented input and predict the outcome before running again. Revert experimental code after the exercise. Never change a safety check merely to make a test pass.

A passing test is evidence for a specific case, not proof all real accounts are right. Explain the business cost of a false match, a missed match and an uncertain write before promoting a change.

## Practice for a live walkthrough

Start with the reviewer guide, trace one proposal from website to local database to API to screen, then describe what would happen after an eligible approval. Demonstrate a threshold draft or a normalization change on isolated data. Predict the change in outcomes, verify it with tests and look for regressions. The [code map](../engineering/MODULE_REGISTRY.md) helps locate every major rule.
