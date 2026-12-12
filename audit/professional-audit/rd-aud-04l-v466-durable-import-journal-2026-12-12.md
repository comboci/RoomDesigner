# V466 — RD-AUD-04L: durable Import Journal and dependent-store proof

Baseline main: 8a97e2a1bc807ee8f82ec54dc9b7d5bb9dc1d362 (V465); tree b7c66f849318cbb942c69e33e18cf28b4ee297cd; index blob 01578a773f7875eda53c058a621b760aac9e8aff. Preserve V449 graphics, all prior scoped fixes, stage 3 scoped closure and all unresolved runtime gates. Stage 4 remains OPEN.

## RD466-01 — Autosave Import Journal proof
V465 compared safeStorage's read-through view (including volatile/fallback shadows) against expected checksums and commit marker. In fault injection, a successful drawing mirror could remove the real journal when durable rd_last, rd_catalog, rd_types, rd_svg_drafts, rd_pending_import or rd_import_committed differed or a direct read was denied. An unrelated durable journal could be removed. V466 validates the journal schema and transaction identity, compares each registered dependent store and the marker/journal/current drawing with direct LocalStorage bytes, and retains evidence and blocks recovery writes on uncertainty. The existing checksum algorithm/schema and healthy continued-edit behavior remain unchanged.

## RD466-02 — marker refresh and preflight
A stale owned marker or a shadowed marker could be overwritten by saveAuto to manufacture proof; a hidden durable journal could be missed. Verify the prior durable transaction, drawing and marker before refreshing, recheck ownership before marker write, reject invalid journal key sets and detectable hidden durable intent before primary write. PDF and NRD capture directly verified prior bytes before creating a journal. Normal no-journal volatile behavior is retained.

## RD466-03 — PDF mirror and same-session rollback
PDF mirror completion previously used only the safeStorage view; now uses the same durable transaction proof and only removes its own marker after confirming the journal is absent and direct current bytes still match. NRD/PDF same-session rollback proves journal ownership before restoring and verifies exact original bytes before retirement; if ownership or restored bytes cannot be proved, retain the journal, restore editor memory as before, and report uncertainty rather than deleting another intent. Failed PDF journal creation with confirmed absent durable and visible intent does not require deletion.

## RD466-04 — Startup and explicit recovery review
Validate direct durable journal and all registered keys before startup commit acceptance or rollback; recheck snapshot immediately before either. A failed read or different bytes is not evidence to replay an old document. Preserve V450's fully staged generic v3 recovery (including legacy unbound v3 exact checksums), PDF's transaction-bound marker requirement and rollback policy with journal retention. The pre-existing startup mirror preservation/cross-store policy remains unchanged; no new IndexedDB authority or migration. Explicit Import Journal review also checks directly readable captured bytes after export/confirmation, before deletion. Real UI review, physical downloads and cross-tab races have not been tested.

## Paired scoped V8 evidence
New tests/import-durable-journal-v466.test.cjs (39 cases) executes actual extracted safeStorage, validator, checksum, saveAuto, PDF mirror and startup decision code with deterministic Map storage, read denial, mismatching durable bytes, stale/hidden journal, marker failures and mirror fault injection. V465: 12/39 PASS, 27 FAIL; V466: 39/39 PASS. Four further same-session/preflight faults added to V454 and PDF resource fixtures: V465 0/4, V466 4/4. These are synthetic reproductions, not observed production losses.

| Candidate suite | Result |
|---|---:|
| New V466 fault/healthy controls | 39/39 |
| V450 NRD recovery | 13/13 |
| V452 Revision rollback/startup | 22/22 |
| V453 project transition | 20/20 |
| V454 project closure (includes 3 new fault cases) | 16/16 |
| V465 Revision durable journal | 10/10 |
| Import validation | 21/21 |
| Portable NRD assets | 10/10 |
| PDF resource budget (includes 1 new fault case) | 16/16 |
| Total distinct scoped cases | 167/167 |

New/retested fault suite 43/43 (baseline 12/43, 31 failures); inherited targeted controls 124/124. V450/V452/portable-assets/import-validation/PDF fixture dependencies adjusted to use actual helper source and map-backed direct reads. Two old PDF source assertions no longer matched V465 marker ownership code (unmodified V465 PDF 13/15); updated to assert transaction and checksum binding, not removed; corrected V465 inherited PDF assertions 15/15, new fault fails. Initial V8 import-validation adapter lacked console (20 failures in both baseline and candidate); supplied console adapter and reran both 21/21, no product change for that adapter error. Both candidate inline scripts compile in V8. Candidate source blob ee8299f31333da68eed5bcf7cbb756b58379264b; new fixture 4eeee5821f952b3e8c321af5aeb4bf4a2007c40d.

Scoped V8 execution uses adapters for Node test/assert/fs/path/vm/structuredClone and browser dependencies. Not native full Node, actual DOM or IndexedDB. Prior V465 229 scoped results retained as historical evidence, not all freshly rerun here. Full native npm, build, real Chromium/Safari/IndexedDB transactions, quota/crash/reload, actual backupMap, physical archive picker/reopen, real large NRD/cross-device, heap, independent V449 visual rerun and owner acceptance NOT_RUN. No deployment, no intentional Actions invocation; commit uses [skip ci]. Stage 3 runtime gate remains pending unchanged. No broad sequential static review credit. Inventory and checkpoint synchronized with exact changed Git blobs, V470 next prospective maintenance boundary.

## Next: RD-AUD-04M
Audit Revision Journal direct durability at startup and explicit manual review, plus simultaneous/replaced journal handling and cross-store arbitration. V465 only established direct durable proof in Revision saveAuto cleanup; startup still has separate safeStorage-based conditions. Keep Stage 4 OPEN until remaining source and runtime gates are addressed.
