# V475 QA — re-enable stale storage and CAD fixtures

Baseline source `0c9d5e533e01090644719fde16a1fee238d86051`, Node 24, Linux Chromium 145. This branch only changes tests and evidence; it does not change application code or deployment.

| Verification | Result |
| --- | --- |
| Malformed/current LocalStorage and invalid-primary recovery rollback | Real extracted journal helpers restore the dependency graph; preserve rejected input, abort stale consent, prevent mirror writes on rejected primary, preserve valid documents. |
| Revision entry and guarded journal retirement | Verify rejection during a gesture, invalid primary or an existing hold; successful retirement first persists exact original Journal evidence and then removes the Journal and temporary hold in order. |
| NRD/PDF and Revision recovery | Use real current helper boundaries. PDF prior bytes remain protected, stale marker cannot authorize writes, divergent catalog refuses mirror/retires nothing, and clean state commits. Restore two entire test files that previously failed before running their individual assertions. |
| Catalog and far-away canvas fits | Exact built-in/JSON parity and ID uniqueness, with the explicitly added provisional 9R model; both open branches still fit staged bounds before writes. |
| Chromium regression | Actual pointer and current tool palette for Ctrl+A, resizing and 25 additions, plus separate workspace/selection checks. On unchanged application: real Revision mirror abort and confirmed recovery, direct/archived NRD including legacy wire, import during autosave, two-tab writer exclusion. |

Full Node baseline: 669 pass / 37 fail / 1 optional DWG skip (707 entries). Updated: 745 pass / 15 fail / 1 skip (761 entries); individual cases in previously unloadable test files now run. Exactly 22 prior failure names disappeared and no new names appeared. These 22 are repaired test failures, not 22 repaired software defects.

## Remaining failure names — not adjudicated
- blocked storage cannot schedule a save or write the current mirror
- conflict review only resolves after confirmed export and fresh recheck
- migration and journal preflight protects mirror bytes before startup mutations
- all current palette identities have independent ports, model/orientation identity and real artwork
- migration cleans current drawings, profiles and shortcuts while preserving historical revisions and SVG drafts
- tests/lighting-model.test.cjs
- Equipment failure retains previous release marker and catalog bytes
- Equipment rollback failure reports exact unverified key
- opening recovery DB preserves original mirror and metadata once, before subsequent mirror writes
- failed import write is tracked for rollback, including the failing key
- injected import write failure restores document, history and stored keys
- successful import clears history and queues mirror save after replacing the document
- consecutive saves serialize IndexedDB writes and retain latest generation
- rollback failure identifies damaged storage keys and prevents success notification
- backup status does not treat stale IndexedDB success as current while a new save is pending
