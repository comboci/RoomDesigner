# V468 — RD-AUD-04N: durable cleanup, workspace restore and startup migration boundaries

Baseline main: 5d549a65093a4a0965f0edea8e17738b03885999 (V467); tree 67c894654333c21a2b2cd2f88d2d5f436f85d7ba; index blob fbc60d3423f746ea21e4fb19185e31ffd6964beb. Preserve V449 graphics, all previous scoped fixes, stage 3 scoped closure and unresolved runtime gates. Stage 4 remains OPEN.

## RD468-01 — direct journal and PDF marker removal postconditions
V467 could treat a successful removeItem API return as durable Import Journal removal, including no-op removal or read denial after deletion. Central cleanup now directly verifies the captured journal and other legacy journal, rejects a competing workspace marker, removes only the named journal, proves direct absence and unchanged other journal, and retains captured evidence for uncertain readback. The recovery write gate is not released on uncertainty. PDF marker cleanup also verifies exact ownership, both legacy journal absences, current drawing and direct marker absence after removal. A removal already performed cannot always be reversed or proven durable; failure is reported as uncertainty, not a guarantee of continued physical presence.

## RD468-02 — Import preflight and rollback authority
Require direct readback of durable staged intent before writing NRD/PDF payloads; check known previous/staged bytes and journal ownership during NRD projection and restoration. PDF primary and commit marker writes require direct transaction proof; rollback does not overwrite independent third-state bytes or manufacture a fallback for an unauthorized restore. Startup binds parsed intent to the captured raw journal, computes commit proof from one verified snapshot, and limits rollback to absent/known transaction states, checking ownership and durable restoration. Unknown independent or corrupt data remain for explicit recovery. A present valid newer drawing is not discarded. No format/checksum change.

## RD468-03 — Workspace Restore projection ordering
V467 applied local workspace projection before comparing the current durable IDB intent/checkpoint/mirror to the recorded prior authority. On conflict, local data could already be changed. V468 performs the exact authority/receipt/history comparison inside the IDB readwrite transaction before projecting any LocalStorage key, then checks each local key and marker/legacy-journal exclusion before publishing the archive, final authority and receipt. LocalStorage and IDB remain distinct stores; IDB transaction abort does not roll back already performed LocalStorage writes. Those partial writes remain recoverable through the durable intent and marker, and unknown third states are never overwritten.

## RD468-04 — competing workspace intent/receipt and cleanup
Include receipt in the captured workspace authority, reject same-ID history/receipt collision before staging or projection, and verify the prepare marker and original local bytes in the staging transaction. Resume rechecks marker after reading control. Completed receipt verification and marker removal run under the same read transaction, with local readback and legacy-journal exclusion. A prepare marker with conflicting receipt/history is retained. Failed staging cannot release the editor gate based only on absence of a local marker: the current IDB authority, direct local capture, editor identity/epoch/queue and absence of recovery intent must be proven unchanged. No automatic normal Autosave authority cutover.

## RD468-05 — startup preservation and migration barrier
Preserve pre-mutation local recovery evidence even when model release markers are current and an Import/Revision Journal is pending; preserve mirror before migration or recovery. Recheck direct local capture and competing workspace intent after asynchronous preservation. Do not initialize/migrate equipment or connection model while recovery is pending or uncertain. A clean journal resolution that had deferred legacy migration requires reload before enabling the editor. Connection migration uses direct readback with invalid-data and journal guards, not read-through fallback as persistence evidence. Forced local archiving can consume additional quota; if an archive cannot be durably preserved, startup stops rather than proceeding destructively. No new migration schema or archive pruning policy.

## Scoped V8 evidence
44 new deterministic cases: 11 Import durability/cleanup additions to V466 (baseline 1/11), 3 NRD projection/rollback additions to V454 (baseline 0/3), 2 PDF projection/rollback additions (baseline 0/2), and 28 new workspace/receipt/migration/UI gate cases (baseline 7/28). Combined V467 8/44 PASS, 36 FAIL; V468 44/44 PASS. Fault-injection observations are synthetic, not evidence that these losses occurred in production.

| Candidate suite | Result |
|---|---:|
| V468 workspace/migration boundaries | 28/28 |
| V466 Import journal, including 11 new | 50/50 |
| V467 Revision startup/manual review | 49/49 |
| V452 Revision rollback/startup | 25/25 |
| V465 Revision durable journal | 10/10 |
| V459 Revision startup identity | 12/12 |
| V458 Revision continuation | 8/8 |
| V457 Revision retention | 19/19 |
| V460 Profile identity | 8/8 |
| V461 Save As collision | 7/7 |
| V450 NRD recovery | 13/13 |
| V453 Project transition | 20/20 |
| V454 Project closure, including 3 new | 19/19 |
| Import validation | 21/21 |
| Portable NRD assets | 10/10 |
| PDF resource budget, including 2 new | 18/18 |
| Primary storage failure | 3/3 |
| Total distinct scoped cases | 320/320 |

276 inherited targeted controls rerun, all PASS; 44 new cases. V467 fixture extraction boundary updated for new startup gate; V466/V454/PDF fixtures extended; import validation and portable asset fixtures load actual new helper dependencies. Initial V467 fixture extraction failed because the old end delimiter changed; corrected and reran all 49. Initial primary-failure adapter did not expose concatenated functions (both baseline and candidate 3 failures); corrected adapter, both 3/3. Neither adapter failure is counted as a product defect or pass. All final scoped cases executed against the final candidate blobs. Both inline scripts and storage-safety module compile in V8.

Candidate index blob ca5129abaa07e9bd23af7216ef199be513b75e6f; storage-safety blob 4ed7e9d3b37d8ad491c98a84c1df95df8a96fa68; new workspace fixture e241f58d21acc84bacb52e9715eaddd72fa8a1a1. Storage-safety cache reference updated to v=468; package and app version synchronized.

V8 extraction uses adapted node:test/assert/fs/path/vm/structuredClone, Map LocalStorage and a deterministic FIFO IDB transaction adapter, minimal DOM/mirror mocks. This is not a native full suite, fake-indexeddb suite, actual DOM or real IndexedDB transaction. Native full npm, build, real Chromium/Safari/IndexedDB transactions/abort/reload, real quota/cross-tab/writer lock, actual backupMap, physical archive picker/reopen, real large NRD/cross-device, heap, independent V449 visual rerun and owner acceptance NOT_RUN. No deployment, no intentional Actions invocation; commit uses [skip ci]. Stage 3 runtime gate pending unchanged. No broad sequential source-review credit; historical coverage remains exact-blob based. V470 next prospective maintenance boundary.

## Next: RD-AUD-04O
Perform integrated source reconciliation of remaining stage-4 recovery gates, especially asynchronous mirror-queue failure and generation receipts, write-block persistence, unresolved workspace staging/abort and archive/quota failure boundaries. Verify the migration/restore/ordinary-save handoffs without enabling the proposed ordinary Autosave authority cutover. Inventory and explicit runtime acceptance requirements remain open. Keep Stage 4 OPEN.
