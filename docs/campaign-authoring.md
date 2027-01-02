# Galactic campaign authoring

Iron Orbit's launch catalogue contains **20 sectors and 115 missions**. Authored sectors, stars, worlds and stages live in the [two sector story libraries](../assets/campaign/). The templates generate persistent worlds and active sector snapshots. Players can change accessible sectors or systems, while objectives unlock in the authored order within each system.

1. Keep stable sector, system, site and stage IDs. Within a system, reuse a site's ID and biome across its missions. Put stellar composition, scenic bodies and interstellar routes in the astronomical data. Scenic bodies and routes do not gate mission availability. See the [strategic chart guide](galactic-interface.md).
2. Author each stage's objective, site candidates, factions, enemy count and optional consequence. Mark existing fortress stages explicitly. Add `operation` to ordinary stages using a [configured objective profile](campaign-mission-objectives.md). Author bilateral faction relationships under `assistance` where appropriate. Keep player relationship separate from ownership and keep the encounter within two participating faction slots.
3. Match a site to an existing biome and its compatible [environment artwork](campaign-environments.md). Match terrain, industry, skies and visible parent, moons and rings to the saved visual profile. Planetary Operations uses the asset associated with the planet or moon sprite, with optional authored marker positions. The briefing warms the assigned battlefield artwork. New campaigns reserve compatible artwork globally at creation, so author or update role-specific artwork before adding new missions. Run the artwork coverage audit to identify constrained profiles.
4. Reuse a narrative or purpose-compatible [Kristin briefing](kristin-voice.md). Specialized operations use the saved objective profile to resolve a reusable order and the applicable requirement. Reserve site narrative recordings for compatible standard or fortress operations. Preserve existing briefing keys, site pronunciations and source audio in checkpoints and production.
5. Run `node tools/dev.cjs campaign-content` and `node tests/sector-campaign.cjs`. Run the focused mission-objective tests when changing an operation. Validate map reachability, briefings, available and completed markers, and save or restore in isolated Chromium and WebKit.

Resolved snapshots persist seeds, selected environments, factions, mission IDs and progress. Old snapshots without objective profiles retain the prior objectives. Keep existing save readers compatible. Campaign automatically saves creation, resolved mission results and rewards, and confirmed Galactic Operations exits. Manual Pause saves cover settled battles. The resolved result records the exact next strategic view.

## Regional campaigns

New campaigns store the territorial rules version. The shared chart coordinates and faction centers in [campaign-regions.js](../js/campaign-regions.js) rank each sector's story-approved factions by distance and influence. Authored primary occupiers and assistance take precedence. An independent territory can still contain hostile occupiers. The configured adjacency radius and border margin determine whether a rival can contest a nearby region. Interior incursions have a separate, lower probability. Militia remain local participants and have no territorial center.

Use the faction military profile for chassis readiness, reserves and support. Use the sector tier and optional readiness settings to budget typical formations and supply without changing existing chassis statistics. The seeded mission plan records the actual roster, vehicle group, air pool and dispatch chance, eligible authored reinforcement rounds and fortress supply. Keep fortress profiles and max health in the existing fortress system. The regional tier can also vary between missions within the same sector.

Existing campaigns without a territorial rules version keep their saved world assignments and legacy force rules, including sectors first visited after updating. They receive the revised readout immediately. New campaigns persist generated plans and reuse them after loading. Completion updates ownership through existing objectives. Threat never locks an otherwise accessible sector or mission.

## Threat assessment

Campaign destination labels, intelligence panels and briefings use the same estimate. Locked destinations show their forecast. Completed destinations show SECURED. A mission's score uses its authored enemy count and the eligible chassis pool at its campaign position. It weights light, medium and heavy combatants by faction doctrine and estimates armour and attack pressure from the production chassis and encounter tables. Ground vehicles, possible air support, electronic warfare, fortress defenses, friendly support, environmental conditions and operation requirements contribute where applicable. Protection requirements, time pressure and expected reinforcements affect the overall estimate. The readout reveals only the rating.

Planet, system and sector estimates include every unfinished objective, including locked prerequisites. Overall threat classifies the mean of the remaining mission scores. Peak threat classifies the highest remaining score. The panels show both values. SECURED replaces the rating when all objectives are complete. Ratings are derived from the saved assignments and completion list. They require no migration, consume no gameplay randomness and do not depend on the player's inventory or roster.

Adjust the score coefficients and five thresholds in `campaignThreatBalance` in [campaign-threat.js](../js/campaign-threat.js). Use ascending thresholds starting at zero. Run `node tests/campaign-threat.cjs` to check threshold boundaries, all 20 sectors and saved assignments before retuning. Run `node tests/campaign-regions.cjs --report` for the full seeded balance distribution. See the [BUILD 0169 balance report](campaign-regional-balance.md). Reuse existing mission and combat tables when authoring new content.

### Briefing accuracy

