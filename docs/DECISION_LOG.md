# Decision log — recovered baseline

The original entries below are historical, including their original scope and provisional details. For current rules see the [game guide](../GAME_DESIGN.md), [current status](PROJECT_STATUS.md) and [master roadmap](ROADMAP.md).

## BUILD 0164 documentation decision

Each release PR must update the affected player instructions, technical guides, roadmaps and changelog before review. Documentation distinguishes implemented work, planned work and pending validation. Campaign economy and logistics precede fortress and boss redesign.

## BUILD 0165 campaign persistence decision

Campaign uses an isolated automatic checkpoint with an explicit mid-battle save path. A resolved mission commits its outcome, rewards and next destination together. Failed objectives stay open. Other modes keep their manual save rules.

## Historical decisions
| Status | Decision | Evidence |
|---|---|---|
| Approved | Manual-only saves, one latest slot | Dec 3 user direction |
| Approved | GitHub source of truth, preserve compatibility, no shortcuts, Deck builds on request | Dec 3 user direction |
| Approved | Perfect-condition dotted trajectory; meaningful angle/power | Dec 3 project discussion |
| Approved | Linear campaign, unique weapon effects | Dec 2 project discussion |
| Approved | Component loss affects weapons/aiming, persistent display | Dec 6 user direction; implementation deferred |
| Approved | Galactic map then local stories/objectives and tactical layer | Dec 6 user direction |
| Approved | Original logo, carrier unchanged, unique bay mechs, consistent UI | Recovered project history |
| Rejected | Difficulty selection; branching story as routine; targeting booster; inventory voice announcements; harsh blue honeycomb outline | Recovered project history / recent equipment discussion |
| Approved | Communications system repaired; armour voice reports effect | Recent project discussion |
| Approved | Equipment cancel returns to rail mortar; count only | Dec 14 current conversation |
| Approved | Orbital strike complete before mission victory | PR #107 merged; Actions run 49356867698 passed |
| Approved scope | Ten enemy mechs, four ground vehicle classes, factions | Printed roadmap and Dec 14 user reminder |
| Approved visual roster | Ten archived enemy mech names and designs; gameplay roles and capabilities remain provisional | [Phase 3 design archive](design/phase-3/README.md) |
| Approved | Phase 3 proceeds from registries to enemy mechs, ground vehicles, mobility, aircraft, component damage and faction warfare | [Revised roadmap](ROADMAP.md) |
| Deferred | Fighters, mobility, component damage, faction warfare, galactic campaign, commercial release | Printed roadmap |
| Deferred | More believable logistics/resupply | Recovered project history; placement TBD |
| Approved | Maintain master reference in GitHub | Dec 14 user approval |
| Implemented on main | Orbital completion queued ahead of mission result; cinematic timing unchanged | PR #107 / BUILD 0102; physical iPad validation pending alongside BUILD 0103 |
| Implemented on main in BUILD 0103 | Exact 1.00 g, zero-wind guide shares ballistic stepping and terrain sweep; AI prediction uses live expiry | 120,420 deterministic cases; no change to live acceleration, launch speed, lifetime or weapon behavior |
| Verified discrepancy | Current DEV atmospheric battles use the same dynamic wind rules as Standard; the old “DEV wind off” note did not describe main | initializeWind, completeWindRound and selectWind; no mode rule changed |
| Implemented on main in BUILD 0104 | Use the approved Highlands WAV byte-for-byte through existing biome playback and precache | 44.1 kHz, 24-bit stereo, 21.386 s; independent listening acceptance pending |
| Implemented on main in BUILD 0105 | Randomize standard enemy seats only. Preserve minimum separation, player x, and authored layouts | 12 bounded random attempts, then compact seats on original, half-relief, or level procedural terrain. Mandatory distances never decrease. |
| Approved visual reference | Founding insignia sheet is authoritative; use the selected second Wraith rendering | [Phase 3 design archive](design/phase-3/README.md) |
| Architecture direction | Stable faction and chassis IDs, reusable palettes and insignias, optional exclusive units, sparse relationships; support hundreds of factions | [Faction guide](faction-liveries.md) |
| Provisional | Combat roles, statistics and capabilities shown on concept sheets require balancing; Viper flight threshold remains open | [Phase 3 design archive](design/phase-3/README.md) |


## v2.15.13.1 — BUILD 0106 (candidate)
- Enable left-stick horizontal navigation in the weapon capacity reward context; preserve D-pad and A confirmation.
- Fortress protected-command voice report deferred by user; voice assets and logic unchanged.
- Automated validation pending; no Steam Deck package requested.
| Implemented in BUILD 0107 candidate | Shared enemy catalogue, neutral default stance, directed sparse overrides and no production deployment | Registry tests cover 500 synthetic factions and exclusive/shared chassis references |
| Approved | Jump jets are optional for light/medium chassis only. Heavy and superheavy mechs cannot jump or hover | v2.16 mobility amendment; execution deferred to v2.17 |
| Provisional | Jackal is the sole named jump-jet candidate in the catalogue. Player eligibility and all movement tuning remain open | Approved Jackal concept shows a jump-jet system |

| Ground review candidate | Place vehicles in DEV and Arcade first. Keep Crimson artwork assignments and existing chassis stats as provisional values | Supplied combined-arms package and Arcade amendment |
| Deferred | Aircraft support and replacement of enemy orbital dispatch, then any Campaign changes | Ground review first |
