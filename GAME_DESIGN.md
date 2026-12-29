# Game design

## Current game · v2.21.4 / BUILD 0174

Iron Orbit is turn-based artillery. Use elevation, power and weapon choice to exploit terrain and read the neutral-condition 1.00 g, zero-wind reference. Live projectiles use local gravity and wind. The red previous-shot path records the actual salvo. Cyan is the ordinary aiming guide. Yellow warns when a predicted path or splash can hit a friendly or neutral unit. Friendly AI trajectories are green and hostile ones red.

In player-facing text and speech, use chassis for a hardware model and unit for a battlefield actor. Use friendly unit, hostile unit or reserve unit when the role matters. Historical data and implementation identifiers keep their original names.

### Campaign, Arcade and Local Multiplayer

The campaign has 20 sectors and 115 missions. Galactic Operations leads to a Sector Map, then a Star System Map and the Planetary Operations surface chart. The selected mission opens a briefing from the Combat Computer and chassis selection. Choose any accessible sector or star system. Ordinary missions are available in any order. A base, fortress or designated final assault unlocks after its scoped prerequisites are resolved. Finished locations stay visible in green and cannot be re-entered. Reports return to the next objective on the current planet, then to the system map, sector map or galaxy as each parent is secured. Securing all required sectors wins the campaign.

New Campaigns begin with Vanguard. Completing or skipping the tutorial awards Shiverveil once. Earn four more chassis through mission, planetary and sector accomplishments. Arcade starts with all six. A destroyed campaign chassis stays unavailable until deliberately recommissioned from Galactic Operations. After the destruction sequence, Select a Reserve lets the player choose a surviving chassis, even when only one remains. An armored drop pod lands the replacement at the previous position with full armour and its standard starting loadout. Deployment does not cost a turn. It preserves battlefield terrain, enemies, round, wind and Orbital Strike charge. Ordinary refits restore operational chassis only. Losing the last chassis ends the run. At terminal Campaign defeat, Return to Mission Control is the sole action. The defeat replaces the Campaign save, so continuing requires a new campaign.

Armour, damaged components and supplies carry between campaign missions. The campaign remembers parked roster condition per visited planet and each chassis retains its own spent supplies. Completing all required objectives on a planet refits surviving chassis once. The corresponding state, reserves, inventory, completed objectives and environment assignments survive manual saves. Campaign autosaves on creation, after resolved results and rewards, and on confirmed exit. A manual Pause save can record a settled battle in the same Campaign slot. Resume Campaign restores the latest valid checkpoint. Arcade keeps its separate manual save. Time-sensitive opportunities are permanently resolved on failure. They grant no success rewards. Other missions retain applicable retries, and damage, inventory and chassis losses carry forward. Older snapshots retain their assigned missions and environment artwork.

Arcade continues indefinitely and stages Fortress Assault every fifth battle. It retains its own difficulty progression and records. The legacy Local Multiplayer runtime supports two to eight same-device players or CPU opponents and keeps its own turn and victory rules. Current Mission Control has no Local Multiplayer entry. DEV mode exposes Fortress Test for direct fortress deployment without saving progress.

A rotating roster grants the player another action after at most two hostile actions in ordinary Campaign and Arcade. An eligible allied or neutral actor can also take a turn. Battlefield round counters advance when the roster cycle settles, so mission timers, convoy movement and logistics can span multiple player turns. Fortress encounters keep their original order.

### Campaign intelligence

Each destination label, its intelligence readout and the mission briefing show estimated threat as LOW, MODERATE, HIGH, SEVERE or EXTREME. Location ratings describe the typical remaining encounter. The intelligence panel shows peak threat separately so an especially dangerous mission stays visible. New campaigns use regional faction presence, doctrines and supply levels to vary formations and support. Accessible sectors remain selectable at every rating. A secured destination stays visible with a completion indicator. Your roster and supplies do not affect the estimate. Labels and their connecting lines stay anchored while focus moves between destinations.

### Campaign objectives

| Operation | Victory | Failure condition |
| --- | --- | --- |
| Standard Assault | Clear required hostile combat units, including any remaining hostile aircraft threat. | The player has no deployable chassis left. |
| Rescue Operation | Clear the opposition and keep the required number of disabled friendly units alive. | Too few disabled units survive. |
| Colony Defense | Clear the attackers and keep the configured number of civilian facilities intact. | Too few protected facilities survive. |
| Convoy Interception | Destroy the required number of transports before they cross the exit. Escorts withdraw when the target is met. The convoy advances along a gentler route after its grace period. The objective display estimates the next escape. | Enough transports escape to make the interception target unreachable. |
| Commander Elimination | Destroy the marked commander. Other hostiles withdraw. | The player has no deployable chassis left. |
| Infrastructure Liberation | Clear the occupying force while the required industrial sites remain intact. | Too few protected sites survive. |
| Hold the Line | Protect the position through the configured number of completed rounds. | Too few protected assets survive before the hold completes. |
| Joint Offensive | Defeat the shared hostile force with active allied support. | The player has no deployable chassis left. Allied losses do not independently fail the standard joint profile. |
| Ambush | Defeat the attacking force, which can deploy on both sides. | The player has no deployable chassis left. |
| Contested Battlefield | Defeat the units hostile to the player under the mission's relationships. | The player has no deployable chassis left. Neutral survival is independent of the standard contested victory condition. |