Keep site narratives in the approved assault and fortress pools. Rescue, defense, interception, commander, infrastructure, hold, joint, ambush and contested operations get their directive and threshold from the objective profiles. The authored sector context and actual participating factions frame those orders on screen. Reuse the same mission and destination IDs in legacy saves, and run the Campaign content validator whenever an authored objective or threshold changes.

## Assault prerequisites

Ordinary operations need no earlier mission. A base, fortress or designated final assault can specify `prerequisites: {scope, objectives}`, with scope set to `planet`, `system` or `sector`. Optional `objectives` are stable stage IDs inside that scope. Without IDs the gate uses ordinary operations in scope. Bases default to their planet. Existing command fortresses have sector or system scope according to their role. A failed one-time opportunity satisfies resolution but grants no victory credit. Check all gates for missing references and cycles.

## Expansion checklist (BUILD 0175)

- **Sector and system** — Add stable sector and system IDs to a sector library. Define stars, connected routes, story, eligible factions and mission-bearing destinations. Check uniqueness and route validity with the campaign validator.
- **Planet or moon** — Give the body a compatible profile and orbital identity. A moon references an existing planet in the same system. Parent-aware artwork declares the required biome or profile.
- **Mission** — Add a stable stage ID, site, objective record, faction roles, briefing category, rewards and prerequisites. Check that prerequisites resolve within the authored scope and progression stays reachable after one-time outcomes.
- **Environment artwork** — Add optimized WebPs, approved dimensions and hashes to the relevant catalog and inventory. Reference shared terrain materials. Run the seeded allocation and integrity checks.
- **Fortress configuration** — Author installation roles and layouts in the shared fortress registry. A new campaign geography revision can pin scenes by mission ID in `campaignFortressRedistribution`. Preserve legacy revisions for existing saves.
- **Launch difficulty** — Declare sector IDs by initial threat band in `campaignRegions.launchBalance`. Reuse territorial force profiles, faction strength, readiness, and the centralized estimator to assign actual encounters. Regional armour, accuracy and fortification are saved with the generated mission.
- **Acquisition** — Configure starting chassis, training rewards, secured-sector milestones and capability copy in `campaignProgressionRules`. Use a registered player chassis ID and its existing sprite, armour damage and wreck artwork.
- **Faction** — Register a stable ID, approved insignia and palette, doctrine, roster eligibility and relationships in the shared registry. Reference the ID from sector, mission and training records.
- **Training scenario** — Add a stage to `campaignTraining` with a stable ID, units, setup, existing Kristin cue keys, next-stage ID or final reward, and concise HUD text. Exercise it through the existing Campaign title and briefing browser path.

Run `node tools/dev.cjs campaign-content` for seeded validation and `node tools/dev.cjs integrity` for release asset validation. Add coverage for any new behavior handler.

### Standalone structures

Use an existing registry ID in a protected `props` list, or add `installations` entries with `type`, world-space `x`, and `relation` (friendly, neutral or hostile). Optional fields are `faction`, `foundation` (terrain or none) and `biomes` (eligible terrain families). Placement uses the nearest clear lane and existing deployment pads. Ordinary installation entries are passive contacts. Use protected assets or the existing relay objective when a structure must drive victory, defeat or aircraft support. Linked defenses and firing schedules remain in fortress templates used by Campaign and Arcade.

An art set includes registered operational, damaged and destroyed views. Use `fortressBarrelArt` to register a stationary body and barrel sprite pins and exits. Use the same measured anchors for muzzle calculations, damage bands and the barrel render. Check all elevations and both intact and damaged states in the actual battlefield renderer.


## Battlefield extents

An ordinary operation may set `operation.battlefieldLayout` to `standard`, `expanded` or `wide`. Omit it to select from deployed unit and structure footprints, protected assets and corridor needs. Test the initial aim range and movement paths when placing facilities near the edge of a wide battlefield. Convoys keep their authored movement speed and escape window. Fortress templates retain their own footprint-based foundations. Active checkpoints keep their originally saved terrain and extent.

### Battlefield placement profiles

An operation may specify `deploymentProfile` using `standard`, `rescue`, `colony`, `infrastructure`, `hold`, `convoy` or `ambush`. The operation kind supplies the default. A profile controls spawn spacing, preferred artillery range and friendly asset positions. It does not alter objective rules, gravity, wind or weapon statistics. Convoys keep their route and ambushes can place attackers on both flanks. Validate both the site footprint and swept firing lanes after placing the complete formation. Fortress and training deployments have their own authored rules.


## Jump Jets tactical map

Keep stable footing and clear flight paths within the configured chassis range. Validate against tacticalJumpChoices on the generated terrain. Green traces cover legal landing columns, while individual shortcut rings depend on viewport size. Guided training still requires the marked route.

The mobility console overlays the inert ballistic panel within its existing footprint. The battlefield landing preview uses the same selected world coordinates as the tactical map. The guided ridge exercise uses the same panel and requires deliberate selection.
