# RD-AUD-06 | RD-BUG-FURNITURE-0001 | V433-R

- **P2:** On exact V432-R, desktop RoomDesigner has Single Bed and Bedside Table but no Double Bed in Furniture or Architecture. The same symbol exists in the internal catalog and mobile plan-picker. Generic Bed is a distinct kind and size.
- **Cause and fix:** The desktop lists explicitly excluded double_bed from Architecture and did not add it to Furniture. Add only the existing double_bed to Furniture. Leave the generic Bed, catalog SVG, dimensions, mobile menu and loader unchanged.
- **Evidence:** Actual Chromium 158, separate desktop and emulated touch contexts. Exact V432 desktop has zero cards; V433 exposes exactly one card and saves single_bed 78×125, double_bed 135×120 and bedside_table 45×45 with distinct identities and rendered SVGs. Both contexts reopen unchanged after reload.
- **Remaining:** Broader furniture and whole-file round trip, physical mobile devices, CAD and print acceptance are open.
