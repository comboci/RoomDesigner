# Direct DXF vector import — V284

Use **File > Import DXF** (فایل > واردکردن DXF), or Open File with a .dxf file. The application reads the DXF locally and opens its own import dialog. No external conversion to roomplan, image or PDF is required.

1. Inspect the vector preview. Visible/non-frozen source layers start selected. Select individual layers or All / Architecture / None. The Architecture preset matches common architectural layer names; it is a convenience filter, not semantic CAD classification.
2. Check source INSUNITS, the selected conversion unit, and both source and centimeter dimensions. The dialog retains the centimeter/factor-1 initial choice for compatibility, but **Add editable drawing stays disabled until the user explicitly confirms the scale with the checkbox**. The check is mandatory even for matching CAD units; changing the selected unit or custom factor revokes approval. Source and selected factors are recorded on each new native DXF layer as dxfUnitProvenance.
3. Optional: choose Crop, then drag a rectangle around a room. Reset removes the crop. Wheel zooms; normal dragging pans the preview. Crop uses source coordinates and clips each segment, without connecting separated contours.
4. Review the numbered object proposals. Confirm the correct ones; adjust their native type and rotation if needed. Changing units, crop or source layers clears proposals and approvals; click Recheck to analyze the new selection. Unchecked objects remain original vector lines. V284 puts settings and objects on separate tabs, with proposals selected by default per user request and Select All / Clear All controls.
5. Choose whether the imported drawing is grouped, then click **Add editable drawing**. Source layers become new unlocked native layers, the geometry is placed at the viewport center and the camera fits it. Existing objects are preserved.

The result consists of editable native line/polyline geometry. Layer hide, unlock/lock, confirmed deletion, project persistence and export use the editor's existing functions. Ungroup to edit individual shapes. One Undo removes the complete import; Redo restores it. Cancel and preview actions leave the current document untouched. Approved proposals become native chair, round/square/dining table, bed, lamp, swing door or sliding door objects. Only their own source segments are replaced. Recognition is conservative local inference from block names, source layers, dimensions and connected geometry; it can miss or misidentify objects and requires human approval. It does not design electrical circuits automatically. Geometric inference is limited to 5000 selected segments; the preview shows up to 100 proposals. Crop a smaller area for larger files.

## Geometry and bounds

ASCII DXF: LINE, LWPOLYLINE (including bulges/closure), classic POLYLINE/VERTEX, ARC, CIRCLE, ELLIPSE and transformed nested INSERT blocks (base point, layer 0 inheritance, translation, rotation, scaling and bounded arrays). Curves are sampled into editable segments. Cyclic/deep blocks are bounded. Non-XY OCS, meshes, missing blocks and unsupported entity types are reported. Text, hatches, splines and full CAD fill/font/style semantics are not imported as geometry. Binary DWG/DXF are not accepted.

Limits: 80 MiB input; 500k source records; 200k expanded segments for selection/preview; 20k segments per commit and 50k native drawing lines. Above 12k segments, the preview samples geometry for responsiveness; the final import uses all selected/clipped segments. Use layers and cropping to reduce a large plan.

Existing V278 and older locked DXF layers remain protected. Right-click the layer name and choose «بازکردن قفل» before editing/deleting it. The legacy direct importer remains available internally for compatibility; the actual file picker uses the staged importer.

## Verification

```sh
node --test tests/dxf-engine.test.cjs tests/dxf-import.test.cjs tests/dxf-objects.test.cjs
TEST_BROWSER_PATH=/path/to/chromium ROOM_DXF_FIXTURE=/path/to/type1.dxf node tests/dxf-import.browser.test.cjs
```

48 focused unit tests pass. The browser test was run with the actual 472-line, four-layer Type 1 DXF, including cancellation, unit selection, layer/crop filtering, grouped and ungrouped commits, native validation, Undo/Redo, hide/delete, reload, keyboard isolation, invalid input and mobile layout. The separate `tests/dxf-objects.browser.test.cjs` verifies proposals, confirmed conversion of the actual 12 Type 1 candidates, exact remaining geometry, footprint/rotation, grouping, native document validation, Undo/Redo, save/reload, stale approval clearing, unchecked geometry retention and Ctrl+Alt+N / Ctrl+O including Persian physical keys and dialog guards. Screenshots under work/ are ignored. Existing V279 caption-position and rotation-submenu browser regressions also passed. User project acceptance remains pending.

## File shortcuts and palette

