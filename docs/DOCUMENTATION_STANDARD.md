# Documentation and SOP standard

**Status:** Confirmed documentation convention. Applies to all existing and future project documentation, prompts, code comments, operator instructions, and handoff artifacts.

## Audience and voice
Write for reusable roles: operator, reviewer, analyst, developer, maintainer, or administrator. Never address or name a particular individual. Avoid second-person coaching specific to a candidate or employee. Use professional, neutral, action-oriented language. Define domain and programming terminology on first use. Distinguish actions possible through the UI from actions requiring code, terminal, or administrative access.

## Document structure
- Purpose, scope, audience, prerequisites and authority.
- Plain-language overview and why the procedure matters.
- Ordered actions with actual controls, expected outputs and decision criteria.
- Stop conditions, exception handling, recovery and escalation.
- Technical appendix: precise file paths, functions, interfaces, actual code excerpts with line/commit references when available, input/output examples and tests.
- Safe change guide: both nontechnical configuration/UI changes (when implemented) and technical edits, with before/after examples, invariants and verification.
- Requirements/flow/module/test identifiers and change history.

## Accuracy
Do not assert implementation, code locations, test results, or working controls before verification. Mark proposed, confirmed, implemented, verified and deferred items separately. Do not invent a no-code control; document manual or developer procedures when needed. Never expose secrets, personal names, live private datasets, or proprietary source instructions in public documents. Preserve sanitized decisions and reproducible evidence rather than raw conversations.

## Quality gate
A nontechnical reader can understand purpose and perform the permitted workflow. A technical reader can locate the relevant code, explain execution and modify it safely. A maintainer can reproduce checks and diagnose failure without undocumented context.
