# Iron Orbit Balance Standard

Revision 1 · Campaign · BUILD 0190 baseline

Use this internal standard to review changes to weapons, chassis, equipment,
AI, terrain, objectives and campaign progression. The targets are design
goals. The game never adjusts an encounter to force a result. Preserve free
sector selection. A starter chassis entering Extreme territory is a useful
stress test and belongs in a separate cohort.

## First-attempt mission targets

Measure the fraction of first attempts won by people using a force reasonably
equipped for the threat. Before a test, record expected chassis access, prior
damage, ammunition, equipment, reserves and player experience. Report new and
experienced players separately. Keep failures where the chassis survived.
Report disconnects, abandoned attempts and missing outcomes separately.

| Threat | Normal assault | Building protection | Fortress |
|---|---:|---:|---:|
| Low | 90–95% | 85–90% | 80–85% |
| Moderate | 75–85% | 70–80% | 65–75% |
| High | 60–70% | 55–65% | 50–60% |
| Severe | 45–55% | 40–50% | 35–45% |
| Extreme | 30–40% | 25–35% | 20–30% |

Group colony, infrastructure and relay hold missions under protection.
Review convoys, rescues, commander missions, joint operations, ambushes and
contested battles separately until playtests establish appropriate targets.
Arcade and Local need their own baselines.

## Fairness and pacing

- Target zero unavoidable failures and zero first-round building protection
  losses. Replay every early loss. Inspect turn order, starting terrain,
  blast radius and enemy focus fire. Try a different first shot or threat
  priority before concluding that a scenario is unwinnable.
- No mission should require perfect accuracy. Demonstrate a viable response
  with plausible aim error. Where alternatives are available, document two
  viable approaches and how chassis strengths affect the choice.
- Target a median victory round of 5–12 for normal assaults and 8–20 for
  fortresses. Record the longest encounters and check for stalled battles.
  Keep authored survival timers separate.
- Keep unresolved simulations below 1% overall. Break them down by objective
  and tier. Replay capped cases with a longer limit and investigate engine
  stalls separately. Never score a timeout as a loss.

## Change review

1. Record build, scenario seeds, objective, threat, starting roster and policy.
   Repeat on the same inputs after changing one family of settings. Keep an
   unaffected mission family as a control.
2. Compare wins, losses, unresolved cases, duration, remaining armour and
   equipment use. Inspect the first actions in protection losses and weapon
   uptime, missile use and damage in sieges. Save the worst reproducible seeds.
3. Use [the data file](balance-standard.json) and the advisory command below
   for the original simulator's JSON or the expanded matrix summary. Include
   sample sizes. The lower bound counts only confirmed wins. The upper bound
   allows every capped case to become a win. These are bounds on simulated
   outcomes, not statistical confidence intervals.
4. Play representative missions with people before approving changes to live
   difficulty. Document deviations and reasons. Preserve the previous reference
   and version any revision to the targets. Never retune automatically.

```sh
node tools/simulate-combat.cjs --group protection --json | node tools/balance-review.cjs
node tools/balance-review.cjs results/summary.json
```

## BUILD 0190 priorities

The expanded control sample produced 138 unresolved encounters out of 5,520
(2.50%). Fortresses accounted for 132. Protection missions produced 54
first-round losses in 576 trials. Begin with Nivarra and the Energy Crisis
relay. Check the experimental protection profile with human players.
Investigate why Moderate and High fortresses deliver little damage before
increasing fortress durability. Keep normal missions as the comparison group.

## Planned full-campaign simulation

The current measurements cover encounters. The next simulator should follow
the actual strategic mission graph from tutorial completion to victory or
defeat. Simulate thousands of seeded campaigns across gradual progression,
early high-threat entry and alternate routes. Follow prerequisites and
permanent one-off failures. Carry the real roster, damage, ammunition,
equipment, reserves, material allocation, planetary refits and reconstruction.
Checkpoints must reproduce the route and outcome without touching real saves.

Report completion rates and reasons for defeat by route and skill. Track
chassis losses, first acquisition and time between unlocks, salvage earned
and spent, time to recommission, ammunition shortages, difficulty spikes and
blocked routes. Include example seeds for outliers. Compare human playthroughs
before setting campaign completion targets.
