# V475 QA — actual rollback faults and remaining test harnesses

Baseline `04471c7fd013f7576fab92094fc72cded62cbd17`, Node 24, Linux Chromium 145. This change only touches tests/docs; there is no application or deployment change.

| Scenario | Evidence |
| --- | --- |
| NRD secondary write rejected in Chromium | Use the real File → Open picker, route LocalStorage writes through the actual editor, inject only a temporary side-store quota error. Original canvas stays visible, both durable copies/metadata restored exactly, no lingering partial Journal, reload keeps original drawing. PASS. |
| NRD secondary write and rollback write both rejected | Original canvas and mirror retained, backup Journal contains original bytes, recovery hold records the failed key, reload remains blocked with evidence byte-for-byte unchanged. PASS. |
| Import and save unit tests | Real storage/journal guards wired into the VM. Sequences check exact rollback, retained evidence, serial mirror generations and no stale health indicators. `regression.test.mjs`: 18/18. |
| Cross-store guards | Both permissionless and denied-permission mirror operations stop before opening a transaction. Archive and durable-read order checked before migration. `cross-store-write-gate.test.cjs`: 7/7. |
| Catalog, release and archive | Canonical catalog fixtures include the released 9R model and schema. Migration failure/rollback verify exact old bytes; open does not write archives, guarded initial archive retains the exact earlier pair. Targeted Node suite 24/24. |
| Browser catalog and archive retests | Current mobile picker selects/persists three exact variants; guarded archive recovery and Revision mirror-abort flows pass. |

Full Node changed from 745 pass / 15 fail / 1 optional DWG skip to 759 pass / 1 fail / 1 optional DWG skip. The single unresolved failure is the existing aggregate `lighting-model.test.cjs`, which stops on the old total of 41 catalog definitions when 42 are now present. Probing past the first obsolete expectation exposes further mismatches; do not treat that whole suite as a pass or as a confirmed application bug. Older equipment-menu and actuator-catalog browser expectations also remain outside the earned pass claims. The Chromium faults were injected, not observed physical quota exhaustion. Native device/Safari testing and live acceptance are excluded.
