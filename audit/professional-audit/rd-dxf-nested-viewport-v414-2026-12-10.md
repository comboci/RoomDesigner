# V414-R — ممیزی متمرکز خروجی DXF محصولات NSP

Baseline: 8a28cdcc1ecbc1285ea6edc352ba9af30bc51f85. Source-only. No tests, browser, build, compilation or CorelDRAW execution.

## RD414-DXF-NESTED-VIEWPORT
V413's LightingModel.artwork emits nested svg elements with x/y/width/height and viewBox (including per-gang icon bounds). buildDXF.svgGeometry previously recursed into svg exactly as into g: it ignored the child viewport mapping and clipping. Therefore a child line at local (4,1) did not land at the generated icon position, and differently sized icons could overlap or extend outside the device. Text was emitted with root scale, zero rotation and start alignment despite transformed text anchors.

V414 calculates the child viewport mapping from numeric, px or percentage dimensions, viewBox origin and preserveAspectRatio (none/meet/slice), composes it with the existing SVG transforms, and clips each polyline segment in every applicable nested viewport and the root viewBox. A singular/invalid or zero-size child viewport is skipped. Text uses transformed anchor, effective scale and baseline direction; complex tspan/font/paint/mask handling remains outside R12 fidelity. Existing block/insert separation, root device transform, ports, cables and storage paths are unchanged. No catalog, electrical/physical specs or NRD schema change.

Regression source: tests/dxf-nested-viewport-v414.test.cjs. Checks cover numeric and percentage mapping, nonzero origins, alignment/slice, viewport clipping and DXF world geometry for translated/scaled nested SVGs. All NOT_RUN.

Owner acceptance: in a disposable drawing place 8R, 9R, 12L, SOS and Firoozeh plaque in iconic mode; rotate/resize, export DXF, compare icon locations and text against canvas/PDF, confirm each device independently selectable in CorelDRAW. Repeat real/code modes and old project. R12 cannot preserve fills/gradients/raster and complex font/tspan/clip-path presentation; CSS viewport lengths beyond the supported numeric/px/% forms are not covered. No full sequential audit credit.
