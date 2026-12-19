# RD-02 — Television port / V478

Baseline: `045d258594dbc30509bc87be8031603b00c88220`.

- One fixed logical Ethernet role `tv-network` on the bottom side; physical connector standard remains unconfirmed.
- New TVs created through built-in and plan-symbol insertion receive an active visible port. Existing portless TVs acquire an active hidden port through the existing restoration path. Existing port IDs, wires, artwork and geometry are preserved by the additive port helper; a uniquely matching legacy Ethernet port is reused.
- TV inspector exposes General and Ports; uses existing side and visibility controls, locking, hit-testing and cable routing.
- Existing connection model marker and storage reset marker unchanged. No unrelated catalog edits.
- Added source fixture for the additive migration and endpoint preservation. Build, test execution, CI, browser, NRD and PDF/DXF runtime checks: NOT RUN per user instruction. Runtime acceptance pending.
