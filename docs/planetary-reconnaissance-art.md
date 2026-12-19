# Planetary reconnaissance artwork

BUILD 0158 composes the approved 512-pixel orbital portraits with existing regional space backgrounds. The crop provides a curved limb and consistent planetary identity. Those portraits were prepared for system-scale rendering. Dedicated close-orbit masters are required to retain fine surface detail at full-screen sizes and support deliberate geography and lighting for larger campaigns.

Supply one unmarked 2560 × 1600 layered master and a visually lossless WebP runtime export per entry below. Frame the surface across 80–90% of the image with a curved limb, visible terminator and space. Check a centered 16:9 crop as well as the full 16:10 frame. Keep shadow values readable behind mission labels and avoid strongly lit edges in the bottom-left intelligence area. Deliver a separate transparent surface layer where practical. Do not include text, targeting rings, insignia, ships, or baked-in mission markers.

| Asset ID | Matching approved portrait | Close-orbit surface | Composition |
| --- | --- | --- | --- |
| orbital-temperate | highlands-earthlike | Temperate farmland, mountains, scattered white cloud and blue limb | Surface below |
| orbital-ochre | desert-ochre | Mineral dunes, sandstone basins and thin amber haze | Surface right |
| orbital-industrial | urban-gray | Coastline and diffuse blue-gray industrial atmosphere | Surface left |
| orbital-airless | lunar-gray or moon-gray | Hard light, cratered regolith, black sky and no atmosphere | Surface above |
| orbital-glacial | frozen-blue | Connected ice bands, glacial valleys and thin blue-white limb | Surface below-left |
| orbital-igneous | volcanic-basalt | Basalt fractures, localized lava and ash-red atmosphere | Surface above-right |
| orbital-crystalline | alien-lavender | Violet mineral flats, mountain belts and lavender haze | Surface below-right |
| orbital-highland-crimson | highlands-crimson | Red atmospheric scattering, crimson terraces and continent-scale relief | Surface below |
| orbital-desert-violet | desert-violet | Salt canyons and dusty violet scattering, without green vegetation | Surface above-left |
| orbital-airless-metal | lunar-metal | Dark metal-rich regolith, impact basins and hard terminator | Surface right |

Other palette variants should use the matching approved portrait and surface profile as their reference. Register each WebP in `strategicArtFiles` and the worker's integrity manifest. Set the planet site's `operations.background` to the asset ID. Optional `operations.orientation`, `operations.altitude`, `operations.portrait` and `operations.space` specify the reference composition. `operations.sites` maps stable mission IDs to authored screen percentages. Provide facility coordinates over visible geography and keep them outside the header and intelligence panel. For reusable portrait crops, `operations.landmarks` supplies normalized source coordinates on visible land.

## Campaign operations and saved assignments

New generation uses compatible regional assignments with the existing stage IDs. `definition.operations` maps a stage to the anchor stage in the same biome. Both must share a compatible atmospheric and terrain profile. An authored reassignment can cross systems if both destinations are terrestrial and all systems retain playable missions. The stage otherwise retains its original briefing, force assignments, difficulty and objective. Existing saved sectors keep their original assignments and art. Their version marker is migrated to `operationAssignments: 0`, preserving objective and refit keys. Newly visited sectors use the current catalog.

Current authored geography mainly supports single- and two-mission planets, with three-mission operations and a four-mission volcanic industrial operation. Six- to eight-mission strongholds require more compatible regional sites and artwork spanning larger operations. Moving incompatible biomes or placing a fortress on an unsupported profile would remove approved visual and geographic identities. The runtime marker layout supports denser objectives independently of those catalog additions.
