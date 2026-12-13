# V475 browser QA — workspace canvas and keyboard
Baseline: `0c9d5e533e01090644719fde16a1fee238d86051`, Node 24, Chromium 145.0.7632.6. Isolated synthetic browser data; no deployed service or owner files.

| Scenario | Result and observation |
|---|---|
| Workspace Navigation | PASS unmodified: palette addition; port visibility; Space pan across a port; Ctrl drag on empty canvas vs object selection; live cable draft preserved; grid remains bound to paper through pan, zoom, negative coordinates and resize; text entry and blur work. |
| Live Workspace | PASS unmodified: live general and lighting tabs, color/icon/geometry editing, lock/unlock, dock states, property persistence on reload and mobile-width controls. |
| Eight-handle Selection | PASS unmodified: rotated Shift resizing for all eight handles, axis-only edge grips, fixed screen dot sizes, rectangle/ellipse and locks. |
| Canvas Shortcuts baseline | Old fixture FAIL at width assertion. It dragged obsolete centered virtual corners and expected unchanged center; current contract uses actual live handles and keeps the opposite corner fixed. Its following placement branch selected retired AC4CH and only created 13 of 25 fixtures. |
| Canvas Shortcuts with fixture corrected | PASS with unchanged production: actual rendered corner drags at 0° and 35°, fixed opposite corner, Shift aspect ratio, unrestricted resize and Undo. Real palette actions insert 25 non-overlapping alternating supported AC12CH and CR3R-NE-L devices. Ctrl+A selects eligible visible objects only, excludes hidden layers; Delete/Undo; single/multiple/group nudges, lock refusal, text isolation, moving an attached door and manual cable bend verified. |

Test-only change. Existing user interaction assertions were strengthened with actual controls; no product defect was established in this slice. Native Safari/iPhone and other full-suite failures were not resolved by this run.
