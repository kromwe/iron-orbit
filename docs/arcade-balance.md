# Arcade combat balance and Balance Lab

[Combat balance configuration](../js/combat-balance.js) is the starting point for Arcade tuning. Player weapon statistics and the existing artillery profiles remain in their original modules. All balance settings are sampled or applied at battle initialization or at existing attack and recovery boundaries. The normal Arcade run uses the official settings.

## Configuration reference

| Field | Default and scope |
| --- | --- |
| `shared.orbital` | Central damage as a fraction of initial armour for Campaign and Arcade. Scouter 1.00, other vehicles .95, aircraft .95. Existing strike falloff and precise geometry still apply. |
| `shared.equipment` | Independent ticket widths per successful expedition. Shield .05, armour kit .025, systems kit .025 and orbital cell .025. A capped item occupies its original ticket range and awards nothing. |
| `shared.salvageChance` | Base .80, armour bonus .20, cap 1.00. The armour bonus scales with the missing armour fraction. |
| `shared.refitBeacon` | .05 chance per eligible successful wreck scan outside regular Arcade. The existing one-refit limit and the 60% armour threshold still apply. |
| `arcade.damage` | 1.00 global multiplier for enemies on ordinary Arcade battlefields. |
| `arcade.mechs` | Production enemy IDs only. `battle` is the first eligible battle, `seat` is the existing chassis compatibility index, `armour` is a multiplier on existing chassis armour, `attack` is the nominal strongest complete direct attack, and `cooldown` is the minimum round interval indexed by existing weapon slot. See chassis table below. |
| `arcade.weapons` | Empty keyed override map. A key such as `hellfire/1` multiplies that weapon's damage independently after the chassis and global adjustments. |
| `arcade.formation` | One heavy or superheavy across both factions, one EW mech, .52 repeat weight per previous copy of a chassis, 26 weighted candidates plus available weight-class mixes, and .10 probability of exploring a valid alternate mix. |
| `arcade.intensity` | Five relative weights from easy to extreme. Opening 58/33/9/0/0, early 30/42/22/6/0, established 15/25/40/15/5, post-fortress 25/32/30/11/2. The strength percentiles are .07/.27/.52/.75/1. Candidate strength combines weapon output, armour, specialist roles and expected support from each faction. Consecutive extremes are suppressed, and a valid ranged alternative can prevent back-to-back identical formations. |
| `arcade.ai.profiles` | Easy/Medium/Hard weights for battle 1, battle 2, battles 3–5, 6–7, 8–9 and 10+ are 100/0/0, 60/40/0, 0/100/0, 0/68/32, 0/30/70 and 0/15/85. |
| `arcade.ai.error` | Easy 13, Medium 5, Hard 2. Existing aim-error units apply to elevation and firing power. |
| `arcade.ai.windMemory`, `targetMemory` | Discard older aim correction after wind changes by over .025 simulation units or a target moves over 30 battlefield pixels. Gravity, target identity and changed terrain can also invalidate a remembered aim. |
| `arcade.vehicles` | Per-type health and damage multipliers are 1.00. Barrage has an interval of two rounds. Scouter, Rampart and Thunderbolt can attack each round. |
| `arcade.aircraft` | Each type has 1.00 armour and damage multipliers. Arrival frequency, one-active limit, retreat and attack runs retain the shared scheduling code. Doctrines can change which eligible aircraft is dispatched. |
| `arcade.orbital` | Central damage fractions are .65 light, .55 medium, .48 heavy and .35 superheavy. Leviathan keeps its established boss-specific defence and strike balance. |
| `arcade.salvage.lowArmour` | .40 switches the expedition to the emergency reward weights below 40% armour. |
| `arcade.salvage.weights`, `emergencyWeights` | Ammo / repair / combined / armour weights are 45/21/9/25 normally and 22/28/8/42 below 40%. Ineligible recovery rolls use the existing useful-reward fallback. Final-kill armour remains excluded. |
| `arcade.salvage.armour` | Vehicle and aircraft 3–6%, light 8–12%, medium 10–15%, heavy 15–20%, superheavy 20–30%. Calculated from the pilot's maximum armour and applied only after docking. Pending scans keep their predetermined fraction in manual checkpoints. |
| `arcade.refitBeacon` | .10 chance per eligible successful mid-battle scan in regular Arcade. Existing refit delays, eligibility, repairs and animation are unchanged. |
| `campaign`, `multiplayer`, `fortress`, `boss` | Scope declarations. Campaign shares support-target orbital effectiveness. Multiplayer uses legacy orbital damage. Fortress structures and the boss attack rules still use their existing mission or chassis definitions. |
| `doctrines.*.weights`, `roles`, `support` | Light/medium/heavy weights, optional role coefficients and optional support-class coefficients. Omitted roles or support IDs use 1.00. The eight reusable profiles are listed below. |
| `factions` | Crimson Dominion uses assault, Obsidian Syndicate uses electronic, Iron Marauders uses reconnaissance, and Helix Coalition uses conventional. A new registry faction can identify a profile by name or inherit irregular. Existing faction targeting traits and relationships remain authoritative. |

