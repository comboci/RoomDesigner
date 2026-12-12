# V454 — RD-AUD-03E: Save/Open/Recovery closure (source scope)

Baseline: 254444a1c5c847a623e0344035c3fd8ebc6eb0f6 (V453). Status: SOURCE_FIXED / FULL_RUNTIME_ACCEPTANCE_PENDING.

## Confirmed defects and remediation
- RD454-01: New/local Open called saveAuto(true) before the full renderer/viewport fit. If rendering failed, the durable primary and queued mirror already belonged to the new document and the old undo/autosave had been discarded. Render and fit the detached candidate before strict primary save. On precommit error restore previous editor/selection/history/view and storage shadow, leave its timer intact, and do not enqueue a rejected candidate.
- RD454-02: Rendering is not read-only: SVG normalization writes shared drafts and connection-layout migration can schedule autosave. Staged project rendering now skips persistent SVG normalization and suppresses layout-triggered autosave; successful strict save serializes the rendered candidate. NRD fit moves inside its journal rollback boundary, and invalid/volatile primary or active gesture blocks import before any writes. Normal rendering behavior unchanged. No claim that every UI-side effect can be rolled back.
- RD454-03: Failed import-marker refresh could be read from volatile safeStorage fallback and then clear the journal as though durable. Skip redundant marker refresh, block recovery writes and prohibit journal cleanup when a required marker write fails. The valid primary and mirror remain available.

## Executed evidence
Actual extracted V453/V454 source functions and event handler were evaluated in V8 with in-memory browser, storage, timer and node:test/assert/fs adapters. Renderer errors and capacity failures injected; actual DOM renderer not executed. New scenarios: V453 1/13 PASS, V454 13/13 PASS. Failures on baseline include source-contract checks.
- local renderer failure leaves previous document, durable primary, history and mirror unchanged: Error: expected "{\"id\":\"old\",\"name\":\"Old\",\"date\":\"2026-12-12\",\"devices\":[],\"walls\":[],\"cables\":[]}" got "{\"id\":\"new\",\"name\":\"New\",\"date\":\"2026-12-12\",\"devices\":[],\"walls\":[],\"cables\":[]}"
- local viewport-fit failure does not replace primary or cancel previous autosave: Error: expected "{\"id\":\"old\",\"name\":\"Old\",\"date\":\"2026-12-12\",\"devices\":[],\"walls\":[],\"cables\":[]}" got "{\"id\":\"new\",\"name\":\"New\",\"date\":\"2026-12-12\",\"devices\":[],\"walls\":[],\"cables\":[]}"
- ordinary local project replacement still commits rendered candidate once: Error: expected null got 999
- NRD renderer failure does not disturb previous autosave or stage SVG writes: Error: expected 123 got 999
- NRD fit failure rolls back before committing marker and mirror: Error: expected throw /fit failure/, got undefined
- NRD file handler treats fit error as rejected transaction, not committed document: Error: expected "{\"id\":\"old\",\"name\":\"Old\",\"date\":\"2026-12-12\",\"devices\":[],\"walls\":[],\"cables\":[]}" got "{\"id\":\"new\",\"name\":\"New\",\"date\":\"2026-12-12\",\"devices\":[],\"walls\":[],\"cables\":[]}"
- invalid primary blocks NRD before any journal or catalog write: Error: expected throw /ناپایدار/, got Error: بازگردانی اطلاعات مرورگر ناموفق بود (rd_last). از پروژه فعلی فوراً فایل خروجی بگیرید. خطای اولیه: ذخیره پایدار rd_last ناموفق بود
- volatile newer primary blocks NRD before any write: Error: expected throw /ناپایدار/, got undefined
- active wire gesture blocks NRD before any write: Error: expected throw /ترسیم/, got undefined
- failed marker refresh cannot clear journal using only volatile shadow bytes: Error: expected true got false
- unchanged already-durable marker is not rewritten: Error: expected false got true
- staged render contract suppresses SVG normalization and renderer-triggered autosave: Error: assertion failed 

Inherited V450-V453 under the same V8 adapter:
- tests/project-transition-v453.test.cjs: 20/20 PASS.
- tests/nrd-recovery-v450.test.cjs: 13/13 PASS.
- tests/nrd-portable-export-v451.test.cjs: 7/7 PASS.
- tests/revision-rollback-v452.test.cjs: 22/22 PASS.
2 nonempty inline scripts and three edited/new CJS test files compiled as JavaScript. Existing extracted-source fixtures updated for view/gesture/storage dependencies. Older regression.mjs fixture also supplied missing uid dependency; its native execution NOT_RUN.

## Stage 3 closure matrix
| Scope | Result |
|---|---|
| V448 DXF NRD open / picker | Existing source retained; dedicated native/runtime rerun NOT_RUN |
| V449 product SVG vectors | No files changed; dedicated visual acceptance NOT_RUN |
| V450 import ownership and dependent stores | 13/13 scoped V8 PASS |
| V451 detached portable NRD export | 7/7 scoped V8 PASS |
| V452 non-destructive rollback and legacy journal | 22/22 scoped V8 PASS |
| V453 project isolation and atomic import | 20/20 scoped V8 PASS |
| V454 renderer/fit, timer and marker guards | 13/13 scoped V8 PASS |
| Full native Node suite, browser Save/Open, actual IDB crash/reload/quota, real designer NRD/cross-device | NOT_RUN |
| Deploy and intentional Actions | NOT_RUN |

## Blockers / remaining risks
Node v22.16.0 and Chromium installed; direct git ls-remote failed DNS, dependencies acorn/fake-indexeddb/jsdom/playwright unavailable in this container. No native full suite or actual browser run in this turn. Real designer NRD not supplied. Persistent SVG normalization in strict save can still append safe registry assets before a rejected primary write; no claim of cross-store atomicity beyond the verified scenarios. Staged render suppresses persistence side effects but full visual/UI behavior and restoration after repeated renderer failure require runtime acceptance. No graphical assets or equipment rendering models changed. Source closure is scoped, not production acceptance; runtime gate stays open.
