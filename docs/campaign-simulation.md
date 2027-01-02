# Campaign simulation pilot

This developer command starts immediately after tutorial completion. It uses the two starting chassis, real sector prerequisites, one-attempt rules, battle engine, reserves, equipment, salvage, planetary refits, progression rewards and reconstruction. Each deployment runs in an isolated VM. Strategic state is passed to the next deployment. Browser storage and game saves are never used.

## Reproduce

Use Node 24 from the repository root. Arguments are first seed, route, maximum aiming error, consecutive seed count and output format. Output is one JSON object per campaign. The report command streams detail files and rejects duplicate route, seed and error combinations. Keep generated data outside the repository.

```sh
set -e
node tests/simulate-campaign.cjs
output=$(mktemp -d)
for route in gradual alternate invasion; do
  for error in 2 5; do
    node tools/simulate-campaign.cjs 42 "$route" "$error" 2 detail > "$output/$route-$error.rows"
  done
done
node tools/campaign-report.cjs "$output"/*.rows > "$output/report.json"
```

For larger samples, batch distinct seed ranges into separate files. Run this separately from PR validation. A count of 200 per route and error combination produces 1,200 campaigns. Use the same game revision and settings to reproduce a result. The exported start, step and report functions also support saving and resuming a JSON copy of the simulator state between battles.

- Gradual sorts sectors by initial threat, then chooses the lowest threat available objective within each.
- Invasion starts with the highest threat sector. It uses the same local objective selection.
- Alternate uses authored order for both decisions. Routes can converge on the same missions.
- The pilot selects the first operational chassis in acquisition order, accepts the first available reserve, spends repair materials in loss order and chooses the first eligible ammunition upgrade. It uses the encounter bot with equipment enabled, plus drone recovery and reserve deployment. It does not model human aiming, strategic retreats, jump tactics, manual resupply or an optimal loadout.
- Aim error is the maximum variation in degrees and power points. It is not a human skill rating. Capped battles stop that route without assigning a win or loss. Limits are 60 rounds or 40,000 ticks per battle and three times the catalogue length per campaign. Standalone encounter limits remain unchanged.
- A victory represents campaign completion under the game's rules. Failed one-off objectives can close permanently. The report counts objectives lost while the chassis survived, recovery deliveries, materials earned and spent, chassis losses, empty limited-ammunition slots at battle end, unlock intervals and restoration times. Mission loss totals depend on exposure. Check attempts and the individual histories before inferring a difficulty spike.

## Pilot results

Local gameplay revision 6954cf5 (PR #217), seeds 42 and 43. These repeated encounters are a smoke test. They cannot estimate human win rates.

| Route | Aim error | Campaign victories | Defeats | Unresolved | Losses in settled battles | Restored |
|---|---:|---:|---:|---:|---:|---:|
| Gradual | 2 | 2 | 0 | 0 | 42 | 32 |
| Alternate | 2 | 2 | 0 | 0 | 42 | 33 |
| Invasion | 2 | 0 | 2 | 0 | 4 | 0 |
| Gradual | 5 | 0 | 1 | 1 | 14 | 10 |
| Alternate | 5 | 0 | 1 | 1 | 7 | 2 |
| Invasion | 5 | 0 | 2 | 0 | 4 | 0 |

All four victories resolved 115 missions across 20 sectors. Invasion runs exhausted both units in five to seven battles. With higher error, both non-invasion routes exhausted their reserves on Breadbasket's port mission in seed 42. In seed 43 they reached the 60-round cap at the Extreme Throneglass fortress, after 13 and 16 resolved sectors. Throneglass also cost one chassis on Alternate and two on Gradual before the cap. The report records these separately as `pendingLosses` and preserves the prior settled roster. Inspect these two missions in human play. Compare more seeds before adjusting either.

## Comparing commander decisions

The final optional argument selects a commander. Existing commands and checkpoints without a commander keep the original `baseline` behavior. Use `tactical` for the new policy. The route controls where to go, independently of which commander fights. Both use the same initial roster, campaign rules, weapon restrictions, ballistic predictor, aim noise and stopping limits.

```sh
set -e
out=$(mktemp -d)
for commander in baseline tactical; do
  for route in gradual alternate invasion; do
    for error in 2 5; do
      node tools/simulate-campaign.cjs 42 "$route" "$error" 5 detail "$commander" > "$out/$commander-$route-$error.rows"
    done
  done
done
node tools/campaign-report.cjs "$out"/*.rows > "$out/paired.json"
```

The tactical commander makes the following choices.

- Rank eligible starting and reserve units by remaining armour, usable ammunition, equipment and mission fit. Give mobility more weight in field battles, blast coverage in convoy and protection missions, and heavy firepower in sieges.
- Prioritize mission targets, exposed command centers, armed structures and threats to protected assets. Discount incidental vehicles whose fire cannot drain a shield. Consider ammunition cost, target health, clustered enemies and nearby protected assets when selecting a weapon.
- Check the best three firing solutions with small variations in power and elevation. Penalize predicted friendly contacts. The actual aim roll is drawn after the decision. Collateral damage and misses remain possible.
- Use legal jump destinations to gain elevation or separation. Request emergency resupply when eligible. Use orbital power cells when one can finish charging the strike. The existing systems, shield and armour checks still apply.
- Prefer ammunition upgrades that suit the mission. Spend recovery materials on eligible chassis closest to restoration, within the existing per-refit limits.

The mixed report accepts historical baseline files and separates the two commanders. It counts starting chassis for both. Tactical rows add reserve selections, relocations, hovers, resupply requests and deliveries, orbital cells and shots by weapon. A shot counts one firing action regardless of projectile count. The existing deliveries field counts scavenger visits.

Match seeds, route, error and game revision before comparing. Compare mission exposures too. The same seed can lead to different losses, reserve choices and later encounters. These policies use heuristics and have no calibrated relationship to human skill. They cannot establish that an encounter is impossible. Keep campaign runs separate from required PR checks.

### Paired reference run

On the gameplay revision used by #219, the five seeds above produced 8 campaign wins, 19 defeats and 3 capped runs for baseline, against 14 wins, 15 defeats and 1 capped run for tactical. Both lost all ten hardest-first campaigns. These counts use the original 60-round limit throughout. Keep longer diagnostic replays separate.

On gradual and alternate routes the tactical commander won 387 of 390 fortress battles and 159 of 236 protection battles. These include reserve deployments. Compare first-unit losses, damage taken and duration alongside final victories. A heavily damaged roster can still win a fortress and fail a later battle. The five seeds are a regression reference, not a human difficulty target.
