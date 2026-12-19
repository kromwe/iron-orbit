# Roadmap

BUILD 0152 adds on-demand voice banks, incremental source production and a synthetic large-galaxy validation fixture. See the [Kristin authoring workflow](docs/kristin-voice.md).
BUILD 0151 adds the first authored expansion library with 12 playable sector archetypes. Future work includes activating reserve faction designs after review and authoring open-terrain and fortress-specific surface variants.

BUILD 0150 establishes the [data-driven Galactic Interface](docs/galactic-interface.md) for the existing playable sector. Future sectors can add chart data, compatible orbital profiles and mission sequences without authoring new screens.

Roadmap snapshot: December 19, 2026. Current stamped release: **v2.20.7 / BUILD 0154**, with map refinements merged through PR #165. The v2.20.8 and v2.20.9 labels describe planning milestones only; they are not separately stamped releases. Future version numbers are planning targets. This sequence supersedes the earlier printed and repository plans where they differ. The historical release record remains in [CHANGELOG.md](CHANGELOG.md).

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
| 4 | v2.20.10 | Sector Story Library 02: expand launch catalogue to 20 sectors | Next |
| 4 | v2.21.0 | Campaign progression, consequences, rewards and sector conclusions | Planned |
| 4 | v2.21.1 | Faction personalities, military doctrines and varied formations | Planned |
| 4 | v2.21.2 | Expanded mission objectives and battlefield variety | Planned |
| 4 | v2.21.3 | Fortress and boss battle redesign and balancing | Planned |
| 4 | v2.21.4 | Campaign economy, salvage, resupply and logistics balance | Planned |
| 4 | v2.22.0 | Full 20-sector campaign validation and Arcade replayability | Planned |
| 5 | v2.23.0 | Performance, compatibility, accessibility and physical-device acceptance | Planned |
| 5 | v2.24.0 | Release candidate and final launch readiness | Planned |
| 5 | v3.0.0 | Steam release target (20 sectors) | Planned |

## Launch scope

- **20 sectors at launch:** 12 existing sectors, 45 named systems (24 playable), and 53 existing missions; add eight sectors via Sector Story Library 02.
- **115+ campaign missions** is the initial planning target (53 current plus 62 proposed); target 8–12 production factions and an estimated 30–50 hours of campaign play. These are design targets, not implemented content or measured duration.
- Establish the new sector stories, systems, worlds and mission sequences before completing campaign progression and rewards. Audit existing art and reuse approved voice and environment assets before commissioning new ones.
- Player chooses available sectors and systems freely; progression within each system is ordered. Visible liberation, distinct sector outcomes and persistent manual saves are required.
- Expand beyond 20 sectors after launch; the architecture should continue to support hundreds of planets and at least 100 factions without requiring bespoke screens.

## Current design decisions

- The galaxy must support at least 100 factions, without a hardcoded global cap. Each sector typically contains 2–3 factions; factions may operate across multiple sectors.
- A single battlefield contains at most two hostile factions in addition to the player. A sector with three factions does not imply three hostile factions in every encounter.
- Dedicated anti-aircraft weapons, dedicated air-defense equipment and new anti-air units are out of scope. Existing weapons and Orbital Strike can still engage aircraft.
- Base and fortress stages have no supplemental ground vehicles; fixed defenses and aircraft remain eligible.
- Preserve manual-only checkpoints, the reserve system, approved assets and human-composed audio. Physical-device acceptance and Steam Deck packaging remain separate; package only with explicit authorization.

Faction liveries use reusable armor masks, palettes, patterns and insignias with the existing shared chassis. Start with the four founding factions and scale through data rather than creating separate art for every faction/unit combination. Refer to the master roadmap for details.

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
