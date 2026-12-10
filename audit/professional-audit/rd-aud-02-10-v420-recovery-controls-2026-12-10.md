# RD-BUG-UI-0001 (P2) — Recovery controls obscure Add Port
Baseline V419-R / 49d3b238fe76f0a417ac3f1e32311c85709b1aea; baseline index.html blob 605ab2f7cce861863e775849d0d32019f7e3e046. Target V420-R. RD-AUD-02, RD-AUD-10, RD-AUD-18 scoped. Full acceptance remains open.

## Reproduction and correction
At Chromium 158.0.8127.0 (1440×1000), a synthetic legacy project with archived data, panel, and live RS-485 cable obtained eleven ports. Ordinary click on Add Port failed. Add Port bounds x=12..107.89 / y=790..837; Workspace Recovery x=12..132.78 / y=788..835; the actual hit target was workspaceRecoveryButton. Moving just that action exposed interception from migrationArchiveRestore at 12 ports. migrationArchiveExport had the same fixed-layer pattern; not observed to intercept in this reproduction. V419 index.html lines 3760–3785 vs the panel near 214.
The three routine controls now live in normal menu layout: desktop File > Recovery Center and the mobile menu. Archive availability and separate actions are retained; no recovery, persistence, blocked-start raw export, pending journal, or file-format changes. Guarded raw export and recovery confirmation logic remain unchanged.

## Regression evidence
- Real Chromium desktop: electrical panel in three display modes; visibility, stable ports and sides, 15 ports, RS-485 cable, connected-port delete guard, Undo/Redo, Reload. Clicks not forced. Stale select locator aligned to the shipped radio controls without removing assertions.
- Chromium desktop 1440×1000 and 390×844 mobile emulation: real archival bundle and archived-record downloads, original bytes and historical revisions retained, backup before restore, two confirmation steps, restored as new identity with original cable, reload and direct legacy NRD input. Mobile emulation is not a physical mobile run.
- Node storage authority controls: 8/8 PASS. Whole suite, physical Safari/iOS, in-the-field designer and release rollout NOT_RUN.
