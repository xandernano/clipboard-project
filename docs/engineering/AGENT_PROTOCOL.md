# How development work was directed and checked

AI tools were used as coding collaborators. They do not replace the maintainer's judgment. Each task is limited by the already agreed scope and uses invented data unless a private read-only check is expressly authorized.

## Before changing code

1. Name the business problem, requirement and relevant flow.
2. Specify inputs, expected outputs, allowed paths, dependencies and failure cases.
3. Say what is outside scope. Do not add another service, model or dependency merely because it is possible.
4. Define a test that would fail if the change were wrong.

## After implementation

Inspect the actual diff and explain consequential lines. Run the specified tests, including at least one adverse case. Check logs for secrets, public files for private records, and interfaces for contract changes. Keep results and gaps in the QA record and major trade-offs in the decision log. Make a small meaningful Git commit only when the change is understood.

Never give a model write authority or real CRM data to the unpaid Gemini service. Test with isolated inputs. The app supports Gemini only; fallback is deterministic logic, not another model. No unrequested scope or autonomous model promotion.

See [work packages](WORK_PACKAGES.md), [documentation standard](../DOCUMENTATION_STANDARD.md) and [test guide](TEST_MASTER_PLAN.md).
