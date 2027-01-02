# Fortress fire investigation

Build 0190 simulator baseline. All experiments run inside the developer simulator. No shipped balance values changed.

## What happens to command shots?

Across eight campaign seeds and six chassis, the traced replay reproduced every original field for all 960 fortress rows in the 5,520-battle matrix. The trace captured 22,627 salvos and 55,925 launched projectiles including other installations.

The command center found a direct path for 16,924 of 16,955 salvos (99.8%). After aim variation, only 6,120 (36.1%) still predicted a direct hit. In js/missions.js, chooseFortressAttack finds the solution. aimFortressAttack varies angle and power, with a structure safeguard that lets terrain misses through. launchFortressAttack reuses that aim for three gun rounds or two missiles. A single bad roll can waste the burst.

Of 48,933 command projectiles, 24,321 hit terrain (49.7%). Shields absorbed 18,414 of 101,698 incoming command damage (18.1%). The remaining damage can exceed actual HP removed due to overkill. Shields matter, but most misses happen before they can interact with a shield.

## Measurements

Planned and final aim count first-projectile forecasts per salvo. Contact columns count actual projectiles. A direct contact may be shielded and a terrain impact may still cause splash damage. Other includes non-target bodies. HP lost measures damage to Iron Orbit.

The second table compares matched fresh deployments across Moderate, High and Severe. Each arrow goes from control to experiment, except the shield comparison which starts from corrected aim with equipment enabled. Capped battles are unresolved after the round or simulation tick limit. They are never counted as defeats. Mean damage includes all sources.

| Weapon | Salvos | Planned direct | Final aim direct | Shots | Direct hits | Terrain | Foundation | Expired | Other | Blocked HP | HP lost |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| gun | 15023 | 14992 | 5541 | 45069 | 16499 | 22204 | 1317 | 4875 | 174 | 13470 | 71586 |
| missile | 1932 | 1932 | 579 | 3864 | 1154 | 2117 | 149 | 432 | 12 | 4944 | 11272 |
| installation | 5672 | 5671 | 2812 | 6992 | 3501 | 3181 | 36 | 261 | 13 | 15862 | 47539 |

| Mode | Threat | Trials | Wins | Capped | Mean damage taken |
| --- | --- | ---: | ---: | ---: | ---: |
| --correct | MODERATE | 77 | 77 → 77 | 0 → 0 | 16 → 41 |
| --correct | HIGH | 126 | 124 → 120 | 2 → 1 | 30 → 107 |
| --correct | SEVERE | 40 | 33 → 21 | 7 → 2 | 94 → 270 |
| --perfect | MODERATE | 77 | 77 → 74 | 0 → 1 | 16 → 101 |
| --perfect | HIGH | 126 | 124 → 112 | 2 → 1 | 30 → 160 |
| --perfect | SEVERE | 40 | 33 → 17 | 7 → 0 | 94 → 317 |
| --no-shield | MODERATE | 40 | 40 → 40 | 0 → 0 | 17 → 74 |
| --no-shield | HIGH | 62 | 60 → 60 | 1 → 1 | 66 → 142 |
| --no-shield | SEVERE | 20 | 16 → 13 | 0 → 0 | 241 → 312 |
| --combined | MODERATE | 77 | 77 → 67 | 0 → 0 | 16 → 157 |
| --combined | HIGH | 126 | 124 → 87 | 2 → 0 | 30 → 228 |
| --combined | SEVERE | 40 | 33 → 21 | 7 → 2 | 94 → 270 |

## Experiments and decision

- `--correct` halves large aim deviations toward a known direct solution up to 2/3/3 times, preserving near misses within 46/34/28 horizontal units for Moderate/High/Severe.
- `--perfect` fires the original solution. Even then the bot won 74 of 77 Moderate battles.
- `--no-shield` disables shield use with corrected aim. Bot wins fell from 116 to 113 in 122 equipment-enabled trials. Other equipment remains available.
- `--combined` uses three correction steps and margins of 24/22 on Moderate/High, increases command damage to 2.2 times baseline and adds two missile salvos to the ammunition supply. Severe retains the correction-only settings.

These are bot outcomes. Chassis share encounters, so the 243 deployments are not independent human playtests. Changed outcomes can also change later actions and random draws. The combined run cannot isolate each contribution.

Next, compare bounded correction plus missile ammunition alone against a separate damage sweep on the same seeds. Check promising settings on fresh seeds and in human play before choosing a multiplier. Keep Low, Extreme and ordinary missions unchanged during this experiment.

## Reproduce with Node 24

For historical results, check out commit `1c34c31284bd12b23b6fd09f1f19c871bfcba8e1` before running these commands. Later game revisions may already contain portions of these experiments, so applying them again would compound the changes. Use fresh output directories. Keep generated rows outside version control.

```sh
set -e
node tests/simulate-fortress-trace.cjs
for mode in trace correct perfect no-shield combined; do
  mkdir -p "out/$mode"
  for i in 0 1 2 3 4 5 6 7; do
    node tools/combat-matrix.cjs "$i" "--$mode" > "out/$mode/$i.rows"
  done
done
node tools/fortress-report.cjs out/trace out/correct out/perfect out/no-shield out/combined
```
