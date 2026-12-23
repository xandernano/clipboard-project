# Master product intent

Status: confirmed direction; detailed behavior remains in intent discovery. This is a generalized public specification, not private hiring materials.

## Problem
Facility ownership, branding and location details change over time. A CRM can lose the link between a physical facility and its current operator. A bad change can misroute sales outreach or corrupt historical billing. Reconciliation should therefore be a recurring, evidence-backed process, not a one-off cleanup.

## Confirmed scope
Build a reusable ownership reconciliation platform with an initial operator adapter. Rebuild from scratch. Support both technical analysts and nontechnical reviewers via progressive disclosure. Product experience: a comprehensive workspace covering facilities, ownership history, review queue, analytics and audit tools. Complete the core before expanding into selected production-oriented enhancements.

## Confirmed operational scope (Round 2)
- Configure supported operator adapters via the workspace. The initial adapter is the only one required immediately; arbitrary website automation is excluded.
- Support daily scheduled, manual full-scope, and targeted operator/facility runs. Targeted results cannot imply global absence; every run identifies its scope and coverage.
- Support individual approval and explicit selected bulk approval. A bulk action authorizes the specific eligible revisions displayed; each item must independently pass freshness, policy and execution guards. No automatic approval.
- Allow a reviewer to select an alternative match or edit eligible proposed fields. Preserve the original proposal and evidence, validate edits, create a distinct immutable revision, and require a new human decision.
- Maintain a complete observed timeline of source/CRM snapshots, ownership observations, proposals, revisions, decisions and verified events; never manufacture dates.
- Support a rule configuration workspace with drafts, versions, validation, fixture testing and explicit promotion. Hard billing and authorization invariants cannot be disabled by editable matching settings.
- Include all planned workspace features in phased scope. Implementation tiers and release criteria will be refined during subsequent discovery.

## Users
- Reviewer: understands evidence and approves or rejects changes without coding.
- Analyst: inspects source records, rules, confidence signals, failures, system metrics and decisions.
- Developer/operator: runs and maintains the system; validates adapters and contracts.

## Product invariants
- A facility's physical identity is distinct from its commercial account and ownership relationship.
- CRM is authoritative for existing account IDs, billing, and applied changes; external sources provide evidence of current facility listings.
- Deterministic rules produce proposals; optional AI explains, analyzes secondary evidence and offers recommendations, never adjudicates or mutates.
- Only a human can authorize each concretely specified mutation. Revalidate immediately before execution.
- Preserve financial history, never silently merge/delete records, and treat absence as uncertain evidence.
- Decisions and execution results survive restarts; unchanged decided proposals do not reappear.
- Learning proposes versioned rule changes, tested on fixtures and explicitly promoted by an analyst.

## Feature families
Ingestion and coverage; identity resolution; discrepancy classification; ownership transitions; duplicate handling; evidence and review; safely executed changes; state and audit; daily operation; facility explorer and timeline; analytics; advisory AI, feedback and controlled calibration.

## Scope boundary
No frontend implementation in the backend development track. Deliver a standalone TypeScript/React functional handoff with API contracts, fixtures, states, and tests. No autonomous CRM write, production hosting, or arbitrary-site automation in the initial scope. Configurable operator adapters are in scope; additional source-specific adapter implementations are not promised.

## Prioritization
Core: full source extraction, CRM read, deterministic classification, human review, guarded execution, durable decisions, scheduling and tests.
Differentiators: run health, filtering, history, evidence explanations, analytics and failure recovery.
Controlled learning and extensibility: specify comprehensively; promote to implementation only after core acceptance.

## Success
A verified reconciliation run, correct and explainable authorized changes, safe repeat execution, clear error handling and a reproducible technical walkthrough. Numerical targets and source-specific mappings will be confirmed against authorized private inputs, not guessed.
