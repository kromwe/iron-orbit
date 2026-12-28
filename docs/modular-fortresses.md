# Modular fortresses

BUILD 0174 is based on merged BUILD 0173, including the legacy fortress checkpoint settlement correction in PR #185.

## Authoring an installation

- Register approved artwork and measured ground anchors in `js/fortress-installation-art.js`. Each installation needs operational, damaged and destroyed artwork. Collider bands are sampled from opaque regions of the first two states. Wreckage stays at the foundation and has no projectile collider.
- Set armour, role, weapon, mount geometry and charges in `fortressInstallationRules`. An articulated mount uses the same pivot and transformation for the sprite, collision bands and projectile exit. Add new layers only after aligning them against the complete operational image.
- Add catalogue types to a template in `fortressArchetypes`. Links run from the providing installation to its recipients. Checkpoints store stable types, layout order, the fortress action clock, ammunition, remaining support charges, barrier strength and any telegraphed orbital target.
- Keep repair finite and restricted to living targets. Keep the command center independently targetable. The shield generator protects only linked installations. A generator does not protect itself. Linked power loss only disables the installations it serves.
- The fortress seat still owns one combat opportunity at a time. Artillery and missile weapons use the existing swept projectile path. Support actions use their installation budgets. Command center destruction ends the battle and surviving aircraft use the existing withdrawal sequence.
- The registry offers six templates. A deterministic seed lays out installations. The threat tier changes optional installations, armour and attack damage. These numbers are initial gameplay tuning and need playtesting with damaged chassis and limited supplies.

## Arcade fortress rotation

Every fifth battle is a siege. Arcade uses the shared installation registry, hulls, effects, support links, battle scheduler and command center objective. A run chooses a seed at its first siege and saves the active selection. The first siege draws from Communications Station, Airbase and Manufacturing Installation. Power Complex unlocks at battle 10, Command Fortress at battle 15 and Orbital Control Facility at battle 20. The threat tier rises once per siege through battle 25, then caps at Extreme. The missile silo can appear in higher-threat Command Fortresses.

The rotation draws unused eligible archetypes before repeating one and never uses the same archetype twice in succession. It also rotates standard opposing factions and scenes appropriate to the installation's biome. Airbases use atmospheric scenery. Rotation state has no effect on the four ordinary battle draws, scoring, reserves or loadouts. Older Arcade saves without rotation data use the existing battle snapshot and start the rotation at their next new siege.

## Artwork and compatibility

The reserved fortress backgrounds are matched by biome, visual profile and sky requirements. Compatible choices avoid reuse within each sector when possible. A compatible ordinary surface environment supplies the fallback. The ordinary campaign catalog is unchanged. New campaigns store an explicit generation policy and artwork plan. Older save snapshots and future sector generation retain their previous policy. Lunar Solcar Horizon requires an in-system volcanic parent with the igneous profile and is excluded from Arcade. Active legacy fortress checkpoints keep the original terrain, artwork, layout and command protection logic.

The asset manifest inventories installed runtime files and lists the separate components reserved for further registration. The authoring ZIP, concept sheets and preview remain outside the game package. New runtime files are requested per encounter and use the content cache for offline play.

## Validation

The isolated browser suite covers each archetype, actual command center hits, Kristin playback, and modular Campaign and Arcade checkpoint restoration. Physical Steam Deck and iPad playtesting and human pacing acceptance remain separate steps.

BUILD 0175 validates 20 distinct fortress backgrounds over 1,024 seeds for the new generation policy. Five scenes are Desert, three each are Frozen, Highlands and Ruined city, and two each are Volcanic, Alien and Lunar frontier. The 19-scene BUILD 0174 audit remains the legacy baseline. The original DEV Fortress Test remains the regression entry point for the seven-structure Khepri IX encounter.

The current Rail Mortar proxy won 36 of 36 seeded exchanges across the six archetypes, three threat tiers and two chassis, including a damaged heavy-configuration fixture. Command-center paths took 5 to 16 player attacks. The proxy omits aircraft and reserve deployments and does not establish human difficulty.

## Barrel articulation and field installations

Heavy artillery, twin guns, plasma cannons, shielded emplacements and missile launchers use the dedicated Turret Articulation Pack with separately drawn intact and damaged housings and weapons. The recessed bunker gun uses the earlier approved layers. The housing, its registered receiver and its alpha-derived collision geometry stay fixed. The same measured weapon transform drives barrel art, moving collision bands, projectiles and discharge effects. Twin barrels share the elevation command and recoil on their own launch. The legacy Khepri IX guns use barrel masks traced from their original approved intact sprites. Wreck and defense logic stays with each installation.

| Use | Shared artwork |
| --- | --- |
| Holdout and optional sabotage relay | Communications Relay |
| Infrastructure liberation | Dedicated Fuel Refinery and Ore Processor structures |
| Standalone scenery or future objectives | Radar, communications, power, shield, repair, depot, EW, orbital uplink, hangar, fuel, command and the defensive modules can use the common terrain foundation and renderer |
| Civilian defense and rescue | Dedicated Agricultural Greenhouse, Civilian Habitat and Food Processing Facility. Convoy vehicles and disabled rescue chassis retain their purpose-built art. |

Older active battles still need the original six objective sprites and hitboxes. No objective art was retired. Standalone structures can be grouped without a fortress platform. Independent terrain foundations are procedural, with authored foundation artwork still a future option for large industrial or underground installations.


### Foundation footprint

Campaign and Arcade use Modular Fortress Foundation Pack 01. The deck fits
the mounting footprint of operational and damaged installations and the bounds
of their wrecks, with approximately 6% clearance on each side. The layout
translates the formation when the sloped caps need more room at the edge of
the battlefield. It preserves the installed structure sizes and spacing.

The pack manifest defines native module dimensions, deck and ground anchors and
the insignia mounting point. The renderer repeats center panels at a shared
logical height, trimming a small amount at joins to fit the deck. The existing
faction insignia is drawn separately. The damage stages replace center panels
while retaining their geometry. Swept collision uses the deck and sloped edges
as a single shape. Terrain excavation preserves its footing. Older authored
fortress encounters keep their original platform.

When authoring future compositions, validate the platform span within the combat
area. An oversized formation needs an adjusted deployment layout. Runtime
WebPs load with fortress scenery and participate in offline preparation. Source
PNGs, the atlas and the preview remain in the supplied archive.


## Command Center Last Stand and linked shielding

The Campaign and Arcade schedulers activate the Command Center’s internal defenses once all dedicated weapon installations are destroyed. Temporary shutdown, cooldown and missile depletion on surviving installations do not qualify. Keep the existing 60% support-damage threshold and shield supply when authoring layouts. Last Stand shares the normal defensive turn, alternates ready guns and missiles, and checkpoints the next and last selected weapon, missile stock and ready ticks. The gun burst does not excavate terrain.

The fortress shield encloses current linked installations, including their weapon travel envelopes, and keeps the generator exposed where the layout leaves clearance. The field uses a soft open rim, fine hexagonal cells and local projectile ripples. Coil discharge is visual and does not prolong protection. Independent emplacement barriers retain their own art and behavior.

The Command Center retains its existing artwork. Its retracting mounts use the first Twin-Gun Turret barrel and Missile Launcher pod from the turret articulation pack. The Last Stand definitions register the attachment points and scaled lengths. The mount transform is shared by the renderer and projectile origin. Kristin reuses “Systems online.” once, with a tactical notice identifying the Command Center.
