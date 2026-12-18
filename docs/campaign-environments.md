# Campaign environment artwork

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

1. Put approved images and the original checksum manifest in `assets/environments/<package-biome>/<location>-NN/`. Use lowercase kebab-case names. The required images are `background.webp`, `surface-tile.webp`, `geology-strip.webp` and `thumbnail.webp`. Agricultural Valley alone uses `grass-edge.webp`.
2. Add an entry to the data-only `campaignEnvironmentCatalog` in [config.js](../js/config.js), using an existing runtime biome, stable ID, directory, visual family, purpose tags and positive weight. No engine changes are needed for other locations sharing existing biome systems. Use distinct visual families for genuinely different compositions.
3. Record approved dimensions, byte counts and SHA-256 digests in [planetary-manifest.json](../assets/environments/planetary-manifest.json). Register the files in the service worker integrity map and run `node tools/dev.cjs hashes --write` and `node tools/dev.cjs integrity`.
4. Review the panorama in combat and the thumbnail in the briefing. Leave aircraft and other moving objects out of static artwork. The corrected Urban Spaceport panorama retains the docked cargo vessel.

The briefing loads its current thumbnail on demand and uses the original biome panorama if the thumbnail is missing or unavailable. Combat holds references to one active set of decoded artwork, and leaving combat releases those references. Pack artwork is integrity-checked and cached on first use. An unvisited scene may use its original biome artwork offline. If those images are unavailable, the game renders its procedural sky and terrain. Texture tiles reflect at their edges to preserve aspect ratio and avoid abrupt seams. Valley grass follows the terrain profile, clears after excavation or scorching, and stays clear through manual saves.
