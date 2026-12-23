# How the system fits together

The application is deliberately small: one Python service, one React web interface and one local SQLite database. No separate worker fleet or model infrastructure is required.

```mermaid
flowchart TD
    W[Operator website] --> P[Python read and matching pipeline]
    C[CRM read API] --> P
    P --> D[(SQLite evidence and proposals)]
    D --> A[Local FastAPI service]
    A <--> U[React review workspace]
    U --> H[Explicit human decision]
    H --> E[Guarded execution and readback]
    E --> C
    E --> D
    D --> G[Optional safe evidence summary]
    G <--> M[Gemini free-tier API]
```

The CRM remains the authority for account records. The website is an observation about facility listings. SQLite is the application's working memory, not a replacement CRM. The frontend speaks to the local API only. Credentials are held in the backend process.

## Learn each part

- [Data architecture](DATA_ARCHITECTURE.md): tables, relationships and JSON.
- [Code map](../engineering/MODULE_REGISTRY.md): where logic lives.
- [Local API](../frontend/API_CONTRACTS.md): request paths, errors and response types.
- [Approval and execution](EXECUTION_SPEC.md): why reading and writing are deliberately separate.

The daily schedule runs the same Python pipeline as manual operation. Only an explicit human approval may start remote execution; even that is refused when writes are disabled. Gemini cannot reach the writer or the rule promotion function.
