# RD-AUD-07 · V435-R · Mobile catalog identity

- Finding: RD-BUG-CATALOG-0001 (P2), distinct mobile stock SKU cards show identical names and port text.
- Baseline: `9573cce2c0b0d650b091a4af84c5aab31fa6988f`. RD-245 expects selection of model/direction by separate palette cards.
- Root cause: category tiles in `addMenu` used only the base family name and port count. The default equipment list and desktop Toolbox use variant identity.
- Reproduce: open Add at narrow mobile viewport, select Requests, compare SOS-NE/SOS-AZ (same label formerly). Power Switches similarly confounded CR3R-NE/AZ/AL. Exact V434 regression fails: 6 distinct labels over 12 request choices. Across six tabs, 13 label groups cover 27 choices.
- V435 fix: render escaped palette name with family fallback, the existing part-number label, and the original port count. Keep unspecified codes unspecified. Adjust the older fixed-item catalog hint to point to applicable properties without promising gang-count editing. No catalog data, insertion order, resolver, schema or persistence changes.
- Exact paired Chromium 158, 390×844 touch emulation with synthetic data: 48 category indices and order unchanged; ambiguity eliminated. Tapping the independently visible SOS-AZ and CR3R-AZ cards saves the exact variant/model and reload preserves IDs and codes. Default equipment list and unknown-code label checked. Existing desktop fixed-variant suite PASS.
- Logs: base `e47cb13d722712e4eb7ac0b7b8426c9b184e2ff173316106c0be0d4acc55759a`; candidate `ee118c130bac24982f6732872c78d28a4fe571d3bab0b53324355b4eb06c841b`; desktop fixed palette `c3738a170a7448f40db0734c7ed4966c517b5faf6bed1543aa65fd1abd203ed9`.
- NOT_RUN: physical iOS/Android, Safari, print/CAD, native deployment, complete browser suite. The separate obsolete lighting-model-variants fixture remains open and does not restore mutable model selection.
