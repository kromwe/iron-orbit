# Galactic campaign content

## Current navigation

The 20-sector, 115-mission campaign uses four map levels: Galactic Operations, Sector Map, Star System Map and Planetary Operations. The selected mission opens one combined briefing and chassis selection screen. Players can choose any unlocked sector or system. Authored objectives unlock in order within each system. Completed and unavailable nodes are visible context and do not receive focus. D-pad and left joystick use the same spatial selection logic. A or Enter confirms, and B or Escape goes back. On Galactic Operations the back action opens Cancel or Save and Exit. Keyboard Escape and the touch-friendly chart heading use the same route. All four charts share the faction-coloured selected marker pulse. Reduced motion uses the static highlight.

## Stellar activity

Only the Star System Map animates stars. The approved portrait rotates slowly inside its fixed chart marker. The corona and surface brightness use separate opacity layers. Restrained prominences appear during brief portions of longer cycles. Classification controls tint, activity and timing through `strategicStellarTypes` in [strategic-chart.js](../js/strategic-chart.js). A visual seed based on the system ID and star index offsets each star's rotation and activity in a binary.

The activity layers do not alter the positions or dimensions used by orbital framing, labels, leaders or directional navigation. They use only transforms and opacity once drawn. Reduced motion shows the static portrait and corona. Leaving the system map removes its stars and stops the animations. No new artwork or runtime libraries are required.

## Historical milestones

BUILD 0150 uses the existing faction, campaign and biome registries to draw four levels. Galactic Operations shows sector control, the Sector Map shows systems and travel routes, the Star System Map shows orbital destinations, and the mission briefing contains the operation text, Kristin transmission and Deploy control. Disabled chart objects are display-only. Campaign advancement resumes at the appropriate level for the next objective. A completed campaign opens a liberation report before returning to the galaxy.

## Add campaign content

1. Register a faction in the existing force catalog with a stable ID, palette, insignia, relationships and optional unit restrictions. Charts resolve these records at runtime.
2. Add a sector to `campaignGalaxy.sectors` in `js/campaign-content.js`. Supply its mapped coordinates, regional backdrop ID, names, synopsis, permitted factions and systems. Systems name their own backdrop, star and local chart coordinates. Use unique IDs within the sector.
3. Add the ordered mission stages. Each stage specifies its system, mission title, objective, opponent count and one or more seeded candidate locations. Each candidate supplies a stable world ID, canonical biome, role tags and Kristin briefing category. A moon may name its parent world. Supply optional orbit radius (chart percentage) and phase (radians) to place bodies in dense systems. A future planet can enable rings or name an optional atmospheric sprite without changing rendering code.
4. Add or reuse an orbital profile from `planetVisualProfiles`. Its allowed surface IDs refer to the established environment registry. Only enable variants with reviewed compatible surface artwork. Use the existing environment catalog and `docs/campaign-environments.md` for surface asset authoring. The strategic manifest at `docs/design/galactic-interface-art-pack-01.json` records the approved orbital sources and SHA-256 hashes. Never use flattened mockups at runtime.
5. Run `node tools/dev.cjs campaign-content` to validate identifiers, asset hashes, biome bindings, factions, mission reachability and territorial states. Run `node tools/dev.cjs hashes --write` and the release integrity check after adding assets to the worker manifest.

The version-one sector snapshot stores each chosen world, mission and surface selection. BUILD 0150 adds the stable visual seed and profile ID to new snapshots. BUILD 0149 snapshots without that data resolve a matching portrait from the old sector seed, planet ID and biome without changing the route, mission or saved environment. The older chapter-campaign flow remains available to legacy checkpoints.

Strategic backdrops and bodies load through the bounded shared image loader when their chart opens. Focus warms only the selected next backdrop, and mission entry warms the actual battle materials. SVG paths and DOM markers avoid fullscreen canvas compositing. The app keeps the approved reference mockups outside runtime. Briefing art and battle preparation share the authoritative selected environment. All 33 original production assets total 4,701,104 bytes. Variants requiring new surface art are stored as approved assets without being enabled for generator assignments.

## Expanded sectors and palette variation in BUILD 0151

Add authored templates to `assets/campaign/sector-story-library-01.json`. Its schema uses the same sector records as the founding template in `campaign-content.js`. Each sector names its archetype, outcome, map location and registered factions. Add linked systems and an ordered mission route ending in the existing fortress encounter. Each site has a stable ID, biome, briefing category and purpose tags. A site may have a profile override when its story requires a particular palette. Multiple compatible sites on a stage provide seeded variation without changing the mission IDs.

Add approved terrain bundles to the existing environment registry in `js/config.js` and append the byte inventory to `assets/environments/planetary-manifest.json`. Bind the orbital portrait to a compatible surface list in `planetVisualProfiles`. Bound profiles can use their authored surface without declaring an incompatible base-biome image. Use purpose tags and composition metadata to prioritize suitable settings. A planet that contains a fortress keeps its original ochre appearance. Rust Wilderness requires a future open-terrain patrol, route-clearing or reconnaissance mission. The Mining Conflict refinery has a standalone Violet Salt Flats alternative with the same objective and recording, while the original Ferrum IX refinery and fortress route remain available.

