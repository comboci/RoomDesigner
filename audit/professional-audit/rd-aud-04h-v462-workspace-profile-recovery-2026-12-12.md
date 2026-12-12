# V462 — RD-AUD-04H: Workspace Recovery and saved Profile identity consistency

Baseline main: a9066f0a0d70a33450af8fe08dfc5a1b2905cceb (V461), tree 6ee39560a2efc90018909a60eb76691546deb3a9, index blob ccba98b91049c609b4d79842ffb6e77e3aa1200e. V449 graphics and stage-3 scoped closure preserved; no change to previously accepted stage-4 fixes.

## RD462-01 — recovery rejects a Profile identity accepted by Revision Save

V460/V461 correctly publish document IDs as own data-properties in the Profile registry, including prototype-named IDs. The workspace restore preflight, however, parses rd_profiles using the generic unsafe-key reviver. Valid, checksummed workspace records containing an own Profile named "__proto__", "prototype" or "constructor" are rejected even when the document ID exactly matches the registry key. This is a deterministic recovery availability defect, not proof of deleted drawing bytes or a production collision.

V462 leaves the generic unsafe-key reviver in place for every non-registry input. Only the root keys of rd_profiles are interpreted as document IDs. The specialized parse never copies those keys using assignment; all nested reserved keys still fail closed. Existing workspace record checksum, registry shape, ID equality, geometry, Revision, SVG/resource and compatibility checks remain in place. No automatic migration or weakening of nested-key validation, no change to document ID format, Retention policy or storage authority.

## Executed paired evidence

New tests/revision-workspace-profile-v462.test.cjs: actual extracted parseWorkspaceData and validateWorkspaceRestoreTarget from the exact pinned HTML, actual storage-safety.js record construction/checksum/validation, with in-memory dependencies for import, SVG and connection/catalog helpers. V8 adapter supplies node:test/assert/fs/path/vm/structuredClone/process; native full repository suite and real browser were not run.

- V461: 12/15 PASS, 3/15 FAIL (valid own "__proto__", "prototype", "constructor" Profiles rejected).
- V462 candidate: 15/15 PASS, 0 FAIL. Normal and toString IDs, nested unsafe keys, non-registry root unsafe keys, mismatch, unsafe active drawing, invalid registry array and absent registry controls pass.
- Existing V450–V461 and N7 fixtures rerun on candidate: 168/168 PASS. Distinct total 183/183 PASS, 0 candidate FAIL.
- Two nonempty inline scripts and the new CJS fixture compile as JavaScript in the V8 adapter.

| Suite | Candidate scoped checks |
|---|---:|
| V450 | 13/13 |
| V451 | 7/7 |
| V452 | 22/22 |
| V453 | 20/20 |
| V454 | 13/13 |
| V455 | 18/18 |
| V456 | 15/15 |
| V457 | 19/19 |
| V458 | 8/8 |
| V459 | 12/12 |
| V460 | 8/8 |
| V461 | 7/7 |
| N7 legacy Startup Recovery | 6/6 |
| V462 workspace identity | 15/15 |

Candidate index blob 5b1086c8c4f1bf050d2eb7976ad8bf88ba6e61bc; new fixture blob 316244ecfaf7dfba6097824b662c427b57a46054. Scoped checks do not constitute full native Node, DOM, or real IndexedDB validation.

## Closure boundary and outstanding verification

Direct git ls-remote failed DNS in this environment. Native Node v22.16.0 and Chromium were available, but Chromium navigation to a local test origin was rejected by environment policy (ERR_BLOCKED_BY_ADMINISTRATOR). No real browser storage assertions ran. NOT_RUN: native full npm suite, real Chromium/Safari UI/editor, actual LocalStorage quota, IndexedDB commit/abort/reload/crash, physical archive picker/reopen, real large NRD/cross-device and browser heap, older V409 fixture suite, independent V449 visual rerun and owner acceptance. Earlier legacy backupMap/connection-model cable migration observation requires separate real browser confirmation; permanent loss was not established and no claim of correction is made here.

Stage 3 and Stage 4 full runtime acceptance remain pending. No new broad sequential source audit credit; exact inventory/checkpoint updated. No Deploy, no intentional Actions invocation; commit uses [skip ci].
