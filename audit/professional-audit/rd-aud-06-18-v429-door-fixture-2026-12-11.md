# RD-AUD-06 / RD-AUD-18 | RD-BUG-TEST-0018 | V429-R

- Exact main 500286325bdad3c541e9947fdb3cf572b94cf572. The old bounding-box oracle combines the white wall-gap mask (extends eight units beyond nominal left) with actual artwork and equates the resulting bounds to the logical selection. No product geometry was changed.
- The replacement checks the logical selection path and eight handles exactly, the base, hinge and swing separately, and the mask's extent and no-pointer policy. Recheck all after height edit. Exercise explicit manual orientation with both compatible and incompatible wall directions; keep name and legacy migration checks.
- Current code automatically aligns a non-manual door, whereas historical RD-264 describes no rotation near walls. This possible requirements regression stays open; establishing the manual path does not resolve it. The existing unlocked bend-removal behavior is also unchanged.
- Actual Chromium 158: door suite and locked attached-door suite passed. Seventeen Node tests passed across handoff geometry and DXF export fidelity. No owner, native, CorelDRAW or overall acceptance.
