# V449 — مرحله ۲: ممیزی تصویری محصولات طراح
Date: 2026-12-12. Baseline: 9573d7bf449f51f6f73cfad3a3a7d6e4c37d6633. Basis: V3 ZIP, 11 photographs depicting 13 models; latest MD references two additional models with images not attached. Each photograph was opened and compared with real SVG, default icon IDs and iconLayout. Monitor-photo perspective means relative placement is approximate, not verified physical dimensions.

| Model | Evidence / result |
|---|---|
| SOS-NE | Square dark face, Quick Help, Persian line and red circular button present; no material change. |
| SOS-AZ | Same and gold border; no material change. |
| CR3R-NE-L | Existing horizontal real/fixed artwork, left card, separator, three right controls; retained. |
| Negin curtain | Split curtain arrows outward; full curtain inward in its own reference. Existing direction retained. |
| 8R-AL-L | Round ceiling/dome instead of strip; split curtain arrows inward, full curtain outward as in this reference. Dedicated icon IDs, wider central gap. |
| BSP12TL-AL-L | Shift LCD and right control group left to match relative position; lit-bulb symbol; left grid remains 3×3. |
| BSP9TL-AL-L | Same LCD/control alignment and lit-bulb correction; left grid remains 2×3. |
| TMP7sec-4L-AL | Combined heat/cool mark replaces snowflake-only; four-lobed fan replaces three-lobed symbol; both digits and lower commands retained. |
| TMP7sec-3R-AL | Same corrected heat/cool and fan; original DND lettering and service icons retained. |
| DB-FI-BP | Maid/DND-tag icons; logo/tagline contour-traced from reference photograph as vector (not official master); small stripe mark recreated decoratively, no barcode encoding; dynamic room number retained. |
| 8R-AT-L | Central group spacing and lit-bulb; right socket retained. |
| 4R/4L Almas socket | Universal aperture silhouettes and double-outline power corrected; SKU remains pending. |
| Socket combination | Three sections and two separate jacks match visible structure; electrical identity and SKU unconfirmed; unchanged. |
| CR4R-AL-L | Latest reference photo absent; existing horizontal source retained. |
| 9R-AL-L | Latest reference photo absent; PENDING_REFERENCE; provisional nine slots retained. |

All new stock artwork IDs are versioned, old SVG bytes and existing manifest entries retained. Existing customized gangIcons arrays are not migrated; corrected defaults apply to new placement. Existing drawings in real mode resolve current stock art; owner should review visible differences before approval. No catalog family, commercial code, port or physical dimension changed.

Evidence during preparation: isolated actual model scripts validated catalog and SVG references, checked identity/code/port preservation, 227 prior SVG assets byte-equivalent in bundle, all 15 products generate 45 SVGs in real/iconic/code modes; dynamic room number 427 in both modes. 2 inline scripts and authored tests compiled. Eight corrected models, four new icon vectors, 18 new SVG assets. Regression tests authored; full Node suite/browser, pixel-exact approval against original vector masters, Save/Open, PDF and CorelDRAW NOT_RUN. Two product reference images, three commercial identities, exact dimensions/electrical specifications remain pending. No deployment.
