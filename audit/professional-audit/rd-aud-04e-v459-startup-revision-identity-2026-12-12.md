# V459 — RD-AUD-04E: Startup Revision identity and runtime qualification follow-up

Baseline main: eb268f28df6b88748e91f5a7ad0afb50c5bdad43 (V458), tree a8537160de5f17c00ff255687cd190c04633d5a2. V458 scoped closure is retained; Stage 3 and Stage 4 full runtime acceptance remain pending.

## RD459-01 — startup recovery can consume the wrong Revision journal
In V458 startup, committedRevisionContinuity compared the current drawing's latest Revision record to a same-number record in any matching project Profile. The expected registry checksum proves only the registry write, not that this specific current project was committed by this journal. A crash after writing the new Save As Profile but before writing rd_last can leave the previous project active; if its own unchanged saved record matches, the pending journal is incorrectly removed. Older SVG/image changes or ledger truncation can also pass the latest-record comparison. This loses the explicit recovery intent, although the fixture does not establish physical loss of drawing bytes.

V459 binds continuation to the expected rd_last checksum of the exact selected committed Profile, requires a registry-owned project entry, preserves identity, unique current Revision and full historical ledger equality, and keeps ambiguous states non-destructive. Existing exact checksum path and legacy journal handling are unchanged. No NRD format, Retention policy, history capacity, or visual change.

## Executed paired evidence
Test: tests/revision-startup-identity-v459.test.cjs. Native Node v22.16.0, node --test with extracted actual source and in-memory storage/document-validator adapters. V458 startup 3874 UTF-16 code units FNV-1a 18596591; candidate startup 4229 code units FNV-1a 71561e69; validator 1638 code units FNV-1a 32914f04; journal 473 code units 2e50ad7d; checksum 200 code units 7f21d7c0; fixture 5453 code units 0bc10cc2. Local extracted pieces matched the pinned connector source by length and checksum. This is native execution of scoped tests, not the native full repository suite.

| New test | V458 | V459 |
|---|---|---|
| Save As interruption after Profile write | FAIL | PASS |
| Unrelated project record | FAIL | PASS |
| Older historical SVG mutation | FAIL | PASS |
| Older historical image mutation | FAIL | PASS |
| Truncated historical ledger | FAIL | PASS |
| Wrong expected payload checksum | FAIL | PASS |
| Duplicate latest Revision | PASS | PASS |
| Valid ordinary continued edit | PASS | PASS |
| Valid Save As continued edit | PASS | PASS |
| Exact committed checksums | PASS | PASS |
| Legacy journal non-destructive | PASS | PASS |
| Unexpected Profile registry | PASS | PASS |

Native targeted: baseline 6/12 PASS and 6 FAIL; candidate 12/12 PASS. The same 12 tests also ran against the full pinned V458 and modified V459 HTML through the V8 adapter, with identical outcomes. Existing V450–V458 scoped suites rerun on candidate: 13+7+22+20+13+18+15+19+8=135/135 PASS. Total distinct scoped candidate checks 147/147 PASS; 0 candidate FAIL. Two nonempty inline scripts compiled as JavaScript. No claim that V8 adapters are native browser tests.

## Actual runtime attempt and blockers
Node v22.16.0 and Chromium 144.0.7559.96 present; Playwright Python available. Direct git ls-remote failed DNS. Pinned codeload ZIP could not be obtained. Browser launched, but local HTTP and file navigation were refused by environment policy (ERR_BLOCKED_BY_ADMINISTRATOR). No storage assertions ran in real Chromium. Actual browser/LocalStorage quota/IndexedDB transactions/abort/reload/crash, physical archive picker/reopen, real large NRD, full native suite, V449 visual rerun and owner acceptance remain NOT_RUN. The browser setup attempt is blocked, not a product FAIL and not a PASS. Stage 3 and Stage 4 full runtime gates remain open.

## Release gate
A targeted source correction was reproduced and validated in native Node and V8. V459 is source-qualified only. V449 graphics/equipment, Stage 3 closure, V458 report, 20 embedded Revision, 60 operation history and 32 MiB soft bound remain unchanged. No deployment, no intentional Actions, no broad sequential static review credit. Runtime acceptance must be performed on the complete application in an authorized environment.
