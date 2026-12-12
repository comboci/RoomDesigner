# V465 — RD-AUD-04K: durable Revision Journal proof and integrated Stage 4 maintenance

Baseline main: 83ba7630e2f5c04d03b788930adff3ce63686496 (V464), tree 6e543651b770add82af5edf0dd70dab0c9df7185, index blob 23800662314082835f9c88934258a7d600642cfa. Preserve V449 graphics, stage-3 scoped closure, previous source fixes and all unresolved runtime gates.

## RD465-01 — exact Revision journal cleanup uses an incomplete durable proof
saveAuto's later-edit continuation path verified direct LocalStorage bytes but its exact expected-checksum branch did not. The safeStorage read-through view can expose a shadow or fallback after an unavailable or rejected durable operation. In injected cases, the exact branch could remove rd_pending_revision when the actual Profile, current drawing or journal differed, including removing a different journal, or when direct Profile reads were denied. Require direct LocalStorage equality of the exact profile bytes, current payload and journal before either cleanup path. On failure retain the journal, block recovery writes and report uncertainty. Do not repair or overwrite the independent durable values based on shadow data. This reproduces a fault-injection risk, not an observed production event or proof of permanent drawing loss.

## RD465-02 — duplicate latest Revision in Autosave continuation
Startup committedRevisionContinuity requires a unique record at the latest Revision number; saveAuto previously accepted any matching record via some(). A synthetic duplicate ledger accepted by the continuation proof now fails its unique-latest-record check. Ordinary Revision save already rejects duplicate numbering; no new schema or retention change. Both exact commit and continued-edit success controls remain intact.

## RD465-T01 / RD465-T02 — obsolete V409 and V405 fixtures
V409 library version fixture did not load the real newer commitSharedRoomState and supporting helpers, so valid edit failed and its generic rejection assertion could incorrectly pass due to missing dependency. Add real helper dependencies, explicit denial diagnostic and current staged Revision restore source contract (detached history, trial render, commit, scheduleSave, rollback). V405 still asserted candidate.doc.id=uid() and lacked active doc/profiles in its fixture; retain original order and cancellation checks and assert V463 identity guard. No product change to these two paths. On pinned V464, unmodified V409 5/7 PASS, 2/7 FAIL (one generic throws pass was not reliable); unmodified V405 6/8 PASS, 2/8 FAIL. Corrected fixtures on V465: 7/7 and 8/8 PASS. A first V409 fixture adjustment still had an obsolete const-snap assertion; corrected and rerun, not counted as a pass.

## Executed paired evidence
New tests/revision-durable-journal-v465.test.cjs uses actual extracted safeStorage, mirrorChecksum, clearRecoveryJournal and saveAuto from pinned source; in-memory LocalStorage, volatile shadows, denied reads and mirror fault injection. V464 5/10 PASS, 5/10 FAIL (3 mismatching durable keys, denied durable Profile read, duplicate latest Revision); V465 10/10 PASS. Valid exact and continued commit, altered ledger, volatile continued Profile and failed mirror controls pass. Candidate index blob 01578a773f7875eda53c058a621b760aac9e8aff; new fixture blob 879914e613a5f1fe79e0ef18b0b3249f5a274a00; updated V409 blob 27c2b4426fb3bbd91a88766d531a8ab578c8baa6 and V405 blob fa7dff41b2a556663ccca78ffebceb24adb0fc2b.

| Scope | Candidate |
|---|---:|
| V450–V463 and N7 | 187/187 |
| V464 mirror connection | 11/11 |
| Existing mirror startup precedence | 6/6 |
| V465 new durable Journal tests | 10/10 |
| Corrected V409 | 7/7 |
| Corrected V405 | 8/8 |
| Distinct scoped total | 229/229 |

All 204 inherited scoped tests were freshly rerun on candidate; zero candidate failures. Two nonempty inline scripts and new/changed fixture source compile in V8. V8 execution uses adapters for node:test/assert/fs/path/vm/structuredClone and browser dependencies; source-contract checks are included. Not native full Node, actual DOM/IndexedDB or physical archive tests.

## V465 multiple-of-five maintenance and boundaries
Focused review of Revision save/cleanup, startup proof, previous SVG/Archive contracts and exact-tree regression ledger. Version alignment, inventory and checkpoint updated; no broad sequential static review credit. Historical boundary reconciliation and full-source audit remain OPEN; V470 is next prospective multiple-of-five checkpoint, not evidence that intervening historical audits were accepted. Preserve schema, history/retention limits, V449 and V454. Import journal dependent-store direct durability is a separate open audit target; no change to Import proof in this release.

Direct git ls-remote in current environment failed DNS. Node v22.16.0 and Chromium are present; native acorn, jsdom, fake-indexeddb and playwright modules unavailable. Full native npm test, real Chromium/Safari/editor and IndexedDB transactions/abort/reload/crash, actual LocalStorage quota, original backupMap, physical archive picker/reopen, real large NRD/cross-device, heap, independent V449 visual rerun and owner acceptance remain NOT_RUN. Earlier Chromium navigation restriction remains unresolved; no real-browser test asserted here. Stage 3 and Stage 4 full runtime acceptance remain pending. No deploy and no intentional Actions invocation; commit uses [skip ci].
