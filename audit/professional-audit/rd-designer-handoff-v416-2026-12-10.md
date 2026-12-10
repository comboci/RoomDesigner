# V416-R — جمع‌بندی اصلاحات قابل اثبات هندآف طراح

Baseline: 3b1d0447b1cab795912a8881d7ab2aac0ec4800c. Source-only. Owner retains Run / Review / Test. No full sequential audit credit.

## Source findings and corrections
- RD416-CUSTOM-NRD: saveCatalog creates current-release user equipment with kind custom, category equipment and no stock catalogId. Both catalog refresh paths discarded it, and addDevice ignored its inline SVG. Preserve these specific templates across refresh/import and use their supplied SVG or existing asset reference on placement. Historical retired equipment policy remains unchanged. Recognize bedside_table as architecture for old records lacking category. Already lost templates cannot be reconstructed without an original export.
- RD416-MOUNT-INSERT: exact alternate mounting code search found the family but placed the default orientation. Resolve unique exact alternate part number on a copy of the stock template; use matching code, icon list, size, thumbnail and installation direction for click and drag/drop; clear search restores default. Partial/ambiguous search does not override mount. Existing placed devices and stock templates unchanged.
- RD416-WIRE-PREVIEW: fast keyboard nudge replaced selected cable paths with un-decorated routes and ignored crossings on stationary cables. Recalculate jumps across all visible routes when a selected device has attached cables; honor existing limit/fallback. Render strand count marks against the drawn path in canvas, nudge and DXF. No stored route or connection mutation. Bend/end/touch/overlap and tight crossing limitations from V412 remain.
- RD416-DXF-FAIL-CLOSED: SVG path safety limit and path conversion errors previously skipped geometry and continued to download an incomplete DXF. Throw a descriptive error instead; check terminal per-device geometry budget. Existing downloadDXF error path prevents partial download. This does not claim SVG feature parity or CorelDRAW grouping compatibility.

## Consolidated handoff gate
- Three furniture/actuator symbols and thirteen NSP models implemented. No duplicate product or speculative specification added.
- Save/Open: portable assets, transaction staging, revisions, custom template retention implemented; real parsia qom.nrd, clean browser, old files, multi-revision round trip and invalid import acceptance still pending.
- DXF: shared door geometry, nested SVG mapping, per-device BLOCK/INSERT, path failure reporting implemented. CorelDRAW geometry, selectable groups, rotation, scale and internal panel glyphs must be verified with actual designer sample. R12 remains limited for fonts, fills, masks, embedded images and arbitrary SVG features.
- Wire Jump: proper crossing implementation and live keyboard update, multi-crossing/edit/PDF/DXF acceptance remains pending.
- Products: confirm commercial identity of Curtain Negin, conflicting 4R/4L socket and combined socket; confirm physical dimensions, electrical/telephone and network specifications. Three pending codes intentional. Check artwork against references for all 13, placement, ports, NRD, PDF, DXF and older drawings. No claim of pixel-exact artwork.
- Regression scenarios authored in tests/designer-handoff-v416.test.cjs; NOT_RUN. No build, browser, CorelDRAW, deployment or user acceptance. Prior full-audit debt remains OPEN.

Recommended owner acceptance: backup first; open a copy of failing NRD in fresh profile; add custom SVG equipment template, reload, place, export/import and compare; search CR3R-NE-L and use click/drag; cross and move cables with keyboard/pointer, compare PDF/DXF; compare actual panel/door/wall geometry and blocks in CorelDRAW. Record PASS/FAIL per case before Done.
