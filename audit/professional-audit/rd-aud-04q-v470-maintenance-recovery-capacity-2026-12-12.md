# V470 — RD-AUD-04Q: prospective maintenance boundary, recovery hold and capacity

Actual pinned V469 main: 8a7b655137a32cfacb7d69194daf8d65bb3ef224; tree 60c14d2923607502eef059efdb6e2489e5848c7c. Baseline inventory 836/836 exact path/blob/mode/byte matches, zero mismatches.

Stage 4 OPEN; focused source maintenance only at the mandatory V470 boundary. Full sequential source audit remains OPEN. Stage 3 scoped closure and V449 graphics preserved. No ordinary Autosave authority cutover, archive auto-prune, production data mutation, deployment or intentionally invoked Actions.

## RD470-01 (P1) — Startup recovery authority
Status: SOURCE_MITIGATED_PENDING_VALIDATION.
Finding: V469 opened IndexedDB and unconditionally attempted to initialize the pre-v325 legacy archive before checking durable hold or pending workspace authority. A quota abort could discard the usable database handle from the startup path; late success after blocked open was not explicitly closed.
Source mitigation: V470 separates DB opening from payload mutation, handles late successful handles conservatively, checks hold and replays verified workspace first. Legacy archive creation uses a separate guarded transaction, add-only, never replacing an existing record. When replay succeeds, its existing intent/history retains prior authority, and legacy initialization is skipped in that startup. Archive transaction failure leaves startup blocked but the open handle remains available for read-only inspection. No ordinary Autosave authority cutover.
Remaining: Real browser IDB opening, blocked events, transaction abort, quota and replay remain untested. New DB schema creation is still permitted; no claim of zero physical browser writes on new-origin initialization.

## RD470-02 (P1) — Recovery hold external evidence
Status: SOURCE_MITIGATED_PENDING_VALIDATION.
Finding: V469 requested a download and relied on user confirmation before deleting a durable hold; no external file was reopened and compared. Comparison of JSON representations can also hide unsupported structured-clone data.
Source mitigation: V470 requires two explicit actions: export deterministic v2 review bundle, then reopen the actual selected file and compare exact text. A separate confirmation is required; release API rejects missing or mismatched proof and rechecks strict current local and IDB evidence in the transaction before removing only the hold. Two direct local captures, bounded bundle and strict serialization (including rejection of -0) reduce false evidence. No Journal, workspace marker or archive is removed by hold review.
Remaining: The file's text equality is proof of readable content, not future physical retention or filesystem durability. Oversized or non-serializable recovery evidence blocks this release path; raw record access remains. The fundamental non-atomic LocalStorage/IDB boundary and post-remove readback failures remain runtime risks.

## RD470-03 (P2) — Storage capacity / archive preservation
Status: PARTIAL_SOURCE_MITIGATION_CAPACITY_RESOLUTION_OPEN.
Finding: Existing pending workspace restore can be stranded by quota. Deleting valid archives to force a restore would risk evidence loss and violate the conservative storage policy.
Source mitigation: V470 provides observational Origin quota/usage (when supplied by browser), approximate managed LocalStorage text size and IndexedDB record count without loading archive payloads or writing/deleting records. The blocked startup panel offers read-only raw exports and explicit safe capacity guidance. No automatic archive deletion, pending-intent prune exception, quota bypass or destructive recovery added. Existing archive protection remains.
Remaining: Origin estimates do not prove LocalStorage quota or IDB transaction success. Freeing external disk space may not relieve an origin quota. A complete capacity-relief procedure for a pending restore, without compromising archives, remains OPEN. Separate explicit policy/owner acceptance and real quota validation required.

## RD470-04 (P2) — Historical regression fixture reconciliation
Status: STATIC_FIXTURE_ADAPTATION_PENDING_EXECUTION.
Finding: The V469 source changed the hold release signature, startup archive sequencing, protective write/remove side effects, and denied mirror submission. Some older fixture assertions still expected V468 behavior.
Source mitigation: Six fixture sources adapted: V469 exact reopen proof, V468 startup adapter, V465 hold retirement removal sequence, V466 and V467 preflight protective marker expectations, V454 marker-write failure blocks mirror and permits only expected hold write. Existing application-data no-write assertions retained where relevant. New V470 fixture defines 11 cases (9 declarations with one 3-way parameterized test).
Remaining: No tests were executed. Wider historical fixture coverage, any remaining adapter differences and all inherited assertions must be independently reconciled in an owner-authorized regression cycle. No prior pass-count transfer.

## Validation and release boundary
- V470 candidate: 2 inline HTML scripts and storage-safety.js syntax-parsed; 7 changed/new fixture source files syntax-parsed. No source fixture, product code, test, build or actual browser invoked by this mission. Syntax-only review under regression POLICY.
- 11 new test cases authored, NOT_RUN. The V469 28 authored cases were not run either. V468 320 reported scoped passes are historical, NOT_RERUN. Full native suite, build, Chromium/Safari/physical device, real IndexedDB/quota/crash/reload, writer lock/cross-tab, actual archive reopening, large NRD, V449 visual rerun and owner acceptance NOT_RUN.
- Source changes are focused, not a full V470 source audit. Earlier maintenance boundary records preserved; V475 is the next prospective multiple-of-five boundary. No historical full-audit credit and no sequential coverage credit.

## Exact candidate product blobs
- index.html: 2f2cc878fa2d15ff0e12549a629628fef4721977
- storage-safety.js: 06ca1c677fc479634feaa54f92bc089d68951e10
- package.json: c240bc3bbdc27e879c43aaaa7b9cd5d7d2e308d3
- package-lock.json: fa1da35ecd9c959cf618f3e6645abe01aee7b8f2
- New V470 fixture: 48b60c2643ad96af1bb223ab3e63750e6bb03b86

## Next: RD-AUD-04R
Continue stage 4, independently review exact V470 startup/readback and capacity guards; complete historical fixture reconciliation, verify recovery-hold quota and interrupted workspace cases without destructive automatic archive pruning, and prepare isolated runtime acceptance. Full native and actual browser tests require owner-authorized test cycle; stage 4 is not closed.
