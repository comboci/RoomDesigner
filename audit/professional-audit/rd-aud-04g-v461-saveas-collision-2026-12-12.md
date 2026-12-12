# V461 — RD-AUD-04G: Save As identity collision guard and Profile fault coverage

Baseline: d77ae7aa56fc5a84757859ab6ba381f710ce793d (V460), tree 565f9f87249e52ce81b2baa218aaf2cb49fa3400, index blob 74c0bbe7aec4b58319800243933993ca9f1225e6. During RD-AUD-04F continuation the main ref advanced from V459 to V460. The earlier prepared candidate was not published. Re-read the new HEAD, its actual source, report and tests; preserve its already published correction and do not rewrite or duplicate V460.

## RD461-01 — deterministic identity collision at Save As
V460 generates the new document ID using uid() but does not check it against the active project or the existing Profile registry. In fault-injection tests, returning the active ID or an unrelated stored Profile ID makes Save As accept an identity collision, reset its revision history and potentially replace a saved Profile. These are deterministic injected generator outputs, not evidence that a production random UUID collision has occurred. V461 rejects these collisions before creating the Revision candidate or writing Profile/primary/journal, tells the user to request Save As again, and preserves both the active document and existing registry. No implicit renumbering, overwrite, automatic retry or change to the ID generation algorithm. Existing V460 handling of own registry keys and invalid legacy IDs remains intact.

## Executed paired evidence
New tests/revision-saveas-collision-v461.test.cjs: actual extracted V460 and V461 saveLocal, safeStorage, saveAuto, Revision/History and portable helpers with controlled storage and ID generator dependencies.
- V460: 5/7 PASS, 2/7 FAIL (active identity collision and unrelated Profile identity collision).
- V461: 7/7 PASS (both collision rejections; two prototype-named valid own Profile cases; three rd_profiles quota rollback controls).
- V460 published 161 distinct scoped checks freshly executed on the exact candidate V461 blob. All pass.

| Existing suite | Candidate |
|---|---:|
| V450 | 13/13 PASS |
| V451 | 7/7 PASS |
| V452 | 22/22 PASS |
| V453 | 20/20 PASS |
| V454 | 13/13 PASS |
| V455 | 18/18 PASS |
| V456 | 15/15 PASS |
| V457 | 19/19 PASS |
| V458 | 8/8 PASS |
| V459 | 12/12 PASS |
| V460 | 8/8 PASS |
| N7 legacy Startup Recovery | 6/6 PASS |
| V461 new | 7/7 PASS |

Total 168/168 distinct scoped checks, 0 candidate failures. Two nonempty inline scripts and the new CJS fixture compile as JavaScript. Candidate source blob ccba98b91049c609b4d79842ffb6e77e3aa1200e; new test blob 7a174acf10fcce281a9101adedd270000ee5b124. V8 execution uses in-memory adapters for node:test/assert/fs/path/vm/structuredClone/process and browser/storage/mirror dependencies; some inherited checks are source contracts. No native full suite or actual DOM/IndexedDB tests claimed.

## Boundaries and closure
V449 graphics, stage-3 Closure and all prior stage-4 reports/fixtures preserved. No change to NRD schema, archive retention, historical SVG/image budgets, 20 embedded Revision limit or 60-entry/32 MiB soft operation-history bound. Inventory/checkpoint updated for exact candidate tree, no broad sequential static review credit. V460 multiple-of-five maintenance status retained. Full native npm test, real Chromium DOM/editor, actual quota and IndexedDB transactions/abort/reload/crash, physical archive picker and NRD reopen, browser heap, real large NRD/cross-device, old V409 fixture suite, independent V449 visual rerun and owner acceptance remain NOT_RUN. Direct GitHub clone failed DNS in this continuation; earlier actual Chromium setup was blocked by environment policy as documented by V459. Stage 3 and Stage 4 full runtime acceptance remain pending. No deploy and no intentional Actions invocation; commit uses [skip ci].
