# Iron Orbit — Game design bible
Approved reference baseline | 2026-12-14 | Verified main v2.15.13.1 BUILD 0106

Status vocabulary: APPROVED = explicit user direction; REPORTED = prior implementation or test report, not a fresh source audit; PROPOSED = requires approval; DEFERRED = later roadmap; VERIFY = evidence incomplete. Current source and explicit user decisions override this reference; flag conflicts rather than silently resolving them.

## Vision
APPROVED: Turn-based mech artillery, inspired by classic artillery games, with meaningful angle and power, wind and planetary gravity, distinct weapons, linear campaign, local multiplayer and arcade/skirmish. Polished tactical presentation suitable for iPad and Steam Deck; commercial Steam release eventually. Preserve the artillery identity as tactical depth increases.

## Combat
- APPROVED: Dotted aiming reference represents perfect conditions, not actual wind/gravity; directional aiming prevents unintended flips. Wind and gravity should matter without making shots impossible. Build 0103 uses the live ballistic step and terrain sweep at 1.00 g and zero wind. Spread and special flight effects use a central ballistic guide.
- REPORTED: Swept collision, rounded craters, previous shot trail, chassis damage overlays, health meters, distinct weapons, rail mortar default, split projectile, orbital beam. Destroyed units lose overhead info. Damage text uses numeric loss rather than HP suffix.
- APPROVED: Player-exclusive orbital strike; meter and targeting panel, friendly-fire warning, single controller confirmation. Enemy orbital attacks replaced in future by fighter attacks. Completion voice finishes before victory voice; implemented in PR #107.
- REPORTED: Fortress shield, guns, command damage threshold, shielded wording, cinematic destruction before result popup. Preserve existing fortress mechanics.
- APPROVED: Manual save only, one slot, Load Game restores latest manual save; preserve checkpoint compatibility. Pause and controller navigation remain supported.
- REPORTED: Equipment includes armour repair, shield, systems recovery, orbital power. Targeting booster removed. Show remaining count only, cancel returns to rail mortar. Voice only for successful effect, not remaining inventory. Armour voice reports actual percentage restored; communications line exactly “Communications system repaired.”
- REPORTED: Salvage bot travels to wrecks and returns, can handle two wrecks, delays results when necessary; probability rises with damage. Earlier resupply ship appeared at <=35% health, once per match, random 5–25% repair and ammo; later emergency resupply/recovery implementation supersedes details where changed. VERIFY current source before editing. User wants a more believable alternative to shooting a resupply ship.

## Forces
Existing player roster: XR-01 Vanguard, M-06 Marauder, H-09 Titan, A-77 Longbow, S-13 Phantom, D-88 Behemoth. Printed roadmap specifies these six become player roster and ten unique enemy mechs are added.

APPROVED visual reference: [Phase 3 design archive](design/phase-3/README.md). The [founding insignia sheet](design/phase-3/artwork/factions/founding-insignias.png) defines Crimson Dominion, Obsidian Syndicate, Iron Marauders and Helix Coalition. Individual unit-sheet emblems are illustrative.

- Enemy mechs: Stalker, Jackal, Raptor, Enforcer, Spectre, Scorpion, Juggernaut, Hellfire, Revenant and Leviathan.
- Ground vehicles: Scouter, Rampart, Barrage and Thunderbolt.
- Aircraft: Talon, Wraith (second rendering), Harbinger and H-04 Viper attack helicopter.

The archived visuals are authoritative. Roles, numerical statistics, named capabilities, vehicle and aircraft behavior, and combat balance remain provisional. The Viper sheet says “breathable atmosphere.” The archive describes suitability in terms of atmospheric density. Treat density as the design reference and defer the actual flight threshold.

### Faction architecture direction

Use data-driven faction records with stable IDs, display names, palettes, insignia references, roster references and doctrine references. Keep chassis records and their visual assets independent. A unit can reference one chassis ID and one faction ID, with the faction palette and insignia reused across chassis. Reserve separate assets for occasional exclusive variants. Store explicit relationships as sparse faction ID pairs with a default relationship for unspecified pairs. This supports hundreds of factions without a hard-coded faction limit, an artwork matrix, or a required relationship entry for every pair. Production sprites, membership, doctrine behavior and faction rules remain future work.

