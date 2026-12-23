# Traceability matrix

Status: planned; no tests have been executed. Expand each row into concrete test IDs and source paths as packages are implemented.

| Requirements | Flows | Modules | Planned acceptance evidence |
|---|---|---|---|
| R01–R03 | F02–F05 | M02–M05,M07 | Complete discovery fixture; pagination; normalization preserves raw source |
| R04–R05 | F07–F09 | M08,M09 | Rebrand, ambiguous/address conflict, duplicate and absent fixture cases |
| R06,R10 | F10–F11 | M10–M12 | Stable revision fingerprint; unchanged decision suppression |
| R07,R08 | F12,F14–F16 | M12,M13,M19 | No write without approval; stale proposal blocked |
| R09,R11 | F17–F18 | M10,M13 | Protected account preservation; simulated partial write and timeout recovery |
| R12,R15 | F06,F21,F22 | M16,M17,M20 | Failed source blocks absence actions; recurring run config; metric correctness |
| R13,R16 | F19,F20 | M07,M18 | Readback and observed event provenance |
| R14 | F24 | M19 | OpenAPI contract and synthetic integration tests |
| R17,R18 | F13,F23 | M14,M15 | AI optional; no authority; calibration evaluated and explicitly promoted |
| R19,R20 | F01,F25 | All | Reproducible local setup, runbook, secret scan and no private data |

Test outcomes must state test command, commit, fixture, expected vs observed result, and unresolved limitations.