### Chassis defaults

| Chassis | Unlock | Seat | Armour multiplier | Complete attack target | Slot intervals |
| --- | ---: | ---: | ---: | ---: | --- |
| Stalker | 1 | 4 | 1.00 | 28 | 1/1/1/1/1 |
| Jackal | 1 | 3 | 1.00 | 36 | 1/1/1/1/1 |
| Enforcer | 1 | 2 | 1.00 | 45 | 1/1 |
| Spectre | 3 | 6 | 1.00 | 22 | 1 |
| Scorpion | 5 | 7 | 1.00 | 55 | 1 |
| Juggernaut | 4 | 5 | 1.00 | 64 | 1/2 |
| Hellfire | 6 | 1 | 1.00 | 70 | 1/2 |
| Executor | 7 | 8 | 1.00 | 78 | 1 |
| Leviathan | 9 | 9 | 1.00 | 90 reference | Original boss attacks |

### Doctrine defaults

| Doctrine | Light/medium/heavy | Role coefficients | Support coefficients |
| --- | --- | --- | --- |
| Reconnaissance | 2.5/.8/.42 | Reconnaissance 1.7 | Scouter 1.8, Talon 1.4 |
| Conventional | 1.1/1.7/.72 | Frontline assault 1.7 | Rampart 1.5 |
| Assault | .9/1.1/2.05 | Heavy siege 1.5 | Barrage 1.6 |
| Electronic | 1.15/1.65/.72 | Electronic warfare 2.35 | Wraith 1.35 |
| Artillery | .85/1.55/1.38 | Artillery 2 | Thunderbolt 2, Harbinger 1.5 |
| Air | 1.55/1.18/.67 | Skirmisher 1.25 | Talon 1.8, Wraith 1.4, Viper 1.3 |
| Attrition | 1.05/1.48/1.3 | Frontline assault 1.4 | Rampart 1.45, Thunderbolt 1.4 |
| Irregular | 1.8/1.06/.72 | Skirmisher 1.7 | Scouter 1.4, Viper 1.5 |

The [matched validation report](arcade-balance-validation.md) records the baseline, measured change and outstanding playtesting.

## Make a small change

Enable DEV, choose **New Game → Balance Lab**, select the battle, seed, biome and player chassis. Leave Formation blank for a weighted opponent selection. A specific formation uses comma-separated chassis IDs and must match the selected battle's count, unlocks and restrictions. Validate the JSON before deployment. Use **Repeat last test** for the same settings and initial battlefield even after editing a preset. Benchmarks seed combat as well as deployment. Lab replay reproduces deployment while normal combat inputs and random events continue live.

Change one field first. For a weapon choice, set the multiplier for the weapon's stored slot. For excess pressure without excessive per-shot damage, increase a cooldown or reduce the weight of the supporting type. For opening difficulty, adjust only opening AI or intensity. Save a named development preset to compare changes and export the JSON for review. Restore defaults before a fresh control run. Lab runs never update official records or save to the manual checkpoint slot.
