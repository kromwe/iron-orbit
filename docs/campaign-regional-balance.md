# Galactic territories balance report

## BUILD 0175 launch balance

New campaigns generate six Low, five Moderate, four High, three Severe and two Extreme sectors. The profile table in `js/campaign-regions.js` sets the target band and force profile by sector. Ownership and faction doctrine remain independent of this opening balance. Authored opponent counts remain the same. Regional profiles vary the hostile chassis mix, vehicles, aircraft and reinforcements. Seeded generation calibrates hostile chassis armour, AI firing spread and fortress fortification. The map uses the shared estimator on these encounter plans. Overall threat is the mean remaining score. Peak threat is the highest remaining score and may be Low or Moderate.

Run `node tests/campaign-regions.cjs` to verify the initial distribution, preview and deployment agreement, independent peak values, and older regional plans across 128 seeds. The table below records the earlier v2.21.2.5 baseline.

BUILD 0169 samples 128 reproducible campaign seeds, 2,560 sector assignments and 14,720 mission plans. Reproduce the data with `node tests/campaign-regions.cjs --report`. The test derives seeds from an integer sequence and checks each plan against the authored mission and the galactic preview. These figures measure configured encounters. They do not estimate human win rates.

## Threat distribution

| Rating | Overall sectors | Average per campaign | Target | Peak sectors | Missions |
| --- | ---: | ---: | ---: | ---: | ---: |
| LOW | 572 | 4.47 | 4 | 65 | 3310 |
| MODERATE | 677 | 5.29 | 6 | 213 | 2127 |
| HIGH | 573 | 4.48 | 5 | 959 | 3983 |
| SEVERE | 519 | 4.05 | 3 | 335 | 1929 |
| EXTREME | 219 | 1.71 | 2 | 988 | 3371 |

Each campaign had 7–12 immediately selectable LOW or MODERATE sectors. All 20 sectors remained selectable regardless of rating. Peak exceeded overall in 2153 of 2,560 sectors. The mean score represents regular operations and the peak captures the strongest remaining configuration. Both fall as qualifying objectives are secured where the remaining scores warrant it.

| Example | Seed | Sector |
| --- | ---: | --- |
| Every mission LOW | `2027808484` | `silent-frontier` |
| Every mission MODERATE | `2084311414` | `corporate-exploitation` |
| MODERATE overall with a higher peak | `2654435769` | `trade-blockade` (HIGH peak) |

## Territorial concentration

Generated hostile rival matchups occurred on borders 663 times and in deep territory 58 times. Authored hostile matchups added 256 border and 768 deep encounters. Cooperative or neutral missions contributed another 896 multi-faction assignments. Authored incursions and assistance retain their specified participants.

| Galactic owner | Sectors per campaign | Samples within influence radius | Border | Interior | Stronghold | Outpost | Frontier |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Axiom Directorate | 1.0 | 128 / 128 | 0 | 0 | 128 | 0 | 0 |
| Bastion Authority | 1.0 | 128 / 128 | 128 | 0 | 0 | 0 | 0 |
| Crimson Dominion | 6.0 | 768 / 768 | 256 | 256 | 256 | 0 | 0 |
| Frontier Collective | 1.0 | 128 / 128 | 128 | 0 | 0 | 0 | 0 |
| Helix Coalition | 2.0 | 256 / 256 | 0 | 256 | 0 | 0 | 0 |
| Independent | 1.0 | 0 / 128 | 0 | 0 | 0 | 0 | 128 |
| Iron Marauders | 4.0 | 384 / 512 | 256 | 256 | 0 | 0 | 0 |
| Obsidian Syndicate | 3.0 | 128 / 384 | 128 | 128 | 0 | 128 | 0 |
| Zenith Ascendancy | 1.0 | 128 / 128 | 128 | 0 | 0 | 0 | 0 |

Local Militia has no center. The existing authored frontier and mining encounters field militia as local participants. Lost Colony begins with independent territorial status while its battle opposition remains faction-specific.

## Formation and support distributions

Air dispatch averages are per eligible round. Fortification is the multiplier on existing structure armour, with the same shield, weapons and command protection. Heavy and electronic shares use deployed combat chassis as the denominator.

| Group | Missions | Chassis per mission | Heavy | Electronic | Vehicles per mission | Air eligible | Air dispatch | Reinforcements per mission | Fortification |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Regional tier 1 | 2048 | 1.19 | 0.2% | 1.8% | 0.06 | 50.0% | 2.9% | 0.00 | 0.24× |
| Regional tier 2 | 3584 | 1.29 | 0.3% | 7.2% | 0.37 | 57.1% | 10.2% | 0.00 | 0.46× |
| Regional tier 3 | 3328 | 1.46 | 11.6% | 13.4% | 1.00 | 57.7% | 19.3% | 0.07 | 0.79× |
| Regional tier 4 | 2688 | 1.60 | 40.6% | 13.1% | 2.36 | 66.7% | 36.6% | 0.18 | 1.10× |
| Regional tier 5 | 3072 | 1.92 | 37.9% | 11.3% | 3.17 | 75.0% | 41.7% | 0.00 | 1.36× |
| Axiom Directorate | 640 | 1.50 | 22.9% | 16.8% | 1.98 | 60.0% | 26.3% | 0.37 | 1.01× |
| Bastion Authority | 640 | 1.50 | 8.4% | 23.3% | 1.21 | 60.0% | 19.8% | 0.00 | 0.84× |
| Crimson Dominion | 5376 | 1.62 | 37.5% | 11.9% | 2.12 | 64.3% | 38.2% | 0.09 | 0.95× |
| Frontier Collective | 512 | 1.25 | 0.0% | 0.0% | 0.03 | 50.0% | 0.9% | 0.01 | 0.20× |
| Helix Coalition | 1024 | 1.25 | 2.8% | 6.9% | 0.49 | 50.0% | 13.2% | 0.00 | 0.58× |
| Iron Marauders | 3584 | 1.64 | 16.1% | 7.8% | 1.66 | 67.9% | 20.2% | 0.00 | 0.66× |
| Obsidian Syndicate | 2432 | 1.24 | 0.2% | 8.0% | 0.34 | 57.9% | 9.3% | 0.00 | 0.41× |
| Zenith Ascendancy | 512 | 1.25 | 0.3% | 7.8% | 0.28 | 50.0% | 14.3% | 0.00 | 0.48× |

Against a configured force-pressure comparison, LOW missions averaged 14.51 and EXTREME missions averaged 62.32 The comparison uses generated chassis, ground and air support and fortress supply. It omits objective complexity to check whether threat reflects the opposing force as well as mission rules.

All sampled lowest-tier opening encounters deploy one light hostile chassis with no supplemental vehicles or air dispatch. The same Vanguard can enter higher-tier operations. The browser fixture won the low-threat opener with no reserve in three live attacks in both Chromium and WebKit. It also checks deployment and round progression against a stronger seeded force. Physical-device and human balance acceptance remain separate.