Add the exact briefing clauses in `js/voice-clips.js`, then follow [Kristin production](kristin-voice.md). Keep faction identities in the established force registry. Run `node tools/dev.cjs campaign-content` to verify hashes, portrait bindings, route reachability, duplicate IDs and snapshot progression across 128 seeds per sector. Register new checked assets in the worker and refresh the integrity hashes.

A completed sector is retained in the campaign archive when another begins. Opening the galaxy loads the story catalog on demand. The title and gameplay shell do not request that catalog or the expansion terrain before use. The four active factions remain unchanged.


## Voice reuse in BUILD 0152

The production inventory reads every authored site, active faction and registered announcement. Keep site IDs stable and use the existing briefing category for a matching mission purpose. Set `briefPurpose` for compatible missions that should avoid consecutive repeat recordings. Use the `compatibleBriefings` list only for additional categories whose wording makes sense for that specific objective. Leave authored narrative missions on their bespoke categories. Saved briefing selections remain unchanged. See the [Kristin production guide](kristin-voice.md) for pronunciation overrides and commands to audit, generate and pack only missing assets.


## Campaign freedom and relationships in BUILD 0154

The stored sector snapshot remains the source of mission locations, saved planetary visual identities and progression. A campaign archives unfinished snapshots as well as completed ones, then restores the exact snapshot when revisited. Within a system the authored mission order determines the next available objective. Active battle checkpoints still store the authored mission index as their round for campaign encounters. Completed missions are tracked by ID and may be completed out of sector order while keeping the system order intact. A manual strategic checkpoint stores the active chart and selected destinations. Older battle-only checkpoints continue through the existing battle restore path. Chassis resources are retained by chassis ID, and destroyed units remain excluded.

Set `available: false` on a sector or system to keep it visible without navigation. Set a system `outcome` for its completion report. Add optional stage `assistance` with a `stance` of `friendly` or `neutral`, an optional explicit faction ID (otherwise the seeded rival), short `reason` and `opposition` text, and an optional bilateral `factionStance`. Assistance is for ordinary encounters. Set `securedBy: "independent"` in assistance for independent territorial outcomes. Faction IDs, colors and unit ownership remain in the existing force registry. Each participating faction consumes one of two battle faction slots. The owning faction and relationship are separate. Friendly kills can be credited to the player's Scavenger when the wreck belonged to a hostile force.


## Astronomical atlas

Use `systems` to chart the sector independently of its mission stages. Give each system a permanent ID, an astronomical designation, chart coordinates, a `stellar` classification and an approved `background`. Add a `companion` classification for a binary. Set `scenery` to add display-only planets with deterministic designations and occasional moons. These bodies do not appear in campaign saves or influence the battlefield artwork selection.

Set the sector's `chart.region` and approved `chart.background` to match its galactic location. The optional `chart.frame` contains a crop scale and horizontal and vertical anchoring percentages. Add pairs of system IDs to `routes` for the connections visible on the chart. Routes, survey systems and scenic planets never unlock or gate missions. Systems without a mission remain visible without a selection target.

Keep existing sector, system, site and stage IDs when refining geography. Current charts read names and coordinates from the catalogue, including for older snapshots. Saved worlds, territory, progress, selections and battlefield artwork keep their existing data.

## Campaign completion and refits

Completed planets, systems and sectors stay visible with a green completion marker. Their ownership and progress remain on the chart. Navigation skips completed destinations and restores the nearest open parent when an older checkpoint points into a completed route. After a battle, the map opens on the next available objective on the same planet. Completing the planet opens the system map, completing the system opens the sector map, and completing the sector opens Galactic Operations. The final required sector opens the campaign victory report. An operation with interleaved objectives stays on its current planet while that planet has work remaining. Older checkpoints retain their exact mission IDs and already deployed missions.

Armour, component damage and inventory carry between missions. Completing every objective on a planet refits the surviving roster. A destroyed chassis stays unavailable across missions and manual saves. Losing the entire roster ends the campaign. Starting a new campaign restores the roster.

Checkpoints retain all recorded losses, including legacy planetary roster records where available. If an older build already cleared a chassis loss and left no record, loading cannot recover that loss.

## Readability and viewport layout

Strategic intelligence and mission briefings must fit within the visible layout. Reserve the maximum intelligence-panel envelope during label placement and keep it independent of focus, faction count and text changes. Sector and planetary maps choose a clear panel corner from the chart geometry so the panel leaves the destination controls accessible. Use the type and viewport targets in [AGENTS.md](../AGENTS.md). Preserve campaign map panning, faction identity, threat colors and the distinction between overall and peak threat. Test the longest destination names and descriptions, multiple factions, available and locked objectives, and liberated destinations.

Galactic callouts reserve clearance around the chart geometry and prefer short leaders. The placement pass considers constrained labels first and checks leader crossings. Mission briefing chassis are selectable while Kristin speaks. Deploy becomes available after the required speech completes or the full text takes over when audio is unavailable.
