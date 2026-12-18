# Arcade balance validation

The comparison uses BUILD 0143 at main commit `0a7007d4f30db1538344499e908a74295941f855` and the BUILD 0144 combat implementation at `0cf244b7b7a9824be60e2c5b6dea1d1a7d9f6546`. Each build ran 15 isolated waves covering battles 1–15 and six progression runs per combat profile. The same seeds and alternating learning and practiced aiming policies were used. The practiced model uses shields, repair kits and refits. The learning model uses coarser aim and conserves specialist ammunition. The harness advances the real simulation and timer callbacks in isolated Chromium, and detects incomplete battles without advancing stalled turns.

[BUILD 0143 matched run](https://github.com/kromwe/iron-orbit/actions/runs/50216815104) · [BUILD 0144 matched run and browser screenshots](https://github.com/kromwe/iron-orbit/actions/runs/50217278746)

| Metric | Standard 0143 | Standard 0144 | DEV 0143 | DEV 0144 |
| --- | ---: | ---: | ---: | ---: |
| Isolated wins (15) | 13 | 15 | 13 | 14 |
| Isolated wins before first fortress (4) | 4 | 4 | 4 | 4 |
| Runs reaching first fortress (6) | 5 | 6 | 6 | 6 |
| Runs winning first fortress (6) | 5 | 6 | 6 | 6 |
| Runs reaching battle 10 (6) | 0 | 2 | 0 | 1 |
| Last battle reached per progression seed | 6, 9, 4, 7, 6, 8 | 8, 9, 8, 11, 8, 10 | 7, 9, 7, 6, 7, 9 | 8, 11, 7, 9, 6, 9 |
| Mean isolated battle rounds | 17.7 | 19.9 | 7.6 | 9.1 |
| Mean remaining armour | 195.4 | 222.8 | 81.5 | 76.9 |
| Mean unused finite ammunition | 5.33 | 4.93 | 7.13 | 6.93 |
| Player chassis losses in isolated battles | 24 | 18 | 29 | 19 |
| Energy Shield activations in isolated battles | 16 | 14 | 13 | 12 |
| Enemy attacks hitting a unit or structure | 91.5% | 81.2% | 89.2% | 75.2% |
| Player armour lost per enemy attack | 18.0 | 12.4 | 15.6 | 11.3 |
| Player armour lost per combat round from enemy attacks | 39.3 | 29.5 | 33.0 | 20.9 |
| Peak player armour lost from one attack | 92 | 92 | 95 | 92 |
| Mean mechs per non-fortress battle | 2.83 | 2.83 | 2.83 | 2.83 |
| Mean vehicles per non-fortress battle | 2.00 | 1.92 | 2.00 | 1.92 |
| Non-fortress lineups with multiple heavies | 2 | 0 | 2 | 0 |
| Non-fortress lineups with multiple EW mechs | 0 | 0 | 0 | 0 |
| Salvage expeditions | 55 | 64 | 52 | 57 |
| Armour recovered at docking | 13.0 | 336.0 | 18.7 | 53.0 |
| Ammunition recovered at docking | 51 | 50 | 29 | 36 |
| Crimson / Obsidian / Iron / Helix appearances | 1 / 5 / 5 / 3 | 4 / 5 / 3 / 1 | 1 / 5 / 5 / 3 | 4 / 5 / 3 / 1 |

Hit rate counts complete enemy actions hitting any unit or structure, including attacks between factions. Incoming damage counts actual player armour lost during those attacks, after shields. Persistent ground hazards are excluded from that attack-specific metric. Each standalone wave starts with a fresh roster. The progression fixtures retain ammunition, armour and reserves. No progression run reached battle 15. The isolated waves still exercise every battle number through 15. In the standard profile the first fortress was won in all six updated progression runs, and two runs reached battle 10 compared with none before. The sample is too small to estimate a population win rate or determine subjective difficulty.

A candidate DEV seed exposed a missing player turn after a disarmed Scorpion completed movement. The movement callback called turn settlement because no weapon was usable. The frame loop then settled the next turn a second time. The fix checks that the same battle, round and pilot still own the action before frame-level settlement. The browser regression finishes the Scorpion's movement with its cannon destroyed and asserts that the player receives the next turn. Both profiles completed all 21 fixtures after the correction.

The formation regression sampled 2,000 seeded four-mech formations across the four factions. It found all eight requested mixes, with at most one heavy or superheavy and one EW mech. It also checked unlocks through battle 15, adjacent duplicate avoidance and no consecutive extreme encounters. The Orbital Strike regressions cover target class, beam falloff, friendly-fire reporting and existing fortress protections. Match pacing, readability and physical Steam Deck and iPad controls still need playtesting.
