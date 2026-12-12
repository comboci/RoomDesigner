# V458 — RD-AUD-04D: Stage 4 integrated Revision / Undo / Redo / History / Archive closure (scoped)

Baseline main: 84097c9a82996b5a7503f2ea3faa6cb05c18be31 (V457). Tree: 37b086303a6bf5283b8a230783ddca20c44ba49f. Baseline index blob: 4a5abc4b0c82da8b5f43a8da1a6a4f2347e0d28e. Status: SOURCE_FIXED_SCOPED_V8_CHECKS_PASS / FULL_RUNTIME_ACCEPTANCE_PENDING. No full stage-4 acceptance.

## Confirmed finding RD458-01 — superseded Revision journal
saveLocal commits the primary document and Profile, queues the asynchronous mirror, and returns independently of mirror completion. A later edit and saveAuto can supersede that generation; V457 only clears the Revision journal when the exact original rd_last checksum reaches the mirror. With a successful later mirror and unchanged committed Profile/ledger, the pending journal is orphaned until reload/review and another Revision is refused. Reproduced for regular Revision and Save As using the actual extracted V457 functions and a controlled pending mirror promise.
V458 permits cleanup after the latest successful mirror only if the expected Profile registry checksum matches, the specific current Profile serializes to the original expected rd_last checksum, project identity and positive safe Revision number match, the entire ledger equals the committed ledger, and actual LocalStorage journal/Profile/primary bytes match. Exact-commit path retained. No journal rewrite, no compensating mirror overwrite, no schema or Retention change. Altered ledger, identity, Profile, volatile fallback and failed mirror preserve the journal.

## Executed paired evidence
Test file: tests/revision-autosave-continuity-v458.test.cjs. V457 baseline: 6/8 PASS, 2/8 FAIL (ordinary continuation and Save As continuation both retain rd_pending_revision unexpectedly). V458 candidate: 8/8 PASS including both positive cases, four tamper/volatile cases, failed mirror and Save As primary quota rejection with original editor identity, Profile, timer and undo/redo stacks intact.
Existing eight suites freshly executed against pinned V457 and the modified candidate:

| Suite | V457 baseline | V458 candidate |
|---|---:|---:|
| V450 NRD recovery | 13/13 PASS | 13/13 PASS |
| V451 detached portable NRD | 7/7 PASS | 7/7 PASS |
| V452 rollback | 22/22 PASS | 22/22 PASS |
| V453 project transition | 20/20 PASS | 20/20 PASS |
| V454 Save/Open closure | 13/13 PASS | 13/13 PASS |
| V455 history transaction | 18/18 PASS | 18/18 PASS |
| V456 restore/memory | 15/15 PASS | 15/15 PASS |
| V457 archive/retention | 19/19 PASS | 19/19 PASS |
| V458 new continuation | 6/8 PASS; 2 FAIL | 8/8 PASS |

Candidate total 135/135 scoped PASS, 0 FAIL. Two nonempty inline scripts compiled as JavaScript. Actual extracted source executed in V8 with in-memory adapters for node:test/assert/fs/path/vm/structuredClone and synthetic browser, renderer, timer, file-picker and storage/mirror dependencies; some inherited checks are source contracts. No native suite or actual DOM/IndexedDB execution claimed. This is not a full runtime qualification.

## Integrated closure matrix
- PASS (scoped): V455 Undo/Redo/selected history staged render, rollback, identity, recovery and gesture gates; V456 detached Revision restore and compact operation snapshot, large synthetic ledger, safe numbering; V457 numeric retention, consent/context guards, image/SVG ledger preservation, archive rejection, synthetic quota, restore-edit-save; V458 regular/Save As continuation and rejection controls. 60-entry/32 MiB soft operation-history bound, 20 embedded Revision limit, historical SVG and logical document budgets unchanged. No claim of browser heap measurements.
- FAIL (baseline only): 2 new race scenarios; corrected in candidate.
- NOT_RUN: native npm test and full browser suites; actual DOM/editor and real localStorage capacity and IndexedDB transactions/abort/reload/crash; real archive picker and reopening archived NRD; real large designer projects, physical device/cross-device and owner acceptance; independent full V449 visual runtime rerun. Actual archive file integrity not established by simulated export. Native dependencies unavailable in this container; direct git ls-remote failed DNS. No deploy and no intentional Actions invocation.
- Stage 3 V454 source closure and FULL_RUNTIME_ACCEPTANCE_PENDING remain unchanged. V449 graphics/equipment files not modified. No broad sequential source-audit coverage credit; runtime closure remains open.

## Release gate
A valid targeted source correction was reproduced and scoped regression-tested. Release V458 is source-qualified only; full Stage 4 runtime acceptance remains pending. Earlier closure reports are preserved. No claims of universal data-loss prevention or cross-store atomicity.
