# System architecture — proposed

One modular Python application with an HTTP API and durable SQL state, not separately deployed microservices. The TypeScript frontend consumes the application API and never holds a CRM credential.

```mermaid
flowchart TD
  W[Operator website] --> A[Discovery and extraction]
  C[CRM API] --> B[Read-only CRM client]
  A --> N[Normalization and snapshots]
  B --> N
  N --> H[Run-health gate]
  H --> M[Entity resolution]
  M --> P[Business policy and proposals]
  P --> S[(State and evidence)]
  S --> V[Application API and reviewer workspace]
  S --> I[Optional AI advisory]
  I --> V
  V --> D{Explicit human decision}
  D -->|Reject| S
  D -->|Approve| E[Execution revalidation]
  E -->|Stale or unsafe| S
  E -->|Valid| G[Guarded CRM writes]
  G --> C
  G --> Q[Readback and audit]
  Q --> S
```

## Authority
- Scraper and CRM reader are read-only.
- Matching identifies candidates and evidence, policy maps those results to an operation.
- The proposal is immutable at review time; changing its payload creates a new revision.
- Execution owns authorization checks, remote preconditions and operation checkpoints.
- AI is advisory; neither AI nor frontend can call the write client.
- Scheduling generates proposals only, with no automatic approvals.
- Persistence, monitoring and audit support all stages.

## Implementation split
Python + SQL backend proposed; TypeScript / React proposed frontend. Publish an OpenAPI contract after discovery, along with synthetic fixtures. Validate source-specific API mappings privately.

## Architectural questions
Configuration design, schema details, scope of UI role separation, confidence formula, history semantics and API conventions remain open; see intent registry.
