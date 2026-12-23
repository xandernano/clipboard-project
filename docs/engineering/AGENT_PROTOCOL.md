# AI coding and verification protocol

## Work package template
- Package ID, linked intent/requirement/flow, owner and permitted paths
- Problem, input/output contract, examples and explicit non-goals
- Dependencies and interfaces that must not be changed unilaterally
- Failure modes and acceptance criteria
- Tests to write and commands to run
- Handoff: changes, rationale, test output, limitations and open questions

## Execution rules
Read the authoritative specifications first. Do not fabricate results or infer unresolved business policy. Use synthetic data; never include secrets, private records or assessment materials in prompts or committed fixtures. Verify every AI-generated change against the contract. Record agent scope and prompts (sanitized) and meaningful review findings. Independent verification must reject unsupported claims. Integrate only after tests pass or exceptions are explicitly documented.

## Commit conventions
Use small meaningful commits: docs, feat, test, fix, refactor, chore. Include linked IDs and test evidence in PRs and work-package records. Keep plans in proposed state until confirmed. All source code should be explainable to the owner.

## Documentation gate
All work packages must follow [DOCUMENTATION_STANDARD](../DOCUMENTATION_STANDARD.md): neutral role-based language, nontechnical operating steps, technical code explanation, actual code references, safe modification instructions and reproducible checks. Never use an individual's name in project material.
