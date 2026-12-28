# Campaign environment artwork

BUILD 0171 registers 197 standard environments. New campaigns select one compatible profile per planet and reserve distinct scenery across all 95 standard missions before the first briefing. BUILD 0174 adds a separate compatibility allocation for the 20 fortress missions. The original 56 environments and legacy assignments remain available.

The Planetary Operations chart uses native orbital artwork for all 16 planet sprites and four moon sprites. The mission briefing uses its assigned battlefield artwork or the original biome panorama if dedicated art is unavailable. Combat loads the scene on demand, with authored terrain textures and optional approved grass. Fortress profiles remain separate. See [orbital artwork](planetary-reconnaissance-art.md) for marker placement and cropping.

Campaign Environment Pack 01 adds seven authored battlefields. Each uses the existing biome's gravity, atmosphere, wind, music, weather and scorch material. Planet names, factions, mission goals and fortress art are assigned separately. Arcade continues to use the existing biome art.

| Environment | Runtime biome |
| --- | --- |
| Highlands Agricultural Valley 01 | Highlands |
| Lunar Mining Colony 01 | Lunar frontier |
| Desert Industrial Refinery 01 | Desert |
| Arctic Research Colony 01 | Frozen |
| Volcanic Geothermal Station 01 | Volcanic |
| Urban Spaceport 01 | Ruined city |
| Crystal Canyon Mining Settlement 01 | Alien |

Strategic campaigns select sites and artwork when the sector is generated. Chapter-era campaigns choose routes using the established biome rules. Within each biome, the artwork draw uses the campaign's saved seed, chapter, configured weights and the previous story choice. Matching purpose tags double an entry's weight. The selector prefers visual families the player has not yet seen and permits repetition when all eligible families have been used. The saved chapter's stable environment ID takes precedence on restore. Older saves can retain the original biome art and the original Agricultural Valley alias.

## Adding a package

1. Put approved images and the original checksum manifest in `assets/environments/<package-biome>/<location>-NN/`. Use lowercase kebab-case names. The required images are `background.webp`, `surface-tile.webp`, `geology-strip.webp` and `thumbnail.webp`. Use `grass-edge.webp` only where the approved environment includes it.
2. Add an approved entry to `campaignEnvironmentExpansion` in [environment-catalog.js](../js/environment-catalog.js). Its entries feed the main `campaignEnvironmentCatalog` in [config.js](../js/config.js). Use an existing runtime biome, stable ID, directory, visual family, purpose tags and positive weight. No engine changes are needed for other locations sharing existing biome systems. Use distinct visual families for genuinely different compositions.
3. Record approved dimensions, byte counts and SHA-256 digests in [planetary-manifest.json](../assets/environments/planetary-manifest.json). Register the files in the service worker integrity map and run `node tools/dev.cjs hashes --write` and `node tools/dev.cjs integrity`.
4. Review the panorama in combat and the thumbnail in the briefing. Leave aircraft and other moving objects out of static artwork. The corrected Urban Spaceport panorama retains the docked cargo vessel.

The briefing loads its current thumbnail on demand and uses the original biome panorama if the thumbnail is missing or unavailable. Combat holds references to one active set of decoded artwork, and leaving combat releases those references. Pack artwork is integrity-checked and cached on first use. An unvisited scene may use its original biome artwork offline. If those images are unavailable, the game renders its procedural sky and terrain. Texture tiles reflect at their edges to preserve aspect ratio and avoid abrupt seams. Valley grass follows the terrain profile, clears after excavation or scorching, and stays clear through manual saves.


## Historical integration · BUILD 0153

The catalog has 56 authored battlefield environments, eight each for Highlands, Desert, Frozen, Alien, Ruined city, Lunar frontier and Volcanic. The existing procedural biome fallbacks and fortress panorama are outside this count. Packs 04, 05 and the single consolidated Packs 06–14 archive add 41 environments with 169 production WebP files (39,884,906 bytes). The original WebPs are used unchanged. Review previews and contact sheets are kept outside the game.

1. Place a matching panorama, surface tile, geology strip, thumbnail and optional transparent grass ribbon in the biome's environment directory. Preserve each image's approved aspect ratio and include an individual source manifest with dimensions, SHA-256, bytes, alpha and visible sky details.
2. Add the content entry in `js/environment-catalog.js`. Choose the existing biome, compatible portrait, weights, composition and mission roles. Profiles automatically accept new surfaces registered with their portrait and biome. Use explicit, accurate mission roles on sites with atypical objectives.
3. For a visible satellite, set the minimum `satellites` count. The destination must have that many authored moons in the generated system linked to its ID by `parent`. For a visible parent, declare the correct `parentClass` and use a real, matching same-system parent on a moon site. A visible ring plane requires a parent with `rings: true`. If the pictured satellite is itself ringed, set `ringedSatellite: true`. Unqualified future generic stars and planets do not satisfy these checks.
4. Add the runtime paths and source metadata to `assets/environments/planetary-manifest.json` and the worker checked-file list. Run `node tools/dev.cjs campaign-content`, `node tools/dev.cjs hashes --write`, and `node tools/dev.cjs integrity`. Review the Chromium and WebKit contact sheets after changes.

