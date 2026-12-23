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
- Allow a reviewer to select an alternative match or manually enter eligible proposed field values with evidence/rationale (not a general CRM editor). Preserve the original proposal and evidence, validate edits, create a distinct immutable revision, and require a new human decision.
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

## Confirmed identity resolution (Round 3)
Search facility accounts across all CRM parents. Normalize names and addresses, preserving raw values and provenance. Deterministic weighted signals score identity and expose conflicts; missing evidence is unknown, not a mismatch. Strong contradictions require corroboration and unresolved near-ties require reviewer resolution. Keep physical facility identity distinct from current, historical and duplicate commercial accounts. Present independent identity, ownership and proposed-change evidence/confidence with hard execution eligibility. Matching weights and thresholds are configurable, versioned and validated with fixtures; Gemini summarizes permitted evidence but never adjudicates. See [MATCHING_SPEC](MATCHING_SPEC.md).

## Confirmed business policy (Round 4)
Deterministic classification distinguishes unchanged, correction, direct re-parent, create, duplicate, absent/uncertain, protected ownership transition and ambiguous outcomes. Resolve identity and history before ownership policy. Correct only evidenced supported fields, group compatible changes and protect commercial history. Verified absence alone prompts review rather than automatic retirement. Missing or invalid required financial data blocks parent changes. When required financial protection applies, preserve the predecessor and create and link the current successor. See BUSINESS_RULES for precedence and acceptance criteria.

## AI role — confirmed breadth
Gemini is not limited to a text summary. Within R17/F13/M14 it can offer secondary evidence analysis, highlight conflicts and alternatives, suggest reviewer actions and investigation questions, explain risks, summarize run patterns, and assist evaluation of historical reviewer decisions under controlled learning. The deterministic match, classification, policy eligibility, revision generation, approval and write execution remain independent of Gemini. AI never selects or decides a final record, changes rules or promotes versions, and never executes a mutation. Human decisions and validated rule promotions remain explicit. Only permitted inputs qualify for the free API; unsupported/failed requests use deterministic fallback.

## Confirmed approval and execution (Round 5)
The reviewer sees exact operation preview and explicitly approves or rejects an immutable revision. Individual approve initiates guarded execution without redundant second confirmation; selected bulk approval still previews the exact selected revisions and requires explicit authorization. Persist the decision before any remote write. Re-read remote preconditions and required billing data; changed material evidence or unsafe conditions block execution and require a fresh decision. Suppress unchanged decided proposals with a stable semantic fingerprint, independent of run timestamps. Track durable execution attempts, per-operation checkpoints and remote IDs; never blindly retry an unknown create. Recover only unfinished, still-valid operations within recorded authorization. Serialize conflicting operations with simple database constraints/locking, verify each applied result through remote reads, and preserve before/after evidence and partial outcomes. See EXECUTION_SPEC for operating and technical procedures.

## Confirmed Gemini integration and controlled learning (Round 6)
Use only the Gemini Developer API free tier, with an available configurable model and backend-only key; no local or other model/provider or paid billing. Generate bounded on-demand advisory analyses and an optional daily digest, reusing valid results for the same evidence/prompt/model version. Send only permitted non-confidential, non-sensitive, non-personal representations or synthetic data. Validate structured JSON, supporting evidence references and uncertainty; persist safe trace metadata and distinguish unavailable/invalid output. Gemini may give secondary evidence/conflict/alternative analysis, risk and investigation questions, suggested reviewer actions and learning-pattern analysis. It cannot decide, classify authoritatively, approve, mutate, or change/publish rules. If unavailable or data not permitted, deterministic non-AI explanations replace model analysis, without affecting review. Learning uses reviewer outcomes as feedback (not assumed truth), evaluated against explicit fixture labels, comparison metrics and regression cases before explicit human version promotion. No tuning, RAG, vector DB, alternative providers or extra ML infrastructure.

## Confirmed backend/data architecture (Round 7)
One modular Python application, FastAPI and Pydantic for typed contracts, SQLite through direct sqlite3 SQL for local state, HTTPX for transport, Beautiful Soup for scraping, RapidFuzz for similarity, Pytest for tests, and TypeScript/React/Vite consuming application OpenAPI. Use versioned settings, local-only backend credentials, constrained frontend origins, persistent run status, shared pipeline and consistent typed errors. No extra infrastructure. See DATA_ARCHITECTURE and API_CONTRACTS. The local application contract v0.1 is a validated candidate, not a running backend. Upstream connector field mappings remain private and must be verified separately; no raw upstream spec or live records are committed.

## Confirmed operations (Round 8)
The daily schedule is configurable and documented without live deployment; scheduled, manual and targeted runs invoke the common read-only pipeline. Persistent health checks track source coverage, errors, CRM census, matching and proposal mix. Failed/incomplete or targeted ingestion blocks unsupported full-scope absence proposals. Run comparisons and analytics derive from SQLite with denominators and timestamps. Gemini digests remain advisory and never affect run success. Record failures and support safe investigation and explicit recovery; no automated CRM mutations. No further scope discovery is required for foundation development.

## Scope control — locked
The confirmed scope is the product ceiling, not a backlog invitation. Subsequent discovery must clarify existing feature behavior, contracts and required tests only. Do not add features, integrations, extra deployment infrastructure, or separate services merely because they are technically possible. Prioritize the assessment-aligned core, then the previously confirmed differentiators. Defer nice-to-have elaboration. Any proposed net-new capability requires explicit approval and identification of the feature, time or complexity it displaces. If a choice is immaterial, choose the simplest safe option and record it.

## Gemini advisory integration — locked
Implement one real server-side Gemini Developer API adapter targeting an available free-tier model, inside existing M14/F13/R17. It summarizes deterministic evidence, explains conflicts, provides advisory reviewer suggestions, and may summarize a daily digest or evaluation findings within already agreed scope. It never calculates authoritative matches, changes policy, approves, writes, or trains/promotes rules. Use only permitted non-sensitive, non-confidential, non-personal input (synthetic fixtures or approved non-confidential abstractions), not raw CRM snapshots, billing records, credentials, private source instructions or confidential data. If a request is not safe, a key is missing, or the provider is unavailable/rate-limited, use deterministic local evidence explanations; core functions remain operational. API key is local backend configuration, never browser/public Git; model selection, quotas and terms are verified at implementation. No paid account or provider expansion is required or authorized. See Google's official pricing and terms: https://ai.google.dev/gemini-api/docs/pricing and https://ai.google.dev/gemini-api/terms.

## Success
A verified reconciliation run, correct and explainable authorized changes, safe repeat execution, clear error handling and a reproducible technical walkthrough. Numerical targets and source-specific mappings will be confirmed against authorized private inputs, not guessed.
