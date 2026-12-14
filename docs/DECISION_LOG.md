# Decision log — recovered baseline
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
| Proposed | Specific ten enemy names and role assignments | Recent assistant recap; original approval not independently recovered |
| Proposed | Enemy forces before mobility | Dec 14 user suggested; exact ordering/version assignments pending |
| Deferred | Fighters, mobility, component damage, faction warfare, galactic campaign, commercial release | Printed roadmap |
| Deferred | More believable logistics/resupply | Recovered project history; placement TBD |
| Approved | Maintain master reference in GitHub | Dec 14 user approval |

| Implemented on main | Orbital completion queued ahead of mission result; cinematic timing unchanged | PR #107 / BUILD 0102; physical iPad validation pending alongside BUILD 0103 |
| Implemented on main in BUILD 0103 | Exact 1.00 g, zero-wind guide shares ballistic stepping and terrain sweep; AI prediction uses live expiry | 120,420 deterministic cases; no change to live acceleration, launch speed, lifetime or weapon behavior |
| Verified discrepancy | Current DEV atmospheric battles use the same dynamic wind rules as Standard; the old “DEV wind off” note did not describe main | initializeWind, completeWindRound and selectWind; no mode rule changed |

| Implemented on main in BUILD 0104 | Use the approved Highlands WAV byte-for-byte through existing biome playback and precache | 44.1 kHz, 24-bit stereo, 21.386 s; independent listening acceptance pending |

| Implemented in BUILD 0105 candidate | Randomize standard enemy seats only. Preserve minimum separation, player x, and authored layouts | 12 bounded random attempts, then compact seats on original, half-relief, or level procedural terrain. Mandatory distances never decrease. |
