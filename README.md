# RoomDesigner

V487 (2026-12-21): accept centered labels and archive proven committed Revision journals during confirmed recovery. Runtime acceptance pending.

V486 (2026-12-19): final electrical handoff source audit; [report](audit/rd-09-final-v485-2026-12-19.md).

V484 (2026-12-19): ممیزی خروجی‌ها؛ [گزارش](audit/rd-08-export-v484-2026-12-19.md).

V483 (2026-12-19): حفظ اتصالات و سازگاری؛ [گزارش](audit/rd-07-compatibility-v483-2026-12-19.md).

V482 (2026-12-19): بازطراحی تابلو برق؛ [گزارش](audit/rd-06-panel-v482-2026-12-19.md).

V481 (2026-12-19): عملگر چهارکانال؛ [گزارش](audit/rd-05-ac4ch-v481-2026-12-19.md).

V480 (2026-12-19): منبع تغذیه مستقل؛ [گزارش](audit/rd-04-power-supply-v480-2026-12-19.md).

V479 (2026-12-19, development source): رایزر شبکه؛ [گزارش](audit/rd-03-network-riser-v479-2026-12-19.md).

V478 (2026-12-19, development source): پورت شبکه تلویزیون؛ آزمون و CI اجرا نشده‌اند. [گزارش RD-02](audit/rd-02-television-port-v478-2026-12-19.md).

V477 (2026-12-17): پورت مستقل تلفن مطابق بخش ۱۳ هندآف اصلی به پنل سوکت اضافه شد؛ دو پورت برق و پورت شبکه با شناسه‌های قبلی حفظ می‌شوند. [گزارش تکمیل پورت‌ها و وضعیت CorelDRAW](audit/socket-ports-and-corel-v477-2026-12-17.md).

V476 (2026-12-17): پورت RS-485 یازده مدل جدید با تأیید کاربر اضافه شد؛ اتصال کابل، شناسه پورت و خانواده پنل‌های قدیمی حفظ می‌شود. ۶۷ آزمون Node و شش مجموعه مرورگر موفق؛ PDF/DXF بررسی شدند و پذیرش CorelDRAW و کاربر باقی است. [گزارش اصلاح پورت‌ها](audit/new-panels-ports-v476-2026-12-17.md).

V475 (2026-12-13): reserve the workspace intent budget for rollback before preparing, retain a valid legacy intent on a rollback size refusal, and reduce duplicated rollback review evidence losslessly. Focused static maintenance; full validation and capacity resolution remain open. See [the V475 audit](audit/professional-audit/rd-aud-04s-v475-maintenance-recovery-proof-2026-12-13.md).

V474 (2026-12-13): stage final workspace IDB requests before local projection, reduce transient capacity demand, require exact reopened rollback evidence, and reconcile the stale audit inventory. Static source maintenance; runtime and capacity acceptance remain open. See [the V474 storage audit](audit/professional-audit/rd-aud-04r-v474-workspace-capacity-rollback-2026-12-13.md).

V473 (2026-12-13): preserve source bytes during legacy NRD and archived-drawing recovery, and commit normalized cable geometry after the staged copy is verified. See [the V473 QA audit](audit/professional-audit/rd-aud-v473-legacy-nrd-recovery-2026-12-13.md).

V472 (2026-12-13): an interrupted active-layer-only save no longer blocks reopen when both canonical drawings are otherwise identical and the mirror is verified; substantive conflicts remain protected. The early header reflects the current release. See [the V472 QA audit](audit/professional-audit/rd-aud-v472-reopen-and-cad-qa-2026-12-13.md).

V471 (2026-12-12): route complete detail leaders around obstacles and omit blocked arrows; avoid repeated redraw of the layer tree and full wall rescans for large DXF selection. Correct legacy QA harnesses; scoped Node/Chromium results and remaining gates are in [the V471 audit](audit/professional-audit/rd-aud-v471-qa-confirmed-fixes-2026-12-12.md).

