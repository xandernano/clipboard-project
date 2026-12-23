# Engineering documentation index

The repository preserves the process, not only code. Files already present contain the current design baseline. The following additional records are planned as discovery and implementation proceed, rather than empty placeholders.

## Track A — product
MASTER_PRODUCT_INTENT, INTENT_REGISTRY, REQUIREMENTS, SYSTEM_ARCHITECTURE, DATA_ARCHITECTURE, FLOW_REGISTRY, BUSINESS_RULES, DECISION_LOG, RISK_REGISTRY.

## Track B — frontend handoff
FRONTEND_MASTER_SPEC exists as an outline. Planned: FEATURE_REGISTRY, USER_JOURNEYS, VIEW_REGISTRY, INTERACTION_CONTRACTS, API_CONTRACTS, OpenAPI JSON, synthetic FRONTEND_FIXTURES, FRONTEND_ACCEPTANCE, CLAUDE_IMPLEMENTATION_PROMPT.

## Track C — engineering
MODULE_REGISTRY, EXECUTION_WAVES, AGENT_PROTOCOL, TRACEABILITY_MATRIX, VERIFICATION_REPORT. Planned: detailed DEPENDENCY_GRAPH, individually scoped work packages and sanitized prompts, TEST_MASTER_PLAN, actual verification artifacts, implementation PRs.

## Track D — learning
LEARNING_ROADMAP. Planned: CODE_WALKTHROUGH, PYTHON_REFERENCE, SQL_REFERENCE, API_REFERENCE, LIVE_CHANGE_PLAYBOOK, RUNBOOK, sanitized project writeup.

## Record lifecycle
Confirmed intent → requirements → flows → contracts → work packages → code and tests → verification → documentation updates. A draft is not an implemented feature; a reported finding from earlier work is not a test result for this repository.

## Documentation standard and pre-contract frontend handoff
Follow [DOCUMENTATION_STANDARD](DOCUMENTATION_STANDARD.md). The [frontend pre-contract brief](frontend/FRONTEND_PRECONTRACT_BRIEF.md) and [collaborator prompt](frontend/CLAUDE_PRECONTRACT_PROMPT.md) permit mock-backed design only; the full API contract remains pending.

## Implementation entry points
[P01 Foundation SOP](learning/P01_FOUNDATION_SOP.md), [Work packages](engineering/WORK_PACKAGES.md), [Test master plan](engineering/TEST_MASTER_PLAN.md), and [Verification report](engineering/VERIFICATION_REPORT.md). P01 verified offline. Next P02/P03 read-only source integrations. 
