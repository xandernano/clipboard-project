# Web interface

React, TypeScript and Vite provide the review workspace. The Python service owns matching, rules, decisions and CRM access. The browser reads live local API results, not a preview dataset.

## Start

Start the backend using the [root setup guide](../README.md), then open a second terminal:

```sh
cd frontend
npm ci
npm run dev
```

Visit http://localhost:5173. The local API defaults to http://127.0.0.1:8765/api/v1. If the API uses a different localhost port, copy `.env.example` to `.env.local` and adjust the URL. Restart Vite. Never put CRM or Gemini keys in a frontend environment file.

## Learn and test

- [Review and operation](docs/PROCEDURES.md)
- [Screen map](docs/VIEWS.md)
- [Frontend code](docs/TECHNICAL.md)
- [Design system](docs/DESIGN.md)

Run `npm run build` and `npm test`. Browser QA uses a separate test entry with invented fixtures or an isolated seeded local service; it does not contact the assessment CRM. The usual application never falls back to these fixtures.
