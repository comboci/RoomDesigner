# V473 — legacy NRD recovery and remaining browser tests

Base: `9444735bf3d559fecdfbffb313b28b838783f636` (V472). Linux Chromium 145 with disposable local-browser origins, synthetic drawings and temporary storage. No live deployment.

## Verified defect and fix

An old project with pre-polyline cable records could stage the incoming project successfully, then stop after the trial render normalized cables. The first Import marker was bound to the rendered in-memory document instead of the exact staged LocalStorage bytes. The protected final save correctly refused the mismatch; the imported cable was not rendered and the archive recovery did not complete. The patch proves that staging still owns the original byte sequence, binds the first marker to those exact bytes, and then uses the existing guarded save to write normalized bytes and advance the marker. It does not weaken mirror, rollback, Journal or recovery rules.

| Scenario | Verification |
|---|---|
| Recover archived original | UI backup and explicit confirmation; separate identity; actual cable rendered; archived source and historical Revision unchanged; local and mirror exact equality and matching metadata; journal/hold clear; reload preserves cable. Pass in desktop and mobile-width Chromium. |
| Open legacy NRD directly | File → Open, real file chooser, legacy identifiers updated; cable endpoints and historical Revision preserved; matching durable local and IndexedDB data. Pass in desktop and mobile-width Chromium. |
| Read migration archive | Raw original and Profiles plus historical revision byte-faithful, available from the UI; archived wire no longer present in the migrated working copy until explicitly recovered. Pass. |
| Revision mirror abort and restart | Local Revision survives; original mirror maintained; review protects both copies, export verifies bytes, dismissal unchanged, confirmation allows later edit to mirror. Pass. |
| Repeated mirror abort with later edit | Same protection through a subsequent abort/change. Pass. |
| Ordinary NRD autosave/reload | Pending autosave does not invalidate unchanged target; true intervening edit is rejected; valid import persists. Pass. |
| Quick Connect | Default straight; Shift live orthogonal preview matches committed waypoints; Undo, Redo and both-store persistence before reload; an intervening drawing symbol does not silently reroute a manual cable. Pass. |
| Workspace navigation | Actuator placement, port visibility, Space/Ctrl drag, no document mutation, preservation of pending cable, paper-grid bounds at varied zoom and viewport, text input and blur. Pass. |
| Live workspace | Border visibility and usable picker in part-number mode, live icons and appearance, docking, locks, keyboard and reload, mobile-width controls. Pass. |

Four remaining browser fixtures were superseded by current behavior: retired `routeMode`, current palette and paper grid, border editability by display mode, and actual Journal warning wording. Tests now exercise the intended behavior instead of the old UI/format literals. For the archive group the product defect was reproduced and corrected; the regression asserts actual visible geometry and durable bytes, not just revised messages.

109 focused Node import/recovery tests passed. Full Node V472 and V473 both 648 pass / 37 fail / 1 optional DWG skip; all 37 failing names match. Scope excludes native Safari/iPhone, arbitrary production drawings, and complete acceptance of the overall storage system.
