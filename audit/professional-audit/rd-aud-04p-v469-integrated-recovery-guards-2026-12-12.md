# V469 — RD-AUD-04P: integrated storage/recovery guard repairs

Pinned V468 main: 6f16cfdc1efa6bf157ae31f19d23359d6a6cfd23; tree 80e307f24737dc6c1b83d6ab685a75184295ff4e. Verified baseline inventory 834/834 matching path, SHA, mode and bytes; zero mismatch.

Stage 4 remains OPEN; source mitigations only, runtime acceptance pending. Preserve Stage 3 scoped closure, V449 graphics and the existing LocalStorage primary-authority policy. No ordinary Autosave authority cutover, automatic archive pruning, deployment or intentionally invoked Actions.

## RD469-01 — RD468-O01: Mirror Queue
Status: SOURCE_MITIGATED_PENDING_VALIDATION.
Current-generation permit binds exact direct LocalStorage drawing observation, journal bytes and dependencies, commit marker or Revision proof and absence of independent recovery/Workspace marker. Recheck before enqueue execution, after DB availability, inside the actual IDB readwrite transaction before both puts, and before retirement. Read current workspace intent in that transaction; pending intent aborts both writes. Block marker-update failure from enqueueing. No stale callback may modify current status. Ordinary primary-write-failed mirror remains possible when direct prior drawing and journal absence are readable.
Remaining limitation: An already committed IDB operation cannot be retroactively aborted; no cross-store atomicity or production loss claim. Synchronous ordinary primary write still precedes IDB intent read; an out-of-band hidden IDB intent created during an active session is not fully covered. Existing origin writer lock and startup checks remain required.

## RD469-02 — RD468-O02: Mirror outcome / status
Status: SOURCE_MITIGATED_PENDING_VALIDATION.
Autosave, NRD and PDF use shared queue outcome handling. Rejected/uncertain operations cannot silently retire Import/Revision Journal; unresolved journal or recovery hold keeps emergency export visible. Thrown current journal completion latches independent recovery review. Stale detached NRD failure callback is generation-guarded.
Remaining limitation: No native or browser execution; previously accepted ordinary primary-only status on an ordinary mirror rejection is preserved when there is no journal or authority uncertainty.

## RD469-03 — RD468-O03: Generation / Commit Receipt
Status: SOURCE_MITIGATED_PENDING_VALIDATION.
Canonical nonnegative safe integer decimal; absent sidecar starts at one, malformed/exhausted/denied/no-op/unproven writes produce null generation. Exact primary and direct sidecar readback required; recheck before IDB commit metadata. Invalid numeric receipt generation is unverified. Workspace target generation canonicalized. Never rank independent copies by sidecar or generation.
Remaining limitation: Legacy malformed sidecars are preserved rather than rewritten; diagnosis may remain unknown.

## RD469-04 — RD468-O04: Durable recovery hold
Status: SOURCE_MITIGATED_PENDING_VALIDATION.
Add independent rd_recovery_hold_v469 outside managed workspace projection. Exact full Journal and PDF marker evidence staged and directly read back before destructive retirement. Failed pre-stage leaves original journal intact. Verify journal/PDF marker removal and hold cleanup. Managed writes and history stop while blocked; synchronous narrowly scoped owned legacy rollback can pass a provisional journal gate but cannot bypass independent hold. Direct startup check and explicit export, confirmation and unchanged local/IDB evidence review required to release only the hold. A simultaneous workspace intent/marker is retained. Read-only raw records and session evidence remain accessible.
Remaining limitation: Full raw journal duplication increases LocalStorage pressure. If persistent hold write fails, session latch is active but cross-reload persistence cannot be guaranteed; never claim otherwise. Confirmed external download retention and actual browser crash behavior not tested. If review bundle exceeds 64M characters or contains non-losslessly serializable IDB data, read-only record exports remain available and manual safe resolution is still needed.

## RD469-05 — RD468-O05: Workspace Restore / Migration
Status: SOURCE_MITIGATED_PENDING_VALIDATION.
Unavailable IndexedDB or LocalStorage is explicitly unknown, not empty authority. Startup stops before workspace projection/migration and supplies read-only raw recovery access. Hold is included in startup capture/recheck and workspace legacy exclusion. Re-read hold after asynchronous control read; preserve existing verified projection and receipt sequencing. Ordinary primary write failure with readable ownership can still mirror.
Remaining limitation: Intentional conservative availability change: editing in a session whose LocalStorage or IndexedDB authority cannot be read is not enabled. Owner must confirm the new degraded-mode behavior; no silent primary-only edit fallback. Real blocked/denied and cross-tab behavior NOT_RUN.

## RD469-06 — RD468-O06: Archive retention / quota
Status: PARTIAL_SOURCE_MITIGATION_CAPACITY_RESOLUTION_OPEN.
Revalidate direct local marker, recovery latch, save readiness and journal absence before archive prune and inside its IDB transaction. Existing pending-intent and latest-receipt protection remains. Failed hold preparation leaves original journal, and migration archive quota failure does not authorize removal. No automated archive deletion or schema/authority cutover.
Remaining limitation: Safe capacity relief while a durable workspace intent is pending remains OPEN; never delete existing archives to make a pending restore succeed. LocalStorage projection cannot be rolled back by IDB abort. Need real quota/crash/rollback and physical archive export/reopen validation; a separately authorized bounded capacity-resolution procedure is still required.

## Verification boundaries
- Final candidate inline scripts (2) and storage-safety.js parsed successfully with the V8 Function constructor, without invoking the application. This is syntax-only parsing, not test or build execution.
- New `tests/integrated-recovery-boundary-v469.test.cjs` defines 28 fault/control cases (22 test declarations, one parameterized across seven generation inputs). Authored but NOT_RUN. Covers invalid generation, durable receipt, primary-failure mirror, pending queue, hidden IDB workspace intent, marker failure, stale and current callback rejection, hold preparation/removal/ownership, authority availability, explicit hold review, pending workspace preservation and archive pruning/quota.
- Seven existing fixture sources adapted for changed helper dependencies, direct LocalStorage adapter, receipt variable names and explicit archive guard. Syntax parsed only. Wider legacy fixtures and their assertions (including previous no-write expectations now permitting a protective hold write) require reconciliation and execution in the owner-authorized regression cycle.
- Previous V468 320 scoped passes are historical, NOT_RERUN. No claimed V469 pass count. Native npm test, build, real Chromium/Safari/IndexedDB transactions, quota/crash/reload, cross-tab/writer lock, physical archive reopening, large NRD, V449 visual regression and owner acceptance NOT_RUN per static regression POLICY.

## Exact candidate product blobs
- index.html: 4ff0f30a17940325e2a9bd230d6de7e3202a872d
- storage-safety.js: b864985ea4d32634dbeed7011e39a4ec7a635441
- package.json: ba42ba5dda6b074e7e39e6c8d8e37eac8ad62c1d
- package-lock.json: 6439a197d2fcbb3618fa1e7236ba928bd0292196
- New regression fixture: fc65e66a913e06a14fad89d543af14fee29f857c

## Next: RD-AUD-04Q / V470 prospective maintenance boundary
Reconcile all affected historical source fixtures and independently review exact V469 guard/cleanup paths, including failure between local and IDB commit, persistent hold quota and safe capacity-resolution procedure. Maintain stage 4 OPEN; V470 milestone requires prospective maintenance record, not automatic acceptance. Obtain authorized isolated runtime validation of the 28 authored cases plus inherited targeted/full suites before closure.