The v2.16 catalogue in [force-registry.js](../js/force-registry.js) records the approved 18 enemy identities, four founding factions, and stable names for the six existing player save slots. Shared enemy IDs have no default ownership. Cross-faction relations default to neutral, self-relations to allied, and explicit relations are directed. Production insignias, palettes beyond provisional reference colours, doctrine assignments, exclusive units and territory associations remain open. Physical reference measurements are separate from runtime scale, collision and muzzle metadata.

Mobility is per chassis. Only light and medium mechs are eligible for jump jets, and heavy and superheavy mechs cannot jump or hover. Jackal is the sole provisional jump-jet candidate because its approved sheet depicts the system. Player jump hardware remains unset. Ground movement, jump availability, jump distance, hovering and cooldown are separate data. Movement execution is scheduled for v2.17. Viper's density threshold is unset and cannot grant operating eligibility until configured.

DEFERRED: jump jets, tactical repositioning, hovering; enemy fighters, attack runs and anti-air; advanced component damage (lost arms disable weapons, targeting computer loss removes arc, persistent component loss display), EMP and recovery. Movement rules, exact stats and attack frequencies need approval.

## Presentation
- APPROVED: Tactical HUD, no title/subtitle in combat, compact without scrolling. Enemy info top, player bottom; popups nonblocking; preserve approved honeycomb without harsh blue outline. Menus must not grow unexpectedly. No difficulty selection, Normal default.
- APPROVED: Original Iron Orbit logo, approved jagged industrial carrier (not triangular), unique mechs in bays, do not change approved ship. Title splash then main menu, A START after short delay; holographic Mission Control styling; consistent fonts, boxes, spacing. No unnecessary back buttons or story intermissions; fortress pre-screen Deploy only.
- REPORTED: Wind indicator always visible, enlarged on change then retracts; DEV and Standard use the same atmospheric wind rules in current source. Dev mode short battles, normal mode longer. Airless moon no wind. Preserve planet art, fortress shield pulse, animated smoke/fire and explosions.
- APPROVED: Controller single A confirm, directional angle/power, orbital targeting responsiveness; fit Steam Deck screen, iPad first. Exact current mappings require source verification.

## Audio
User writes and performs original music and SFX. Main theme plus reusable biome tracks, filenames based on biome not planet/level; boss/fortress track; seamless loops; main theme fallback. BUILD 0104 adds the original Highlands biome recording to the existing gapless buffer loop and offline cache. Preserve approved recordings, volume controls and music settings; title music starts subject to browser interaction requirements. Kristin voice library (Piper en_US-kristin-medium, reported implementation) uses atlas and manifest; no weapon inventory announcements. Voice priority must not discard required completion messages.

## Campaign
Linear mission progression; scenery matches narrative. Later galactic map, star systems, territory and faction control, local objectives, expanded storyline, biomes, bosses, fortresses, arcade variety. Data-driven systems preferred over excessive new mechanics. Exact story, faction names and mission count require confirmation.

### Standard deployment
BUILD 0105 keeps the player at battlefield x=65 and varies enemy seats and elevations. Enemy centers are at least 50% of the battlefield width away for one enemy and 30% for multiple enemies. Chassis-width pads and tapered shoulders preserve terrain support and muzzle clearance. Live collision checks screen out layouts without a shot in each direction under the starting atmosphere. Authored encounters, fortress layouts, and local multiplayer retain their existing placement rules.

### Ground vehicle trial

Scouter, Rampart, Barrage and Thunderbolt use the supplied layered artwork with Crimson markings. DEV Settings selects a repeatable opponent. From Arcade battle two, regular encounters have a provisional 50% chance to replace one enemy seat with a uniformly selected vehicle. The existing enemy count and terrain separation are preserved. Vehicles use established chassis health and weapon tables provisionally; Barrage divides the existing six-rocket damage budget across twelve staggered pod launches. Terrain-aligned arrivals and stabilizers complete under the planetary briefing before firing unlocks. Aircraft and Campaign encounter changes require a later reviewed phase.
