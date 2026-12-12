# V453 — RD-AUD-03D: project transition and import transaction boundaries

Baseline: 35072ac6d21a46797f7e7170561a88327edb0b54 (V452). Scoped remediation, not full runtime acceptance.

## Findings and changes
- RD453-01: New and local Open previously replaced live doc and canceled prior history before a successful durable write, even while a recovery journal was pending. A switch could refresh the old import marker for another project. Require recovery/volatile/gesture guard for local replacement and Save As; validate and clone candidate; use strict primary save before dropping old editor history, selection or timer. On failed strict save preserve previous editor and exact storage shadow. Local Open now explicitly warns if current work differs from its stored project. Do not clear the cross-project clipboard (intentional feature).
- RD453-02: slow NRD reads checked only document/epoch; concurrent catalog, types, SVG registry, published library, stored side keys, journals and overlapping file reads could invalidate the import. Capture document and shared state, and reject stale requests; a superseded read cannot clear a newer picker. The marker and final strict primary write now participate in same-session import rollback, before mirror enqueue. Prior marker is restored on failure; journal allowed previous-key schema remains unchanged. The old timer survives a failed transaction. Retain the V450 strict save and transaction ID.
- RD453-03: catalog creation/deletion, type edits and SVG commits could publish volatile changes despite write failure or mutate dependencies of a pending journal. Stage data, reject shared writes during recovery, restore the previous safeStorage shadow on rejected atomic LocalStorage writes and publish only verified bytes. Async SVG/catalog form reads must still own the current project/form. This intentionally pauses shared-library editing while a journal is pending.

## Executed evidence
The actual extracted V452/V453 source functions and event handler were evaluated in V8 with in-memory browser, storage, timer and node:test/assert/fs adapters. NOT native npm test. New scenarios: V452 3/20 passed, V453 20/20 passed. Baseline failures include missing replacement/shared-writer contracts as well as reproduced stale reads and import rollback failures.
- New / local Open reject a pending journal before mutation: Error: expected throw /بازیابی/, got Error: switch helper absent
- project switch rejects a volatile newer primary: Error: expected throw /بازیابی/, got Error: switch helper absent
- strict project switch failure preserves previous editor, shadow, timer and mirror: Error: expected throw /ناموفق/, got Error: switch helper absent
- successful project switch commits candidate before clearing selection/history and old timer: Error: switch helper absent
- local New/Open and Save As route through replacement guard: Error: assertion failed 
- slow NRD read rejects changed catalog without replacing current project: Error: expected "{\"id\":\"old\",\"name\":\"Old\",\"date\":\"2026-12-12\",\"devices\":[],\"walls\":[],\"cables\":[]}" got "{\"id\":\"new\",\"name\":\"New\",\"date\":\"2026-12-12\",\"devices\":[],\"walls\":[],\"cables\":[]}"
- slow NRD read rejects changed types without replacing current project: Error: expected "{\"id\":\"old\",\"name\":\"Old\",\"date\":\"2026-12-12\",\"devices\":[],\"walls\":[],\"cables\":[]}" got "{\"id\":\"new\",\"name\":\"New\",\"date\":\"2026-12-12\",\"devices\":[],\"walls\":[],\"cables\":[]}"
- slow NRD read rejects changed drafts without replacing current project: Error: expected "{\"id\":\"old\",\"name\":\"Old\",\"date\":\"2026-12-12\",\"devices\":[],\"walls\":[],\"cables\":[]}" got "{\"id\":\"new\",\"name\":\"New\",\"date\":\"2026-12-12\",\"devices\":[],\"walls\":[],\"cables\":[]}"
- slow NRD read rejects changed published without replacing current project: Error: expected "{\"id\":\"old\",\"name\":\"Old\",\"date\":\"2026-12-12\",\"devices\":[],\"walls\":[],\"cables\":[]}" got "{\"id\":\"new\",\"name\":\"New\",\"date\":\"2026-12-12\",\"devices\":[],\"walls\":[],\"cables\":[]}"
- slow NRD read rejects changed stored without replacing current project: Error: expected "{\"id\":\"old\",\"name\":\"Old\",\"date\":\"2026-12-12\",\"devices\":[],\"walls\":[],\"cables\":[]}" got "{\"id\":\"new\",\"name\":\"New\",\"date\":\"2026-12-12\",\"devices\":[],\"walls\":[],\"cables\":[]}"
- newer NRD read wins; superseded read cannot clear its picker or commit: Error: expected "project" got undefined
- failed import marker rolls back all staged keys and retains old editor/timer: Error: expected throw /ناموفق/, got undefined
- failed final strict primary write rolls back marker, keys and editor: Error: expected throw /ناموفق/, got undefined
- shared catalog write blocked during journal without changing live/durable bytes: Error: expected throw /بازیابی/, got Error: shared helper absent
- shared catalog quota rejection restores exact old read-through bytes: Error: expected throw /ناموفق/, got Error: shared helper absent
- successful shared catalog write publishes only verified candidate: Error: shared helper absent
- catalog/type/delete and SVG commit paths use shared durable writer: Error: assertion failed commitSharedRoomState('rd_svg_drafts',next)

Inherited V450-V452 checks under the same V8 adapter:
- tests/nrd-recovery-v450.test.cjs: 13/13 pass.
- tests/nrd-portable-export-v451.test.cjs: 7/7 pass.
- tests/revision-rollback-v452.test.cjs: 22/22 pass.
2 nonempty inline scripts and three edited/new test files compiled as JavaScript. The previous native browser fixture was updated to explicitly schedule an edit after the now-durable New, preserving its original slow-read race scenario; its browser execution is NOT_RUN.

## Blockers / limitations
Direct git ls-remote failed DNS resolution in the runtime; Node v22.16.0 exists but acorn, fake-indexeddb, jsdom and playwright modules unavailable. Full npm suite, native Node execution of committed test files, real IndexedDB/Quota/Crash/reload, real browser fixture and designer NRD/cross-device acceptance NOT_RUN. No deployment or intentional Actions execution. No graphical assets or rendering models changed. This does not claim complete project-wide transaction atomicity or production acceptance. The local switch is a single primary-document write; if subsequent rendering fails, the new primary is durable but UI recovery still requires runtime verification.
