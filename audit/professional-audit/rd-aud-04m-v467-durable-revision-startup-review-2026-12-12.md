# V467 — RD-AUD-04M: durable Revision startup, manual review and cross-store arbitration

Baseline main: d0040887cecdc11b7759b63262ed5d0687975989 (V466); tree b5d9f13e01939a149741e342b507119f728759fd; index blob ee8299f31333da68eed5bcf7cbb756b58379264b. Preserve V449 graphics, all previous scoped fixes, stage 3 scoped closure and unresolved runtime gates. Stage 4 remains OPEN.

## RD467-01 — startup Revision proof
V466 trusted the safeStorage read-through view for exact and continued Revision startup decisions. A shadowed or denied read of rd_last, rd_profiles or rd_pending_revision could authorize cleanup despite different or unavailable durable data. Capture the raw intent before parsing, validate its schema, verify both journal keys plus exact direct current drawing and Profile bytes, use the captured values for the checksum/continuation proof, validate the current drawing, recheck before cleanup and verify physical absence of both journal keys. Uncertain evidence retains the journal and blocks recovery writes. Legacy v1 remains non-destructive.

## RD467-02 — rollback and Revision preflight
An invalid/missing current drawing was sufficient to replay a Revision undo journal at startup, even over an independent Profile registry or malformed third-state drawing. Restore only absent or known transaction drawing bytes and known previous/expected Profile state; verify journal ownership before each restore and verify resulting bytes. Retain recovery intent for explicit mirror review. SaveLocal now directly verifies the original bytes and absence of either journal before staging, captures the original intent bytes rather than re-reading potentially replaced intent after failure, checks transaction ownership and exact known prior/staged bytes before rollback, and directly verifies restoration and absence after cleanup. Strict failed primary save never writes a compensating mirror; read-only mirror comparison remains mandatory. This is a conservative preservation decision, not an automatic selection of a newer store.

## RD467-03 — hidden, simultaneous and replaced journals
Recovery guards detect a readable durable intent even if a failed removal or volatile view hides it. Autosave rejects simultaneous or hidden intent and unverified Revision preflight before primary writes, requires opposite journal absence and directly proven bytes at mirror completion, and reports replaced/uncertain or incomplete proof. The explicit recovery write block survives loss of observable journals until recovery is proven; valid exact/continued commits and normal no-journal volatile fallback remain available where no unresolved recovery is known.

## RD467-04 — explicit Manual Recovery
Capture both journal keys, including absent keys, at the click rather than when the button was created. Export both read-through and direct durable evidence, including denied-read key names. A shadowed or unavailable direct read permits evidence export but not deletion. Validate supported file outcomes (true/requested), explicit confirmation, both journal keys, captured related local bytes and unchanged mirror through every asynchronous boundary and before each removal. Only reviewed journal(s) may be removed; verify direct absence and require fresh startup before releasing the write gate. If any data or mirror changes, leave remaining evidence untouched. A requested download is not proof of a physical file; user confirmation remains required.

## RD467-05 — cross-store gate
Before selecting/displaying any available local or mirror recovery evidence, prove the direct local drawing and absence of both journals. Recheck before releasing the gate, including after mirror recovery. The explicit divergence backup now verifies exact local related bytes and both journal absences before export and final acceptance. Independent valid local/IDB documents are never ranked by generation sidecars; no new authority schema or migration, no automatic overwrite of an independent valid mirror. Actual physical storage, browser writer lock and cross-tab races remain untested.

## Scoped V8 evidence
New tests/revision-startup-review-v467.test.cjs: 49 deterministic cases executing actual extracted startup decisions, safeStorage, saveAuto, manual review and cross-store gate with Map storage, read denial/shadow faults and minimal DOM/mirror adapters. V466 14/49 PASS, 35 FAIL; V467 49/49 PASS. Three further same-session preflight/rollback cases in V452: V466 1/3, V467 3/3. Combined 52 new checks: baseline 15/52 PASS, 37 FAIL; candidate 52/52 PASS. These are synthetic injected failures, not observed production losses.

| Candidate suite | Result |
|---|---:|
| V467 Startup/Review/Cross-store | 49/49 |
| V459 Revision startup identity | 12/12 |
| V452 Revision rollback/startup (3 new) | 25/25 |
| V465 Revision durable journal | 10/10 |
| V458 Revision continuation | 8/8 |
| V457 Revision retention | 19/19 |
| V460 Profile identity | 8/8 |
| V461 Save As collision | 7/7 |
| V466 durable Import journal | 39/39 |
| V450 NRD recovery | 13/13 |
| V453 Project transition | 20/20 |
| V454 Project closure | 16/16 |
| Total distinct scoped cases | 226/226 |

174 inherited targeted controls rerun, all PASS; previous V466 167 and V465 229 results retained as historical evidence, not all freshly rerun in this slice. V459 and V465 fixture dependency extraction adjusted to load direct proof helpers; V452 read-only rollback snippet receives actual helper plus map-backed direct read and original journal raw. An initial new manual-review DOM adapter omitted style (20 adapter failures on candidate, not product failures); corrected adapter and reran. Initial V452 fixture edits had two quoting errors, corrected and rerun; not counted as passed attempts. Both final candidate inline scripts compile in V8. Candidate index blob fbc60d3423f746ea21e4fb19185e31ffd6964beb; new fixture 3221bc1ba0ec36cab1483f8a0ef702fad6b20392; V452 fixture 9eb442998d36e48056634bed48ece2e9ec09a802; V459 fixture 955b619f93e0a08412a018f3885a62ca7dcff6ad; V465 fixture 6342b311fbc885da24828e5ebd541c5944602a69.

V8 extraction uses adapted node:test/assert/fs/path/structuredClone and minimal browser/mirror mocks; no native full suite, actual DOM or IndexedDB transaction. Native full npm, build, real Chromium/Safari/IndexedDB transactions/abort/reload, real quota/cross-tab/writer lock, actual backupMap, physical archive picker/reopen, real large NRD/cross-device, heap, independent V449 visual rerun and owner acceptance NOT_RUN. No deployment, no intentional Actions invocation; commit uses [skip ci]. Stage 3 runtime gate pending unchanged. No broad sequential static review credit. Inventory and checkpoint synchronized with exact changed Git blobs, V470 next prospective maintenance boundary.

## Next: RD-AUD-04N
Audit remaining recovery-path uncertainty and journal cleanup postconditions across Import, workspace restore and startup migration boundaries: direct durable absence after every successful removal, competing workspace intent/receipt handling, and safe preservation before any legacy migration or automatic rollback. Do not activate ordinary Autosave authority cutover without isolated runtime acceptance. Keep Stage 4 OPEN.
