# Campaign balance experiments

The [original pilot](combat-baseline.md) recorded the first 89 missions on build 0190.
The expanded run adds every other objective type. It uses the same build's gameplay
and data. The simulator, profiles and reports never load in the game.

## Reproduce

Use Node 24 at the repository root. A single scenario is a quick way to inspect
a failure. The nightly workflow runs the control matrix only, at 08:37 UTC or on
manual dispatch. It uploads individual trials, the summary and a Markdown report
for 14 days. The experimental comparisons below are optional.

```sh
node tests/simulate-combat.cjs
node tools/simulate-combat.cjs --seed 42 --chassis 0 --mission energy-crisis/infrastructure --error 2 --json
node tools/simulate-combat.cjs --seed 317 --chassis 4 --group protection --equipment --carry
mkdir -p control candidate pressure
for i in 0 1 2 3 4 5 6 7
do
  node tools/combat-matrix.cjs "$i" > "control/$i.rows"
  node tools/combat-matrix.cjs "$i" --candidate > "candidate/$i.rows"
  node tools/combat-matrix.cjs "$i" --pressure > "pressure/$i.rows"
done
node tools/combat-report.cjs control candidate pressure
```

## What varies

Each of eight seeds generates 115 encounters. Each of six chassis runs each
galaxy once. The profile index is (galaxy index + chassis index) modulo eight.
The three bits choose aim error (±2 or ±5 degrees and power points), equipment
(off or on) and carry (off or on). Each chassis sees all eight profiles across
the eight galaxies. The profiles rotate with the seed, so direct chassis
rankings and isolated equipment effects require a separate experiment.

The bot prioritizes marked commanders and transports, then uses the pilot
policy. It fires orbital strike when ready. With equipment enabled it attempts
one available item per decision, prioritizing systems, shield, then armour
when at or below 80%. Carry uses the game's chassis record from the preceding
simulated mission on the same planet, including damage, ammunition and stores.
A new planet, destroyed chassis or unfinished battle starts fresh. Filtering
the CLI also filters the history. This is a controlled encounter test with no
reserve deployments, unlock gates, strategic choices, salvage, jumps or refit
decisions. It does not predict how often a person will finish the campaign.

Control runs are compared with the fixed [0190 reference](combat-reference-0190.json).
A sample size change or a win-share change of at least ten percentage points
in a group with at least 30 trials emits a warning. These are review signals.
The report fails on malformed or incomplete shards, duplicate trials and tick
stalls. The 30-round cap stays visible as unresolved. Wins divided by all
trials give a lower bound on wins under the policy. Damage measures HP lost
through the combat damage handler, before any later repairs, from all sources.
Launch counts measure salvos, not individual projectiles or confirmed hits.

## Experimental settings

Only fresh deployments are paired to avoid comparing different starting
conditions after attrition. The report checks matching IDs, seeds, armour,
wind, aim error, equipment settings and threat. Every comparison uses a
separate in-memory battle.

- [First experiment](../tools/combat-candidate.json) scales protected building
  armour and AI target priority by threat. Fortress settings scale command
  accuracy and damage and add missile salvos. Extreme command settings stay
  unchanged as a control.
- [Second experiment](../tools/fortress-pressure.json) tests Moderate, High and
  Severe fortresses. It also scales AI aim error throughout those battles,
  including any support using the shared difficulty function. Neither profile
  changes fortress HP, normal missions, save data or the shipped game.

## Build 0190 findings

The [full tables](combat-results-0190.md) cover 5,520 control battles and
1,011 paired experiments. All 89 original seed-42 scenarios reproduced every
original field. Across the matrix 218 battles inherited a prior record and
the bot used 3,628 equipment items.

1. **Start with building defense.** The unit survived 316 of 322 failed
   objectives. There were 54 first-round failures, including 24 at Nivarra.
   On the 288 matching fresh starts the experimental profile moved wins
   from 132 to 194 and first-round losses from 27 to zero. Test the profile
   in actual play, particularly Nivarra and the Energy Crisis relay.
   The bot still won only 7 of 30 Extreme defenses.
2. **Keep fortress tuning separate.** No Low through Severe fortress
   destroyed the attacking chassis in the 498 control battles. Twenty hit
   the cap. Extreme accounted for all 234 defeats and 112 more capped
   fights. The command center really does fire missiles (1,932 salvos).
   The first settings left total wins unchanged. The second reduced wins
   from 234 to 226 in 243 comparable battles. Even then Moderate was 77/77.
   Examine firing lanes, ground impacts and shield absorption before
   raising damage further. Avoid increasing durability or buffing Extreme.
3. **Preserve normal combat.** Low assaults had 801 wins in 876 battles.
   Later tiers vary substantially. Keep these as a control until human
   campaigns establish how skill, equipment and roster growth compare.

The optional profiles are proposals, with no game balance or release change.
