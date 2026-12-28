# Runtime assets and visual testing

## Current asset families · BUILD 0174

- Player chassis retain their approved art. Public designations are maintained separately from paths in [the unit registry](js/config.js). The original names in the historical notes below identify source sheets.
- Enemy mechs, vehicles, aircraft and fixed defenses use the approved production sprites with reusable faction masks, replacement paint and insignias. Use the [faction rendering guide](docs/faction-liveries.md) when adding a livery.
- Campaign has [197 registered environments](docs/campaign-environments.md) and [20 native orbital backgrounds](docs/planetary-reconnaissance-art.md). Artwork must match the saved orbital profile and compatible environment. Include runtime WebP only. Keep master images, preview GIFs and contact sheets outside runtime registration.
- BUILD 0164 adds nine mission objects, each with intact and wrecked PNGs, shared ground anchors and collision derived from intact alpha. See the [asset IDs and source archive](docs/campaign-mission-objectives.md#approved-artwork).
- Kristin uses [on-demand lossless FLAC banks](docs/kristin-voice.md). Keep voice-generation tooling and master audio out of installed game packages. Preserve approved music files.
- Include the verified runtime bytes in the service-worker integrity map and in manual package staging. Use `node tools/dev.cjs hashes` and the [release checklist](tools/README.md#release-checklist).

- The modular fortress registry includes 54 approved transparent state sprites, 14 registered component sprites, and 19 separate panoramas with thumbnails. The [runtime manifest](assets/fortress/manifest.json) lists exact checksums and reserved source layers. The [fortress guide](docs/modular-fortresses.md) explains the registration and visual checks.

## Historical production notes

## Production assets

The body and cannon for XR-01 Vanguard are the approved originals. The wreck and the other five body, weapon, and wreck sets were generated with the built-in image generator using the existing Vanguard body as the style reference. Atlas tiles were cropped along transparent gutters, isolated small alpha fragments were removed, and images were reduced to a maximum 380 px for bodies and standard wrecks, 240 px for weapons, and 420 px for the Vanguard wreck. The optimized transparent PNGs live under `assets/images/` and `assets/images/chassis/`.

| Chassis | Visual direction used for the sprite sheet |
| --- | --- |
| Vanguard wreck | White and silver collapsed armor, dark blue visor housing, clustered cannon and twin antenna remnants, without baked fire or smoke |
| Marauder | Angular olive infantry armor, amber visor, short broad assault cannon, olive collapsed wreck |
| Titan | Heavy violet humanoid, slab shoulders, reinforced legs, broad shoulder cannon, collapsed purple armor |
| Longbow | Ochre stabilized artillery walker, open upper turret ring, long horizontal cannon |
| Phantom | Narrow cobalt and teal angular humanoid, forward grip, slim precision rifle |
| Behemoth | Squat dark-red industrial armor, track-like feet, heavy turret cannon, collapsed red wreck |

The generator prompts asked for transparent right-facing hard-surface game art, consistent upper-left lighting, three separately isolated sprites per sheet, a right-pointing weapon and recognizable collapsed wreckage. Files have no baked smoke, fire or sparks. Original turret sockets and small antenna details remain visible in the design. The procedural shadows and animated effects are drawn at runtime.

`chassisArt` in `js/rendering.js` holds pivot and muzzle fractions, body/ground anchors, and damage attachment positions. The renderer uses existing combat width, height, mount and muzzle values. Hull polygons remain an approximation to the visible armor, with collision unchanged for this visual release. Wrecks have a separate rendering extent and do not collide.

## Physical device checklist

- Start with the previous released build, an existing damaged manual checkpoint and a saved music level. Save if needed and close all game pages before reopening. Check the new version, offline launch, restored wrecks and retained settings.
- Test landscape and portrait at physical iPad and iPhone scale. Select all six chassis, preview each weapon, then aim through vertical and the allowed limits in local and campaign battles. Check the guide and live shots at the barrel.
- Verify every damage band, wind-driven drift in opposite directions, repair, destruction, HUD removal, and persistent wreck burning. Pause during heavy effects and confirm that motion resumes without a jump while music continues.
- Repeat battles with eight combatants, several critical mechs and wrecks. Check frame pacing, battery and memory over an extended session. Local browser measurements cover Canvas submission and bounded caches; they do not measure iPad GPU presentation.

## Weapon and ammunition artwork

The 21 RGBA PNGs in `assets/images/weapons/` are original OpenAI ImageGen illustrations, cropped and reduced to a maximum edge of 280 px. The in-flight sprite, thumbnail and intelligence panel reuse individual artwork. Two additional sprites represent Hydra and the other spread weapons’ submunitions. Rotating visuals, smoke, flashes and trails are drawn in Canvas. Firing, separation and impact sounds are original Web Audio synthesis in `js/audio.js`. The owner’s theme waveform is byte-identical to v2.9.7.

## v2.9.9 atmosphere

The reference dots and crosshair are Canvas strokes. The warning and strength bars use CSS and HTML. The wind cue is an original three-tone Web Audio sequence routed to the effects output. No new downloads are needed. Existing artwork and theme audio bytes are unchanged.

## v2.9.10 Field Manual

The manual references the same six chassis body PNGs, 19 weapon PNGs and two submunition PNGs used by gameplay. It uses the existing service-worker asset URLs and fetches no external fonts or artwork. The release adds no new binary assets.

## v2.10 Desert prototype

The owner supplied the nine assets under `assets/environments/desert/`. The source manifest records dimensions and byte counts. Mining is the default opaque composite scenery. The mountain and refinery composites are cached alternatives for future use. The renderer repeats the surface and geology materials and clips scorched rock to crater interiors. Three transparent dust sprites supply the wind effect. This release uses the existing audio.

## v2.10.1 supplied planetary pack

The source manifest is `assets/environments/planetary-manifest.json`. All 39 supplied image hashes and byte counts are checked by the release test. Highlands mist, city ash, Frozen snow, Volcanic embers and Alien spores use the supplied transparent sprites. Lunar has no weather assets. Desert assets remain unchanged.

## Fortress artwork

The owner-supplied fortress package contains 17 WebP files, all verified against its SHA-256 manifest. The release uses 14 unchanged files. The two turrets share their intact and destroyed artwork. The optional gate, debris and alternate shield overlay were verified and left out of the release. The deployed asset manifest retains source hashes and canvas dimensions. Collision bands follow the opaque building masses and exclude antennae, dome and barrel tips. Wrecks retain the baked damage effects, with brief runtime impact effects on destruction.

## Fortress replacement artwork (v2.12.0.1)

All 23 source WebP files matched their supplied SHA-256 hashes and dimensions. The assault-only backdrop is byte-identical. The transparent sprites ship as cleaned PNGs. Processing removed stray sheet strips, detached fragments and dark key-edge residue. The runtime registers operational and wreck sprites to one deck with separate footprint dimensions and fits all four foundation variants to a common facade rectangle. The deployed manifest retains both source and release digests.

## Fortress integration (v2.12.0.2)

The foundation and wreck damage plates were edited to remove baked smoke, flames and electrical arcs while preserving wreckage and structural damage. The release manifest records the resulting hashes and the reference and edited-atlas digests. The three obsolete shield raster overlays were removed from the release. Canvas draws the new shield, and the approved Khepri IX backdrop is unchanged.

## Fortress weapon layers (v2.12.0.4)

The approved turret A, turret B and heavy artillery PNGs are unchanged. The runtime separates barrel pixels at each existing collar with a source-coordinate mask and caches the two layers. The fixed collar covers the joint, retaining the approved receiver and base. No replacement artwork is required. The wrecks use their existing unmodified images.

## BUILD 0175 fortress environment pack

The fortress manifest inventories the five supplied WebP pairs under `assets/fortress/environments/`: Urban Terminal Rain, Frozen Aurora Basin, Highlands Valley Dawn, Crystal Teal Rift and Lunar Solcar Horizon. The supplied 1,672 × 941 panoramas and 480 × 270 thumbnails are unchanged. Terrain materials are reused from the standard environment library. No source asset or archive is deployed.

The Turret Articulation Pack supplies 22 runtime layers across five installations. Two redundant twin-gun composites, previews and source archives stay outside the game. The recessed bunker retains its two approved BUILD 0174 layers. PNG bytes and checksums are preserved. The Unified Structure Art Pack adds 15 approved PNGs covering five additional structure types. The ordinary relay aliases the existing fortress relay. Previous objective sprites stay available for older checkpoints. No duplicate standalone structure sprite package was added.


### Modular Fortress Foundation Pack 01

Six lossless WebP tiles from the supplied pack are installed in
[the foundation module directory](assets/fortress/foundation/modules).
The [source manifest](assets/fortress/foundation/foundation-manifest.json)
records the deck, support and insignia anchors. The supplied archive retains
the PNG masters, source atlas, assembly preview and SHA-256 checksums.


### Recommissioning Art Pack 01

The [recommissioning art manifest](assets/chassis/recommissioning/recommissioning-art-manifest.json)
describes twelve WebP illustrations for the 25% and 50% reconstruction stages.
The post-mission report loads the art on demand. The supplied archive retains
the PNG masters, source atlases and checksum list.


Holographic chassis previews render the approved layers at a shared standing scale. They measure the visible alpha bounds, preserve the source aspect ratios and use a common ground baseline. Wrecks use the existing collapsed-height reference. The 25% and 50% reconstruction WebPs share the operational scale. Shiverveil’s forward hand, rifle grip and bore are independent attachment points, so the hand can render over its grip while the projectile stays aligned with the bore.
