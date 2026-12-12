# V447 — ممیزی و اصلاح هندآف‌های طراح RoomDesigner
Date: 2026-12-12 | Base: a6d7cf97c02e856d2fb10478022075499dcf0d40

## Reconciled inputs
Products Handoff (11), Products Handoff V3 (13; superseding), DXF Panels, Save Open, 2026-12-12 four products (two overlap). 15 unique requested products. V413/V415/V416 source already contains SOS-NE, SOS-AZ, CR3R-NE-L, curtain key (pending SKU), 8R-AL-L, BSP12TL-AL-L, BSP9TL-AL-L, TMP7sec-4L-AL, TMP7sec-3R-AL, DB-FI-BP, 8R-AT-L, 4R/4L socket (SKU unresolved), socket combination (electrical details unresolved).

## Changes
- Direct, separate desktop/mobile palette choices for CR3R-NE-L and CR4R-AL-L; use exact requested titles. Preserve existing portrait stock and model identity, existing assets and custom icon choices. Exact SKU search/click/drag uses the intended mount.
- DB-FI-BP existing dynamic room-number product remains; exact requested title.
- Add 9R-AL-L under combined products with clearly marked provisional title, left socket and nine editable unspecified slots in a 3x3 grid. SVGs are vector placeholders, NOT matched to the absent reference image. Layout ratio is provisional, not verified physical dimensions. No confirmed electrical connection is inferred.
- NRD: fit imported drawing content after successful replacement; same for local profile open. Clarify editable NRD download. Do not change transaction journals, validation, original files, or recovery protocol. This corrects a concrete view defect, not proof that the designer's original file is recoverable.
- DXF: V414 and subsequent source already address nested viewport transformations, paths and per-panel BLOCK/INSERT. No new DXF engine changes; CorelDRAW and actual output evidence still required.

## Verification
- Isolated execution of equipment model and catalog validation including all SVG asset references: pass.
- Each requested horizontal code occurs once in expanded palette choices; landscape dimensions and independent 9R code: pass.
- Two inline scripts parsed successfully; synthetic distant drawing bounds fit in viewport for two cases: pass.
- Added 3 Node regression cases and revised existing browser test expectations; these suites have NOT been executed in this session. Prior V446 audit reported 328 pass / 12 fail / 1 skip across Node tests; not a V447 result.
- Runtime browser UI, full Node suite, actual designer NRD, image matching, PDF/DXF parity and CorelDRAW grouping are pending. Need CR4R-AL-L.jpg, 9R-AL-L.jpg and the original failing NRD and problematic DXF output.
- No deployment, no production data modification; acceptance requires designer confirmation.
