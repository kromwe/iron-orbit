# Campaign combat baseline

Developer experiment on v2.23.2 build 0190, commit `6a2d196`. The rollback branch is
`rollback/v2.23.2-build-0190-pre-simulator`. No release, save migration or combat tuning.

## Reproduce with Node 24

Run from the repository root. Append `--json` for individual trials and summaries.
The full sample is manual. It adds no benchmark to the normal PR workflow.

```sh
node tests/simulate-combat.cjs
node tools/simulate-combat.cjs --group normal
node tools/simulate-combat.cjs --group fortress
node tools/simulate-combat.cjs --group protection --trials 5
node tools/simulate-combat.cjs --mission energy-crisis/infrastructure --trials 5 --json
```

Default campaign seed 42. Change `--seed` to vary the campaign. Each additional
trial for a mission adds 100003 to its battle seed (unsigned 32-bit arithmetic).
The initial battle seed is the campaign seed plus 100 times the zero-based sector
index plus the one-based mission index. Filtering does not change seeds.
The default cap is 30 rounds (`--rounds`) or 20,000 ticks, whichever comes first.
Capped battles remain unresolved. Runtime exceptions fail the run.

## Scope and interpretation

The tool reads the game scripts in page order, loads both sector libraries and
generates campaign missions with the current territory and fortress policies.
It uses the single-mission threat rating, deployment, terrain, ballistics,
damage, AI, turn resolution and objectives. The driver advances combat ticks
without rendering, browser timers, audio, persistence or post-battle recovery.
It dispatches AI without the normal aiming delay. Simulation timing and random
draws may differ from a browser battle.

Each trial starts independently with a fresh standard Vanguard. The bot chooses
an exposed command center first, then armed structures, then the first hostile
target in collision order. It uses orbital strike when ready. Otherwise it
selects the available weapon with highest base damage and searches five
elevations using the AI trajectory predictor. The default `--error 2` adds up
to two degrees and two power points of independent aim error. It does not use
jump jets, equipment, resupply, salvage or reserves. It has no special strategy
for protecting a relay. Normal covers assault and unassigned encounters.
Protection covers colony, infrastructure and hold missions. Other objectives
are excluded.

These results compare one policy across encounters. They cannot estimate human
win rates, accumulated campaign damage or optimal play. A lost objective with
a surviving chassis counts as a loss. Round numbers refer to the round at
resolution. `lossAt` counts Vanguard attacks up to the first protected asset loss.

[Individual trial results](combat-baseline-0190.csv) include starting and ending armour, wind, battle seeds and objective losses.

## Pilot results

One campaign seed across 20 sectors. One battle per assault and fortress, five per protection mission. All trials resolved.

| Group | Threat | Wins / trials | Defeats with Vanguard alive | Median victory round |
| --- | --- | ---: | ---: | ---: |
| normal | LOW | 16 / 18 | 0 | 5 |
| normal | MODERATE | 3 / 5 | 0 | 7 |
| normal | HIGH | 8 / 16 | 0 | 8 |
| normal | SEVERE | 0 / 6 | 0 | — |
| normal | EXTREME | 0 / 12 | 0 | — |
| normal | ALL | 27 / 57 | 0 | 6 |
| protection | LOW | 24 / 25 | 1 | 5 |
| protection | MODERATE | 10 / 10 | 0 | 5 |
| protection | HIGH | 14 / 20 | 6 | 6.5 |
| protection | EXTREME | 2 / 5 | 3 | 5 |
| protection | ALL | 50 / 60 | 10 | 5 |
| fortress | MODERATE | 2 / 2 | 0 | 10 |
| fortress | HIGH | 5 / 5 | 0 | 9 |
| fortress | SEVERE | 2 / 2 | 0 | 22 |
| fortress | EXTREME | 6 / 11 | 0 | 21 |
| fortress | ALL | 15 / 20 | 0 | 16 |

### What to investigate first

1. **Relay defense.** Seven of ten protection losses came from two missions. In `energy-crisis/infrastructure` the relay fell in four of five trials, twice in round one with Vanguard at 330/330. In `hollow-crown/nivarra` it fell in three of five. Replay the opening shots and check the firing order, splash, targeting and available counterplay before adjusting all buildings.
2. **Fortress pressure.** All nine Moderate through Severe installations fell. Across the seven Moderate and High wins Vanguard retained a median 280 of 330 armour. The two Severe wins took 19 and 25 rounds. Measure weapon uptime, missile use and hit rates before extending the battles. Extreme victories were less consistent. There were no Low fortresses in this seed.
3. **Normal missions.** Keep these as the control. A single unassisted starter chassis is a poor proxy for a developed roster at Severe and Extreme. Compare against representative later unlocks, loadouts and human playtests before tuning.

## Next experiment

Repeat across campaign seeds, test alternate targeting policies and compare
from the same battle seed before and after a proposed adjustment. Track
first-round objective losses separately. Calibrate on actual play before using
any win-rate target as a release gate. Keep threat fixed when an under-equipped
squad chooses a dangerous sector.
