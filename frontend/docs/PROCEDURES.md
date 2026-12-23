# Operating procedures

**Purpose:** describe each action a person can take in the interface. **Audience:** reviewers, analysts, operators. **Prerequisite:** access to the prototype. **Authority:** a reviewer may approve or reject. No role can write to the CRM directly. **Status:** implemented on fictional data.

## Terms
- **Proposal:** a suggested change with its evidence.
- **Revision:** a fixed version of a proposal. A decision applies to one revision only.
- **Precondition:** something that must still be true at the moment of writing.
- **Readback:** reading the record again after a write to confirm it.
- **Protected history:** past activity that must stay with the original account.

## Review a proposal
1. Select **Review queue**. The list opens on proposals that need a decision.
2. Narrow the list with the type buttons, the search box or the menus. Expected: the count above the list changes. Data does not.
3. Select a proposal.
4. Read the field comparison. An unbroken bar means both sources agree. A split bar means they differ.
5. Read **What would be written**, **Evidence** and the policy note.
6. Decide:
   - The evidence supports the change: approve.
   - The evidence is wrong or the sources describe different facilities: reject.
   - The evidence is unclear: leave it pending and escalate to an analyst.

**Stop** if a yellow note lists evidence that points the other way and it cannot be explained.

## Approve
1. Select **Approve revision N**.
2. Read every listed write and every condition. A write to the CRM may not be reversible.
3. Select **Approve revision N** again to record it, or **Cancel**.
4. Expected: the page shows **Approved** and an execution panel. The change is complete only when the panel reads **Verified in the CRM**.

## Reject
1. Select **Reject**. Enter a reason if one would help the next reader.
2. Select **Reject revision N**. Expected: **Rejected**, and nothing is sent to the CRM.

## When execution does not finish
| Panel | Meaning | Action |
|---|---|---|
| The record changed after approval | Nothing was written | Select **Review revision N**, check what changed, decide again |
| Stopped before writing anything | The CRM is unchanged | Report it to a maintainer. There is no retry in the interface |
| Partly applied, recovery needed | A write is confirmed or unknown | **Do not approve anything else for this facility.** Give the correlation ID to a maintainer |

## Check a run
1. Select **Runs**, then a run.
2. Read **Checks**. If any did not pass, do not treat a missing facility as closed.

## Trace what happened
1. Select **Audit log** and enter a proposal, facility or correlation ID.
2. Select an event for its policy version, revision and before and after values.

## Inspect other states (prototype only)
1. Select **Simulation**.
2. Choose what views receive, or how the next approval turns out.
3. Select **Reset all fictional data** to start over. Reloading the page also resets it.
