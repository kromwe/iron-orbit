# Campaign mission objectives

BUILD 0164 adds ten operations to ordinary battles in the existing 20 sectors and 115 missions. Existing sector saves carry their resolved mission data. Older snapshots without an operation continue to use their previous objectives. Fortress, Arcade and Local operations do not instantiate this system.

## Authoring

Add an `operation` object to an ordinary stage in the existing campaign story libraries. The generator copies it into the mission snapshot with the existing mission ID and biome. Use `node tools/dev.cjs campaign-content` to check the complete library and verify matching faction relationships, terrain and story context.

| Kind | Resolution and tunables |
| --- | --- |
| `assault` | All required hostile combatants, including active hostile aircraft, must be cleared. |
| `rescue` | Keep the required number of disabled friendly units alive and clear the field. Configure `rescueCount`, `rescueSeats`, `rescueArmour` and `survivors`. Rescue units never take an attack turn or enter reserves. |
| `colony` | Clear the field and protect the required `survivors` from configured `props`. |
| `convoy` | Intercept at least `required` vehicles from `transports`. `travel` is the authored movement value, halved when the battle resolves its rules and `graceRounds` lets artillery deploy before the convoy moves. Loss is immediate when the threshold becomes impossible. Escorts provide cover and retreat when the objective is secured. |
| `commander` | Destroy the marked commander. Remaining hostiles withdraw. |
| `infrastructure` | Clear the field and keep the required `survivors` among configured industrial `props`. |
| `hold` | Protect the configured facility for `rounds` complete rounds. `reinforcements` lists unique round numbers for one light hostile reinforcement each. |
| `joint` | Author an allied participant with existing `assistance` fields. The deployed ally takes normal combat turns against common hostiles. |
| `ambush` | Clear the field. Multiple hostiles can start on opposing sides. |
| `contested` | Use the existing participant stances and hostility rules. Protect neutral forces from accidental fire; their survival is independent of victory unless explicitly required. |

Set `relay: true` on an applicable operation to add an optional communications target. Destroying it prevents further air dispatch while allowing an existing sortie to finish. Optional objectives do not gate mission completion. `targetPriority` adjusts AI interest in protected assets. Mission-specific presets live in `js/campaign-objectives.js`, while enemy roster size, ownership, relationships and mission consequences retain their existing fields. Objective losses return to Planetary Operations, carry damage and inventory, and grant no completion or refit.

The manual checkpoint records generated units and object armour, escape flags, the last convoy movement round, released reinforcement count and any resolved outcome. It can be taken between settled actions. Movement and result animations cannot duplicate progress on reload. The convoy owns its turn until movement ends, then settles once. Pause freezes the movement. Reduced motion applies the same position and outcome in one tick. BUILD 0165 autosaves after mission settlement, reward selection and refits. Failed objectives remain playable and do not award refits. Mid-battle Pause saves still preserve settled combat.

## Approved artwork

The delivered `Iron-Orbit-Campaign-Mission-Art-Pack-01.zip` remains the source master (SHA-256 `7a75c6933ab723dcbb1d403852153622d469082d04e88a1c0ee5320a5e01c24f`). Its three original atlases remain outside the runtime. The shipped `assets/images/mission/` directory uses each documented ID with `_intact.png` and `_wreck.png` suffixes. The alpha-cleaned 410-pixel frames share a scale, canvas and bottom anchor within each pair. Runtime assets load only for operations that use them and are eligible for offline preparation. The intact art defines the segmented collision bounds.

| IDs | Source atlas |
| --- | --- |
| `colony_greenhouse`, `colony_habitat`, `colony_grain_storage` | `colony-facilities.png` |
| `industrial_ore_processor`, `industrial_fuel_refinery`, `industrial_comms_relay` | `industrial-facilities.png` |
| `convoy_cargo_truck`, `convoy_fuel_tanker`, `convoy_mining_truck` | `convoy-vehicles.png` |

Protected facility armour starts at 153–198, convoy armour at 59–70 and rescue armour at 42–64% of chassis maximum. The default convoy advances 33 logical pixels per round after one grace round. Authored overrides remain unmodified in saves and are halved at runtime. New convoy battlefields smooth the seeded terrain along the route to the exit. Existing checkpoints retain their terrain. The central Control Hub estimates the next escape from the lead surviving transport and the rounds of grace remaining. Tune travel, starting positions, armour and route gradient in `campaignConvoyBalance` in `js/campaign-objectives.js`. The default hold lasts four rounds, with light reinforcement opportunities in rounds two and three. These are provisional values for playtesting.

## Kristin

Standard Assault uses the approved site recording. Fortress Assault uses the command-center narrative and protection warning. Specialized operations take their spoken instructions from the saved operation, with a location designation when recorded. Briefings reuse approved audio, and the written briefing shows the full instructions at all times.

The briefing announces the resolved survivor, transport or round requirement. The Control Hub shows live survivors, intercepted transports, defensive rounds remaining and other specialized progress within the existing console footprint. Standard elimination missions do not show a remaining-hostile counter. Crossing into the minimum survivor state or making the objective impossible triggers one alert. The checkpoint records those alerts to avoid replay.

Battlefield windows retain the unit’s faction insignia. Neutrals have a pale blue-gray outline and a NEUTRAL heading, allies have green FRIENDLY windows, and the player keeps the gold indicator. Ballistic and Orbital Strike warnings include neutral contacts within predicted damage.

## Playtesting

Verify early rescue trajectories, convoy time remaining on steep terrain, mine/refinery splash warnings, mixed-faction fire and salvage, and holdout pacing before commercial balance sign-off. Save during an active objective after a completed action, restore it, and compare armour, escapes and reinforcement counts. Recheck small text and aiming clearance on physical Steam Deck and iPad hardware.

## Resolution and opportunity policy

Convoy interception, rescue, colony defense, infrastructure protection and defensive hold are one-time operations. They remain resolved on success or failure. Failure records an opportunity lost, removes only that opportunity from the eligible destinations and grants no recovery materials, success credit or chassis award. Mandatory assaults and fortress objectives require success. A world with only failed opportunities closes its available operations without a planetary refit. The optional opportunities must not be authored as permanent prerequisites for unrelated story branches.

New colony and industrial encounters use dedicated shared structure art. Holdout and optional relay sabotage reuse the existing modular Communications Relay. Footprint-aware placement keeps installations and combat units separated. Existing mission IDs, required survivor counts, armour and victory conditions remain authoritative. Older tactical checkpoints retain their active scene artwork. Scenario authors can add passive friendly, hostile and neutral installations with optional terrain foundations.