V411-R (2026-11-27): capture and deduplicate effective generated/catalog SVG faces and requested product-detail views in new Revision records; independent historical preview/export, immutable import validation; read-only single-record recovery in blocked startup; exact backup acknowledgment, primary-only gate for damaged rd_last replacement and preservation of malformed managed records. Eight new scenarios authored, two existing contracts/harnesses updated; Test/Build/Browser NOT_RUN. Ordinary Autosave cutover, full-source audit and runtime acceptance remain open.

V410-R (2026-11-27): five-release milestone, focused V406–V409 re-audit. Pin explicit SVG artwork in new Revision snapshots; preserve historical inline data during import, stage candidate and check capacity/freshness before live history update. Legacy archive selection reads one entry, bounded bulk reads and raw export; no automatic pruning. Eight new scenarios authored, existing test harness updated; tests/build/runtime NOT_RUN. Full-source audit and remaining cross-store/legacy rendering acceptance open.

V409-R (2026-11-27): preserve historical Revision content during equipment/connection migration; stage SVG resource conversion and local symbol versions before publication; clone and warn before legacy Revision restore; defer direct startup document rewrites. Seven regression scenarios authored; prior migration assertions now protect history. Test/Build/Browser NOT_RUN. Existing legacy asset fidelity and cross-store authority remain open.

V408-R (2026-11-27): RD-A04/RD-A05 focused source fixes: migration rollback verifies exact original bytes and reports failed keys; Undo/Redo and selected history preserve saved Revision ledger and Save As isolates editing history. Eight regression scenarios authored, NOT_RUN. Cross-store migration and runtime acceptance remain open.

V407-R (2026-11-26): focused re-audit V402-V406. Workspace restore now writes a prepare:ID local marker before staging IDB intent and keeps writes blocked if staging is uncertain. Completed recovery marker cleanup verifies exact local values, retained intent history, canonical checkpoint and mirror metadata; latest receipt history is protected from pruning. Legacy journal acknowledgment includes current editor and related SVG/shortcuts, requires successful unchanged mirror read, and forces startup re-review before writes. Shortcut commands honor recovery guard. Autosave cutover plan documented, not enabled; OPEN-CROSS-STORE remains OPEN for ordinary edits. Five new regression scenarios authored, Test/Build/Browser NOT_RUN.

V406-R (2026-11-26): RD-A01 defines IndexedDB workspace-commit-v1 as the canonical transactionally committed recovery checkpoint for 13 managed keys; the ordinary editor/autosave authority remains legacy-compatible. RD-A03 adds Disaster Recovery export/import, explicit workspace checkpoint selection and crash-resumable restore/rollback via an IDB intent before startup projection. Final commit atomically writes the checkpoint, mirror, metadata and completion receipt; previous state retained in history. Capacity reporting, bounded package/history export and explicit single-history pruning after confirmed physical file write; no automatic pruning. Current-schema managed workspace only, not raw full-origin/legacy journal import. Eight regression scenarios authored, Test/Build/Browser NOT_RUN. OPEN-CROSS-STORE ordinary autosave remains OPEN.

V405-R (2026-11-26): RD-A01 adds a versioned commit receipt to the atomic IndexedDB last/last-meta write, recording actual durable LocalStorage observation, never the volatile fallback. Valid divergent mirrors are archived when possible before explicit backup review; no automatic precedence from generation/hash. RD-A03 adds selected archive preview, portable NRD export and controlled restore as a new drawing identity through validated journaled import, with external backup acknowledgment, fresh local/mirror checks and prior mirror archive. Full store authority migration, cross-store atomicity and whole-store restore remain OPEN. Eight regression scenarios authored, Test/Build/Browser NOT_RUN.

V404-R (2026-11-26): RD-A01/RD-A03 add pre-migration and pending-journal mirror protection, immutable distinct IndexedDB snapshot+metadata archives, archive-before-transform for legacy mirror recovery, and export of both stores' retained archives with explicit partial-read warnings. Startup archive discovery uses keys rather than loading all payloads. No automatic authority change or cross-store atomicity; OPEN-CROSS-STORE remains OPEN. Tests/Build/Browser NOT_RUN.

