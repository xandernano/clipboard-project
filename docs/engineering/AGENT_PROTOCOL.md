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

## Scope freeze and AI provider integration
Do not introduce new features, dependencies, deployment services, abstractions or optimization work without a traceable existing requirement and acceptance criterion. Escalate net-new scope and document cost/trade-off; do not self-authorize expansion. Prefer the simplest safe implementation. Gemini Developer API free-tier is the one required AI provider adapter (M14/R17); keep keys backend-only and local, exclude confidential/sensitive/personal data from unpaid API inputs, test with permitted synthetic fixtures, and fall back to deterministic explanations without affecting matching or writes. No automatic model decisions, paid billing, or additional provider architecture.

Round 6: Gemini free-tier is the sole AI provider; do not include alternative APIs, local LLM dependencies, fine-tuning, RAG or vector infrastructure. Deterministic fallback is ordinary rule/evidence formatting, not a model. Validate response schemas and references to supplied permitted evidence; AI cannot produce authoritative state or write. Manual field entry is allowed only within the existing validated proposal revision contract, never direct editing.
