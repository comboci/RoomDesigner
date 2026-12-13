# V474 — RD-AUD-04R: workspace capacity, verified rollback and inventory reconciliation

Pinned V473 main: b14fc82fc31689c843aa98e3ac56f9d92ead6e08; tree ab8c859e54bead4accfd79c0c4f9bd89276c2dfb. The last durable checkpoint/inventory was V470 (838 entries). Verified V473 tree has 845 eligible manifest entries; 27 modified paths, 7 new paths, no removed paths, 34 stale/missing entries. Reconciled all 34 with exact pinned blob content, path, SHA, mode, byte size and line counts. V471–V473 work and its evidence remain intact.

Stage 4 OPEN. No ordinary Autosave authority cutover, automatic archive pruning, deletion of valid archives to force a restore, live deployment, production-data mutation or intentional Actions invocation. Stage 3 runtime acceptance remains pending; V475 is the next prospective maintenance boundary.

## RD474-01 (P1) — Request-level IDB failure before LocalStorage projection
Status: SOURCE_MITIGATED_PENDING_VALIDATION.
V473 projected LocalStorage before issuing the final IDB history/checkpoint/mirror/receipt requests. A quota or request failure could therefore leave an unnecessary partial local projection even when no final IDB request had succeeded.
V474 checks the prior authority and current known local states, stages all final IDB requests within the same transaction, and runs the guarded LocalStorage projection in the success callback of the last receipt request. The transaction abort handler is supplied explicitly to that callback. Request failure before this callback does not start a new projection. The existing intent and marker, per-key readback, history and final receipt checks remain.
Limitation: IndexedDB transaction-level commit failure may still occur after the local projection; the IDB transaction must abort and retain the prior intent. This is not cross-store atomicity, and real browser event/abort/quota behavior remains NOT_RUN.

## RD474-02 (P2) — Reduce transient capacity demand without pruning archives
Status: PARTIAL_SOURCE_MITIGATION_CAPACITY_RESOLUTION_OPEN.
Project only the original allowlist after validating every observed key against before/target. Apply shrinking/removal replacements first, unchanged-size replacements next and growing replacements last, retaining original within-group order. Re-read each key against the captured plan before mutation, verify the final projection, and avoid rewriting an already matching local marker. The estimate is logical text size (including the key), not the browser quota. During a verified rollback, the existing prior checkpoint, mirror and metadata already equal the intent; no redundant put/delete requests are issued for them. The pending intent is archived with its complete before/target evidence and a final receipt, within the same IDB transaction. Restore also skips unchanged checkpoint/drawing puts.
Limitation: no guarantee of quota relief; IDB commit overhead and origin quota remain browser-dependent. A large intent/history or target may still fail. No pending-intent prune exception, no automatic archive deletion, and no new storage schema. Capacity resolution remains OPEN.

## RD474-03 (P1) — Verified rollback request
Status: SOURCE_MITIGATED_PENDING_VALIDATION.
Previously the startup rollback control asked the user to confirm backup retention, then compared only the pending intent when changing its direction. V474 captures the directly read managed LocalStorage state/marker plus full pending authority, requires external export followed by reopening and exact text comparison, and requires separate explicit confirmation. Inside the readwrite transaction it rejects history collision, changed prior authority/receipt/local state or competing Journal/hold. Only the direction of the existing intent changes; a repeated verified rollback request is a no-op. No data projection or archive deletion occurs when recording direction. The blocked-startup control and hold review share an operation guard.
Limitation: equality proves the selected file is readable with the expected content, not future retention or physical filesystem durability. The bounded 64M-character review can refuse very large or unsupported evidence; individual read-only raw exports remain available. Recording rollback can itself encounter quota. No unapproved destructive fallback.

## RD474-04 (P2) — Lossy evidence comparison
Status: SOURCE_MITIGATED_PENDING_VALIDATION.
Workspace evidence equality no longer compares ordinary JSON.stringify results that could alias NaN/Infinity with null or omit unsupported data. It requires successful strict raw serialization of both values and exact text equality; otherwise comparison fails closed. New intent staging/replay requires losslessly representable data and explicit prior authority fields. Raw serialization rejects unsupported numeric values, sparse or extra-property arrays and hidden/symbol properties. No corrupted evidence is normalized into a valid authority for restore or archive deletion. Existing valid canonical record format remains unchanged.
Limitation: this is a conservative JSON-domain comparison, not a general structured-clone identity proof. Existing read adapter still uses null for an absent result; malformed/unsupported legacy authority may require read-only review. Do not silently repair it.

## RD474-05 (P2) — Durable audit-state reconciliation
Status: METADATA_RECONCILED_STATIC.
V471–V473 were already on main; their 34 changed/new entries were absent or stale in the V470 inventory. Refresh from actual V473 blobs and then candidate V474 blobs. Preserve historical review segments, mark changed-blob segments stale, retain unresolved findings and the sequential cursor at the earliest previously uncovered eligible file. No inferred coverage or prior full-audit credit. Synchronize app/cache/package and Project Evolution release V474; supersede stale current_release_gate from V472 without deleting prior evidence.

## Regression and acceptance
- New tests/workspace-capacity-rollback-v474.test.cjs: 14 authored cases (13 declarations, one parameterized across two failing IDB request types); synthetic text quota and deterministic FIFO IDB request/commit fault adapter. Includes shrink-before-growth, IDB request/commit faults, no redundant rollback writes, reopened evidence proof and stale/competing evidence, strict serialization and archive protection. NOT_RUN.
- Adapted the V406 rollback fixture to the verified review API. New and adapted fixture source syntax parsed; other historical fixtures remain subject to full reconciliation and authorized execution.
- Final candidate: two inline scripts, storage-safety.js and two fixture sources syntax-parsed with Function constructor only; no application, test or build executed by RD-AUD-04R under current regression POLICY.
- V473 report records 109 focused Node passes; full Node 648 pass / 37 fail / 1 optional DWG skip and scoped Chromium evidence. These are historical report results, not rerun or transferred to V474. The 37 failures remain open; V469/V470 authored cases and prior acceptance gates remain pending where not explicitly verified.
- Native suite, real Chromium/Safari/physical device, real IndexedDB request/commit abort/quota, cross-tab/writer lock, actual archive reopen, large NRD, V449 visual rerun and owner acceptance NOT_RUN for V474. Full sequential source audit remains OPEN.

## Exact candidate product blobs
- index.html: d775826bb792860faee2a36f535cdd472a745dd3
- storage-safety.js: e9c350fff800c7ebf3ef0814436934ba48d704a9
- package.json: 83e106b68fbbb1e55307b9e3c09c39b850be0b5c
- package-lock.json: 85704d11f061832aa51685a692f132e581066edd
- new regression fixture: 6ef3b77ecb6d9bedd7415d1d11525e22226472d4

## Next: RD-AUD-04S / V475 maintenance
Reconcile the remaining historical failing fixtures against exact sources and preserved acceptance evidence, review the final request-success/commit-abort boundary and bounded large-review path, complete safe capacity recovery design without removing valid archives, and record the mandatory V475 maintenance checkpoint when the next product correction is made. Obtain owner-authorized isolated runtime validation before closing Stage 4. No automatic release acceptance.
