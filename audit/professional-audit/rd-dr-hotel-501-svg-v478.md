# V478 — Workspace recovery with archived SVG

Baseline V477 on main `045d258594dbc30509bc87be8031603b00c88220` failed on an unmodified native workspace export: the fresh browser reported a missing local SVG even though the archive contained that exact asset. No target restore transaction started in that failing control.

V478 passes the archive's previously validated SVG registry into the detached import preflight. Existing shape, SVG, format and transactional write validation remain in place; ordinary portable NRD still defaults to the current registry.

Actual isolated Chromium 159.0.8154.112: a native backup of a disposable receiving profile was saved and verified before restore was approved. The same baseline V477 archive then restored to a fresh profile. Three separate drawings for a synthetic hotel, 12 outlines and 24 devices, their stable IDs, saved revisions and active drawing survived switches, reopens and real reload. This reused seed 501.

See the [machine witness](rd-dr-hotel-501-svg-v478-proof.json). No native hotel hierarchy, cable wiring, physical platform, production deployment, or full-release/owner acceptance is claimed.