Reserve loss applies to all operations. In applicable missions, destroying the optional communications relay prevents further air dispatch while a current sortie can continue. [Mission authoring and balance](docs/campaign-mission-objectives.md) lists tunable thresholds and the effect of objective failure on campaign progress.

### Forces and battlefield systems

- Player roster: XR-01 Vanguard, M-06 Ridgehammer, H-09 Gravemast, A-77 Horizon Pike, S-13 Shiverveil and D-88 Dreadmass. Production enemy chassis are Dustneedle, Riftspur, Breachhound, Signalbane, Siegeback, Platecrusher, Flarebank, Executor and Leviathan. Razorvane remains a concept. Vehicle and aircraft identities are listed in the [faction guide](docs/faction-liveries.md).
- Faction ownership controls livery and insignia. Mission relationships determine whom units engage. Green FRIENDLY windows mark allies, steel-blue NEUTRAL windows mark independent units, and hostile windows use their faction colour. Local Militia can be allies, rivals or story-only participants depending on the mission.
- Each player chassis has five weapon slots. Rail Mortar is unlimited, three finite specialist slots start at 2/2, and Signature starts at 1/1. A capacity upgrade adds one current and maximum round to an eligible finite weapon, up to three upgrades. Damaged mounts can disable their weapons. Five weapons also leave terrain hazards that can damage later occupants at the start of their turns.
- Tactical Stores opens from Equipment. Use an item without spending a turn. An item with no useful effect remains unavailable. The starting loadout includes one Energy Shield and one Armor Repair Kit. An active Energy Shield blocks hostile impacts. Combat chassis, fighters, bombers and fixed defences spend one of six stages per successful salvo. Ground vehicles and helicopters spend none. The HUD shows 100%, 83%, 67%, 50%, 33% and 17% before depletion. Armour kits restore 20% of maximum, Systems Recovery Kits repair one failed electronic system, and Orbital Power Cells add 25 charge points.
- Eligible hostile wrecks include combat chassis, grounded vehicles and crashed aircraft. R-7 Scavenger discovers rewards during scans and delivers them on docking. Allied kills can earn player salvage. Final recovery restricts ordinary cargo to ammunition, with separate capacity and equipment bonus rolls. No repair or beacon comes from final-kill salvage. An eligible mid-battle beacon can unlock one ER-81 request for that battle.
- Emergency Resupply is available in boss and fortress battles or through a beacon. At 60% armour or below, authorize one request without spending a turn. The ER-81 travels for one or two rounds, restores 5% of maximum armour on landing, then refits after one full round. Completed refit restores actual supplies within their caps and raises armour to at least 50%. Authorization is committed. Checkpoints preserve rewards already applied.
- Each chassis can authorize one ready Orbital Strike per battle. The full beam threatens every intersecting unit and applicable structure at any altitude. Player and allied units trigger the caution. Cyan means no contact, red means hostile contact, and yellow warns of possible friendly or neutral harm. Authorization consumes the firing turn. Conventional enemy aircraft operate only on atmospheric worlds. Fixed-wing craft approach from the side determined by the target’s position, attack forward, then bank back to their entry edge. The Rotorhook helicopter retains its hover and attack behaviour. Enemy air support replaces enemy orbital attacks.

