# RoomDesigner V477 lighting test fixture checkpoint

2026-12-18, existing main 36d8cb3d27d79c1e602a5ed3c7365401d044fc6d. Scope: test expectations only; runtime, version, Redo candidate and release gate unchanged. This supersedes the 41-vs-42 test note in the V477 socket audit; it is not operational acceptance or closure of the 500-task mission.

- V447 intentionally added provisional Almas `9R-AL-L`: exactly one family/model/orientation, and disabled power/bus ports. Physical dimensions and hardware reference remain unconfirmed. Verify identities, not only cardinality.
- Active migration removes retired references while preserving the original historical snapshots. Mounted variant part numbers take precedence where declared. V449 adds/deploys its reference artwork and icon selections; old model artifacts weren't removed.
- Exact V477 product source with the corrected test fixture: 15/15 Node tests across lighting-model, V447 targeted handoff, equipment-release and V449 product-visual. The complete independent simulation gate is not run/accepted; no shipped program code changed.
- Native Chromium on the separate candidate placed a provisional Almas 9R model, saved, downloaded NRD and reloaded the same device identity. This is placement/persistence evidence only, not hardware acceptance or evidence that the full gate passed.
