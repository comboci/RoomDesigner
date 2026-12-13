# V472 — cross-store reopen and CAD regression

Exact baseline: V471, `ee400225b7c367f20b54bda3305da8659d496a04`. Inputs are synthetic and the app is served only on a local Chromium test origin. No user database or deployed app was touched.

## Corrective changes

- On interrupted save, an otherwise byte-identical drawing whose only difference is the active layer selector no longer needs manual recovery. Both documents must validate, reserialize canonically, and contain each selected layer exactly once; mirror metadata must exist and bind the actual bytes. The local selector is displayed, neither copy or metadata is rewritten by that decision, and the normal edit/save path is unchanged.
- Geometry, project/revision identity, layer visibility, and any other data differences still take the existing recovery path. Missing metadata, a malformed or noncanonical payload, or a stale/invalid layer selector cannot use this narrow exception. No storage format changes, automatic merges, deletion, or relaxations to journal/authority checks.
- Startup/recovery header now takes its release from the same constant as the title. V471 showed V449 in early/blocked startup even though the document title showed V471; both surfaces now show V472.
- DXF object test uses the dedicated Import › DXF chooser and independently asserts Ctrl+O opens the project chooser, rather than expecting Ctrl+O to open DXF. The NRD quota fixture now supplies the real guard dependency and exercises both guard scenarios; portable executable override enabled. Product import/export requirements were not relaxed.

## Executed evidence

| Scenario | Observed |
|---|---|
| Baseline two-layer DXF active-layer split and 390px recovery header | Review blocked editor; document title V471 / header V449. |
| Candidate same split | Editor opens, 2 imported walls, active layer restored from local, both stored drawing byte strings and mirror metadata unchanged. |
| Normal layer visibility edit after candidate reopen | Both stores converge to byte equality; fresh reload shows the intended single visible wall. |
| Genuine change to a wall endpoint | Recovery stays active; neither divergent drawing is overwritten. |
| Selector-only split without mirror metadata | Recovery stays active; existing raw records unchanged. |
| Dense DXF | 8,000 lines selected, 8,000 Explorer rows, Undo 0 → Redo 8,000 → two byte-identical stores → reopen 8,000. |
| Native DXF objects | Recognition, original transformed segment geometry/bounds, grouping, object/remaining-line counts, Undo/Redo, reload, guards and pickers passed. |
| NRD portable SVG | Real quota refusal, guarded write refusal, no staged asset leakage and fresh-context staging passed. |
| Eight repeat Chromium scripts | PDF import and PDF autosave, layer/group, DXF layer identity and modern Unicode export, door/mobile orientation, mobile catalog variants, print metrics all passed on baseline and candidate. |
| Full Node | V471: 644 pass, 38 fail, 1 skip (683 total). V472: 648 pass, 37 fail, 1 skip (686 total). Removed browser portable-launcher failure, three new checks pass; all 37 remaining failure names already failed on baseline. |

Additional V472 Chromium passes: real two-tab storage writer exclusion; NRD import/autosave and genuine intervening edit refusal; DXF model/paper space and scaled arrays. Five named browser failures were independently reproduced on V471 and V472: Workspace Navigation count, Live Workspace border locator, Revision Mirror Feedback text, Recovery Menu Archive legacy cable fields, and Quick Connect Routing mode expectations. These are unresolved test results, not five confirmed new defects.

Chromium results do not establish native iPhone/Safari, performance on user hardware, or acceptance of the remaining cross-store write protocol during arbitrary interrupted geometry edits. Such real divergence remains protected, not automatically resolved. Existing full-app and storage audit gates remain open.
