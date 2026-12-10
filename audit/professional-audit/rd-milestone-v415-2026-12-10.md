# V415-R — اصلاح تطابق محصولات NSP و ممیزی مرز نسخه

Baseline: e7923010c47660942e95823421917c4fda39024e. User requested continuation and direct main push. Source only; no tests/build/browser/CorelDRAW execution.

## RD415-REFERENCE-ICONS

Actual photographs from RoomDesigner_Products_Handoff_V3.zip were visually inspected. In particular:
- image-1796887402140.jpg: CR3R-NE-L top-to-bottom cleaning maid, DND hanger, laundry basket. V414 inherited portrait icon order (laundry/DND/vacuum) in its horizontal iconic face. Set the landscape-only stock list; an explicit direction change replaces the list only if it still exactly matches the source direction's stock list. Existing saved/customized icon arrays are not migrated or overwritten. Original supplied real SVG retained.
- image-1796887553266.jpg: 12L bottom row is wall light, double pendant, chandelier, not the two service commands in V414. The complete nine-light layout now uses spotlight, sun, bulb, table lamp, ceiling dome, standing reading lamp, wall light, double pendant, chandelier. For 8R Almas, DND door tag and broom/bucket reflect the reference.
- image-1796887631126.jpg: 9R reading lamp and wall-mounted lamp are distinct. Correct both and chandelier.
- image-1796888023833.jpg: Atlas has circular ceiling lamp, cup, DND, laundry basket and broom/bucket; the black socket has light rim and light hole markers rather than gray fill. 
- image-1796887778129.jpg: 3R Seven Segment uses a laundry hanger, DND tag and vacuum. The chandelier and wall sconce on 4L Seven Segment and 4R/4L socket were also refined from images 1796887719619 and 1796889537203.
- New standalone vector glyphs and corrected real faces, unique IDs, updated manifest/map/bundles; prior SVG IDs and files retained. All current stock icons use the matching product layout. Existing live real-mode devices resolve the corrected current stock face, while already-saved icon arrays are preserved; pinned historical artwork remains unchanged. The SVGs are approximate hand-drawn vector reconstructions, not pixel-exact manufacturer artwork.

## RD415-MOUNT-SEARCH

Desktop toolbox previously searched the current palette code only; CR3R-NE-L was absent from the query index because its family starts in portrait. Include all supported installation-specific codes in search, with no duplicate family; clicking the result still inserts the existing default orientation. Set installation direction in Properties to landscape. No commercial identity/specification guesses; three codes remain pending.

## V415 milestone gate

Focused static source audit of the above definitions, mount selection, palette search, V414 nested-SVG DXF path and existing data boundaries. No new sequential coverage credited. Full source audit and prior milestone debt remain OPEN. Existing NRD schema, storage, port/cable definitions and older asset files were not changed. User runtime, visual, PDF/DXF/CorelDRAW verification remains PENDING_USER. Regression test source: tests/products-reference-v415.test.cjs (NOT_RUN). 
