# V463 — RD-AUD-04I: controlled archive recovery project identity

Baseline main: 04a1ac75310c7e037b068738eef39a7e8541a54b (V462), tree a517c7767426de7d0103b1a5445e14d15af71ba3, index blob 5b1086c8c4f1bf050d2eb7976ad8bf88ba6e61bc. During initial V461 continuation, the main ref advanced to V462, independently correcting the workspace Profile identity defect. The initial proposed V462 was never published. Re-read the new HEAD, report, parser and tests; preserve them unchanged. V449 graphics and stage-3 scoped closure remain unchanged.

## RD463-01 — controlled archive recovery can reuse an existing project identity
V462 restoreSelectedArchive assigns uid() without checking the active drawing, original archived drawing or saved Profile identities. Injecting any of those IDs causes the real function to call applyRoomImport with a non-independent identity, contrary to its recovery confirmation. V463 rejects before applying the candidate; previous backup/preservation steps remain non-destructive. No auto retry, renumbering, bulk profile rewrite or UID algorithm change. This is deterministic fault injection, not an observed production UUID collision or proof of physical data loss.

## Executed paired evidence
New fixture tests/revision-archive-identity-v463.test.cjs: actual extracted restoreSelectedArchive from the pinned HTML; in-memory dependencies for editor state, decoded archive, archive picker, mirror, importer commit and UID.
- V462: 1/4 PASS, 3/4 FAIL; three injected archive identity collisions reach applyRoomImport.
- V463: 4/4 PASS; unique archive ID reaches importer; colliding IDs never reach importer and a diagnostic is emitted.
- All 183 inherited scoped checks from V450–V462 and N7 rerun on candidate: 183/183 PASS. Per suite: 13,7,22,20,13,18,15,19,8,12,8,7,6,15. Total distinct scoped 187/187 PASS, 0 candidate failures. Two nonempty inline scripts and new CJS fixture compile as JavaScript.
- Candidate index blob 50813524a5b6c01151de57a67d61361b6fae54a9; new fixture blob e1a6c133483903d92f268966571ce667f7b2f1af. V8 execution uses adapters for node:test/assert/fs/path/vm/structuredClone and browser dependencies. Not native full Node, actual DOM/IndexedDB, or physical archive tests.

## Release boundary
No NRD schema, retention, SVG/image budget, history count or visual changes; V449, V454 and V462 parser unchanged. No broad sequential source-review credit; inventory/checkpoint updated for exact candidate. Full native npm test, real Chromium/editor and IndexedDB transactions/abort/reload/crash, actual LocalStorage quota, physical archive picker/reopen, real large NRD/cross-device, heap, older V409 fixture suite, independent V449 visual rerun and owner acceptance remain NOT_RUN. Legacy backupMap/connection-model observation remains unverified. Stage 3 and Stage 4 full runtime acceptance remain pending. No deploy and no intentional Actions invocation; commit uses [skip ci].
