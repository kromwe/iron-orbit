# Build 0190 combat results

See [experiment design and interpretation](combat-matrix.md). The nightly reference is this control sample.

## Campaign combat sample

5520 trials across 8 seeds. Win share includes capped trials in the denominator.

| Group / threat | Wins | Losses | Capped | Round 1 losses | Lost alive | Median win round | Win share |
|---|---:|---:|---:|---:|---:|---:|---:|
| ambush / LOW | 12 | 0 | 0 | 0 | 0 | 5 | 100.0% |
| ambush / MODERATE | 35 | 13 | 0 | 0 | 0 | 7 | 72.9% |
| ambush / HIGH | 29 | 7 | 0 | 0 | 0 | 9 | 80.6% |
| ambush / SEVERE | 10 | 26 | 0 | 0 | 0 | 15 | 27.8% |
| ambush / EXTREME | 2 | 10 | 0 | 0 | 0 | 19 | 16.7% |
| ambush / ALL | 88 | 56 | 0 | 0 | 0 | 8 | 61.1% |
| commander / LOW | 14 | 4 | 0 | 0 | 0 | 3 | 77.8% |
| commander / MODERATE | 59 | 1 | 0 | 0 | 0 | 4 | 98.3% |
| commander / HIGH | 74 | 10 | 0 | 0 | 0 | 3 | 88.1% |
| commander / SEVERE | 18 | 6 | 0 | 0 | 0 | 3 | 75.0% |
| commander / EXTREME | 6 | 0 | 0 | 0 | 0 | 2.5 | 100.0% |
| commander / ALL | 171 | 21 | 0 | 0 | 0 | 3 | 89.1% |
| contested / LOW | 6 | 0 | 0 | 0 | 0 | 8 | 100.0% |
| contested / MODERATE | 9 | 3 | 0 | 0 | 0 | 7 | 75.0% |
| contested / HIGH | 56 | 22 | 0 | 0 | 0 | 11 | 71.8% |
| contested / SEVERE | 30 | 11 | 1 | 0 | 0 | 14.5 | 71.4% |
| contested / EXTREME | 14 | 40 | 0 | 0 | 0 | 15 | 25.9% |
| contested / ALL | 115 | 76 | 1 | 0 | 0 | 12 | 59.9% |
| convoy / LOW | 65 | 13 | 0 | 0 | 0 | 4 | 83.3% |
| convoy / MODERATE | 57 | 21 | 0 | 1 | 1 | 3 | 73.1% |
| convoy / HIGH | 109 | 23 | 0 | 0 | 0 | 3 | 82.6% |
| convoy / ALL | 231 | 57 | 0 | 1 | 1 | 3 | 80.2% |
| fortress / LOW | 18 | 0 | 0 | 0 | 0 | 8 | 100.0% |
| fortress / MODERATE | 155 | 0 | 1 | 0 | 0 | 11 | 99.4% |
| fortress / HIGH | 239 | 0 | 7 | 0 | 0 | 14 | 97.2% |
| fortress / SEVERE | 66 | 0 | 12 | 0 | 0 | 22 | 84.6% |
| fortress / EXTREME | 116 | 234 | 112 | 0 | 0 | 23 | 25.1% |
| fortress / ALL | 594 | 234 | 132 | 0 | 0 | 16 | 61.9% |
| joint / LOW | 288 | 0 | 0 | 0 | 0 | 3 | 100.0% |
| joint / ALL | 288 | 0 | 0 | 0 | 0 | 3 | 100.0% |
| normal / LOW | 801 | 75 | 0 | 1 | 0 | 6 | 91.4% |
| normal / MODERATE | 198 | 89 | 1 | 6 | 0 | 9 | 68.8% |
| normal / HIGH | 363 | 219 | 0 | 2 | 0 | 11 | 62.4% |
| normal / SEVERE | 135 | 197 | 4 | 6 | 0 | 14 | 40.2% |
| normal / EXTREME | 85 | 569 | 0 | 17 | 0 | 15 | 13.0% |
| normal / ALL | 1582 | 1149 | 5 | 32 | 0 | 9 | 57.8% |
| protection / LOW | 118 | 20 | 0 | 0 | 20 | 6 | 85.5% |
| protection / MODERATE | 92 | 70 | 0 | 7 | 67 | 6 | 56.8% |
| protection / HIGH | 33 | 99 | 0 | 19 | 99 | 5 | 25.0% |
| protection / SEVERE | 11 | 73 | 0 | 4 | 70 | 5 | 13.1% |
| protection / EXTREME | 0 | 60 | 0 | 24 | 60 | — | 0.0% |
| protection / ALL | 254 | 322 | 0 | 54 | 316 | 6 | 44.1% |
| rescue / LOW | 107 | 1 | 0 | 0 | 1 | 5 | 99.1% |
| rescue / MODERATE | 25 | 11 | 0 | 0 | 5 | 9 | 69.4% |
| rescue / ALL | 132 | 12 | 0 | 0 | 6 | 6 | 91.7% |

