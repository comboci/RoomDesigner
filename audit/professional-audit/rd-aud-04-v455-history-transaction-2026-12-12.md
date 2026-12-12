# V455 — RD-AUD-04: Revision, Undo/Redo and selected-history transaction safety

Baseline: 78a6c4c9e7183059bcdf2ae5d9846950a3dbb16a (V454). RD-AUD-04 follows RD-AUD-03. Scope established from the original audit instructions and repository evidence RD-AUD-04/11 V434, RD-AUD-04/18 V446. Stage 3 closure and its open runtime acceptance remain unchanged.

## Findings and changes
- RD455-01: Undo/Redo rendered the candidate using the ordinary renderer, which may normalize/persist SVG or schedule a save during a tentative restore. Failure could replace the prior autosave timer, despite restoring the old model and stacks. Reuse V454 staged render (true); defer Autosave until after render, stack mutation and history controls succeed; restore editor state/stacks on failure. Clear stale live property editing session on accepted undo/redo. Block history replacement under invalid primary, cross-store/recovery gate or active canvas gesture.
- RD455-02: Selected operation-history jump bypassed the transactional Undo/Redo routine, called checkpoint before rendering and could leave selected snapshot, altered stacks and pending save after renderer failure. Route through common history transaction; preserve prior behavior that a jump is one new undoable edit, not a sequence of undos. Restore ledger through the same identity-checked helper.
- RD455-03: Regular Revision save (not Save As) could begin during a live gesture or invalid primary and proceed to normalize/prepare state. Reject before normalization. Recheck gesture/recovery gates following asynchronous archive confirmation before committing a Revision. Existing V452 non-destructive rollback, V453/V454 import/switch rules unchanged.

## Executed evidence
Actual extracted V454/V455 history functions, selected-history event handler and regular Revision guard were evaluated in V8 with in-memory browser, storage, timer and node:test/assert/fs adapters. Fault-injection synthetic renderer and storage dependencies, not full browser/Node suite. New scenarios: V454 5/18 PASS, V455 18/18 PASS. The final archive-revalidation assertion is a source contract, not an actual archive/download run.
- Undo renderer fault leaves the existing timer, stacks and document unchanged: Error: expected 4 got 6
- Redo renderer fault leaves the existing timer, stacks and document unchanged: Error: expected 4 got 6
- selected history renderer fault is rolled back rather than replacing the drawing: Error: renderer failed
- history-control failure before save rolls back both stacks and timer: Error: expected 4 got 7
- ordinary Undo/Redo stage render once and preserve the current Revision ledger: Error: expected 1 got 2
- selected history remains one undoable edit and clears Redo only after success: Error: expected 1 got 3
- Undo and selected history refuse blocked without modifying state: Error: expected "{\"id\":\"room\",\"name\":\"current\",\"revision\":7,\"revisions\":[{\"number\":7,\"snapshot\":{\"devices\":[]}}],\"createdAt\":\"saved\",\"devices\":[],\"cables\":[],\"walls\":[]}" got "{\"id\":\"room\",\"name\":\"before\",\"revision\":7,\"revisions\":[{\"number\":7,\"snapshot\":{\"devices\":[]}}],\"createdAt\":\"saved\",\"devices\":[],\"cables\":[],\"walls\":[]}"
- Undo and selected history refuse invalid without modifying state: Error: expected "{\"id\":\"room\",\"name\":\"current\",\"revision\":7,\"revisions\":[{\"number\":7,\"snapshot\":{\"devices\":[]}}],\"createdAt\":\"saved\",\"devices\":[],\"cables\":[],\"walls\":[]}" got "{\"id\":\"room\",\"name\":\"before\",\"revision\":7,\"revisions\":[{\"number\":7,\"snapshot\":{\"devices\":[]}}],\"createdAt\":\"saved\",\"devices\":[],\"cables\":[],\"walls\":[]}"
- Undo and selected history refuse recovery without modifying state: Error: expected "{\"id\":\"room\",\"name\":\"current\",\"revision\":7,\"revisions\":[{\"number\":7,\"snapshot\":{\"devices\":[]}}],\"createdAt\":\"saved\",\"devices\":[],\"cables\":[],\"walls\":[]}" got "{\"id\":\"room\",\"name\":\"before\",\"revision\":7,\"revisions\":[{\"number\":7,\"snapshot\":{\"devices\":[]}}],\"createdAt\":\"saved\",\"devices\":[],\"cables\":[],\"walls\":[]}"
- Undo and selected history refuse gesture without modifying state: Error: expected "{\"id\":\"room\",\"name\":\"current\",\"revision\":7,\"revisions\":[{\"number\":7,\"snapshot\":{\"devices\":[]}}],\"createdAt\":\"saved\",\"devices\":[],\"cables\":[],\"walls\":[]}" got "{\"id\":\"room\",\"name\":\"before\",\"revision\":7,\"revisions\":[{\"number\":7,\"snapshot\":{\"devices\":[]}}],\"createdAt\":\"saved\",\"devices\":[],\"cables\":[],\"walls\":[]}"
- regular Revision rejects active gesture before normalization or writes: Error: expected 0 got 1
- regular Revision rejects invalid primary before normalization or writes: Error: expected 0 got 1
- asynchronous Revision archive revalidates recovery and gesture gates before commit: Error: assertion failed safeStorage.crossStoreWriteBlocked

Inherited V450-V454 under same V8 adapter:
- tests/nrd-recovery-v450.test.cjs: 13/13 PASS.
- tests/nrd-portable-export-v451.test.cjs: 7/7 PASS.
- tests/revision-rollback-v452.test.cjs: 22/22 PASS.
- tests/project-transition-v453.test.cjs: 20/20 PASS.
- tests/project-closure-v454.test.cjs: 13/13 PASS.
2 nonempty inline scripts and three edited/new CJS tests compiled as JavaScript. Updated older test extraction fixtures for actual guard dependencies and selected-history shared route; native execution of regression.test.mjs and migration-revision-v408.test.cjs NOT_RUN.

## Release V455 maintenance checkpoint
V455 is a multiple of five. Mandatory source audit checkpoint recorded: targeted history/revision paths and previously scoped regression rechecked; full source/functional audit, browser and native suite remain pending, not accepted. No graphical assets or equipment rendering models changed. No deployment, no intentional Actions.

## Blockers / continuation
Actual environment: Node v22.16.0 and /usr/bin/chromium present; direct git ls-remote failed DNS; acorn/fake-indexeddb/jsdom/playwright unavailable. Native full suite, actual DOM renderer, real IndexedDB/Quota/Crash/reload, archive picker, real designer NRD/cross-device and owner acceptance NOT_RUN. Stage 4 remains open for Revision restore UI, long history capacity/retention, failure-injection on actual browser, and all persistence paths. Stage 3 remains FULL_RUNTIME_ACCEPTANCE_PENDING. No assertion of full data-loss prevention or full RD-AUD-04 completion.
