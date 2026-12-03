# Game design

This document describes the implemented v2.9.2 game. Planned mechanics are in [Roadmap](ROADMAP.md).

## Battles and controls

Choose a chassis, aim with the angle and power controls, select a weapon, and fire. On desktop, the arrow keys adjust aim and power and Space fires when focus is outside a form control. Local multiplayer supports two to eight combatants on the same device, with per-opponent chassis selection and optional AI. Its battlefields are Highlands, Desert, Ruined city, and Lunar frontier.

The six chassis are Vanguard, Marauder, Titan, Longbow, Phantom, and Behemoth. They have distinct maximum health, art, muzzle geometry, and loadouts. Each has Rail Mortar and three chassis-specific weapons. The three specials use limited ammunition. Weapon data governs blast radius, damage, and shot category, including three spread shots for the multi-projectile category.

World gravity and wind affect projectile flight. Hits apply distance-based blast damage, can affect nearby units including the shooter, and can carve terrain. Turns advance among surviving units after projectiles resolve, with wind changing when play wraps into the next combat round. A local battle ends when at most one unit remains. AI searches candidate shots and applies difficulty-dependent aiming error and weapon choice.

## v2.9 Phase 1 physics and aiming

The dotted reference extends straight from the same muzzle point and direction used for launching a shot. Its length follows power. It appears only for the active human mech while aiming. Gravity, wind, terrain, and spread have no effect on the line, which shows the central direction and has no impact marker.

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

When a living human-controlled mech drops to 35% health or lower, the supply delay can count down during active projectile simulation. The aircraft flies across the field. A human projectile interception can restore health and replenish special ammunition up to each weapon's limit.

## Presentation and saves

Canvas draws the battle, terrain, mech and weapon art, HUD, previews, and briefing scenes. Web Audio synthesizes effects. The game saves deployment and completed turns to the browser's local storage. Returning to the menu during a shot can discard the shot and resume from the last saved turn.


### Resuming a v2.8.4 battle

The save still uses `ironOrbit2` and the same fields. On restore, gravity is recalculated from the biome. The saved gravity identifies the old tuning, so a legacy wind retains its direction and approximate fraction of the old maximum at the new scale. For example, `-0.055` becomes `-0.018`. The result is rounded to 0.001 px/tick². A v2.9 save written after restoring uses the current scale and resumes without a second conversion.

### Reproduce the physics comparison

With Node installed, run the dependency-free harness from this checkout and pass a separate checkout of approved baseline `6306968221f4a0215d02d7c05899d06617d7e953`.

```sh
node tests/phase1-physics.cjs /path/to/v2.8.4-checkout
```

The harness uses deterministic randomness and the 60 Hz tick functions. The 970 px reach sweep uses four terrain seeds across every biome, chassis, direction, and the two wind limits plus calm. It samples angles of 5°–85° in 2° increments and powers of 30%–100% in two-point increments. At least one damaging shot was available in 432 of 576 v2.8.4 cases and all 576 v2.9 cases. This sweep covers the starting layout and leaves later terrain changes and other layouts to playtesting.

## v2.9.1 pause and firing controls

Press **MENU** or **Escape** to pause a battle. The battle and any pending computer turn hold in place until **Resume Game**. **Save Game** writes the manual checkpoint when the turn is stable. During a shot, the menu explains that it must finish first. **Load Game** asks before replacing an active battle with the checkpoint. Mission Control offers a single **Load Game** action. A stable exit attempts an autosave. Leaving during a shot, or after a failed autosave, needs confirmation.

| Surviving opponent positions | Allowed angle |
| --- | --- |
| Right only | 0°–90° |
| Left only | 90°–180° |
| Both sides | 0°–180° |

A two-sided mech keeps its last facing when the aim reaches exactly 90°. A one-sided mech faces its opponents at 90°. Destroyed opponents stop affecting the range. Spread weapons still launch three pellets from the current weapon's facing, with the central pellet following the dotted reference. An outer pellet that would leave the allowed range clamps to its edge and may overlap another pellet there.


## v2.9.2 mech damage and loading

| HP remaining | Battle appearance |
| --- | --- |
| 100% | Pristine chassis |
| Above 75% and below 100% | Minor scorch marks and scraped plating |
| Above 50% through 75% | More pronounced armor damage and occasional sparks |
| Above 25% through 50% | Blackened armor, sparks, and light smoke |
| Above 0% through 25% | Severe damage, heavy smoke, and electrical sparks |
| 0% | Destruction burst followed by a burning wreck and no overhead status |

Successful hits flash at the damaged mech and retain the floating damage number. Resupply can move a surviving mech into a lighter wear stage. Destroyed mechs stay visible as wreckage without blocking shots. Loaded wreckage shows smoke and fire without replaying the burst.

**Load Game** chooses the newest valid successful save from the automatic and manual slots. Writes include an ordering timestamp, increasing it when two saves share a millisecond or the clock moves backwards. A valid timestamped save takes precedence over a legacy save. If both valid slots lack timestamps or tie, the manual checkpoint takes precedence. An invalid latest slot can fall back to the other valid slot. Loading over an active battle requires confirmation.