V403-R (2026-11-26): RD-A01 startup resolves absent-local mirror recovery before first drawing render; failed recovery requires explicit raw-backup acknowledgment before continuing with a fresh drawing. Failed IDB read with an open database blocks startup. RD-A03 keeps distinct pre-migration LocalStorage archives immutable, deduplicates exact retries and exports all retained raw archives. No authority/schema migration; OPEN-CROSS-STORE remains OPEN. Test/Build/Browser NOT_RUN.

V402-R (2026-11-26): RD-A02 guards valid divergent LocalStorage/IndexedDB snapshots before the first editor render. Editing and project storage writes remain blocked until the user exports both snapshots and explicitly confirms retaining the file and continuing with the local copy. Cancellation, failed export and changed snapshots keep the gate closed. No automatic selection, merge or storage schema change; OPEN-CROSS-STORE remains open. Test/Build/Browser NOT_RUN; runtime acceptance pending.

V401-R (2026-11-20): N8 adds read-only conflict detection when valid LocalStorage and IndexedDB document snapshots differ on startup. A visible notice offers a bundled export of both raw snapshots, mirror metadata and related local assets; stale state cancels export and no data is replaced or deleted. Three regression scenarios authored NOT_RUN; Test/Build/Browser NOT_RUN; cross-store atomicity remains OPEN.

V400-R (2026-11-20): Emergency NRD export and error-log download no longer claim a saved file before the file() outcome. The backup handler now awaits file() and reports any envelope-construction failure; 'requested' remains an unconfirmed browser download. Two regression source cases authored NOT_RUN. V400 milestone: focused static source and governance review recorded, full regression/device audit still OPEN; Test/Build/Browser NOT_RUN. OPEN-CROSS-STORE remains unresolved.

V399-R (2026-11-20): N7 prevents premature startup clearance of a Revision recovery journal. A saved profile plus any valid current document no longer proves commit; clearance needs the two exact journal checksums or the same document ID, Revision number and exact saved Revision record after a later autosave. Ambiguity retains recovery options. Regression scenarios authored, NOT_RUN; cross-store atomicity remains open.

V393-R (2026-11-20): NRD documents now embed versioned SVG resources referenced by equipment, the catalog and revision snapshots, with bounded length/checksum validation. Import stages and remaps conflicting SVG IDs, writes the SVG draft storage within the existing import journal, and rolls back on failed writes. Nine new regression cases authored (NOT_RUN); cross-store atomicity and browser acceptance pending.

V392-R (2026-11-20): Follow-up DXF commit-boundary hardening: reject an import while a canvas gesture is active, render the detached candidate before pointer cleanup can schedule autosave, and refine regression coverage for the true staging failure path. One new focused regression case added; no automated tests, build, or browser checks executed.

V391-R (2026-11-20): DXF import now keeps its modal active and prevents a second import while the previous commit is pending. Geometry, layers and native objects are constructed and validated in a detached drawing; a failed staging/render path leaves or restores the earlier drawing and undo/redo state. Six regression cases were added but not executed; runtime acceptance and cross-store atomicity remain open.

V390-R (2026-11-20): When an explicitly confirmed invalid-local-data replacement fails to save, the original raw rd_last is restored in the in-memory read-through view without mutating durable browser storage. This prevents rejected replacement content from contaminating the next recovery export. Two focused regression cases were added but not executed; cross-store atomicity remains open.

V389-R (2026-11-20): Startup mirror recovery checks LocalStorage authority before validating IndexedDB metadata. An intact local drawing no longer receives a misleading corrupt-mirror/import warning; malformed-but-present local data remains protected. Four focused regression scenarios were added but not executed; cross-store atomicity remains open.

V388-R (2026-11-20): Failed LocalStorage primary writes now keep emergency export visible even when IndexedDB mirroring succeeds. The UI warns that a valid older LocalStorage snapshot may win on reopening. Focused regression source added, not executed; cross-store atomicity remains open.

