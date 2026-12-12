# V471 — Room Designer QA corrective pass

Baseline: V470, `1c5f338a13c5d65d93c60328dbd6b7f08ff52086`. Only this isolated browser app was exercised; no deployed service or user drawing was changed.

## Confirmed defects and corrections

- Automatic product-detail leaders previously checked a truncated path, ranked wall crossings instead of rejecting them, and unconditionally drew a straight visual fallback when no route was returned. Complete paths, including endpoint leads, now reject walls and other obstacles. The canvas keeps the product image and displays a blocked-route indicator without a misleading arrow. Manually edited waypoints continue to use the established endpoints when an automatic route exists; saved waypoints are not discarded.
- A large imported DXF exposed repeated full-wall scans in shape classification for the Explorer, selection frames, and hit fallback. The editor now groups walls once per operation, partitions Explorer rows once, and updates selection and active-layer indicators without reconstructing the tree for a highlight-only change.
- The legacy DXF test adapter now loads the actual history byte helper. Eleven reported browser harness scenarios are updated for real current controls or accurate fixture geometry, without weakening their behavioral assertions.

## Scoped evidence

- Node 24.24: unchanged V470 suite returned 628 pass, 51 fail, one skip (680 total). V471 returned 644 pass, 38 fail, one skip (683 total). The exact 13 removed failure names are the two routing assertions and eleven DXF adapter assertions. All 38 remaining failure names already failed on V470; they are not waivers or proof of 38 product issues.
- Focused DXF/routing Node tests: 22 passed. Chromium 145: actual product detail detours, hides the blocked arrow with status, and restores after obstacle removal; Selection Handles, DXF Import, DXF Space/Array, Unicode, Global Display, Product Detail, Origin Multiselection and additive selection passed. The eleven changed legacy browser harnesses returned success individually against V471.
- 8,000 lines / 335,001 bytes / two layers: exact rendered count, real click, 8,000 selected Explorer rows, and retained row identity tested. A single V470 observation measured 5.35 s to close Import and 5.77 s to reselect. V471 observations are environment-specific and not a controlled benchmark; local workload and browser scheduling affect timing.

An immediate reload before the mirror settles was reproduced on both V470 and V471: the active-layer field differs and the existing recovery review protects both copies. No data loss was observed and authority/recovery behavior was not changed. The new durable-reopen test waits for both copies to contain the expected segment count and identical bytes.

Full browser acceptance, iPhone Safari, native workstation performance, historical Node failures and V470 storage audit gates remain open.
