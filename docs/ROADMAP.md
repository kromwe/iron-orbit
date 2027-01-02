# Remaining development — master roadmap

- **v2.23.2.3 · BUILD 0193 · cache v192** permits immediate deployment during mission briefing narration, including training. Existing mission and chassis eligibility remains enforced. Browser and physical handheld acceptance pending.
- **v2.23.2.2 · BUILD 0192 · cache v191** delivered the compact bottom-panel Jump Jets console with continuous landing selection and shared orbital contacts (PR #223).

BUILD 0152 adds scalable Kristin voice banks and validates larger campaign catalogs. See the [voice production guide](kristin-voice.md).
BUILD 0151 adds the first authored expansion library with 12 playable sector archetypes. Future work includes activating reserve faction designs after review and authoring open-terrain and fortress-specific surface variants.

BUILD 0150 establishes the [data-driven Galactic Interface](galactic-interface.md) for the existing playable sector. Future sectors can add chart data, compatible orbital profiles and mission sequences without authoring new screens.

The campaign balance reference is **v2.23.2 / BUILD 0190**. See the [Iron Orbit Balance Standard](balance-standard.md). The v2.20.8 and v2.20.9 labels describe planning milestones only; they are not separately stamped releases. Future version numbers are planning targets. This sequence supersedes the earlier printed and repository plans where they differ. The historical release record remains in [CHANGELOG.md](../CHANGELOG.md). The original December 14, 2026 printed roadmap and Phase 3 design archive remain historical references. The [root roadmap](../ROADMAP.md) summarizes these milestones.

## Current and remaining milestones

| Phase | Target version | Milestone | Status |
| --- | --- | --- | --- |
| 3 | v2.19.5 | Advanced component damage, one-round electronic warfare and tactical jumps | Merged |
| 3 | v2.19.5.1 | Kristin recordings, six-stage shield, jump exhaust and vehicle wreck effects | Merged |
| 3 | v2.19.6 | Founding factions, rival formations, threat-based AI and freeze correction | Merged |
| 3 | v2.19.6.1 | Chrome soundtrack recovery | Merged |
| 3 | v2.19.6.2 | Combined deployment intelligence, orbital reticle colors and cinematic mech damage | Merged (PR #144) |
| 3 | v2.19.7 | Combat balancing and regression testing | Merged (PR #147) |
| 3 | v2.19.7.1 | Cinematic destruction and terrain contact; fortress aircraft withdrawal | Merged (PR #148) |
| 3 | v2.19.8 | Reusable faction liveries, scalable faction identity and structural collapse | Merged (PR #149) |
| 3 | v2.19.8.1 | Faction windows, painted insignias, fortress banners and shield rules | Merged (PR #150) |
| 3 | v2.19.9 | Vanguard JUMP and player power recovery | Implemented (PR #151) |
| 3 | v2.19.9.1 | Aircraft, voice, Control Hub and battlefield information refinements | Merged (PR #152) |
| 3 | v2.19.10 | Arcade combat balance, faction doctrine and Balance Lab | Merged |
| 3 | v2.19.11 | [Campaign Environment Pack 01](campaign-environments.md) | Merged (PR #155) |
| 4 | v2.20.0 | Galactic Campaign Map and Sector Progression | Merged (PR #156) |
| 4 | v2.20.1 | Cinematic star charts, directional parity and aircraft crashes | Merged (PR #157) |
| 4 | v2.20.2 | Prioritized loading and offline performance | Merged (PR #158) |
| 4 | v2.20.3 | Four-level cinematic galactic interface | Merged (PR #159) |
| 4 | v2.20.4 | Authored sector library and Kristin mission briefings | Merged (PR #160) |
| 4 | v2.20.5 | Scalable voice banks and strategic performance | Merged (PR #161) |
| 4 | v2.20.6 | Eight campaign environments per biome and verified celestial matching | Merged (PR #162) |
| 4 | v2.20.7 | Independent campaign progression and faction relationships | Merged (PR #163) |
| 4 | v2.20.8 (planning label) | Natural campaign maps, unique systems and spatial strategic navigation | Merged (PR #164; unstamped) |
| 4 | v2.20.9 (planning label) | Star system proportions, orbital framing and selection readability | Merged (PR #165; unstamped) |
| 4 | v2.20.10 | Sector Story Library 02: expand launch catalogue to 20 sectors | Merged (PR #166) |
| 4 | v2.21.0 | Planetary campaign progression, consequences and combat refits | Merged ([PR #167](https://github.com/kromwe/iron-orbit/pull/167), BUILD 0156) |
| 4 | v2.21.0.1 | Campaign startup hotfix | Merged ([PR #168](https://github.com/kromwe/iron-orbit/pull/168), BUILD 0157) |
| 4 | v2.21.0.2 | Planetary operations and tactical interface refinement | Merged ([PR #169](https://github.com/kromwe/iron-orbit/pull/169), BUILD 0158) |
| 4 | v2.21.0.3 | Native orbital artwork and Longbow aiming synchronization | Merged (PR #170) |
| 4 | v2.21.0.4 | Campaign completion, permanent roster losses and battlefield readability | Merged (PR #171) |
| 4 | v2.21.0.5 | Ground vehicle projectile hit detection | Merged (PR #172) |
| 4 | v2.21.1 | Faction expansion, military doctrines and varied formations | Merged (PR #173) |
| 4 | v2.21.1.1 | IP review and unit identity cleanup | Merged (PR #174) |
| 4 | v2.21.2 | [Mission objectives and battlefield variety](campaign-mission-objectives.md) | Merged ([PR #175](https://github.com/kromwe/iron-orbit/pull/175)) |
| 4 | v2.21.2.1 | Campaign persistence, navigation and combat polish | Merged |
| 4 | v2.21.2.2 | Convoy interception balance and traversable battlefield routes | Merged ([PR #177](https://github.com/kromwe/iron-orbit/pull/177)) |
| 4 | v2.21.2.3 | Campaign threat assessment and Dustneedle visual correction | Merged ([PR #178](https://github.com/kromwe/iron-orbit/pull/178)) |
| 4 | v2.21.2.4 | Strategic map label stability and threat visibility | Merged ([PR #179](https://github.com/kromwe/iron-orbit/pull/179)) |
| 4 | v2.21.2.5 | Galactic territories and regional difficulty | Merged (PR #180) |
| 4 | v2.21.2.6 | Steam Deck playtesting corrections | Merged |
| 4 | v2.21.2.6.1 | [Standard campaign artwork and allocation](campaign-environments.md) | Merged (PR #183) |
| 4 | v2.21.2.7 | Rotating combat turns | Merged (PR #184) |
| 4 | Parallel artwork | [Campaign environment production and galaxy-wide assignment diversity](campaign-artwork-audit.md) | Planned |
| 4 | v2.21.3 | Campaign freedom, progression and Iron Orbit faction identity | Merged (PR #185) |
| 4 | v2.21.4 | Modular military installations, fortress and boss redesign, durability and environments | Merged (PR #186) |
| 4 | v2.22.0 | Data-driven universe, fortress environment expansion, and Campaign training | Merged |
| 5 | v2.23.0 | Interactive training, performance, accessibility, controller support, fortress polish, post-mission recovery and Campaign ground support | Merged |
| 5a | v2.23.0.1 | Moving-target training, Command Center Last Stand, fortress shield rendering and adaptive battlefield layouts | Merged (PR #189) |
| 5a | v2.23.0.2 | Recovery focus and proportions, Combat Computer terminology, NPC chassis ownership, combat readability and Command Center scheduling | Merged |
| 5b | v2.23.0.3 | Vehicle terrain support and visible guided training controls | Merged |
| 5c | v2.23.0.4 | Hostile reinforcement arrivals and independent Executor weapon mounts | Merged |
| 5d | v2.23.0.5 | Clearer interactive training guidance and three-tier validation | Merged (PR #193) |
| 5e | v2.23.0.6 | Faster CI, stabilization, balance and artwork audits, and advisory force readiness | Merged, PR #196 |
| 5f | v2.23.1 | Tactical mobility, salvage and recommissioning | Merged, BUILD 0183 |
| 5g | v2.23.1.1 | Unit presentation and environment artwork polish | Merged, BUILD 0184 |
| 5h | v2.23.1.2 | Guided controls and full cockpit brightness | Merged, BUILD 0185 |
| 5i | v2.23.1.3 | Chassis reward voice, Orbital Strike training and Command Center salvos | Merged, BUILD 0186 |
| 5j | v2.23.1.4 | Combat HUD and faction identity | Merged through PR #203, BUILD 0187 |
| 5k | v2.23.1.5 | Campaign outcomes and strategic navigation | Merged through PR #204, BUILD 0188 |
| 5l | v2.23.1.6 | Energy shield positioning and Arcade navigation | Merged, BUILD 0189 |
| 5 | v2.23.2 | Final Gameplay and Audio Polish | Cinematic audio, BUILD 0190 |
| 5 | Before achievements | [Campaign balance standard](balance-standard.md) and campaign simulation | Encounter baseline measured, full campaigns planned |
| 5 | v2.23.3 | Lifetime Statistics and Achievements | Proposed |
| 5 | v2.23.4 | Arcade Scoring and Leaderboards | Proposed |
| 5 | v2.23.5 | Platform Services and Save Migration | Proposed |
| 5 | v2.23.6 | Steamworks SDK Integration | Proposed |
| 5 | v2.23.7 | Steam Services | Proposed |
| 5 | v2.23.8 | Steam Platform Polish | Proposed |
| 5 | v2.24.0 | Release Candidate | Proposed |
| 5 | v3.0.0 | Commercial Steam Release | Proposed |

## Scope decisions

- The galaxy must support at least 100 factions, without a hardcoded global cap. Each sector typically contains 2–3 factions; factions may operate across multiple sectors.
- A single battlefield contains at most two hostile factions in addition to the player. A sector with three factions does not imply three hostile factions in every encounter.
- Dedicated anti-aircraft weapons, dedicated air-defense equipment and new anti-air units are out of scope. Existing weapons and Orbital Strike can still engage aircraft.
- Base and fortress stages have no supplemental ground vehicles; fixed defenses and aircraft remain eligible.
- Preserve Campaign autosaves and mid-battle manual checkpoints, the reserve system, approved assets and human-composed audio. Physical-device acceptance and Steam Deck packaging remain separate; package only with explicit authorization.

## Phase 3 — Combat stabilization

- v2.19.5–v2.19.6.1 have shipped: component failures, exactly one-round disruption with recovery announcements, terrain-aware long jumps and one-round hover, shield improvements, reserve deployment, rival-faction combat, threat-based targeting, initial power at 20%, local gravity readout and Chrome soundtrack recovery.
- v2.19.6.2 (PR #144) has merged: combined hostile count/faction briefing, cyan empty/red hostile-only/yellow friendly-risk orbital reticle, grounded Scorpion wreck and cinematic component damage effects. Keep original mech map symbols.
- v2.19.7: balance existing units, weapons, shields, aircraft and rival encounters using repeatable seeds; exercise complete Campaign and Arcade battles, terrain, hazards, orbital coverage, reserves, checkpoints, audio/visual feedback and controller navigation. Address stalls rather than hiding them with a turn-skipping timeout. Run the configured full regression suite and browser validation; record outstanding physical-device checks.

## Phase 3 — Scalable faction identity and liveries (v2.19.8)

The [approved Phase 3 concept archive](design/phase-3/README.md) explicitly anticipates hundreds of factions with shared chassis, interchangeable liveries, optional exclusive units and sparse relationships. Reuse the existing [force registry](../js/force-registry.js), including stable faction IDs, three-color palettes, roster preferences, insignia metadata, doctrine and territory placeholders. The four founding factions are Crimson Dominion, Obsidian Syndicate, Iron Marauders and Helix Coalition.

- Use data-driven faction palettes (primary, secondary, accent), curated armor patterns, unique insignias and accessible secondary identifiers. Color alone is insufficient for identification.
- Complete reusable per-unit armor masks and insignia anchors for production enemy mechs, vehicles and aircraft. Apply colors only to relevant armor panels, preserving mechanical joints, lighting, texture, weathering and silhouette. Keep player chassis artwork unchanged.
- Keep faction identity consistent on detached components, damaged states and wrecks. Preserve world-space debris, terrain contact, hit effects, collisions and salvage.
- Cache recolored sprites and bound resource usage for handheld performance; do not create a full bespoke asset set per faction.
- Implement and visually review all four founding liveries before expanding the catalogue. Validate a synthetic or representative registry of at least 100 faction records; remove assumptions limiting the runtime to four factions without creating 100 production identities prematurely.
- Use sector-aware visual contrast, patterns and insignia so factions likely to share a battlefield remain distinguishable, including with color-vision differences. Persist IDs through checkpoints and maintain deterministic legacy migration without spawning extra combatants.

## Phase 3 — Vanguard tactical hover (v2.19.9)

Give the player-controlled XR-01 Vanguard a unique rechargeable, hover-only jump-jet ability in Campaign and Arcade.

- Add a Vanguard-only **JUMP** control in the penultimate position in the weapon bar (second from the end). Use the shape and dimensions of the existing weapon cards with a yellow, Fire-button-inspired treatment. Flash/pulse when charged and usable; show a readable cooldown state without flashing while unavailable. Respect reduced motion and maintain Steam Deck readability. Other chassis retain their existing weapon bars.
- Activation lifts the Vanguard vertically at its current battlefield position, with no horizontal relocation. It is a tactical action, not a weapon shot: it does not consume the player's attack or end the turn. Preserve the selected weapon and aiming settings; allow firing normally from the elevated position after activation.
- Hover lasts one round, including the intervening enemy actions. Land safely at the same horizontal position before the next player turn; keep collision, aiming origin, hitboxes and shield coverage aligned with the actual airborne position. Use existing cinematic jump exhaust and landing systems where possible. No invulnerability while hovering.
- Proposed recharge rule: start a fresh battle charged; activating on player turn T makes the ability unavailable on turns T+1 and T+2, then ready again on T+3. Measure cooldown in player turns, not wall-clock time or individual enemy actions. Prevent repeated activation in the same turn and persist hover/recharge state through manual checkpoints and reserve deployments without granting extra charges through saving/loading.
- Support existing mouse, touch and controller weapon-bar navigation; activating hover must not accidentally fire a weapon or remove the player's opportunity to fire. Respect existing action locks, destroyed chassis and jump-jet damage/offline behavior.
- Validate activation, firing while airborne, incoming damage, terrain contact, cooldown timing, checkpoint compatibility, non-Vanguard exclusion, responsive layout and controller behavior. Balance the ability in both modes; do not add horizontal jump movement to the player Vanguard or alter enemy jump rules.

## Phase 4 — Galactic campaign (v2.20.0 onward)

PRs #163–165 establish independent sector and system progression, mission-specific relationships, manual strategic checkpoints, cinematic charts, spatial controller navigation, unique named systems and improved orbital framing. PR #166 establishes the launch catalogue of 20 sectors and 115 missions. PRs #167 and #168 establish planetary operations, combat refits and reliable Campaign startup. The following design targets guide the remaining work.

- Distinguish the strategic sector roster from an active encounter. Most sectors have two or three factions; keep battlefield faction limits and local roster constraints. Do not increase enemy counts simply because multiple factions are present.
- Model sectors, systems, planets, faction presence, contested regions and territorial ownership as persistent data. Factions may operate across sectors. Use locally relevant friendly, neutral and hostile roles; preserve eligible friendly-kill salvage.
- The commander freely chooses unfinished sectors, systems, planets and ordinary missions. Bases, fortresses and final assaults require scoped objectives. Each sector is a self-contained story with distinct stakes, a resolution and consequences, without requiring a player-character backstory. Broader narrative can emerge from the linked conflicts.
- Preserve seed stability, original mission IDs, existing campaign saves, Campaign autosaves and mid-battle manual checkpoints and controller accessibility. Do not make unavailable destinations selectable.

### Launch content — 20 sectors

| New sector | Conflict / story | Size | Missions |
| --- | --- | --- | ---: |
| The Silent Frontier | Protect isolated settlements from an incursion | Small | 3 |
| The Hollow Crown | Liberate worlds controlled by a fallen imperial dynasty | Major | 8 |
| Elysian Expanse | Protect agricultural colonies from corporate occupation | Regional | 6 |
| The Shattered Veil | Resolve a destructive faction civil war | Major | 8 |
| Blackstar Dominion | Dismantle a major faction stronghold | Stronghold | 12 |
| The Pale Meridian | Recover frozen research colonies and infrastructure | Regional | 5 |
| The Ashen Covenant | Liberate occupied volcanic industrial worlds | Major | 8 |
| The Iron Citadel | Confront a fortified military coalition | Stronghold | 12 |
| **Total additional** | | | **62** |

The v2.20.10 catalogue has **20 sectors and 115 missions**. Expanding the production roster to 8–12 factions and estimating 30–50 hours of campaign play remain future targets. Do not expand beyond 20 launch sectors at the expense of quality; future content can grow through the same data-driven architecture.

### v2.20.10 — Sector Story Library 02

The [Library 02 integration notes](sector-story-library-02.md) record the implemented campaign, validation and outstanding production work.

- Author the eight additional sector definitions, unique system and planet names, sector geography, biome/environment profiles, factions and mission sequences, outcomes and reward hooks. Establish the full launch catalogue before implementing the deeper progression/reward mechanics.
- Retain the existing 12 sectors and 53 missions; use stable IDs and seeded generation with save compatibility. Validate all sectors and reachable destinations, label layout, and directional navigation at handheld and desktop sizes.
- Audit the 56 existing campaign environments before requesting additional art. Maintain distinctive cinematic compositions and orbital-to-battlefield coherence, support diverse skies, moons and planets, and avoid stationary artwork for moving objects. Reuse approved art where appropriate and load assets on demand.
- Reuse Kristin's existing announcement and briefing banks; record only missing lines or names actually needed, using existing voice tooling. Leave new faction artwork and final gameplay balancing to the dedicated milestones.

### v2.21.0 — Campaign progression, consequences and rewards

BUILD 0156 made liberation visible on the strategic maps and introduced the combined mission briefing and chassis selection screen. Planetary operations track mission consequences and authorize one combat refit on completion. Existing Kristin announcements accompany liberation and refits. Preserve faction alignment, campaign saves, and one-time reward handling. [Merged PR #167](https://github.com/kromwe/iron-orbit/pull/167)

### v2.21.0.1 — Campaign startup hotfix

BUILD 0157 gates title and Mission Control input on release-script readiness and verifies Campaign activation across controller, keyboard, mouse and touch, including offline checkpoint restoration. [Merged PR #168](https://github.com/kromwe/iron-orbit/pull/168)

### v2.21.0.2 — Planetary operations and tactical interface refinement

BUILD 0158 adds low-orbit reconnaissance compositions, groups compatible missions into regional operations, and preserves existing campaign assignments. It shares the holographic lineup between briefing and reserve deployment, improves friendly-fire trajectory guidance, and moves strategic manual saving to Save and Exit in Galactic Operations. Keep the 20-sector, 115-mission scope. The [production art requirements](planetary-reconnaissance-art.md) describe remaining orbital artwork and gaps in operation-size variety. [Merged PR #169](https://github.com/kromwe/iron-orbit/pull/169)

### v2.21.1 — Faction personalities and military doctrines

Curate additional production factions from approved designs; give them distinguishable colors, insignias, roster preferences and tactics. Reuse shared unit art and registry. Favor variable light/medium lances; at most one heavy in ordinary combat encounters, subject to deliberate boss design. Keep electronics-warfare units balanced and support occasional easier engagements without predictable formations.

### v2.21.1.1 — IP review and unit identity cleanup

Separate public unit names from persistent IDs. Preserve artwork, checkpoints and combat. Document preliminary licensing and intellectual property findings in the [IP review](IP-REVIEW.md).

### v2.21.2 — Mission objectives and battlefield variety

Use the [mission authoring guide](campaign-mission-objectives.md) to build varied objectives suited to sector stories (liberation, supply restoration, mining, infrastructure, defense, and other approved types). Maintain readable tactical goals and clear consequences and align the battlefield with the selected planet. Audit original biome soundtrack coverage and reuse music by biome rather than per planet.

v2.21.2.7 implements a rotating hostile allowance of two actions in ordinary Campaign and Arcade battles, with separate actor and battlefield round clocks. Fortress scheduling keeps its existing rules. v2.21.3 adds the Campaign tutorial, progressive chassis acquisition, Iron Orbit faction identity, Salvage & Recommissioning, one-time operations and After Action Reports. v2.21.4 adds 18 installations and six fortress archetypes. The 197 standard environments remain unchanged. Fortress scenery has a separate compatibility allocator, and the 20 existing siege objectives retain their original identities.

### v2.21.3 — Campaign Progression and Faction Identity

Plan an introductory Kristin tutorial with a skip option, Vanguard as the sole initial chassis, a second chassis on completion or skip, and progressive chassis acquisition through campaign rewards. Add sector and planetary rewards. Use the encounter threat estimates introduced in v2.21.2.3 when planning progressive acquisition. Player readiness assessment remains planned.

Validate tutorial completion and skipping, deterministic chassis rewards, resource carryover and older saves. Confirm that players cannot receive a chassis reward twice. Use the resulting acquisition rules when balancing climactic encounters in v2.21.4.

### v2.21.4 — Modular military installations, fortress and boss redesign

Design distinct climactic encounters; not every sector needs a fortress finale. Tune challenge, pacing, destruction effects and victory conditions. Preserve the command center victory rule, immediate aircraft withdrawal, and no supplemental ground vehicles on base stages unless the owner explicitly changes scope.

Use the established weapons and logistics rules and the v2.21.3 acquisition baseline to validate loadouts, encounter pacing, resource use and victory across representative player rosters. Retain the established command center, aircraft withdrawal and base deployment rules in saved and restored encounters.

**Modular installation design.** Build reusable, independently damageable structures with distinct silhouettes, functional behavior, damage states, destruction effects and readable status. Different layouts and combinations must create meaningful tactical choices rather than recolored copies of the same base. Preserve existing fortress scheduling, command-center victory, aircraft withdrawal and base deployment rules. Support structures are tactical opportunities, not mandatory extra victory gates; avoid loadout-specific hard locks. Base missions remain gated by their prerequisites while ordinary campaign destinations remain player-selectable.

| Functional structure | Gameplay identity |
| --- | --- |
| Radar array | Detection and targeting assistance; disabling it reduces that support. |
| Communications relay | Enemy coordination support; disabling it disrupts that support. |
| Power generator | Supplies dependent installation systems; disabling it can weaken those systems. |
| Shield generator | Protects specified components; disabling it exposes them. |
| Repair facility | Restores eligible installation components within bounded limits. |
| Ammunition depot | Supports finite defensive ammunition; destruction removes that support. |
| Electronic warfare station | Applies existing electronic disruption mechanics with clear feedback. |
| Orbital uplink | Enables a distinct installation-level support capability subject to balance. |
| Aircraft hangar | Supports existing fortress aircraft activity within established deployment limits. |
| Fuel storage | Volatile installation component with distinct destruction effects and bounded gameplay impact. |
| Command center | Central victory objective with meaningful durability and clear destruction feedback. |

Defensive structure catalog: heavy artillery, missile launcher, twin-gun turret, armored bunker, plasma cannon, shielded emplacement and buried silo. Give each a distinct appearance, weapon behavior and counterplay using existing weapon and damage systems. Balance durability by role and threat; avoid routine one-hit component destruction and excessive damage sponges.

Installation archetypes: communications station, power complex, airbase, manufacturing installation, orbital control facility and command fortress. Generate curated variations from data-driven templates and seeded layouts; align with mission story, faction, biome and environmental artwork. Use the 19 reserved fortress environment candidates as the starting art pool. Create transparent modular structure art, shared effects, visibly damaged/destroyed states and 2–3 visual variants for frequently reused structures. Start art approval with a radar/communications array prototype; expand the catalog after visual direction is accepted.

Keep Kristin voice lines reusable and event-driven; add only necessary new recordings. Preserve Iron Orbit's HUD style, controller navigation, no-scroll layouts and Steam Deck readability/performance. Document component definitions, dependency effects, layout authoring, asset conventions and balance controls to make future expansion quick.

Acceptance: verify component-specific effects, linked systems, collision/damage and destruction states, deterministic layout and save/resume, valid campaign prerequisites and story alignment, existing victory/aircraft behavior, and representative difficulty/loadout balance across Campaign and Arcade where applicable. Exercise seeded automated scenarios and physical Steam Deck playtesting; retain ordinary battle scheduling and established logistics without unrelated redesigns.

### v2.22.0 — Data-driven universe, fortress expansion and Campaign training

Iron Orbit is a data-driven game engine. New universe content should be created through validated definitions and reusable assets rather than mission-specific programming. Maintain the 20-sector, 115-mission launch scope. Version generation policies that change saved worlds and use the [authoring checks](campaign-authoring.md) for content validation.

BUILD 0175 adds six training waves, five approved fortress environments and 20 distinct authored fortress assignments across seven biomes. New Campaign rosters grow at secured-sector milestones, and six Low sectors provide multiple starting routes. New Campaign generation opts in. Existing campaigns retain their prior generation policy, including sectors they have yet to visit. Arcade uses the expanded compatible rotation on the same fifth-battle cadence.

#### Full campaign validation and Arcade replayability

After the economy and encounter milestones are accepted, exercise all 20 sectors, all 115 missions, objective types and progression branches using seeded scenarios plus human playtesting. Verify campaign completion, faction outcomes, reserve losses, rewards, manual save/resume, and regression coverage. Continue Arcade tuning, varied encounters, scoring and achievements as applicable without requiring campaign testing to block ongoing development. 

## Phase 5 — Completion and Steam release

- v2.23.0: performance, loading, memory, polish, controller help, accessibility, compatibility, checkpoint and offline testing; physical Steam Deck / iPad acceptance.
- **v2.23.0.6** — Target 2–3 minutes for Fast validation while retaining the tiered gate and nightly regression. Check browser updates, offline play, saves, long sessions, handheld controls and readability. Audit campaign pacing, artwork variety and Arcade encounters. Show advisory force readiness alongside mission threat without restricting deployment.
- **v2.23.1** — Extend the existing Vanguard hover control into tactical positioning. Show green legal landing markers, pulsing gold brackets, a dotted arc, a translucent landing preview and Hover at the current position. Cycle with the stick or D-pad, confirm with A and cancel with B. Support pointer and touch selection with confirmation. Reuse the bottom panel and respect reduced motion.
  - Aim for 5–9 choices where terrain permits. Validate clearance, occupancy and stable ground after deformation. Jump preserves firing, hover lasts one round and both share recharge and damage rules. Leave enemy movement unchanged.
  - Vanguard can travel 40% of battlefield width and recharges after two completed combat rounds. Shiverveil can travel 55% and recharges after two rounds. Ridgehammer can travel 25% and recharges after three rounds. Keep other units unchanged pending review.
  - Award one recovery material for an eligible special operation, one for planetary liberation and two for sector liberation. At each planetary refit allocate at most two materials per disabled chassis. Match one material to one reconstruction segment and preserve per-chassis investment across checkpoints.
  - Add guided obstacle training and Combat Computer cues. Reuse existing recordings where possible.
- v2.24.0: release candidate, complete 20-sector playthrough and critical defect closure, final balance review, launch assets and licensing review.
- v3.0.0: Steam launch target, trailer, screenshots and authorized Windows/Steam Deck packaging. Keep the HTML game as the current development source of truth. Packaging requires explicit authorization.

## Historical Phase 2 and Phase 3 baseline (superseded as a schedule)

The original printed roadmap identified these foundations. See the changelog for actual releases; this table is not the remaining work list.

| Phase | Historical version | Scope |
| --- | --- | --- |
| 2 | v2.15.11 / historical | Additional tactical consumables: repair kits, targeting boosters, electronics recovery and orbital energy cells. Exact items subject to approval. Targeting booster subsequently rejected. |
| 2 | v2.15.11.5 / merged | Orbital strike complete announcement finishes before mission victory. Added after printed roadmap. |
| 2 | v2.15.12 / merged | Ballistic calibration: perfect-condition aiming at 1.0G and zero wind; predictable gravity, wind, angle and power. |
| 2 | v2.15.12.1 / merged | Original Highlands biome soundtrack. |
| 2 | v2.15.13 / merged | Randomized deployment: valid terrain and variable formations. Minimum separation from player: 50% battlefield width for one enemy; 30% for multiple enemies. |
| 3 | v2.16 / merged | Founding faction, enemy unit and player identity catalogues. Includes mobility capability definitions. |
| 3 | v2.16.1 | Enemy mech production artwork and integration. |
| 3 | v2.16.2 / merged | Ground combat vehicles in DEV and Arcade. |
| 3 | v2.16.3 / historical | Aircraft support in atmospheric combat, DEV Aircraft Test, and refined ground vehicle scale. |

The original dedicated anti-aircraft milestone is canceled, not deferred. The historical numbering in this section does not override the current roadmap.


### v2.19.7 review

- See the [combat balance and validation report](combat-balance-v2.19.7.md) for the formation tuning, paired simulation results and remaining hardware acceptance.

Dedicated fortress and boss balancing, expanded Arcade replayability and achievements remain future work. Current Arcade runs already record battle and personal-best results.

## Proposed Steam release preparation

The milestones below are planning targets. BUILD 0189 does not include Steam platform development.

- **v2.23.2 — Final Gameplay and Audio Polish.** BUILD 0190 integrates the approved cinematic sound effects and centralized mix. Remaining roadmap work includes a review of campaign difficulty and progression, fortress and boss balance, long-session performance and memory, remaining artwork diversity, commercial licensing and asset provenance.
- **Campaign balance before achievements.** Apply the [Iron Orbit Balance Standard](balance-standard.md) to gameplay reviews. Validate building protection and fortress pressure with paired trials and human playtests. Keep normal assaults as the control and preserve unrestricted sector choice. Next, simulate complete seeded campaigns with roster attrition, ammunition, salvage, refits and recommissioning. Report completion, losses, unlock pacing and failure causes before Steam release.
- **v2.23.3 — Lifetime Statistics and Achievements.** Build a data-driven framework for approximately 35 launch achievements with artwork, descriptions and persistent lifetime combat statistics. Cover Campaign, Arcade, fortress and recovery milestones. Track achievements offline and prepare for Steamworks compatibility.
- **v2.23.4 — Arcade Scoring and Leaderboards.** Define data-driven scores and personal records, with a framework for global and friends leaderboards. Rank survival, high scores, fortress destruction and hostile chassis destruction. Exclude developer and test sessions and review competitive score integrity.
- **v2.23.5 — Platform Services and Save Migration.** Abstract platform services while preserving browser functionality. Move packaged editions to file-based saves with safe migration, Steam Cloud-compatible structure, corruption protection and recovery. Separate device preferences from portable data.
- **v2.23.6 — Steamworks SDK Integration.** Evaluate maintained native bindings. Integrate through Electron’s main process and a secure preload interface. Preserve renderer sandboxing and context isolation. Initialize and shut down Steam on Windows and Linux, with graceful offline and non-Steam operation.
- **v2.23.7 — Steam Services.** Integrate Steam Cloud, Steam Achievements, Steam Statistics and global and friends leaderboards. Reconcile offline changes and validate saves across devices.
- **v2.23.8 — Steam Platform Polish.** Validate Rich Presence, the Steam Overlay, Steam Input, controller glyphs, suspend and resume, and physical Steam Deck behavior. Prepare for Steam Deck Verified and evaluate Remote Play Together for Local multiplayer.
- **v2.24.0 — Release Candidate.** Complete the 20-sector, 115-mission playthrough and full regression validation. Complete final balance and accessibility review, commercial licensing verification, Steam AI content disclosure preparation, Windows and Steam Deck packaging validation, critical defect closure, and store and promotional asset readiness.
- **v3.0.0 — Commercial Steam Release.** Publish the Steam store release and production Windows and Steam Deck-compatible distributions. Deliver the launch trailer and promotional screenshots, and complete final release acceptance.

Post-launch possibilities include Steam Trading Cards, five collectible badge levels and a foil badge, profile backgrounds, emoticons, Steam Workshop support, additional campaign sectors, and additional chassis and battlefield environments.
