# RD-BUG-DOC-0001 — Launch origin and protected writing

- Baseline: V417-R / `963edef0bf83290cb8384deb40755cdf17a0ed6e`.
- Severity: P2 documentation; stages RD-AUD-03 and RD-AUD-17 remain open.
- Prior README Run allowed generic direct opening and mentioned HTTPS only for iPhone. The editor uses an exclusive Web Lock before writable startup on all platforms. Secure context and exact browser storage identity are separate conditions.
- Actual result: Chromium 158.0.8127.0 in a disposable profile. HTTP loopback origin had a secure context, Web Locks, and writable editing. Added synthetic CR3R-NE-L via toolbox. Same profile and port at alternate loopback hostname produced a separate blank store; returning to the original IP preserved the exact bytes. Private-IP HTTP (Chromium intercepted test response, not routed traffic) had no secure context or Web Locks, and rendered the writer-blocked screen. No flags overrode browser trust.
- Correction: give HTTPS and same-device HTTP loopback as supported launch options; clarify Web Locks, direct-file limitations and per-origin/profile backups. NRD transfer does not imply full workspace transfer. Runtime code and product version unchanged.
- Not run: actual second-device HTTPS/LAN transport, current designer address, iPhone, direct-file cross-browser behavior, CorelDRAW.
- Specifications: [Secure Contexts](https://www.w3.org/TR/secure-contexts/#is-origin-trustworthy); [Web Locks](https://www.w3.org/TR/web-locks/).
