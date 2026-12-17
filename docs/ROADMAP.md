# Remaining development — master roadmap

Roadmap snapshot: December 17, 2026. Latest merged game on main at review time: **v2.19.6.2 / BUILD 0137**. Future version numbers are planning targets. This sequence supersedes the earlier printed and repository plans where they differ. The historical release record remains in [CHANGELOG.md](../CHANGELOG.md). The original December 14, 2026 printed roadmap and Phase 3 design archive remain historical references. The [root roadmap](../ROADMAP.md) summarizes these milestones.

## Current and remaining milestones

| Phase | Target version | Milestone | Status |
| --- | --- | --- | --- |
| 3 | v2.19.5 | Advanced component damage, one-round electronic warfare and tactical jumps | Merged |
| 3 | v2.19.5.1 | Kristin recordings, six-stage shield, jump exhaust and vehicle wreck effects | Merged |
| 3 | v2.19.6 | Founding factions, rival formations, threat-based AI and freeze correction | Merged |
| 3 | v2.19.6.1 | Chrome soundtrack recovery | Merged |
| 3 | v2.19.6.2 | Combined deployment intelligence, orbital reticle colors and cinematic mech damage | Merged (PR #144) |
| 3 | v2.19.7 | Combat balancing and regression testing | Review candidate |
| 3 | v2.19.8 | Reusable faction liveries and scalable faction identity | Shipped in BUILD 0140 |
|   | v2.19.8.1 | Faction windows, painted insignias and fortress banners | BUILD 0141, pending review |
| 4 | v2.20.0 | Galactic map and strategic campaign | Planned |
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
