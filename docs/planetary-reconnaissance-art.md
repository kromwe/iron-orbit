# Planetary reconnaissance artwork

BUILD 0159 ships dedicated close-orbit WebP compositions for all 16 planetary sprites and four moon sprites. The supplied [orbital artwork manifest](design/orbital-art-pack-01.json) lists the original portrait, runtime path, native dimensions, orientation and landmarks for each one. The game loads a single selected artwork variant on demand. The system map keeps its approved original portraits.

The WebPs total 10,589,906 bytes (10.10 MiB). The native source dimensions are 1536 × 1024 or 1586 × 992. PNG masters and the preview sheet stay outside the repository and release distribution. Wider desktop layouts crop the vertical edges and iPad layouts crop the horizontal edges. The marker layout projects image coordinates through the same centered cover transform and recalculates their screen positions on resize. Render review moved four coastal landmarks onto land. The manifest retains their original coordinates under `suppliedLandmarks`.

## Registering an orbital frame

- Add the optimized native WebP under `assets/images/strategic/orbital/`. Supply the matching portrait ID, source checksum, native dimensions, composition and terrain landmarks in the orbital manifest. Keep text, faction insignia, markers and moving objects out of the art.
- Register the frame in `strategicOrbitalArt` and the lazy worker integrity manifest. Check the rendered frame in 16:10, 16:9 and 4:3. Provide enough separated terrain landmarks for eight missions and keep them clear of the intelligence panel.
- Existing campaigns infer orbital artwork from the same portrait they already use. An explicitly registered orbital frame can be selected with `operations.background`. A saved site override must declare `operations.sitesAsset` and use normalized image coordinates. Legacy screen percentages are ignored by the new renderer. Missing orbital artwork leaves a neutral tactical map.

## Campaign operations and saved assignments

New generation uses compatible regional assignments with the existing stage IDs. `definition.operations` maps a stage to the anchor stage in the same biome. Both must share a compatible atmospheric and terrain profile. An authored reassignment can cross systems if both destinations are terrestrial and all systems retain playable missions. The stage otherwise retains its original briefing, force assignments, difficulty and objective. Existing saved sectors keep their original assignments and art. Their version marker is migrated to `operationAssignments: 0`, preserving objective and refit keys. Newly visited sectors use the current catalog.

Current authored geography mainly supports single- and two-mission planets, with three-mission operations and a four-mission volcanic industrial operation. Six- to eight-mission strongholds require more compatible regional sites and artwork spanning larger operations. Moving incompatible biomes or placing a fortress on an unsupported profile would remove approved visual and geographic identities. The runtime marker layout supports denser objectives independently of those catalog additions.
