# Player energy shield in BUILD 0141

Ballistic direct hits, splash and fragments share the shield damage resolver. Aircraft use the same resolver after swept projectile contact. Fortress weapons use the ballistic path. Aircraft impacts keep their existing damage footprint, and lingering ground hazard ticks retain their existing rules.

The old resolver marked every hostile attacker as a charge-consuming hit and applied the stage fraction to incoming damage. As the shield weakened, hits therefore damaged armour as well as spending a charge. The new resolver blocks hostile impact damage at all six active stages. Ground vehicles and the Viper helicopter leave the stage unchanged. Mech, fighter, bomber and fortress attacks spend one stage when their salvo finishes, provided at least one projectile connected. Aircraft now settle the charge at the action boundary. Misses and contacts with zero damage leave the stage unchanged. Self-inflicted damage and enemy shields retain their existing calculation.

The HUD and Kristin use the nominal strength stage. Electronic interference still dims the shield visually and affects fractional absorption for other damage sources. The HUD continues to show the recorded stage, and the active shield blocks hostile impacts during interference. The initial and subsequent percentages are 100%, 83%, 67%, 50%, 33% and 17%. The HUD briefly displays SHIELD DEPLETED after the final stage and Kristin plays the existing offline recording once.

The impact recorder retains multiple distinct contacts in the same simulation tick, with one impact sound per tick and up to four visible ripples. The final contact remains visible as the dome collapses. Checkpoints retain the current stage and inventory using the existing schema.

## Validation

- The Developer Toolkit ran 38 configured suites. Release integrity verified 371 digests, with no differences after regenerating the hashes. The optional Phase 1 comparison requires a separate historical checkout.
- Isolated Chromium passed Campaign, Arcade and fortress shield combat at 1280×800 and 1112×834. Coverage includes direct hits, splash, the 12-rocket Barrage salvo, mixed factions, Viper turn and attack, partial-stage checkpoint restoration, Scavenger equipment delivery, HUD labels and Kristin announcement dispatch. [Chromium run](https://github.com/kromwe/iron-orbit/actions/runs/50180869671)
- The existing browser regressions passed shield geometry for all six player chassis at five aiming angles, rival-faction and checkpoint checks, and fortress withdrawal. [Regression and browser jobs](https://github.com/kromwe/iron-orbit/actions/runs/50180083269)