V387-R (2026-11-20): Replaced Windows Edge executable paths in 85 browser regression scripts with Playwright Chromium defaults and optional TEST_BROWSER_PATH override. Added a source contract test; automated/browser execution and user acceptance remain pending.

V386-R (2026-11-20): Corrected bootstrap selection in 87 browser regression scripts to match the current async application startup. Added a static selector contract test. Browser launch portability and actual test execution remain pending.

V385-R (2026-11-20): Correct local preview dependency allowlist and add an isolated HTTP regression test. The four previously blocked JavaScript files are now allowed; directory traversal protection is preserved. Test execution and browser/device acceptance remain pending.

Current source release: **V487** (runtime acceptance pending user).

V272: [physical connections, equipment and field devices](./CONNECTION-MODEL.md).

Cable drawing and editing: [drawing modes, editing and obstacle-safe automatic routing](./CABLE-ROUTING.md).

Standalone mobile-first technical room and connection diagram prototype.

V348 experimental DWG import: reads an embedded PNG thumbnail before any full conversion. The thumbnail is not a model-coordinate preview and cannot support precise regional import. Full conversion remains the previous engine, explicitly started by the user. Cancel is visible on desktop; original conversion failures are logged and downloadable.

Source prepared locally as V347 (`9ff5dac`); published release number requested by the user: V348. Prior validation and open limitations are recorded in [DWG-IMPORT-V347.md](./DWG-IMPORT-V347.md).

## Versioning

Use sequential integer versions: v4, v5, v6, … (no semantic dotted versions). Each release changes the displayed version, receives a descriptive Git commit, and should receive a matching Git tag when supported.

## Run

Serve the complete RoomDesigner folder from a trusted HTTPS origin (for example,
GitHub Pages), or from a loopback HTTP address such as `http://localhost:8000`
on the same computer. Use a browser that supports Web Locks in that context.
Opening `index.html` directly from disk or an iOS Files preview is not a
supported editing setup. Plain HTTP at a LAN IP is not equivalent to loopback:
when Web Locks are unavailable, normal editing is blocked to protect data.

Autosave and recovery data are tied to the exact scheme, host, port, and browser
profile. Even `localhost` and `127.0.0.1` use different stores. Before moving
to another address, browser profile, or device, export the project as NRD from
the original address and import it at the destination. A blank drawing at the
new address does not mean the original was deleted. Keep the original site
data intact; an NRD is not a full browser-workspace backup.

## Deployment (GitHub Pages)

GitHub repository → Settings → Pages → Build and deployment → Deploy from a branch → `main` / `/ (root)` → Save.

Expected URL: https://salesnspelectronics-create.github.io/RoomDesigner/

## Scope and limitations

This is a prototype, not a production CAD engine. The app uses index.html plus local JavaScript/data/SVG assets; no React, Node.js, ASP.NET, or database is needed to serve it. Any browser-local autosave is device/browser-specific: export project files to retain backups. Mobile Safari runtime behavior and DXF/PDF export require device acceptance testing.

RoomDesigner is independent from NSP Office; the latter is intentionally unchanged. Publishing this repository publicly does not itself grant an open-source license to reuse proprietary portions; license choice and third-party dependency audit remain pending.

## Project Evolution

Project source of truth: [project-evolution.json](./project-evolution.json). Governance and edit discipline: [PROJECT-EVOLUTION-INSTRUCTIONS.md](./PROJECT-EVOLUTION-INSTRUCTIONS.md). This RoomDesigner record is independent from NSP Office and preserves mobile UX, port/interface, SVG, storage and revision decisions.

## Import validation (v132)

Project imports are validated before replacing the current drawing or writing browser storage. Malformed document geometry, layers, revisions, communication types and catalog entries are rejected; imported SVG uses the existing sanitizer. Supported type colors are hexadecimal CSS colors. Files larger than 25 MiB are rejected. Bare legacy document files can still be opened without replacing the current catalog or communication types.

