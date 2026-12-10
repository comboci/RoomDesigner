# RoomDesigner V413-R — NSP products handoff V3

Baseline 8c806ba655320e0b9f6b90392084c03db90c8b83, target main. Source only; owner retains Run / Review / Test.

The supplied handoff and 11 reference photos define 13 products. Existing CR3R Negin landscape and 8R Almas family were identified in V412-R; they are not duplicated. Ten new catalog families provide eleven additional model variants (SOS Negin/Azin share one family). 8R Almas landscape uses a hand-drawn vector face from the supplied image; original assets and the portrait mount remain in the library. It is shown in Combined Products; existing Negin/Azin request variants retain their category. CR3R Negin landscape is selectable from the existing power-switch family's installation-direction control, with its exact confirmed code; portrait retains its prior code.

## Catalog mapping

| Product | Identity / category |
| --- | --- |
| SOS Negin | SOS-NE / Requests |
| SOS Azin | SOS-AZ / Requests; gold edge |
| CR3R Negin landscape | CR3R-NE-L / existing Power Switch |
| Curtain Negin | Lighting toolbox, distinct family; commercial code pending |
| 8R Almas landscape | 8R-AL-L / existing Almas 8R variant, Combined Products |
| 12L Almas | BSP12TL-AL-L / Combined Products |
| 9R Almas | BSP9TL-AL-L / Combined Products |
| 4L Seven Segment | TMP7sec-4L-AL / Combined Products |
| 3R Seven Segment | TMP7sec-3R-AL / Combined Products |
| Firoozeh room plaque | DB-FI-BP / Doorbells; 201 sample editable in iconic mode and reflected in real artwork |
| 8R Atlas with socket | 8R-AT-L / Combined Products |
| Almas 4-control with socket | Distinct combined product, conflicting title 4R and printed 4L-AL-L; code pending |
| Socket combination | One combined device; normal socket, three-prong face as seen, two visually neutral data sockets; code pending |

SVGs are manually redrawn approximations from photos, not manufacturer originals or raster screen captures. Source and bundled manifest/assets/catalog updated together for offline use. Sizes are drawing defaults with matching nominal aspect ratios, not physical measurements. New electrical/control panels do not assert undocumented RS-485/pinouts; power and network logical connections on visible socket products are disabled by default; telephone has no supported separate connection type, so no fictitious telephone port is created. Exact socket type and telephone/network ordering pending. Existing ports and identity/mount policies retained for reused families. Persian text, brand lettering, gradients/fills, font metrics and CorelDRAW DXF block-import behavior require owner visual acceptance; simplified graphics are not claimed pixel-exact.

## Owner acceptance

For each of 13 models: find the palette family/variant in its section, drag/place, move/rotate/resize, verify its face against the supplied photo, inspect part number and available ports, enable only verified connections, save/open NRD and transfer to clean browser, compare PDF and DXF geometry and independent device BLOCK/INSERT selection in CorelDRAW. Test DB-FI-BP room number in iconic and real modes; confirm three pending commercial identities and physical/electrical specifications. Reopen pre-V413 projects, verify data and prior devices. Existing R12 exporter has known text/fill limitations.

Test source added in tests/products-handoff-v413.test.cjs. No tests, build, browser execution, CorelDRAW acceptance, or full regression audit performed. Runtime remains PENDING_USER. No actual deployment claimed.
