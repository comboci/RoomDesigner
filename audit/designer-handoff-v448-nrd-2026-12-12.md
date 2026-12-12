# V448 — اصلاح مستقل بازکردن NRD دارای هندسه DXF

Base: ebf8254bca4e9f82c9d8a47a7b0bbb3cab70b16a (V447 designer handoff already committed concurrently). V447 catalog, provisional 9R artwork, and viewport fix are preserved, not reimplemented.

## Root cause and changes
- Confirmed source defect: prepareRoomImport.documentData used num(x) from the private scope of validateRoomDocument. Any populated dxfGeometry hit ReferenceError before import. Replace with Number.isFinite(x) and preserve the existing bounds check. Do not weaken validation or bypass cross-store protection.
- File → Open Project now uses a dedicated project mode for NRD/RoomPlan/JSON. The native picker is unrestricted for private extensions with no OS association, while strict extension and schema checks run before file read/apply. PDF/DXF/DWG still have their separate Import routes.
- Preserve V447 content-fit viewport and all catalog changes. Update import validation fixture to provide its real new viewport dependency.

## Evidence in this session
- Isolated execution of actual prepareRoomImport with synthetic dependencies: V447 reproduced ReferenceError: num is not defined; V448 accepted two valid CAD segments; nonnumeric, out-of-bounds and null values rejected. This is a scoped source test, not full browser acceptance.
- Actual picker function exercised for project selection on desktop/iOS and distinct CAD filters. Actual change handler exercised with synthetic file/persistence dependencies: PDF rejected before read; NRD accepted and content fit invoked. 2 inline scripts and updated test file compiled as JavaScript.
- Four regression tests authored in tests/import-validation.test.cjs; full test suite, real browser/native chooser, real designer NRD and CorelDRAW NOT_RUN. Actual failing NRD/DXF and missing reference images still needed. No production/browser data or deployment changed.
