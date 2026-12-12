# V450 — RD-AUD-03: Save/Open and recovery consistency

Baseline: f3fc45df189ef5e0f6a5ab69d7352f5ea74938e6 (V449). Scoped source remediation; not full runtime acceptance.

## Findings and changes
- RD450-01: an earlier import marker could be accepted for a newer generic import, and startup / mirror cleanup could accept the drawing while catalog or types did not match the journal. New generic imports receive a unique transaction ID; marker ownership and all dependent-store checksums are required. Fully staged generic imports remain recoverable, PDF still requires its own marker, and ambiguous valid drawings are retained with the journal.
- RD450-02: Revision and NRD import previously called permissive saveAuto(), which can enqueue an IndexedDB write after a failed primary write. Both now call existing strict saveAuto(true); Revision compensation and ordinary autosave behavior are preserved.
- RD450-03: NRD import persisted types before canonical RoomConnections.normalizeTypes(), producing different durable and live representations (including overridden stock names/colors and retired rs485_power). Persist the same normalized representation without changing the model's policy.

## Evidence
Executed exact source functions / startup block from V449 and the candidate in a V8 JavaScript harness with synthetic storage, mirror, validation and UI dependencies. The committed regression file was evaluated with an in-memory node:test/assert/fs adapter, not the native Node runner. V449: 5/13 passed; 8 failed (includes two source-contract assertions). V450: 13/13 passed. 2 inline scripts and three test files compiled as JavaScript. Baseline failed scenarios:
- startup retains valid later drawing and journal when catalog does not match: Error: expected true got false
- startup cannot accept a marker belonging to an earlier transaction: Error: expected true got false
- legacy generic import cannot accept a stale PDF transaction marker: Error: expected true got false
- mirror completion retains journal when dependent catalog differs: Error: assertion failed
- autosave does not refresh or consume stale marker from prior import: Error: expected "{\"format\":1,\"txId\":\"xold-transaction-449\",\"checksum\":\"2f611ecd\"}" got "{\"format\":1,\"checksum\":\"90e332ff\",\"txId\":\"xold-transaction-449\"}"
- Revision and NRD import both use the strict primary save path: Error: assertion failed
- prepared imported types use exactly the canonical live representation: Error: expected "{\"ethernet\":{\"name\":\"Ethernet\",\"color\":\"#123\"},\"knx\":{\"name\":\"KNX\",\"color\":\"#456\"}}" got "{\"ethernet\":{\"name\":\"Imported override\",\"color\":\"#abc\"},\"rs485_power\":{\"name\":\"Retired\",\"color\":\"#fff\"},\"knx\":{\"name\":\"KNX\",\"color\":\"#456\"}}"
- new generic import journals and commit markers carry a shared transaction ID: Error: assertion failed

## Remaining gates
Full npm test, real IndexedDB transactions and crash/reload, browser/native picker, actual designer NRD and cross-device Portable SVG round-trip, physical mobile and CorelDRAW NOT_RUN. The new tests use synthetic dependencies, not end-to-end execution. No deploy and no intentional Actions run. Preserve V449 graphical assets, catalog, rendering and model code. No assertion of global data-loss prevention or production acceptance.
