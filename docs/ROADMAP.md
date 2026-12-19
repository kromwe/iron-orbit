# Remaining development — master roadmap

BUILD 0152 adds scalable Kristin voice banks and validates larger campaign catalogs. See the [voice production guide](kristin-voice.md).
BUILD 0151 adds the first authored expansion library with 12 playable sector archetypes. Future work includes activating reserve faction designs after review and authoring open-terrain and fortress-specific surface variants.

BUILD 0150 establishes the [data-driven Galactic Interface](galactic-interface.md) for the existing playable sector. Future sectors can add chart data, compatible orbital profiles and mission sequences without authoring new screens.

Roadmap snapshot: December 18, 2026. Release covered by this roadmap: **v2.20.7 / BUILD 0154**. Future version numbers are planning targets. This sequence supersedes the earlier printed and repository plans where they differ. The historical release record remains in [CHANGELOG.md](../CHANGELOG.md). The original December 14, 2026 printed roadmap and Phase 3 design archive remain historical references. The [root roadmap](../ROADMAP.md) summarizes these milestones.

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
| 4 | v2.20.7 | Independent campaign progression and faction relationships | In review |
| 4 | v2.21.0 | Expanded storyline, planets, missions, fortresses, bosses and biome music | Planned |
| 4 | v2.22.0 | Expanded Arcade replayability | Planned |
| 5 | v2.23.0 | Feature completion, polish, optimization and compatibility | Planned |
| 5 | v3.0.0 | Steam release target | Planned |

## Scope decisions

- The galaxy must support at least 100 factions, without a hardcoded global cap. Each sector typically contains 2–3 factions; factions may operate across multiple sectors.
- A single battlefield contains at most two hostile factions in addition to the player. A sector with three factions does not imply three hostile factions in every encounter.
- Dedicated anti-aircraft weapons, dedicated air-defense equipment and new anti-air units are out of scope. Existing weapons and Orbital Strike can still engage aircraft.
- Base and fortress stages have no supplemental ground vehicles; fixed defenses and aircraft remain eligible.
- Preserve manual-only checkpoints, the reserve system, approved assets and human-composed audio. Physical-device acceptance and Steam Deck packaging remain separate; package only with explicit authorization.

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

The following are design targets, not features already implemented.

- Distinguish the strategic sector roster from an active encounter. Most sectors have two or three factions; an individual mission selects at most two hostile factions from locally relevant forces.
- Model sectors, star systems, planets, faction presence, territorial ownership and contested regions as persistent data. Larger factions can be present in multiple sectors; smaller factions may be local. Preserve sparse allied/neutral/hostile relationship support; diplomacy and ownership rules need separate design approval.
- Use sector presence and the existing force registry to generate local encounters, preferred units and briefings. Do not increase encounter unit counts simply because multiple factions are present.
- Keep the campaign primarily linear, with meaningful story milestones and scenery appropriate to the mission. Finalize strategic progression and UI before committing to detailed story expansion.
- v2.21.0 expands story, planet and biome variety and original biome music; v2.22.0 expands Arcade replayability.

## Phase 5 — Completion and Steam release

v2.23.0: feature completion, optimization, polish, controller help, compatibility, accessibility, checkpoint and offline testing, and physical Steam Deck / iPad acceptance. v3.0.0: Steam launch target, trailer, screenshots, licensing review and authorized Windows/Steam Deck packaging. Keep the HTML game as the current development source of truth.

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

Dedicated fortress and boss balance, Arcade scoring and achievements remain future work.