Read [input and platform instructions](README.md#controls) or the in-game Field Manual for controls. [Architecture](ARCHITECTURE.md), [campaign authoring](docs/campaign-authoring.md), [environment artwork](docs/campaign-environments.md) and [Kristin production](docs/kristin-voice.md) document implementation boundaries. [Roadmap](ROADMAP.md) separates planned work from production behavior.

## Historical design notes

The sections below record tuning and features at their named releases. The current rules above supersede those snapshots.

## v2.9 Phase 1 physics and aiming

The dotted reference extends straight from the same muzzle point and direction used for launching a shot. Its length follows power. It appears only for the active player-controlled unit while aiming. Gravity, wind, terrain, and spread have no effect on the line, which shows the central direction and has no impact marker.

| Tuning | v2.8.4 | v2.9 Phase 1 |
| --- | ---: | ---: |
| Launch speed per point of power (px/tick) | 0.135 | 0.18 |
| Highlands gravity (px/tick²) | 0.19 | 0.23 |
| Maximum wind acceleration in either direction (px/tick²) | 0.055 | 0.018 |
| Minimum wind change between rounds (px/tick²) | 0.008 | 0.003 |

Biome gravity multipliers stay at 1.00 for Highlands, 0.82 for Desert, 1.15 for Ruined city, and 0.50 for Lunar frontier. The gravity HUD uses Highlands as its 1 g reference. The wind display shows the direction and actual horizontal acceleration. Firing still uses the fixed 60 Hz simulation.

The old top speed made the 970 px starting gap difficult to cover on Ruined city, even at full power. Wind accumulated over every tick and could reverse very steep shots on Lunar frontier. Higher launch speed expands the range available to players, while higher reference gravity limits the increase in hang time. Lower wind leaves trajectory choice consequential. At the wind limit on Highlands, a 70° full-power shot lands about 206 px before its calm range into a headwind. A 10° shot shifts about 15 px. Low shots spend less time in the air and need a clear path. Steep shots clear terrain more readily and are more sensitive to wind.

Representative flat-ground Vanguard ranges in pixels from the chassis. Each cell lists maximum headwind, calm, then maximum tailwind for that version. Values measure the first crossing of ground height without arena boundaries or unit collisions.

| Biome | Angle and power | v2.8.4 (px) | v2.9 Phase 1 (px) |
| --- | --- | --- | --- |
| Ruined city | 10° at 100% | 505 / 544 / 582 | 678 / 690 / 702 |
| Ruined city | 45° at 100% | 696 / 941 / 1187 | 1248 / 1342 / 1437 |
| Highlands | 35° at 65% | 396 / 514 / 632 | 648 / 689 / 730 |
| Highlands | 35° at 100% | 817 / 1042 / 1268 | 1379 / 1463 / 1546 |
| Highlands | 70° at 100% | 141 / 676 / 1211 | 757 / 964 / 1170 |
| Desert | 60° at 50% | 122 / 332 / 543 | 375 / 453 / 530 |
| Lunar frontier | 45° at 50% | 228 / 588 / 949 | 681 / 814 / 947 |

A distant target still requires an appropriate angle and power. For example, a full-power 10° shot falls short of a 970 px target on flat Ruined city. On Lunar frontier, high-power shots can leave the arena before descending. Ridges and intervening units can also intercept low shots.

## Campaign and supply

A new campaign generates eight to twelve chapters, selecting biomes with no immediate repeats. Chapter briefings offer a convoy protection or interception choice. The route and choices affect later briefings and deployment. Campaign victories unlock the next chapter until the final battle. Clearing a chapter carries forward the player's ammunition and awards credits based on the prior choice. Losing the player unit ends the campaign battle in defeat.

When a living player-controlled unit drops to 35% armour or lower, the supply delay can count down during active projectile simulation. The aircraft flies across the field. A human projectile interception can restore armour and replenish special ammunition up to each weapon's limit.

## Presentation and saves

Canvas draws the battle, terrain, chassis and weapon art, HUD, previews, and briefing scenes. Web Audio synthesizes effects. Only Save Game writes progress to browser storage. Returning to the menu with unsaved progress requires confirmation.


### Legacy wind tuning in save data

Restoring compatible manual checkpoint data recalculates gravity from the biome. Legacy automatic saves under `ironOrbit2` are ignored. The saved gravity identifies the old tuning, so a legacy wind retains its direction and approximate fraction of the old maximum at the new scale. For example, `-0.055` becomes `-0.018`. The result is rounded to 0.001 px/tick². A v2.9 save written after restoring uses the current scale and resumes without a second conversion.

### Reproduce the physics comparison

With Node installed, run the dependency-free harness from this checkout and pass a separate checkout of approved baseline `6306968221f4a0215d02d7c05899d06617d7e953`.

```sh
node tests/phase1-physics.cjs /path/to/v2.8.4-checkout
```

The harness uses deterministic randomness and the 60 Hz tick functions. The 970 px reach sweep uses four terrain seeds across every biome, chassis, direction, and the two wind limits plus calm. It samples angles of 5°–85° in 2° increments and powers of 30%–100% in two-point increments. At least one damaging shot was available in 432 of 576 v2.8.4 cases and all 576 v2.9 cases. This sweep covers the starting layout and leaves later terrain changes and other layouts to playtesting.

## v2.9.1 pause and firing controls

Press **MENU** or **Escape** to pause a battle. The battle and any pending computer turn hold in place until **Resume Game**. **Save Game** writes the manual checkpoint when the turn is stable. During a shot, the menu explains that it must finish first. **Load Game** asks before replacing an active battle with the checkpoint. Mission Control offers a single **Load Game** action. Leaving with unsaved progress needs confirmation. Canceling keeps the pause menu open.

| Surviving opponent positions | Allowed angle |
| --- | --- |
| Right only | 0°–90° |
| Left only | 90°–180° |
| Both sides | 0°–180° |

A two-sided unit keeps its last facing when the aim reaches exactly 90°. A one-sided unit faces its opponents at 90°. Destroyed opponents stop affecting the range. Spread weapons still launch three pellets from the current weapon's facing, with the central pellet following the dotted reference. An outer pellet that would leave the allowed range clamps to its edge and may overlap another pellet there.


## v2.9.2 chassis damage and loading

| HP remaining | Battle appearance |
| --- | --- |
| 100% | Pristine chassis |
| Above 75% and below 100% | Minor scorch marks, scraped plating, and occasional sparks |
| Above 50% through 75% | More pronounced armor damage and light smoke |
| Above 25% through 50% | Blackened armor, darker smoke, and intermittent flame |
| Above 0% through 25% | Severe damage, heavy smoke, sustained flame, and embers |
| 0% | Destruction burst followed by a burning wreck and no overhead status |

Successful hits flash at the damaged unit and retain the floating damage number. Resupply can move a surviving unit into a lighter wear stage. Destroyed units stay visible as wreckage without blocking shots. Loaded wreckage shows smoke and fire without replaying the burst.

**Load Game** restores the single valid manual checkpoint. Save Game replaces that checkpoint only after the storage write succeeds. A missing or invalid checkpoint disables Load Game. Progress may be saved between shots, and loading over an active battle requires confirmation. Existing v2.9.1 and v2.9.2 manual saves remain compatible. An update preserves the save and waits for the game pages to close.

## v2.9.4 collision and terrain

Shells sweep between their 60 Hz simulation positions. The first terrain, living body, or eligible supply aircraft contact resolves the shot. The collision silhouettes cover each chassis's major plates and legs. Narrow ornaments and some small gaps are approximated. A shell that enters an armor section deals its weapon's listed direct damage. Blast-only victims retain the existing distance falloff. Wrecks remain visual only.

Crater depth and width follow the existing blast settings. Bowls blend into slopes and previous excavation without filling them. High airbursts can deal damage without reaching the ground. Terrain impacts leave brief debris, dust, and surface scorching. Chassis remain anchored to their current ground height. Add `?debugCollision=1` to the game URL to inspect body geometry while testing.

## v2.9.5 Vanguard prototype

The XR-01 Vanguard uses a separate body and rotating weapon in the chassis preview, briefing and battle. It keeps its existing launch geometry, armour and loadout. Collision sections follow the new body's armor and legs. Damage wear still follows HP and decreases after repairs. At zero HP the Vanguard uses the supplied wreck, with its smoke and fire baked into the art.

A successful aircraft interception shows the repair and ammunition awards for up to five seconds of unpaused battle time. The banner clears sooner when the recipient's next turn starts. Loading and deploying begin with no banner. Awarded armour and ammunition remain in effect.

## v2.9.6 theme music

The owner's theme starts after the first permitted tap, click, or key press. It continues across Mission Control, briefings, battles, pause, and results. Music Volume defaults to 20% for players without a saved preference and is available in Mission Control and the pause menu. Both sliders share one preference, which persists independently of manual saves. Set it to 0% to silence the theme while keeping battle sound effects. If Safari interrupts audio, returning to the game or tapping again can resume it.


## v2.9.7 chassis visuals

All six chassis have a distinct body, separately rotating weapon, and collapsed wreck. Fire, smoke, sparks, and embers are animated at attachment points on the body or wreck. Wind moves smoke, and repairs lower the current damage effects. Pausing holds the animations without stopping the music. Existing weapon behavior and hitboxes carry forward.

## v2.9.8 weapon balance

The table lists the v2.9.7 and v2.9.8 values shared by direct damage, blast radius and starting ammunition. All projectiles still start at power × 0.18 pixels per simulation tick. The Rail Mortar retains unlimited ammunition. Spread weapons retain three simulated projectiles and their original damage and craters. The visible split is a short transition from the center carrier at the middle projectile's location to the three sprites at their actual positions.

Splash previously used a multiplier of 1.00 for every weapon. It now multiplies the direct-hit value by the factor in the table, then falls linearly to zero at blast radius + 22 pixels. The terrain multiplier applies to the previous class excavation strength before existing terrain bounds and smoothing. Direct hits always use the listed per-projectile damage. Distances are Canvas pixels.

| Weapon | Direct HP | Blast | Ammo | Splash old → new | Terrain old → new | Tuning rationale |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Rail Mortar | 40 | 48 | ∞ | 1.00 → 1.00 | 1.00 → 1.00 | Unlimited rounds for ranging and sustained fire. Less specialized than limited ammunition. |
| Pulse Rifle | 58 | 38 | 2 | 1.00 → 0.60 | 1.00 → 0.72 | Isolated targets and clean direct hits. Reduced splash and shallow craters. |
| Nova Grenade | 72 | 75 | 2 | 1.00 → 1.12 | 1.00 → 1.12 | Bunched enemies or troops behind low cover. Broad friendly-fire footprint. |
| Ion Lance | 100 | 32 | 1 | 1.00 → 0.40 | 1.00 → 0.65 | A clear hit against a heavily armored target. Narrow footprint and only one round. |
| Hydra Rockets | 25 | 38 | 2 | 1.00 → 1.00 | 1.00 → 1.00 | Cover widely spaced impact points. Spread dilutes damage on one target. |
| Fragmentation Bomb | 70 | 82 | 2 | 1.00 → 1.20 | 1.00 → 0.86 | Grouped targets on the surface. Shallower excavation than demolition ordnance. |
| Inferno Shell | 83 | 90 | 1 | 1.00 → 1.08 | 1.00 → 1.15 | A clustered formation behind light cover. Single round and hazardous splash. |
| Twin Siege Cannons | 32 | 45 | 2 | 1.00 → 1.00 | 1.00 → 1.00 | Distributed medium-range impacts. Each shot can miss independently. |
| Thunder Missile | 90 | 65 | 2 | 1.00 → 0.80 | 1.00 → 1.18 | Heavy direct damage with useful excavation. Reduced indirect damage. |
| Graviton Bomb | 110 | 48 | 1 | 1.00 → 0.64 | 1.00 → 1.30 | Breaking terrain at a chosen point. Modest splash and scarce ammunition. |
| Precision Shell | 78 | 32 | 2 | 1.00 → 0.46 | 1.00 → 0.76 | An exposed target close to friendly units. Poor area coverage. |
| Cluster Barrage | 30 | 42 | 2 | 1.00 → 1.00 | 1.00 → 1.00 | Multiple nearby targets or uncertain range. Limited concentration on one unit. |
| Titan Breaker | 115 | 55 | 1 | 1.00 → 0.72 | 1.00 → 1.13 | A decisive hit against reinforced cover. One round and reduced splash. |
| Phase Bolt | 70 | 42 | 2 | 1.00 → 0.57 | 1.00 → 0.66 | Accurate hits with little terrain disruption. Small indirect-damage footprint. |
| EMP Charge | 64 | 95 | 2 | 1.00 → 1.10 | 1.00 → 0.55 | Close formations when terrain should remain intact. Shallow excavation and modest direct damage. |
| Phantom Missile | 92 | 45 | 1 | 1.00 → 0.66 | 1.00 → 1.03 | Armored targets in confined positions. Small splash footprint and one round. |
| Earthshaker | 85 | 75 | 2 | 1.00 → 1.05 | 1.00 → 1.25 | Space-clearing hits and terrain removal. Large self-damage and friendly-fire area. |
| Seismic Bomb | 95 | 95 | 2 | 1.00 → 0.86 | 1.00 → 1.22 | Removing a broad section of cover. Reduced blast damage away from impact. |
| Apocalypse Cannon | 125 | 50 | 1 | 1.00 → 0.70 | 1.00 → 1.18 | Maximum direct damage against a durable target. One round and weaker indirect damage. |

## v2.9.9 tactical wind calibration

Wind starts with a uniform selection among 37 acceleration steps from −0.018 to +0.018 Canvas pixels per tick squared. Each subsequent shift chooses uniformly among steps at least three increments from the previous acceleration. Calm is eligible when it satisfies that spacing. Each duration is independently uniform over five, six, seven and eight completed rounds. Destroyed units are skipped when turns wrap; burst shots and resupply do not increment the count.

The HUD displays rounded `30 × |step| / 18` simulated km/h. Direction shows the projectile push; calm shows a dash. Limits and acceleration remain the same as in v2.9.8.

| Label | Absolute acceleration steps | Displayed km/h range | Color |
| --- | ---: | ---: | --- |
| Calm | 0 | 0 | Blue-gray |
| Light | 1–4 | 2–7 | Mint |
| Moderate | 5–9 | 8–15 | Yellow |
| Strong | 10–14 | 17–23 | Orange |
| Severe | 15–18 | 25–30 | Red |

The reference reticle shows terrain contact in standardized conditions. It ignores ground units, aircraft and local weather. Spread weapons use the middle trajectory for the reference. AI continues to use actual gravity and wind.

## v2.9.10 extended combat

Standard uses 3× HP. Development uses the v2.9.9.1 baseline. Both keep weapon damage, starting ammunition, resupply eligibility, repair percentages and the same wind schedule.

| Chassis | Development HP | Standard HP |
| --- | ---: | ---: |
| XR-01 Vanguard | 110 | 330 |
| M-06 Marauder | 100 | 300 |
| H-09 Titan | 145 | 435 |
| A-77 Longbow | 95 | 285 |
| S-13 Phantom | 85 | 255 |
| D-88 Behemoth | 155 | 465 |

### Seeded combat comparison

Run `node tests/simulate-combat-profiles.cjs` to reproduce 42 controlled local battles. Each profile has 18 duels and three eight-combatant battles, with all loadouts, difficulty levels and four biomes represented. The existing AI chose angles, power and weapons for every participant. P1 retained human supply eligibility, but the AI did not deliberately aim for supply. The fixtures use broad procedural ground, fast-forward fixed ticks and end at 65 completed rounds if a fight stalls. All 42 ended with a survivor or draw before the cap. The figures measure the fixture population and are not forecasts of human play.

| Metric per battle | Development | Standard |
| --- | ---: | ---: |
| Mean / median final round | 3.29 / 3 | 8.38 / 7 |
| Mean successful attacks | 6.14 | 17.33 |
| Mean total / specialist shots | 7.33 / 2.57 | 20.76 / 6.57 |
| Mean opponent HP damage | 280.86 | 858.71 |
| Mean wind shifts | 0.05 | 0.71 |
| Supply intercepted | 0 / 21 | 0 / 21 |
| Completed | 21 / 21 | 21 / 21 |

| Fixture subset | Development mean rounds | Standard mean rounds |
| --- | ---: | ---: |
| Duels | 2.78 | 6.89 |
| Eight combatants | 6.33 | 17.33 |
| Easy | 4.43 | 13.29 |
| Medium | 3.14 | 6.57 |
| Hard | 2.29 | 5.29 |
| Duel starting slot XR-01 | 3.00 | 7.33 |
| Duel starting slot M-06 | 2.67 | 6.33 |
| Duel starting slot H-09 | 2.33 | 6.33 |
| Duel starting slot A-77 | 2.67 | 5.33 |
| Duel starting slot S-13 | 2.67 | 8.00 |
| Duel starting slot D-88 | 3.33 | 8.00 |

Six standard eight-combatant participants used their entire specialist ammunition stock and could continue with Rail Mortar. Keep current capacities for initial acceptance. A separate deterministic fixture checks the existing 35% eligibility boundary, AI interception protection, capped ammunition grants and a 10% repair against both HP profiles on every chassis.

The desktop browser fixture verified the manual at five viewport sizes and upgraded offline from v2.9.9.1. It decoded all 27 guide images and preserved the manual checkpoint, music, wind and local mode preference. Thirty manual opens averaged 1.94 ms of synchronous work per cycle. The synthetic eight-combatant stress fixture recorded 149 animation-frame intervals at 16.7 ms median and 17.1 ms p95. This measures frame callback intervals, not complete rendered latency. Sustained device performance and memory are physical acceptance work.

### Reference accuracy investigation

Run `node tests/trajectory-comparison.cjs` to reproduce 63,936 reference/live terrain trials. The matrix covers 19 weapon names in 24 chassis/slot combinations, all four gravity settings, all 37 signed wind steps, both facings, three angles and three powers. It samples flat and sloped ground and groups distances by the terrain reference impact. Combat chassis and aircraft are omitted so their interception does not obscure the underlying terrain drift. Spread slot entries compare their middle projectile, which matches the guide’s center launch. The matrix is uniformly sampled and does not model a player's shot choices or per-battle weather frequency.

All 1,728 neutral gravity/zero-wind controls agreed with the live solver to within 0.0000001 Canvas px. Changing live wind or gravity never altered the cached reference. Among actual-weather trials, 48,553 had two terrain impacts, 5,823 had one exit, and 9,560 had two exits. Displacement below is horizontal; a near pair is at most 25 Canvas px apart, a descriptive threshold rather than a hit guarantee.

| Terrain-impact pairs | Count | Median px | 90th percentile px | Within 25 px |
| --- | ---: | ---: | ---: | ---: |
| All | 48,553 | 32.30 | 152.50 | 43.0% |
| Highlands calm | 365 | 0.00 | 0.00 | 100% |
| Highlands light | 2,920 | 3.55 | 18.16 | 93.4% |
| Calm (all environments) | 1,322 | 26.89 | 147.50 | 48.3% |
| Light | 10,523 | 28.82 | 133.46 | 47.2% |
| Moderate | 13,080 | 29.99 | 137.98 | 45.4% |
| Strong | 13,106 | 33.00 | 150.89 | 42.0% |
| Severe | 10,522 | 37.93 | 167.03 | 36.5% |
| Short, under 250 px | 21,312 | 16.85 | 90.26 | 65.5% |
| Medium, 250 to under 500 px | 14,158 | 44.70 | 264.63 | 28.5% |
| Long, 500 px or more | 13,083 | 66.14 | 165.42 | 22.2% |

The guide is exact in Highlands calm because that biome’s gravity matches neutral reference gravity. Light wind builds little lateral drift over shorter shots. There was no evidence of the guide reading live weather.

A candidate reference-only gravity of 0.25 would keep actual shot physics intact and raise Highlands calm median drift from 0 to 20.06 px. It lowers Ruined City calm drift from 32.86 to 12.74 px and changes the overall 25 px share from 43.0% to 42.7%. A 0.26 reference raises Highlands calm to 29.03 px but almost matches Ruined City at 3.81 px. Trial 0.25 first if Highlands accuracy is the main concern. It is a redistribution of precision and offers little global change. No calibration candidate was enabled in this PR.

### v2.9.11 orbital balance

The full guide retains zero reference wind and uses fixed reference gravity of 0.25. Actual gravity, wind, launch speed, and angle/power controls keep their previous tuning. The v2.9.10 comparison estimated 20.06 Canvas px median Highlands calm drift, up from zero, while Ruined City calm becomes more precise (12.74 px instead of 32.86 px). The 5–8 round wind interval is unchanged.

Longbow's former Orbital Strike is now Titan Breaker with the same asset and ammunition slot. The new Orbital Strike is a universal special. A projectile attack grants at most one base award (20% direct, otherwise 10% splash). Each opponent destroyed adds 25% once. Misses, self-damage, extra pellets and orbital damage cannot generate another base award. At 100% one strike is available per chassis each battle.

Select ORBITAL and tap or click a target column. The strike takes the turn, warns before the beam fires, and uses horizontal distance from the beam for damage. The center deals at most 48% of a unit’s maximum HP, capped at 170 Standard or 90 DEV MODE. Damage decreases beyond a 14 px core and ends at 76 px. Nearby friendly units can also be hit. Existing terrain excavation and impact visuals handle the ground strike.

### v2.9.12 component damage

Each surviving unit can suffer one failure at 50%, 25%, and 10% remaining HP in either combat profile. A direct hit prefers the component nearest the impact zone and uses facing for side mounts. Splash uses a deterministic spatial sample without consuming wind or AI randomness. Rail Mortar retains an independent backup mount. A targeting fault hides reference/history overlays and makes AI use a rough range estimate. Power faults cap aim power at 75%. Communications faults suspend earned Orbital Strike charge. Supply drops repair electronics. Weapon mounts and consumed armour bands remain damaged or spent for the battle.

Red dots replay the previous ballistic salvo on each player’s next turn. Each path stores the muzzle, every sixth simulated point rounded to Canvas pixels, and the end point. A contact only has a ring when the swept solver registered a hit. Wind changes and orbital strikes preserve that history.

### v2.10.1 local arenas

Frozen (Borealis) uses 0.82 g, matching Desert for longer flight and greater time for wind drift. Volcanic (Pyra) uses 1.15 g, matching Ruined City for shorter, steeper trajectories at equivalent aim. Alien (Vesper) uses 1.00 g, matching Highlands. All use the existing atmospheric wind scale and 5–8 round interval. Snow, embers and spores are cosmetic. The four legacy biome identifiers, gravity settings and campaign selection remain intact. The added maps do not introduce lava or crystal collision, weather damage, or other balance mechanics.

### v2.11 seeded AI comparison

Run `node tests/compare-combat-ai.cjs /path/to/v2.10.1 baseline` and repeat with `candidate`. Each build runs the same 90 seeded fixtures (84 duels and six eight-combatant battles), across seven environments, six chassis, three difficulty levels and both combat profiles. The measured seat alternates; its opponents keep the baseline policy. The harness uses live projectile, orbital, terrain, damage, resupply and wind rules, without frame delays. Accuracy here means damage to an opponent on an attack, including splash and orbital damage. A direct hit means a projectile contacted an opponent.

| Measured seat | Baseline | v2.11 |
| --- | ---: | ---: |
| Wins / fixtures | 42 / 90 | 57 / 90 |
| Completed | 89 / 90 | 90 / 90 |
| Mean / median rounds | 6.17 / 5 | 4.80 / 4 |
| Attacks that damaged opponents | 319 / 504 | 263 / 385 |
| Attacks with a projectile direct hit | 281 / 504 | 230 / 385 |
| Specialist ammo spent | 115 | 191 |
| Supply interceptions, all participants | 4 | 2 |
| Decision time, median / p95 | 36.02 / 56.67 ms | 7.39 / 23.11 ms |

| Difficulty | v2.11 damaging attacks | Wins, baseline → v2.11 | Mean rounds, baseline → v2.11 |
| --- | ---: | ---: | ---: |
| Easy | 115 / 224 | 17 → 20 / 30 | 8.80 → 7.93 |
| Normal | 79 / 88 | 10 → 19 / 30 | 4.57 → 3.53 |
| Hard | 69 / 73 | 15 → 18 / 30 | 5.13 → 2.93 |

DEV mean duration fell from 3.58 to 2.36 rounds. Standard fell from 8.76 to 7.24. The longest baseline fixture reached the 48-round cap; the candidate completed all fixtures. Actual 970 px reach checks succeeded in all 1,008 seeded terrain fixtures. Four candidate measured seats dealt no damage before the battle ended, which is distinct from geometrically unreachable targets. Supply eligibility and awards are unchanged. The harness uses AI decisions even for the supply-eligible human proxy, so the lower interception count does not establish a human resupply issue.

| Chassis | Fixtures | Wins, baseline → v2.11 |
| --- | ---: | ---: |
| Vanguard | 14 | 7 → 8 |
| Marauder | 16 | 4 → 5 |
| Titan | 12 | 6 → 12 |
| Longbow | 16 | 7 → 9 |
| Phantom | 18 | 7 → 10 |
| Behemoth | 14 | 11 → 13 |

All 19 ballistic weapons were selected. Rail Mortar remained most used (185 of 385 attacks). Inferno Shell was the most used specialist (16), followed by Titan Breaker (15). Hydra Rockets were least used (2) and dealt 55 total damage, a small sample. Titan and Behemoth led the measured chassis fixtures; fixed opponents, seating, and loadout interactions make this a playtest signal rather than proof of dominance. These are desktop Node decision timings, not device frame timings.

#### Balance proposal for separate approval

Test Hydra Rockets at 28 direct HP per rocket instead of 25 if human playtests confirm the low value signal. Hold ammunition and chassis armour for now. Re-run randomized Titan/Behemoth and Marauder matchups before making an armor recommendation. No damage, ammunition or armour proposal is applied in v2.11.

### Fortress Assault

New Campaign and Arcade sieges use six template types. Destroy the command center to win. You can also cut power or shielding, interrupt radar or communications, stop launches at the hangar, or exhaust enemy repair and ammunition supplies. Shield sources provide partial protection to linked structures. Independent defenses still work when a neighbouring installation fails. Defenses act through one fortress seat and can spend that opportunity on a burst, a warning-backed orbital strike or electronic warfare. Surviving aircraft depart on command center destruction. See the [installation and balance guide](docs/modular-fortresses.md).

#### Original Khepri IX encounter and legacy saves

Destroy the command center on Khepri IX before losing your unit. In DEV, the radar has 55 HP, the two turrets, shield and power generator each have 65 HP, artillery has 80 HP, and the command center has 120 HP. Standard doubles structure HP while retaining the existing triple-armour chassis profile. The shield reduces damage by 28% until the shield generator or power generator is destroyed. Losing power reduces defense damage to 64% of normal. Losing radar multiplies aim error by 1.65.

Each turret deals up to 16 HP per hit with a 43 px blast radius. Artillery deals up to 25 HP with a 56 px radius. Only one surviving gun fires per defense turn. Orbital damage falls off horizontally, capped at 44% of each structure's maximum armour and 53 HP in DEV or 118 HP in Standard before shield reduction. The Rail Mortar remains unlimited and chassis weapon statistics are unchanged.

v2.12.0.1 gives the installation a common foundation and exclusive assault backdrop. The shield layer flickers and collapses when the shield generator or power is lost. Foundation wear reflects total remaining structure armour and changes again on command destruction. Decals persist through manual saves. These layers do not create new collision surfaces. The revised chassis size, structure silhouettes and muzzle coordinates can affect hit rates while all combat statistics remain at v2.12 values.

v2.12.0.2 uses a translucent shield sized to cover the entire visible installation. It shares the original shield strength and dependency rules. Localized damage animation follows component condition and uses the current wind. Each new human turn starts on Rail Mortar. Players can switch to any available weapon and retain that selection through pause or a manual checkpoint.

In v2.12.0.3, the command center becomes targetable for damage once the radar, two turrets, shield generator, power generator and artillery collectively lose at least 60% of their starting HP. Command center HP is excluded. The threshold applies in both profiles and the salvo that crosses it never damages the still-locked command center. The objective panel reports progress and exposure. Shield protection continues under its own generator and power dependency.

v2.12.0.4 gives each fortress weapon a visible aiming phase. A single surviving defense gun fires each enemy turn. Its shot leaves from the elevated barrel, with damage and difficulty values unchanged. Destruction alerts state the resulting disability. The command center uses PROTECTED terminology for the existing 60% requirement. Tactical messages remain fully readable for five simulation seconds before their dismissal or movement.

### v2.12.0.10 presentation

The Environmental Scan reports the real wind conditions and shows gravity at deployment. Tactical notices allow four seconds to read the content between transitions. The weapon cards identify depleted ammunition and destroyed mounts, with the same inspection controls for every card. Orbital Strike applies its existing damage and terrain excavation at the moment of visual impact, 1.8 seconds into the four-second sequence.


New Campaign and Arcade runs can choose a starting difficulty floor. Easy follows the existing ramp, Normal starts at Normal before rising to Hard, and Hard uses the existing Hard profile from the start. Legacy runs without a difficulty field keep the previous progression.

## Opening operation and fortress geography

Vanguard learns artillery and salvage while defending a farming colony. The guide advances after accepted gameplay actions. Each wave has a short briefing. Supplies and recovery during training stay within the opening operation. The colony refits the active chassis at completion and offers the same reserve chassis awarded when skipping. The briefing gate uses the existing Kristin program with the same visual fallback. After training, acquisition depends on securing sectors in any order. Each awarded unit joins the visible roster with its own persistent loadout. Initial threat spans six Low, five Moderate, four High, three Severe and two Extreme sectors, with individual encounters allowed to exceed a sector’s typical threat.

Campaign fortress sites now span all seven biomes in new universes. Installation function determines its combat behavior. Terrain materials, gravity, weather and encounter audio inherit from the compatible environment. Existing campaigns keep their earlier universe.


## Training retargeting and battlefield scale

The opening exercise begins with a loaded Rail Mortar. After the first shot, the Stalker jumps to a clear, reachable landing site outside the old firing solution. The player then adjusts elevation or power to bring the predicted shot closer. The first shot cannot end the lesson before the target moves. Destroying it starts automatic Scavenger recovery.

Crowded deployments can use more terrain and sky while the complete battlefield stays visible. Weapons, damage, gravity, wind and movement use the same world units at every layout. Fixed defenses keep their established fortress scale. Once the dedicated fortress weapons are destroyed, the Command Center uses short gun bursts and a limited missile reserve on its existing turns. The Command Center’s armour protection and linked shields remain separate.

### BUILD 0180 reinforcement deployment and weapon mounts

Hold the Line waves announce their approach and walk, drive or drop into unoccupied positions with artillery separation. Unsafe placements defer within the existing defense window. Executor's arm cannon remains its primary weapon. Its torso Rail Mortar can fire after either arm breaks away.

### BUILD 0179 terrain support and guided training

Ground vehicles can bridge narrow craters when their tracks or axles have support on both sides. Repeated impacts can cause living vehicles and wrecks to tilt or settle further into excavated terrain. Settling does not inflict damage or consume a turn. Follow the gold outline during training. It moves to the current control or equipment item and remains visible with the voice muted.

### BUILD 0178 combat and recovery polish

The recovery hangar focuses Apply Salvage while an eligible unit and materials remain. Use the directional controls to choose a unit or select its card directly. Continue takes focus once allocation is complete. Surplus remains in the Campaign account.

The six Iron Orbit combat chassis belong to the player roster. Local and allied forces deploy existing light and medium NPC units where appropriate. Disabled rescue units are light local or allied chassis.

The modular fortress Command Center attacks once per round using its guns or a finite supply of missiles. This attack is independent of its protective armour lock and the fortress shield. The dome spans the entire foundation and protects all installations except its exposed generator. The fortress retains its usual installation action in the same defense turn. Orbital Strike readiness is announced after a salvo only while combat can continue.

Ordinary encounters favor artillery exchanges across roughly 45–75% of the field where terrain and formation size permit. Defenders and facilities can occupy the approach between the player and attackers. Ambushes retain their explicit close flanks, and convoy interception retains its transport route and escape window. Enemy ground units favor a fighting distance suitable to their doctrine, with occasional aggressive advances.
