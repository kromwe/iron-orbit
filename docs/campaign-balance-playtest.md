# Campaign balance playtest

Compared with build 0190 using the eight seeded campaigns and six chassis from the expanded combat matrix in PR #214. Includes equipment and carry variations. Run the default control command against each revision, with experiment switches off. Compare by seed, mission ID and chassis. These are bot results and include unresolved fights in the denominator.

## Fortresses

Moderate and High command weapons deal 2.2 times their prior damage before rounding. Moderate, High and Severe defenses halve large deviations from a viable firing solution up to three times, retaining near misses within 24, 22 and 28 horizontal units respectively. The profile uses the threat shown on the mission map. Ammunition, cadence, shields, building health and Arcade rules stay unchanged.


| Threat | Battles | Baseline wins | Playtest wins | Round caps before → after |
|---|---:|---:|---:|---:|
| Low | 18 | 18 (100.0%) | 18 (100.0%) | 0 → 0 |
| Moderate | 156 | 155 (99.4%) | 122 (78.2%) | 1 → 0 |
| High | 246 | 239 (97.2%) | 156 (63.4%) | 7 → 0 |
| Severe | 78 | 66 (84.6%) | 44 (56.4%) | 12 → 5 |
| Extreme | 462 | 116 (25.1%) | 116 (25.1%) | 112 → 112 |
| All | 960 | 594 (61.9%) | 456 (47.5%) | 132 → 117 |

## Building protection

Only colony, infrastructure and hold missions receive tougher buildings and less concentrated enemy targeting. Existing checkpoints retain saved hit points. Objective requirements, friendly fire and the one-attempt rule still apply.


| Threat | Battles | Baseline wins | Playtest wins | Round caps before → after |
|---|---:|---:|---:|---:|
| Low | 138 | 118 (85.5%) | 123 (89.1%) | 0 → 0 |
| Moderate | 162 | 92 (56.8%) | 125 (77.2%) | 0 → 0 |
| High | 132 | 33 (25.0%) | 77 (58.3%) | 0 → 0 |
| Severe | 84 | 11 (13.1%) | 40 (47.6%) | 0 → 0 |
| Extreme | 60 | 0 (0.0%) | 19 (31.7%) | 0 → 0 |
| All | 576 | 254 (44.1%) | 384 (66.7%) | 0 → 0 |

First-round protection losses fell from 54 to one. In the remaining case at Morrow (seed 1381, chassis 2), the bot hit the facility for 105 damage on its second action before the last hostile hit. Preserve the risk of firing through friendly structures.

## Controls and follow-up

All 1368 fresh normal assaults matched on every shared field. Carry scenarios can inherit a different chassis condition from a preceding mission.

Two additional seeds (8117 and 9209) tested chassis 0, 3 and 5 with fresh deployments. High fortress wins fell from 30/30 to 22/30. Moderate remained 21/21 and Severe went from 14/15 to 12/15. Protection wins rose from 37/72 to 52/72 and early losses fell from five to zero. The small sample and repeated layouts limit generalization.

Check Moderate fortress pressure, High facility defense at Morrow, the Nivarra relay and Severe fortress duration in human play. Extreme fortress caps need separate investigation. Avoid increasing Extreme damage on this evidence.
