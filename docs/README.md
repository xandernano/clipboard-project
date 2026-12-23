# Documentation

Choose the guide that matches the task. The guides explain the current application; the design records explain how the requirements were agreed. A test result is not a claim that the real CRM has been corrected.

## Use and learn

- [Install and start](../README.md)
- [Review proposals and investigate problems](../frontend/docs/PROCEDURES.md)
- [Daily operation and walkthrough practice](learning/OPERATE_AND_WALKTHROUGH.md)
- [Gemini connection and secret handling](learning/GEMINI_CONNECTION_SOP.md)
- [Learning roadmap](learning/LEARNING_ROADMAP.md) — start here to understand and modify the Python, SQL, API and interface.

## Understand the product

| Guide | What it explains |
|---|---|
| [Product overview](product/MASTER_PRODUCT_INTENT.md) | Purpose, boundaries, features and delivery priorities |
| [Business rules](product/BUSINESS_RULES.md) | Which account changes are allowed, and why |
| [Matching](product/MATCHING_SPEC.md) | How evidence is compared and candidates are ranked |
| [Approval and execution](product/EXECUTION_SPEC.md) | Decisions, write safety and recovery |
| [Gemini and controlled learning](product/AI_ADVISORY_SPEC.md) | What the system can recommend, and what only a person can decide |
| [System architecture](product/SYSTEM_ARCHITECTURE.md) | How each part communicates |
| [Data architecture](product/DATA_ARCHITECTURE.md) | SQLite tables, JSON and source ownership |
| [Risks](product/RISK_REGISTRY.md) | What can go wrong and how to notice it |

## Build and verify

- [Code map](engineering/MODULE_REGISTRY.md)
- [CRM connection contract](engineering/CRM_CONNECTOR_CONTRACT.md)
- [Local API guide](frontend/API_CONTRACTS.md), [OpenAPI JSON](../contracts/openapi.json), [SQL schema](../contracts/schema.sql), [invented contract examples](../contracts/fixtures.json)
- [Frontend scope](frontend/FRONTEND_MASTER_SPEC.md), [frontend code guide](../frontend/docs/TECHNICAL.md), [view map](../frontend/docs/VIEWS.md), [design system](../frontend/docs/DESIGN.md)
- [Test guide](engineering/TEST_MASTER_PLAN.md) and [current QA record](engineering/LOCKED_SCOPE_QA.md)
- [Run health](engineering/RUN_HEALTH_QA.md)

## Trace the work

These records keep the eight design rounds auditable, without making the operator read the original planning conversations.

- [Requirements](product/REQUIREMENTS.md), [confirmed intentions](product/INTENT_REGISTRY.md), [decision log](product/DECISION_LOG.md)
- [Flow map](product/FLOW_REGISTRY.md), [traceability](engineering/TRACEABILITY_MATRIX.md), [work packages](engineering/WORK_PACKAGES.md) and [delivery order](engineering/EXECUTION_WAVES.md)
- [How to direct and verify coding work](engineering/AGENT_PROTOCOL.md) and [documentation standard](DOCUMENTATION_STANDARD.md)

The [pre-cleanup repository version](https://github.com/xandernano/clipboard-project/tree/b5a652a52373ff6de25b856fb6a5f4941865e125) contains the earlier design handoff, archived checkpoints and original ZIP packages in Git history. Those duplicated files are no longer needed on the active branch; the current guides above replace them. No credentials or private observations are needed to read the public records.