Run the dependency-free regression tests with Node.js 18 or newer:

```sh
node tests/import-validation.test.cjs
```

These tests cover import state/storage preservation and compatibility; they do not replace real browser or iPhone acceptance testing.

## Layers and group selection (v239)

Selecting a grouped object from Layers selects the whole group, including after object or layer Hide/Show. Ctrl/Shift/Command selection expands the current group into its actual members before toggling an individual member.

```sh
node tests/regression.test.mjs
node tests/import-validation.test.cjs
npm install --no-save --package-lock=false playwright
npx playwright install chromium
node tests/layers-group.browser.test.cjs
```

The browser regression covers mixed device/wall/cable groups across layers, visibility, copy selection, group dragging, Undo/Redo and Ungroup. Set `TEST_BROWSER_PATH` to use an existing Chromium-based browser executable. Manual mobile acceptance remains pending.

## Component SVG display (v134)

CorelDRAW SVG class styles are retained while embedded font definitions are discarded; text uses the available system font. Uploaded artwork remains on the component after saving and export/import. Component background color can be edited in Properties on mobile and desktop; SVG components use white by default.

Optional DOM regression test (development dependency only; Node.js 22.12+):

```sh
npm install --no-save --package-lock=false jsdom@30.1.2
node tests/svg-display.test.cjs
```

This test uses a small synthetic Corel-style fixture; user-provided SVG artwork is not included in the repository.

## Shared SVG library (v139)

33 published symbols and 40 type mappings; local library manager, graphical crop/ViewBox editor, reusable SVG engine and port-bearing transforms. See [SVG-ENGINE.md](./SVG-ENGINE.md) for workflows, compatibility, publication and test commands. Final device/browser acceptance is pending the user’s tests.

## Equipment replacement (v260)

The equipment menu now contains the 26 supplied NSP models with full-width rows, right-hand artwork and editable part number, series, Persian name and English name. New equipment defaults to Stretch and visible labels. Original source SVGs and their SHA-256 hashes are retained.

Legacy equipment and dependent cables are removed from browser-local drawings, profiles, revisions, shortcuts and imported files. The retired equipment/connection archive controls and permanent migration backups have been removed; current project autosave and import transaction recovery remain available. See [Equipment migration and recovery](./EQUIPMENT-MIGRATION.md) for the current cleanup scope and tests. Migration happens when each browser opens v260; user iPhone/Safari acceptance remains pending.


## V276 — catalog and editor integration

Semantic equipment is organized by type, subtype, model and installation direction. Lighting, requests, thermostats, doorbells and Negin/Azin three-command power switches use central SVG references, model-specific real artwork, and live properties. The editor adds paged canvas navigation, image objects/paste, line bends and length, integer typography, accurate selection/resize/rotation, and bounded color updates with Undo. Independent main lock/deletion/polyline fixes are retained; local product/editor behavior takes precedence in conflicts. See [model data](./LIGHTING-MODEL.md) and [workspace properties](./WORKSPACE-PROPERTIES.md).

Current regression coverage is in tests/lighting-model.test.cjs and the focused browser suites for power-switch variants, doorbell editing/models, door selection, line length/integer fonts, color-picker performance, images, placement and installation directions. Historical browser fixtures may describe superseded UI/product behavior; they are not the current acceptance specification. Browser/mobile user acceptance remains pending.

## DXF import (V280)

See [DXF-IMPORT.md](./DXF-IMPORT.md) for units, placement, editable grouped imports and unlocking existing reference layers.

## V279 — object name placement

Properties → محل نمایش نام selects پایین آبجکت or بالای آبجکت for each object. Name visibility, font size and color remain independent. Saved drawings retain the position; legacy drawings keep their previous placement. Focused browser regression: `node tests/caption-position.browser.test.cjs`. User acceptance and publication pending.

## Rotation submenu (V279)

Object context menu → چرخش offers 90° left/right and 180° left/right. Hover or click opens the submenu; keyboard navigation, Undo/Redo and object/layer locks are supported. Commit naming: -N for new functionality, -R for fixes.

