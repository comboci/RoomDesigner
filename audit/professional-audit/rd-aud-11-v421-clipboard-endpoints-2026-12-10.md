# RD-BUG-CLIP-0001 (P1) and RD-BUG-CLIP-0002 (P3)
Scope: RD-AUD-11 / RD-AUD-03 scoped. Baseline V420-R c2c2cfaf2d89661a777641174973b4303dbc0e96, index.html blob 3477c7229ddd55046c02f6ed9efc368a1d452d9d, source anchors 2105, 2125–2135, 2282, 2966 (identifier validation).

## Findings
- **RD-BUG-CLIP-0001:** Imported NRD IDs are opaque and can contain colons. A pasted cable endpoint was indexed by concatenating device ID, colon, and port ID. In valid fixture pairs (`room:input`,`out`) and (`room`,`input:out`), the second pair overwrote the first. Real Chromium imported the NRD, selected all, copied and pasted via keyboard fallback; ownership checks on two generated sources were false/true while both original cables remained unchanged. This left the pasted graph invalid. V421 uses a nested lookup by device then port. Do not repair or rewrite previously saved projects automatically.
- **RD-BUG-CLIP-0002:** Copy set the internal clipboard, but did not refresh toolbar enablement. In the same baseline browser an ordinary Paste click remained blocked; the keyboard paste path still worked. V421 refreshes toolbar controls immediately as part of successful Copy.

## Verification
- Isolated Chromium 158.0.8127.0 actual NRD import, desktop Select All → Copy → Paste, source-port and sink-device ownership, original topology, independent IDs, translated bends and Reload: PASS on V421 candidate. Original fixture used synthetic strings only.
- Existing layers-group and cable-draft-port-list browser scenarios: PASS. Includes group copy/drag/Hide/Show and cable gestures and reload. Full suite, device browsers, and professional release acceptance remain open. No operational files or GitHub Actions used.
