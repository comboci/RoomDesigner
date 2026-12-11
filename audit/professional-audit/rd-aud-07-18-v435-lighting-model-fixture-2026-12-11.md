# RD-AUD-07/18 · V435-R · Lighting model regression fixture

- RD-BUG-TEST-0020 (P3 test maintenance), exact source baseline `6acecba4bd5e8b6e408c9b8e657ab2f55488d05f`.
- Old test timed out while selecting the removed lightingModel property. RD-245 and LIGHTING-MODEL.md document fixed palette identity and supersede mutable model/orientation controls. They also supersede identical iconic-art assertions across different stock models (Azin has a distinct fixed gold border).
- Reworked the test to pick the actual stock Negin/Azin tiles for 1L/2L/3L/4L/6L. It checks per-model artwork and validated SVG, 1L's real-face crop, exact code artwork, fixed identity and absence of obsolete controls. It checks no 8L-AZ, real resize and recovery of exact dimensions/identity via Undo, and exact stock asset references/dimensions over reload. No product code or version change.
- Evidence: original V435 times out (`bd7a9fef0aee864876f5f42f5aa04bda2d8848570f1b0c112634b12b3649bff8`); replacement isolated Chromium PASS (`472f176b9517a51f335efc860fe3288ee43009dc75baa6cad22c08f2c9fe8a39`); fixed stock palette Chromium PASS (`c3738a170a7448f40db0734c7ed4966c517b5faf6bed1543aa65fd1abd203ed9`); 11 Node catalog tests PASS (`1f315678e47203ada7de409f8a110b5afb01b5f56475757ec495dd7a332355a3`).
- NOT_RUN: physical mobile, Safari, print/CAD, native deployment and full suite. No release acceptance implied.
