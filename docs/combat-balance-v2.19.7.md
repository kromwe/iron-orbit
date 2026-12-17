# v2.19.7 combat and environmental validation

Matched isolated Chromium runs compared main `673c8064` and candidate `c9c590e5` with the same gameplay harness. See the [paired CI run](https://github.com/kromwe/iron-orbit/actions/runs/50145413171). It ran 35 fixtures per revision, covering Campaign levels 1–12, Arcade battles 1–15, two consecutive Campaign runs, and six consecutive Arcade runs through the first fortress or defeat. Arcade is endless, so 1–15 covers the first three cycles and the final unlock tier. The test drives real projectiles, AI scheduling, aircraft, movement, reserves, salvage, refits and results through the normal combat loop. It seeds formation/weather and all four separate Scavenger random streams. The learning policy uses coarser aiming, greater input error and more conservative ammunition use. The practiced policy uses finer aiming, equipment and authorized resupply when available. Both policies use an artillery search fixture for fortress attacks.

## Findings and decisions

- Main's first three Arcade battles were won by all six consecutive policies, yet half exhausted the reserve roster at battle four. Fresh-deployment wins alone masked that attrition. On the candidate, all six reached and won their first fortress. Both Campaign runs progressed farther, but neither completed the entire campaign. Human opening, midpoint and fortress target rates remain unvalidated.
- Armour resets on a normal next deployment under existing rules. Ammo, equipment and reserve losses carry forward. The campaign and Arcade pressure change therefore gives the player more opportunities to preserve reserves and stock rather than increasing recovery payouts or adding armour or damage bonuses. Scavenger success, caps, reward branches, resupply and equipment rules remain unchanged.
- Standard fire retains unlimited ammunition. High-impact and area weapons offer more output in exchange for finite rounds and terrain or friendly-fire considerations. Per-projectile figures cannot compare split shots, penetration, flak and directional hazards in isolation. The results support a formation adjustment. They do not isolate a specific weapon or recovery amount for numerical changes.
- Hostile-target eligibility, pending-aircraft victory rules, shield durability, mobility and checkpoint rules were exercised without observed stalls or exceptions in the paired runs. The earlier exploratory run capped one long fortress fixture while it was still progressing. The matched harness scores real fortress impact location and damage rather than an orbital-radius proxy, and completed that fixture without changing runtime turn rules.
- Temporary warfare expires at the next affected activation after one affected turn. Repaired and permanently failed systems retain their existing independent checks. No new balance modifiers apply at load time.

## Numerical adjustments

| Control | Main | Candidate | Reason |
|---|---|---|---|
| Normal mech seats | 1 at battle 1, then 2 at 2–3, 3 at 4–5, 4 at 6+ | 1 at 1–2, 2 at 3–5, 3 at 6–9, 4 at 10+ | Delay steep increases in simultaneous hostile actions |
| Campaign strike choice | Potential extra seat at any stage, capped at 4 | Extra seat from battle 3, still capped at 4 | Preserve the later route risk while making the opening forgiving |
| Supplemental vehicles | 1–2 at 1–2, 1–3 at 3–5, 2–3 at 6–7, 2–4 at 8+ | 1 at 1–2, maximum 2 at 3–5 or when mech cost is at least 4.5, otherwise maximum 3 | Trim auxiliary pressure in dense or high-strength formations. Existing lower bounds and vehicle unlocks remain |
| Mech selection budget | None | 2 at 1–2, mech count +1.15 at 3–5, +1.95 at 6–9, +2.55 in Arcade at 10+, uncapped Campaign at 10+ | Cap combinations of armour, special mounts and electronic pressure while retaining random faction preferences |
| Mech threat points | None | Stalker 1, Jackal 1.1, Spectre 1.25, Enforcer 1.35, Scorpion 1.5, Hellfire 1.6, Juggernaut 1.7, Executor 1.9, Leviathan 2.2 | Provisional selection weights only. Reserve a point for each remaining seat and retain mandatory boss seats |
| Weapon damage, radius, ammo, unit armour, salvage, resupply, shield, gravity, wind | Existing values | Same | The paired comparison changes opponent composition without widening scope |

## Matched measurements

Totals include both the individual scenarios and the progression runs. The candidate played more total battles because the run policies survived farther. Damage events can occur several times during one salvo. The impact counts below are an accuracy proxy, not a per-projectile hit percentage. Aircraft and orbital launches are outside the normal weapon-fire counter.

| Measurement | Main | Candidate |
|---|---:|---:|
| Resolved battles | 63 | 70 |
| Victories | 55 | 67 |
| Mean combat rounds per battle | 15.0 | 14.9 |
| Mean simulation seconds per battle, including presentation | 150.1 | 120.9 |
| Mean active armour at victory | 223.6 | 255.7 |
| Reserve drops | 93 | 73 |
| Player weapon attacks | 937 | 1017 |
| Enemy weapon attacks | 1825 | 1328 |
| Player damaging impact events | 851 | 873 |
| Enemy damaging impact events | 2522 | 1630 |
| Largest measured enemy weapon attacks between player attacks | 8 | 10 |
| Projectile damage to player | 43,339.56 | 31,984.70 |
| Expeditions docked | 223 | 217 |
| Scavenger armour | 133 | 30 |
| Scavenger ammo | 151 | 164 |
| Resupply requests | 9 | 8 |
| Refits completed | 9 | 8 |
| Refit armour, excluding landing bonus | 494 | 252 |
| Refit ammo | 14 | 11 |
| Automated equipment activations | 114 | 79 |
| Interference applications | 28 | 29 |
| New permanent system failures | 609 | 501 |

The two Campaign policies finished their runs at levels 5 and 4 on main and 7 and 6 on the candidate. The isolated Campaign level-12 and isolated Arcade tier fixtures also ran independently of progression outcomes.

## Environmental physics

The same launch and swept-contact code was exercised for both player and AI. All seven environments have the advertised gravity multiplier. Atmospheric wind acts on the horizontal velocity in the indicated direction, stays fixed during shots, and changes every 5–8 completed rounds. The Lunar Frontier ignores atmospheric wind. Aircraft retain an intentional weapon-specific vertical acceleration multiplier. The dotted reference guide remains at 1.00 g and zero wind.

| Example | Main | Candidate |
|---|---|---|
| Highlands, 38°, 55%, calm | x=633.05, 63 ticks | Same |
| 38°, 55%, calm, 0.50 / 0.82 / 1.15 g | x=1052.56 / 725.79 / 577.60 | Same |
| 38°, 55%, 1.00 g, max headwind / max tailwind | x=597.44 / 668.65 | Same |
| 30, 60 and 120 FPS | Identical fixed-step impact in configured test | Identical |

Values are world-space pixels using the same reference launch. Environmental matrix testing also covered vacuum, maximum wind and the projectile expiry boundary. Full trajectory, collision, firing limits and wind behavior assertions are in `tests/ballistic-calibration.cjs` and `tests/tactical-aiming-wind.cjs`.

## Arsenal inventory

The policies fired Rail Mortar 567 times on the candidate. Ion Lance, Inferno Shell and Nova Grenade each appeared 38 times. The enemy fired its standard mortar 616 times, Precision Shell 294 times, EMP Charge 140 times and Missile Swarm 100 times. Usage reflects the policy's aim search, limited capacity and encounter mix. It is not a controlled head-to-head weapon test.

Cells list direct damage per projectile, nominal radius, and starting capacity. Multiply indicates nominal salvo projectile count before weapon-specific behavior or restrictions. Vehicle rocket salvos apply their existing overall attack budget across 12 rockets. Boss, stage and DEV rules may change the active formation or firing pattern.

| Chassis | Standard armour | Weapon damage/radius/ammo |
|---|---:|---|
| XR-01 Vanguard | 330 | Rail Mortar 40/48/∞, Pulse Rifle 58/38/2, Nova Grenade 72/75/2, Ion Lance 100/32/1, Burrowing Torpedo 68/46/2 |
| M-06 Marauder | 300 | Rail Mortar 40/48/∞, Hydra Rockets 25×3/38/2, Fragmentation Bomb 70/82/2, Inferno Shell 83/90/2, Missile Swarm 13×6/24/1 |
| H-09 Titan | 435 | Rail Mortar 40/48/∞, Twin Siege Cannons 32×3/45/2, Thunder Missile 90/65/2, Graviton Bomb 110/48/1, Bunker Buster 105/52/2 |
| A-77 Longbow | 285 | Rail Mortar 40/48/∞, Precision Shell 78/32/2, Cluster Barrage 30×3/42/2, Titan Breaker 115/55/1, Airburst Flak 54/72/2 |
| S-13 Phantom | 255 | Rail Mortar 40/48/∞, Phase Bolt 70/42/2, EMP Charge 64/95/2, Phantom Missile 92/45/1, Arc Disruptor 48/58/2 |
| D-88 Behemoth | 465 | Rail Mortar 40/48/∞, Earthshaker 85/75/2, Seismic Bomb 95/95/2, Apocalypse Cannon 125/50/1, Gravity Implosion 58/68/2 |
| stalker | 255 | Rail Mortar 40/48/∞, Phase Bolt 70/42/2, EMP Charge 64/95/2, Phantom Missile 92/45/1, Arc Disruptor 48/58/2 |
| jackal | 285 | Rail Mortar 40/48/∞, Precision Shell 78/32/2, Cluster Barrage 30×3/42/2, Titan Breaker 115/55/1, Airburst Flak 54/72/2 |
| enforcer | 330 | Rail Mortar 40/48/∞, Precision Shell 78/32/2 |
| juggernaut | 465 | Rail Mortar 40/48/∞, Twin Siege Cannons 32×3/45/2 |
| hellfire | 435 | Rail Mortar 40/48/∞, Missile Swarm 13×6/24/1 |
| spectre | 330 | EMP Charge 64/95/2 |
| scorpion | 435 | Precision Shell 78/32/2 |
| executor | 502 | Precision Shell 78/32/2 |
| leviathan | 581 | Precision Shell 90/32/2, Missile Swarm 11×6/24/1, Pulse Rifle 42/38/2 |

Vehicle base attack budget as a fraction of the medium reference is 8% Scouter, 15% Rampart, 20% Barrage, and 25% Thunderbolt. Base aircraft attack values are Talon 6, Wraith 9, Harbinger 12, and Viper 8. Fortress defense turrets have base damage 16 and radius 43. Heavy artillery has base damage 25 and radius 56. These defenses retain their existing component-dependent modifiers.

## Individual seed results

Notation is battle number, F for fortress, W/L, combat rounds, and ending active armour.

| Seed | Mode | Policy | Main | Candidate |
|---|---|---|---|---|
| 138100 | campaign | learning | 1W/8/151 | 1W/5/206 |
| 138101 | campaign | practiced | 2W/11/292 | 2W/5/459 |
| 138102 | campaign | learning | 3W/13/165 | 3W/15/88 |
| 138103 | campaign | practiced | 4W/17/32 | 4W/12/330 |
| 138104 | campaign | learning | 5W/24/329 | 5W/16/160 |
| 138105 | campaign | practiced | 6W/19/185 | 6W/19/325 |
| 138106 | campaign | learning | 7L/12/0 | 7W/15/385 |
| 138107 | campaign | practiced | 8W/25/152 | 8W/14/172 |
| 138108 | campaign | learning | 9L/12/0 | 9W/25/345 |
| 138109 | campaign | practiced | 10FW/28/3 | 10FW/28/3 |
| 138110 | campaign | learning | 11W/12/234 | 11W/29/81 |
| 138111 | campaign | practiced | 12W/10/299 | 12W/17/210 |
| 138200 | arcade | practiced | 1W/5/408 | 1W/5/428 |
| 138201 | arcade | learning | 2W/12/76 | 2W/8/35 |
| 138202 | arcade | practiced | 3W/9/224 | 3W/17/202 |
| 138203 | arcade | learning | 4W/20/241 | 4W/9/375 |
| 138204 | arcade | practiced | 5FW/27/179 | 5FW/27/179 |
| 138205 | arcade | learning | 6W/19/298 | 6W/26/134 |
| 138206 | arcade | practiced | 7W/24/405 | 7W/27/195 |
| 138207 | arcade | learning | 8L/17/0 | 8L/21/0 |
| 138208 | arcade | practiced | 9W/25/444 | 9W/18/368 |
| 138209 | arcade | learning | 10FW/21/162 | 10FW/19/129 |
| 138210 | arcade | practiced | 11W/25/396 | 11W/15/309 |
| 138211 | arcade | learning | 12W/19/77 | 12W/15/255 |
| 138212 | arcade | practiced | 13W/20/253 | 13W/19/134 |
| 138213 | arcade | learning | 14W/15/21 | 14W/31/43 |
| 138214 | arcade | practiced | 15FW/21/83 | 15FW/22/51 |
| 138300 | arcade run | learning | 1W/12/299, 2W/15/245, 3W/17/311, 4L/3/0 | 1W/12/299, 2W/11/355, 3W/18/264, 4W/19/205, 5FW/21/457 |
| 138301 | arcade run | practiced | 1W/6/271, 2W/8/246, 3W/16/265, 4W/13/122, 5FW/19/308 | 1W/5/241, 2W/6/148, 3W/13/151, 4W/10/395, 5FW/25/336 |
| 138302 | arcade run | learning | 1W/10/102, 2W/26/67, 3W/25/4, 4L/10/0 | 1W/5/245, 2W/14/80, 3W/16/213, 4W/10/291, 5FW/19/367 |
| 138303 | arcade run | practiced | 1W/7/218, 2W/10/263, 3W/17/251, 4W/22/95, 5FW/20/79 | 1W/7/218, 2W/7/71, 3W/17/300, 4W/10/412, 5FW/27/293 |
| 138304 | arcade run | learning | 1W/8/330, 2W/15/395, 3W/16/434, 4L/3/0 | 1W/8/330, 2W/8/314, 3W/16/429, 4W/19/285, 5FW/24/31 |
| 138305 | arcade run | practiced | 1W/6/425, 2W/13/195, 3W/15/293, 4W/15/207, 5FW/30/77 | 1W/6/436, 2W/19/330, 3W/7/329, 4W/9/96, 5FW/20/237 |
| 138411 | campaign run | practiced | 1W/5/285, 2W/10/284, 3W/17/129, 4W/20/364, 5L/8/0 | 1W/4/285, 2W/16/330, 3W/14/222, 4W/18/435, 5W/14/219, 6W/19/462, 7L/3/0 |
| 138412 | campaign run | learning | 1W/6/149, 2W/10/59, 3W/15/419, 4L/10/0 | 1W/5/330, 2W/5/214, 3W/13/201, 4W/18/220, 5W/23/455, 6L/7/0 |

## Automated platform coverage

[Release confirmation](https://github.com/kromwe/iron-orbit/actions/runs/50145960879) includes the configured standalone regression suite, release digests, WebKit music output, Chromium rendering across all 15 chassis, and simulated controller reserve navigation at handheld and tablet viewport sizes. The matched candidate job also verified actual Google Chrome music output, offline cache playback, ducking/restoration, and Kristin deployment reports. This validation does not establish native Safari behavior or device frame rates. The optional Phase 1 comparison against a historical v2.8.4 checkout was skipped because the checkout was unavailable.

## Remaining physical validation

Play several early Campaign battles with the lightest chassis, sample both Arcade policies manually through the first fortress, and test later mixed and rival formations with limited equipment and one remaining reserve. Measure frame pacing during maximum-size battles on Steam Deck and iPad with music, speech, wrecks and atmospheric effects active. Browser audio and layout checks are engine automation, not native Safari or device acceptance.
