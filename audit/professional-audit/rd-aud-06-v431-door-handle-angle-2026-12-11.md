# RD-AUD-06 | RD-BUG-CANVAS-0003 | V431-R

- **Severity P1, authored orientation:** On V430-R (77d4c001da02fd08f40f271a041841c9c08ace36), rotate a fresh door by 30° with the on-canvas handle, then drag near a vertical wall. The saved angle became 90° and the door attached, even though no auto-orientation was requested.
- **Correction:** Set the manual-orientation marker only when the door's angle changes in the existing handle gesture. Preserve its Undo snapshot and ordinary save; do not touch label rotation, non-door objects, or automatic alignment of doors without an authored angle.
- **Evidence:** Actual Chromium 158, uninstrumented app: pointer rotate and drag with 30° incompatible and 90° compatible controls, Undo/Redo, ready reload, and local/IndexedDB agreement. Independent Properties and rotation submenu controls and Node geometry/DXF tests.
- **Open:** mobile/quick actions, flip controls and fresh-door automatic alignment policy remain separate. Full owner, native, other browsers and CorelDRAW acceptance not claimed.