The BUILD 0153 validation exercised 128 seeds for each of the 12 then-authored sector archetypes and selected 28 environments. It also positively exercises every new environment with compatible metadata. The other 28 are registered but require an appropriate future site. Open-country patrol and reconnaissance scenes are kept out of defended industry and agriculture missions. Civilian, industrial, research, mining and transport scenery requires a matching role. A visible moon or parent without matching generated metadata prevents assignment. Giant Horizon requires a blue-gray gas giant parent, Deep Basin requires a ringed parent, and Cargo Apron requires a rocky parent. The approved Lunar Mining Colony also shows a ringed planet, so new strategic assignments use it only with a ringed parent. The older biome panoramas are gated when they show celestial bodies. Older saves, Arcade and the chapter-based legacy campaign retain their existing skies. No planets or moons were fabricated to enable them. Use the current `CAMPAIGN_ENVIRONMENTS` validator output for the expanded catalogue's exact enabled and reserved IDs.

Legacy campaigns keep the original seeded selector and saved planet profiles. New campaigns use the allocation workflow below.

## Packs 15–19 and campaign allocation

The 141 new standard environments comprise 33 Highlands, 17 Desert, 22 Frozen, 10 Alien, 29 Ruined city, 11 Lunar frontier and 19 Volcanic scenes. They add 282 unmodified WebPs, 44,940,518 bytes of panoramic artwork and thumbnails. The per-environment manifests refer to 315 existing surface, geology or grass files by their canonical paths. The 19 [fortress candidates](design/fortress-environment-candidates/manifest.json) are stored outside the game payload until the fortress milestone.

To add a pack, register the scene with its biome, portrait, role, purpose, visual family and explicit celestial restrictions. Use `materialDirectory` only when all referenced material bytes match the approved source. Register the new panorama and thumbnail hashes once. Use `allocationOnly` for catalogue additions that should leave legacy campaign generation unchanged. Keep the full-size background and thumbnail distinct.

At creation, the campaign considers all authored operations sharing each planet. It retains only profiles compatible with all of them, including any fortress operation. The allocator matches the most constrained missions first and reassigns earlier choices as necessary. It saves the result before the first deployment. If a complete assignment cannot be found within the bounded profile search, the diagnostic distinguishes a proven shortage from the search budget. Unmatched missions use a deterministic compatible environment. The allocator never adds moons, rings or parent bodies.

Run `node tests/campaign-artwork.cjs`, `node tools/audit-campaign-art.cjs`, campaign content validation and release integrity. The coverage audit reports unused artwork, missing files, profile and role constraints, and exact candidate lists for assignments that need more scenery. Review isolated browser captures at handheld size, especially illuminated night terrain, foreground contrast and grass removal after impacts.


## Modular fortress scenery

The fortress registry has 19 reserved panoramas. The current 20 fortress missions are on ochre Desert worlds. Across a 12-seed allocation audit, eight candidates fit the authored profiles and skies. New campaigns allocate all eight before repeating a scene, leaving 12 unavoidable repeat assignments per campaign. Twelve additional ochre Desert approaches without visible moons or rings would close the current shortage. Prioritize open approaches for communications, aviation, manufacturing, power, orbital and command sites. The remaining 11 candidates are available for future compatible sites. The portfolio includes one ochre eclipse scene that requires a visible moon.

The separate siege allocation uses the existing campaign artwork matcher and preserves the existing 197-scene standard allocation. See the [fortress authoring guide](modular-fortresses.md).

## BUILD 0175 fortress allocation

New campaigns opt into the fortress geography revision at creation. The allocator keeps ordinary environments from the corresponding legacy seed where compatible and relaxes those preferences where a new site or profile would leave a gap. Planetary profile pins apply only to Ember II and Solcar, and the two released settlement sites retain their authored Desert biomes. Existing campaigns use their previous generation policy even for sectors first visited after updating.

In a paired 128-seed comparison, 11,769 of 12,160 ordinary panorama assignments matched the legacy policy. The four explicit site/profile edits account for 343 of the 391 changes. The remaining changes resolve shared artwork matching conflicts while retaining compatible unique scenery.
