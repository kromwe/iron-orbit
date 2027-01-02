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

## Second campaign playtest candidate

This pass uses the displayed mission threat. Moderate, High and Severe command weapons now use damage multipliers of 2.4, 2.6 and 1.25. The corresponding near-miss margins are 20, 18 and 24 world units. High permits four correction steps. The other two retain three. The changes preserve ammunition, cadence and shield rules. Low and Extreme fortresses and Arcade keep their existing settings.

When every protected structure must survive, increase starting building armour by another 20% at Low, 30% at Moderate and 20% at High. Apply before rounding. Loaded checkpoint health, friendly fire, objective counts, rescue units and the one-attempt rule stay intact. The earlier tables above describe the first pass.

### Matched encounters

Compare the first pass with this candidate using fresh deployments, aim error 2 and a 60-round limit. Use seeds 117, 286, 514 and 972 and all six chassis with equipment. Filter fortress and protection encounters to the tiers listed below. Check normal assaults with chassis 0. Run each group on both revisions with the same settings, as shown below.

```sh
node tools/simulate-combat.cjs --group fortress --seed 117 --chassis 0 --error 2 --rounds 60 --equipment --json
```

| Mission | Attempts | Prior wins | Candidate wins | Mean armour damage to pilot before → after |
|---|---:|---:|---:|---:|
| Moderate fortress | 96 | 96 | 96 | 48.8 → 56.4 |
| High fortress | 114 | 114 | 111 | 136.3 → 177.0 |
| Severe fortress | 42 | 42 | 39 | 160.9 → 220.5 |
| Low protection | 66 | 64 | 64 | 0 → 0 |
| Moderate protection | 72 | 57 | 67 | 0.1 → 2.7 |
| High protection | 96 | 68 | 85 | 0.4 → 0.8 |

Protection losses within two rounds fell from 9 to 2. All 228 normal assault results matched field for field. In a separate comparison without equipment on seeds 1381 and 2179, fortress wins fell from 77 to 58 of 114, including 10 to 5 of 18 Severe fights. Protection wins rose from 106 to 107 of 114. Different seeds prevent direct attribution of the gap between samples to equipment.

### Full campaign routes

Run the tactical commander from PR #220 on seeds 42–46 with gradual and alternate routes and aim errors 2 and 5. Across 20 campaigns per revision, both produced 14 wins, five defeats and one unresolved run. With reserves, all 191 Moderate through Severe fortress battles still ended in victory. High fortress damage averaged 98.2 before and 122.8 after. Low through High protection wins increased from 124 to 146 of 198. Earlier encounters can affect the roster later in a run.

Human checks remain open. Try defending Morrow and the Energy Crisis facilities with both starting units. Check whether a shielded High fortress still feels trivial and whether an unequipped Severe fortress allows time to respond. Avoid further global damage increases until these cases have been played.