V280 adds a staged in-app DXF vector importer: preview, source layer selection, unit conversion, crop, editable native layers and optional grouping. No external roomplan conversion is required. See [DXF-IMPORT.md](./DXF-IMPORT.md).

V281 adds confirmed native object recognition inside the DXF preview, centimeter fallback units, Ctrl+N/O file shortcuts and architecture palette furniture additions. Recognition remains a reviewable proposal; unapproved source lines are retained.

V282-R replaces the browser-reserved Ctrl+N shortcut with Ctrl+Alt+N and updates the File menu hint. Ctrl+O remains the file picker shortcut.

V283: DXF import always starts with centimeters/factor 1, with source-unit mismatch notice; toilet proposals; header color/monochrome and global product-detail toggles; supported display modes in product context menus. Commit descriptions are Persian from this release onward.

Product display mode and four-side caption placement use mutually exclusive radio groups. Caption coordinates and text alignment apply to canvas/detail images and DXF output; source validation accepts all four positions.

V284 consolidates runtime feedback: settings/objects import tabs, default-selected proposals and bulk selection, native dressing table with separate lamp/chair, native geometry color without bounding boxes, Persian hover display submenu, property rotation buttons, and header controls before Undo/Redo. Detail leaders route around architectural obstacles; blocked routes show a status rather than crossing walls.

V287-R: مسیر فلش جزئیات دیگر هیچ دیوار هم‌پوشان با نقطهٔ شروع یا پایان را از فهرست موانع حذف نمی‌کند؛ در نبود مسیر ایمن، وضعیت انسداد نمایش داده می‌شود.


## Repeatable checks (V325-R)

Use Node 22 or 24. `npm ci` installs the exact development dependencies from
`package-lock.json`. `npm test` runs all non-browser tests, including DOM-only
integration checks and the IndexedDB preservation test. These checks do not
constitute device/browser acceptance.

`npm run test:browser:install` installs Chromium; `npm run test:browser` runs
browser scripts sequentially. `TEST_BROWSER_PATH` can select an already installed
compatible browser. Browser installation failure must be reported as NOT_RUN,
never as a passing browser result.

The current contract uses five physical connection types, 31 product entries,
51 palette identities and explicitly configured ports. Pre-redesign assertions
for AC4CH, POWER-SUPPLY, combined RS485+Power, and the removed modal editor were
updated to current contracts; no tests are silently skipped.

### Storage protection

The application obtains an exclusive Web Lock before migration, journal recovery,
or any browser-data writes. Another tab shows a retry screen. Browsers without
Web Locks must use a supported secure context (HTTPS/localhost). The writer lock
is held for the page lifetime; closing/navigating releases it. Reload after
returning from the browser back-forward cache reacquires ownership.

Missing migration markers never trigger deletion of browser data or recovery DB.
Before legacy equipment/connection migration, the original local bytes are saved
in `rd_preserved_migration_v325`; quota or invalid archive blocks migration and
provides a local-data download. The first IndexedDB mirror and metadata are
retained as `preserved-before-v325` before subsequent mirror writes. Original
archives are not automatically removed. The download button exports both when
available; this recovery bundle is an archive, not a roomplan import file.

Revision snapshots include page origin, document display flags and product-detail
positions. Restoring older snapshots resets fields they did not contain.
Undo history prunes older entries at 60 states or a 32 MiB string budget; the
newest state remains available even if that one document exceeds the budget.
Large-document/mobile rendering performance still requires device measurements.
 
## DXF source-geometry fidelity (V394-R)

Recognized native CAD objects with `dxfGeometry` now export original normalized vector segments with device rotation/mirroring and the source layer, not a generic symbol. The DXF R12 exporter deliberately omits visible raster/PDF image devices and asks the user to confirm that loss before producing a file. Cancellation leaves the drawing unchanged and does not start a download. Corrupt CAD-native geometry blocks export. DXF entity limitations remain; these source changes have not undergone Node, browser, build or real-CAD acceptance tests.
