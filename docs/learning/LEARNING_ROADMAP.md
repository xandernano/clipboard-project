# Learning roadmap and operating skills

## Purpose and intended audience
Enable any reviewer, analyst, developer, or maintainer to understand, operate, troubleshoot, explain, and safely modify the reconciliation platform. No prior programming experience is required for operator procedures; technical sections assume basic familiarity with a terminal and Git and teach the specific concepts used.

## Learning and delivery cycle
For every work package: identify business need → specify the contract → learn concepts → implement → read code line by line → run checks → intentionally reproduce and repair a failure → explain decisions → commit verified change.

| Stage | Core concepts | Practical exercise |
|---|---|---|
| Foundations | Python types, functions, dataclasses, exceptions, modules, configuration | Validate a synthetic facility record |
| API client | HTTP methods, status codes, JSON, bearer authentication, pagination, retries | Read a mock CRM and handle errors |
| Scraping | HTML structure, selectors, traversal, normalization | Extract and check a synthetic site |
| SQL | Tables, keys, constraints, indexes, transactions, SELECT and JOIN | Persist proposals and query pending decisions |
| Matching | Candidate generation, similarity, deterministic scoring and tie-breaks | Explain evidence and tune a threshold on fixtures |
| Policy | Pure functions, guards, facility versus account identity | Validate protected ownership transitions |
| Execution | State machines, approval revisions, timeouts, checkpoints, readbacks | Recover a simulated partial operation |
| FastAPI | Pydantic schemas, validation, HTTP errors, OpenAPI | Verify an endpoint against a typed frontend fixture |
| Operations | Git, scheduling, monitoring, tests | Re-run safely and diagnose degraded ingestion |
| AI learning | Evidence-grounded explanations, human review, benchmark and rule promotion | Evaluate threshold changes without silently modifying policy |

## Standard lesson and SOP for every implemented module
1. **Outcome and scope:** Explain the business action and what the module does not do.
2. **Nontechnical operator procedure:** State prerequisites, exact workspace controls, expected result, decision criteria, stop conditions, and escalation. Explain technical terms on first use.
3. **Technical procedure:** Identify actual file path, function/class, callers, inputs/outputs, dependencies, and exact commands. Reference a commit and line ranges when available. Explain consequential code line by line in execution order, including failure branches.
4. **Safe modification:** Show a small before/after code or configuration example, describe why it changes behavior, and identify what must remain invariant. Provide a no-code route only if a corresponding UI/config control really exists.
5. **Verification:** Show the exact commands, synthetic inputs, expected output, negative tests, and read-only or mock environment. Record observed results separately from expectations.
6. **Recovery:** Explain how to stop, revert a local change, recover state, and distinguish failed/partial/applied operations. Never bypass approval or blindly repeat an unknown remote write.
7. **Teach-back:** Provide comprehension questions, one practice exercise, and a sample answer. Link the requirement, flow, module and test.
8. **Maintenance:** Record commit, rule version and decision-log reference. Update the SOP when behavior changes.

## Walkthrough rehearsal
Explain source discovery through verified execution. Predict the outcome of a small rule change; locate the actual implementation; change it in a safe environment; test it; inspect the output; explain the trade-offs. Practice both the expected path and a failed/partial execution. Never invent file paths, code lines, controls, or observed results before implementation.
