# RD-AUD-05 | RD-BUG-CANVAS-0001 | V418-R

P2, affects stationary right-click on a line bend in Chromium. Compared identical scenario on V415 and V417-R. A real Chromium PointerEvent for the stationary right-click reached the root canvas, not the vertex, even though the vertex is selected and unlocked. The object menu was displayed without the remove-bend action. Immediate pointer capture on right pointer-down was responsible.

Defer canvas capture until the drag passes the existing zoom threshold. Observe pointer movement and termination even outside the canvas. Ordinary context clicks keep their hit target. No geometry, persistence or browser data model changes.

Acceptance: right-click an existing interior line node, delete the bend, undo/redo and reload; right-drag on the canvas still zooms without opening the object menu. Isolated Chromium verification; actual desktop browsers, Safari and owner acceptance remain open. No deployment.
