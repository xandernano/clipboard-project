# Learning roadmap

Objective: Xander should be able to explain and modify every backend module rather than relying on AI-generated code blindly.

For each package: understand business need → define contract → learn concepts → implement → inspect code line by line → run tests → break and repair a case → explain decisions → commit.

| Stage | Core concepts | Practical exercise |
|---|---|---|
| Foundations | Python types, functions, dataclasses, exceptions, modules, config | Validate a synthetic facility record |
| API client | HTTP methods, status codes, JSON, bearer auth, pagination, retries | Read a fake CRM and handle errors |
| Scraping | HTML structure, selectors, traversal, normalization | Extract and check a synthetic site |
| SQL | Tables, primary/foreign keys, constraints, indexes, transactions, SELECT/JOIN | Persist proposals and query pending decisions |
| Matching | Candidate generation, similarity, deterministic scoring and tie-breaks | Explain evidence and tune a threshold on fixtures |
| Policy | Pure functions, guards, account identity vs facility identity | Validate protected ownership transition |
| Execution | State machines, approval revisions, timeouts, checkpoints, readbacks | Recover a simulated partial operation |
| FastAPI | Pydantic schemas, validation, HTTP error contracts, OpenAPI | Verify endpoint response against typed frontend fixture |
| Ops | Git, scheduling, run monitoring, test automation | Re-run safely and diagnose degraded ingestion |
| AI learning | Evidence-grounded summaries, human review, benchmark and version promotion | Evaluate proposed threshold change without mutating policy automatically |

## Walkthrough rehearsal
Explain data flow from discovery to verification. Predict a small rule change, make it, run fixture tests, inspect changed proposals, and explain how the change could affect outcomes. Practice the failure path as well as success.