### Fortress fire by threat

| Tier | Command gun salvos | Command missile salvos | Other launches | Mean HP damage taken |
|---|---:|---:|---:|---:|
| LOW | 126 | 18 | 5 | 13.2 |
| MODERATE | 1519 | 156 | 227 | 23.0 |
| HIGH | 3197 | 258 | 643 | 38.3 |
| SEVERE | 1599 | 156 | 617 | 92.8 |
| EXTREME | 8582 | 1344 | 4180 | 268.7 |

### Defense missions lost in round one

- industrial-occupation/infrastructure — 4 / 48
- frontier-defense/support — 5 / 48
- energy-crisis/support — 2 / 48
- energy-crisis/infrastructure — 12 / 48
- hollow-crown/nivarra — 24 / 48
- ashen-covenant/basalt-narrows — 4 / 48
- iron-citadel/chainwell — 3 / 48

### Paired experiment on fresh deployments

| Group / threat | Trials | Wins before → after | Round 1 losses before → after | Capped before → after |
|---|---:|---:|---:|---:|
| fortress / LOW | 7 | 7 → 7 | 0 → 0 | 0 → 0 |
| fortress / MODERATE | 77 | 77 → 77 | 0 → 0 | 0 → 0 |
| fortress / HIGH | 126 | 124 → 124 | 0 → 0 | 2 → 1 |
| fortress / SEVERE | 40 | 33 → 33 | 0 → 0 | 7 → 7 |
| fortress / EXTREME | 230 | 60 → 60 | 0 → 0 | 54 → 54 |
| fortress / ALL | 480 | 301 → 301 | 0 → 0 | 63 → 62 |
| protection / LOW | 68 | 59 → 61 | 0 → 0 | 0 → 0 |
| protection / MODERATE | 83 | 49 → 63 | 4 → 0 | 0 → 0 |
| protection / HIGH | 64 | 17 → 40 | 8 → 0 | 0 → 0 |
| protection / SEVERE | 43 | 7 → 23 | 3 → 0 | 0 → 0 |
| protection / EXTREME | 30 | 0 → 7 | 12 → 0 | 0 → 0 |
| protection / ALL | 288 | 132 → 194 | 27 → 0 | 0 → 0 |

### Second fortress experiment

| Group / threat | Trials | Wins before → after | Round 1 losses before → after | Capped before → after |
|---|---:|---:|---:|---:|
| fortress / MODERATE | 77 | 77 → 77 | 0 → 0 | 0 → 0 |
| fortress / HIGH | 126 | 124 → 120 | 0 → 0 | 2 → 1 |
| fortress / SEVERE | 40 | 33 → 29 | 0 → 0 | 7 → 3 |
| fortress / ALL | 243 | 234 → 226 | 0 → 0 | 9 → 4 |
