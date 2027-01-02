# Roadmap

- **v2.23.2.3 · BUILD 0193 · cache v192** permits immediate deployment during mission briefing narration, including training. Existing mission and chassis eligibility remains enforced. Browser and physical handheld acceptance pending.
- **v2.23.2.2 · BUILD 0192 · cache v191** delivered the compact bottom-panel Jump Jets console with continuous landing selection and shared orbital contacts (PR #223).

BUILD 0152 adds on-demand voice banks, incremental source production and a synthetic large-galaxy validation fixture. See the [Kristin authoring workflow](docs/kristin-voice.md).
BUILD 0151 adds the first authored expansion library with 12 playable sector archetypes. Future work includes activating reserve faction designs after review and authoring open-terrain and fortress-specific surface variants.

BUILD 0150 establishes the [data-driven Galactic Interface](docs/galactic-interface.md) for the existing playable sector. Future sectors can add chart data, compatible orbital profiles and mission sequences without authoring new screens.

The campaign balance reference is **v2.23.2 / BUILD 0190**. See the [Iron Orbit Balance Standard](docs/balance-standard.md). The v2.20.8 and v2.20.9 labels describe planning milestones only; they are not separately stamped releases. Future version numbers are planning targets. This sequence supersedes the earlier printed and repository plans where they differ. The historical release record remains in [CHANGELOG.md](CHANGELOG.md).

The [master development roadmap](docs/ROADMAP.md) is the authoritative source for scope and acceptance criteria.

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
| 3 | v2.19.11 | [Campaign Environment Pack 01](docs/campaign-environments.md) | Merged (PR #155) |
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
| 4 | v2.21.2 | [Mission objectives and battlefield variety](docs/campaign-mission-objectives.md) | Merged ([PR #175](https://github.com/kromwe/iron-orbit/pull/175)) |
| 4 | v2.21.2.1 | Campaign persistence, navigation and combat polish | Merged |
| 4 | v2.21.2.2 | Convoy interception balance and traversable battlefield routes | Merged ([PR #177](https://github.com/kromwe/iron-orbit/pull/177)) |
| 4 | v2.21.2.3 | Campaign threat assessment and Dustneedle visual correction | Merged ([PR #178](https://github.com/kromwe/iron-orbit/pull/178)) |
| 4 | v2.21.2.4 | Strategic map label stability and threat visibility | Merged ([PR #179](https://github.com/kromwe/iron-orbit/pull/179)) |
| 4 | v2.21.2.5 | Galactic territories and regional difficulty | Merged (PR #180) |
| 4 | v2.21.2.6 | Steam Deck playtesting corrections | Merged |
| 4 | v2.21.2.6.1 | [Standard campaign artwork and allocation](docs/campaign-environments.md) | Merged (PR #183) |
| 4 | v2.21.2.7 | Rotating combat turns | Merged (PR #184) |
| 4 | Parallel artwork | [Campaign environment production and galaxy-wide assignment diversity](docs/campaign-artwork-audit.md) | Planned |
| 4 | v2.21.3 | Campaign freedom, progression and Iron Orbit faction identity | Merged (PR #185) |
| 4 | v2.21.4 | Modular military installations, fortress and boss redesign, durability and environments | Merged (PR #186) |
| 4 | v2.22.0 | Data-driven universe, fortress expansion, Campaign training and unit acquisition | Merged |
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
| 5 | Before achievements | [Campaign balance standard](docs/balance-standard.md) and campaign simulation | Encounter baseline measured, full campaigns planned |
| 5 | v2.23.3 | Lifetime Statistics and Achievements | Proposed |
| 5 | v2.23.4 | Arcade Scoring and Leaderboards | Proposed |
| 5 | v2.23.5 | Platform Services and Save Migration | Proposed |
| 5 | v2.23.6 | Steamworks SDK Integration | Proposed |
| 5 | v2.23.7 | Steam Services | Proposed |
| 5 | v2.23.8 | Steam Platform Polish | Proposed |
| 5 | v2.24.0 | Release Candidate | Proposed |
| 5 | v3.0.0 | Commercial Steam Release | Proposed |

v2.21.3 uses the new threat estimates to support the Campaign Progression and Faction Identity. Modular military installations, fortress and boss redesign follows in v2.21.4, using the established combat and logistics rules as the balance baseline. See the [detailed v2.21.4 scope](docs/ROADMAP.md#v2214--modular-military-installations-fortress-and-boss-redesign).

v2.21.2.7 implements a rotating hostile allowance of two actions in ordinary Campaign and Arcade battles, with separate actor and battlefield round clocks. Fortress scheduling keeps its existing rules. v2.21.3 adds the Campaign tutorial, progressive chassis acquisition, Iron Orbit faction identity, Salvage & Recommissioning, one-time operations and After Action Reports. v2.21.4 adds 18 installations and six fortress archetypes. The 197 standard environments remain unchanged. Fortress scenery has a separate compatibility allocator, and the 20 existing siege objectives retain their original identities.

## Launch scope

- **20 sectors at launch:** 20 playable sectors and 115 missions, including 62 from Sector Story Library 02.
- The launch catalogue consists of 53 original missions and 62 from Sector Story Library 02. The target of 8–12 production factions and the estimate of 30–50 campaign hours still require validation.
- Establish the new sector stories, systems, worlds and mission sequences before completing campaign progression and rewards. Audit existing art and reuse approved voice and environment assets before commissioning new ones.
- The commander chooses unfinished sectors, systems, planets and ordinary operations freely. Assault prerequisites follow their configured scope. Visible liberation, distinct sector outcomes and persistent manual saves are required.
- Expand beyond 20 sectors after launch; the architecture should continue to support hundreds of planets and at least 100 factions without requiring bespoke screens.

## Current design decisions

- The galaxy must support at least 100 factions, without a hardcoded global cap. Each sector typically contains 2–3 factions; factions may operate across multiple sectors.
- A single battlefield contains at most two hostile factions in addition to the player. A sector with three factions does not imply three hostile factions in every encounter.
- Dedicated anti-aircraft weapons, dedicated air-defense equipment and new anti-air units are out of scope. Existing weapons and Orbital Strike can still engage aircraft.
- Base and fortress stages have no supplemental ground vehicles; fixed defenses and aircraft remain eligible.
- Preserve Campaign autosaves and mid-battle manual checkpoints, the reserve system, approved assets and human-composed audio. Physical-device acceptance and Steam Deck packaging remain separate; package only with explicit authorization.

Faction liveries use reusable armor masks, palettes, patterns and insignias with the existing shared chassis. Nine registered factions share those assets. Add future factions through data and approved insignias without creating separate art for every faction and unit pairing. Refer to the master roadmap for details.

The Vanguard-only v2.19.9 milestone adds a rechargeable one-round vertical hover that preserves the player's attack, with a yellow penultimate JUMP weapon-bar control and two unavailable player turns before becoming ready on the third. The master roadmap defines its acceptance criteria.

---

## Historical roadmap notes

These entries are retained for historical context, not as current planned milestones.

### v2.8 foundations

- v2.8.1 audited the existing architecture and inline assets.
- v2.8.2 extracted the images with offline precaching.
- v2.8.3 separated HTML, CSS, and classic JavaScript.
- v2.8.4 separates the existing JavaScript systems and documents their dependencies.

### v2.9 Phase 1 implemented

Projectile tuning, shared player/AI integration and collision checks, and the dotted ideal-condition aiming reference are implemented.

### v2.9 planned phases

3. **Weapons.** Give weapons distinct mechanics.
4. **Campaign.** Develop a primarily linear storyline with scenery that matches each level.

### v2.9.1 Phase 1.1 implemented

In-battle pause and resume, a separate manual checkpoint, and position-based firing-angle limits are implemented.


### v2.9.2 Phase 2 implemented

Progressive mech wear, hit feedback, destruction and persistent wreckage, and one Load Game action are implemented. Phase 3 weapon redesign remains planned.

### v2.9.3 maintenance release

Manual-only checkpoints and verified offline updates are implemented. Phase 3 weapon redesign remains planned.

### v2.9.4 collision and terrain

Swept collision, chassis body geometry, curved craters, and terrain impact effects are implemented. Phase 3 weapon redesign remains planned.

### v2.9.5 Vanguard visual prototype

The XR-01 Vanguard prototype and the resupply notice timing update are implemented. The other five chassis retain their existing artwork. Further chassis redesigns and Phase 3 weapon mechanics remain outside this release.

### v2.9.6 theme music

The owner's theme loop and persistent music volume controls are implemented. The follow-up release completes the animated fire and smoke upgrade. Weapon redesign remains outside this release.

### v2.9.7 chassis visuals and damage

The remaining five chassis receive new bodies, separate weapon sprites, and wrecks. The Vanguard retains its established body and weapon with an updated wreck. All six share chassis-specific animated damage. Weapon redesign and the Unity port remain future work.

### v2.9.8 weapon overhaul

Adds weapon artwork, differentiated splash and excavation, tactical intelligence and combat presentation. Physical iPad acceptance follows pull request review.

### v2.9.9 tactical aiming and dynamic wind

Adds a standardized, zero-wind curved reference and terrain reticle, with periodic wind shifts and a cockpit warning. Actual shots continue to depend on planetary gravity and current wind.

### v2.9.10 development mode, extended combat and Field Manual

Adds the optional original-health development profile, standard extended battles and the offline guide. No environment redesign is included.

### Earlier planned releases (superseded)

- v2.10 — Environment and Terrain Overhaul
- v2.11 — Campaign Storyline and Mission Design
- v2.12 — AI and Difficulty Improvements
- v2.13 — Interface and Overall Polish
- v3.0 — Feature-complete HTML game
- Future standalone packaging, including possible Electron packaging
- Future Steam Deck support and Steam integration


### v2.13

Holographic title, Mission Control, setup and settings are implemented in the development branch. Steam Deck and iPad hardware acceptance remains pending.

### v2.19.6

- Founding factions, rival formations and damage-driven tactical targeting in Campaign and Arcade.


### v2.19.7 review

- See the [combat balance and validation report](docs/combat-balance-v2.19.7.md) for the formation tuning, paired simulation results and remaining hardware acceptance.

Dedicated fortress and boss balance, Arcade scoring and achievements remain future work.

## Proposed Steam release preparation

The milestones below are planning targets. BUILD 0189 does not include Steam platform development.

- **v2.23.2 — Final Gameplay and Audio Polish.** BUILD 0190 integrates the approved cinematic sound effects and centralized mix. Remaining roadmap work includes a review of campaign difficulty and progression, fortress and boss balance, long-session performance and memory, remaining artwork diversity, commercial licensing and asset provenance.
- **Campaign balance before achievements.** Apply the [Iron Orbit Balance Standard](docs/balance-standard.md) to gameplay reviews. Validate building protection and fortress pressure with paired trials and human playtests. Keep normal assaults as the control and preserve unrestricted sector choice. Next, simulate complete seeded campaigns with roster attrition, ammunition, salvage, refits and recommissioning. Report completion, losses, unlock pacing and failure causes before Steam release.
- **v2.23.3 — Lifetime Statistics and Achievements.** Build a data-driven framework for approximately 35 launch achievements with artwork, descriptions and persistent lifetime combat statistics. Cover Campaign, Arcade, fortress and recovery milestones. Track achievements offline and prepare for Steamworks compatibility.
- **v2.23.4 — Arcade Scoring and Leaderboards.** Define data-driven scores and personal records, with a framework for global and friends leaderboards. Rank survival, high scores, fortress destruction and hostile chassis destruction. Exclude developer and test sessions and review competitive score integrity.
- **v2.23.5 — Platform Services and Save Migration.** Abstract platform services while preserving browser functionality. Move packaged editions to file-based saves with safe migration, Steam Cloud-compatible structure, corruption protection and recovery. Separate device preferences from portable data.
- **v2.23.6 — Steamworks SDK Integration.** Evaluate maintained native bindings. Integrate through Electron’s main process and a secure preload interface. Preserve renderer sandboxing and context isolation. Initialize and shut down Steam on Windows and Linux, with graceful offline and non-Steam operation.
- **v2.23.7 — Steam Services.** Integrate Steam Cloud, Steam Achievements, Steam Statistics and global and friends leaderboards. Reconcile offline changes and validate saves across devices.
- **v2.23.8 — Steam Platform Polish.** Validate Rich Presence, the Steam Overlay, Steam Input, controller glyphs, suspend and resume, and physical Steam Deck behavior. Prepare for Steam Deck Verified and evaluate Remote Play Together for Local multiplayer.
- **v2.24.0 — Release Candidate.** Complete the 20-sector, 115-mission playthrough and full regression validation. Complete final balance and accessibility review, commercial licensing verification, Steam AI content disclosure preparation, Windows and Steam Deck packaging validation, critical defect closure, and store and promotional asset readiness.
- **v3.0.0 — Commercial Steam Release.** Publish the Steam store release and production Windows and Steam Deck-compatible distributions. Deliver the launch trailer and promotional screenshots, and complete final release acceptance.

Post-launch possibilities include Steam Trading Cards, five collectible badge levels and a foil badge, profile backgrounds, emoticons, Steam Workshop support, additional campaign sectors, and additional chassis and battlefield environments.
