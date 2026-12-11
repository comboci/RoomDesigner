# RD-AUD-03/04 — V428-R Revision mirror feedback

Finding: RD-BUG-STORAGE-0001 (P2, silent degraded backup). Baseline: 1b0c5edd2ed713b0bed0d990403f2a6ded5026e9.

When the browser commits the local Revision and profile but aborts the asynchronous IndexedDB snapshot transaction, the normal primary-success indication hid the emergency NRD control. On reload both revisions are still preserved and the pre-existing review gate protects them; no data loss was reproduced. The gap was warning the user while the backup is degraded.

The existing backup button now states local success separately from unconfirmed mirror while the matching Revision journal remains. No storage writes, receipt format, archive policy or recovery guards changed.

Regression: Chromium 158, exact app on loopback with synthetic projects, inject native IndexedDB transaction abort after queuing snapshot/metadata. Baseline fails visible-warning assertion. Candidate checks one abort and repeated abort with later edit, old raw mirror and metadata retained, real two-copy backup download, cancellation unchanged, explicit continuation and later edit mirrored. Native disk failures, Safari/iOS, CorelDRAW and full acceptance NOT_RUN.
