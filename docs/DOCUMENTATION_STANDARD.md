# How to write a useful project guide

Write for someone opening the project for the first time. Use familiar words, explain why an action matters, and let the reader choose how much technical detail to read. Never name an individual or assume knowledge of earlier conversations.

## A useful order

1. Say what the guide helps accomplish and when to use it.
2. Explain the business problem in plain English.
3. Give numbered steps with real screen labels or commands, what success looks like, and when to stop.
4. For developers, point to the actual file and function, walk through the important lines in order, and explain inputs and outputs.
5. Show a small, safe change and a test to confirm it. Include a failure case and how to undo the local change.
6. Link the relevant requirement and current test evidence. Distinguish what was tested, planned or still unverified.

## Rules for maintaining the guides

- Put common steps in one guide and link to it rather than copying it into five others.
- Define unfamiliar terms at first use. Keep precise SQL, Python and API details where they teach something.
- Never describe a nonexistent UI control or invent test results. Keep sample records in test fixtures only.
- Keep private credentials, source data and personal names out of Git, prompts, screenshots and logs.
- When implementation differs from the original plan, explain why in the decision log and the QA record. Git history preserves earlier drafts.