Ctrl+Alt+N uses the existing new drawing confirmation; Ctrl+O opens the normal file picker. Hints appear beside File menu entries. The physical key mapping also supports Persian keyboard layouts; modal dialogs guard against unintended resets. Browsers may reserve these shortcuts in some contexts. The architecture palette includes the existing chair and sliding door plus new round table, square table and lamp symbols.

V282-R corrects the browser-reserved shortcut: normal browser tabs reserve Ctrl+N for a new window, so the application deliberately leaves it alone. New drawing uses Ctrl+Alt+N (Command+Option+N on macOS). Synthetic DOM/headless events do not validate operating-system/browser accelerator delivery; V281 test success did not establish real Ctrl+N support.

V283 adds toilet proposals (semantic block names or a conservative elongated bowl heuristic; confirmation required). The header color toggle preserves imported DXF layer colors on native lines and applies the layer ink to native SVG strokes without outline boxes; monochrome uses grayscale without destroying source colors. Global product details are a document view setting, independent of individual display modes, for supported product artwork. The product context menu exposes only supported modes and respects locks.

V284: dedicated dressing-table symbol and contextual vanity proposals; polygon lamps with center diamonds retain their identity separately from desk/chair. Recognition is still heuristic and must be reviewed, especially with all proposals initially selected. No geometry change bypasses the final Import button.
 
## V394-R — Native CAD fidelity and raster warnings (source only)

DXF export now emits every normalized `device.dxfGeometry` segment for DXF-recognized native objects instead of generic SVG symbols or rectangle outlines. Object position, width/height, rotation and flipX/flipY are applied before writing DXF LINE coordinates, and the source DXF layer is retained where available. Malformed native CAD geometry aborts export rather than silently substituting an unrelated shape.

Visible `kind=image` raster objects (including PDF page images) cannot be embedded by this DXF R12 vector exporter. A confirmation dialog reports the number of excluded raster objects before saving; Cancel produces no file. After approval, raster placeholders are omitted entirely and other vector objects are exported normally. Use PDF/SVG for a drawing requiring raster content. This does not claim full DWG/DXF semantic round-trip for unsupported entities. Regression source has been added; automated tests, build and browser/device acceptance are **NOT_RUN / PENDING_USER**.

## V397-R — explicit DXF scale acceptance (source only)

A unit mismatch or missing/unsupported DXF INSUNITS is never silently approved. The default remains 1 cm per source unit for compatibility but is not accepted until the user explicitly checks the scale confirmation checkbox. The panel displays source CAD units, the selected conversion and both source and converted dimensions. Every unit/factor change clears approval. Native importer validates the accepted factor, and new layer metadata records source and chosen units and a confirmation timestamp, preserved by Revision layer snapshots. The older direct adapter requires a factor prompt as before.

Node/Playwright/real CAD tests are authored or updated but NOT_RUN. User acceptance remains PENDING.

## V398-R — $DWGCODEPAGE, decoding and crop performance (source only)

DXF input is decoded from bytes rather than blind File.text() UTF-8. A bounded scan of HEADER detects $DWGCODEPAGE (ANSI_1250–1258 plus 932, 936, 949, 950, and UTF-8); a UTF-8 BOM overrides conflicting hints. The import dialog displays the resolved encoding and provides a manual selector. Unknown codepages with non-ASCII bytes, unsupported encodings and decoding errors stop import until the user chooses a compatible encoding, with no silent U+FFFD substitution. Unicode layer names are preserved when the correct codepage is chosen; ambiguous bytes cannot be reconstructed automatically. Selected encoding and declared codepage are recorded with approved DXF scale provenance. Unsupported legacy codepages require converting the source in CAD.

During DXF Crop pointermove, only the rectangle overlay is updated; selected segment clipping and recognition refresh happen on pointer release/cancel rather than every move. This avoids repeated O(N) clipping during drag, but a real benchmark on 20k/200k segments and Safari/Chromium remains PENDING. Staging, 20k final import cap, 200k engine selection limit and mandatory unit confirmation are retained. Tests/build/real CAD NOT_RUN.

## V439-R: model space and block arrays

Native editable DXF import takes model-space geometry. Top-level records explicitly tagged as paper space (DXF group 67 = 1) are counted in the import warning and omitted even when sharing a selected model layer; compound children belong to their parent and block definitions remain available to model inserts. A paper-only file with no importable model geometry is rejected. This is not a layout import feature.

For a DXF INSERT array, its scale transforms the block geometry and its base offset. Row/column spacing is rotated with the instance, not multiplied by its scale. A surrounding parent transform still applies to the whole nested array. Native geometry remains vector line segments; this does not add import support for TEXT or round-trip original CAD object types.
