# Player energy shield in BUILD 0141

Ballistic direct hits, splash and fragments share the shield damage resolver. Aircraft use the same resolver after swept projectile contact. Fortress weapons use the ballistic path. Aircraft impacts keep their existing damage footprint, and lingering ground hazard ticks retain their existing rules.

The old resolver marked every hostile attacker as a charge-consuming hit and applied the stage fraction to incoming damage. As the shield weakened, hits therefore damaged armour as well as spending a charge. The new resolver blocks hostile impact damage at all six active stages. Ground vehicles and the Viper helicopter leave the stage unchanged. Mech, fighter, bomber and fortress attacks spend one stage when their salvo finishes, provided at least one projectile connected. Aircraft now settle the charge at the action boundary. Misses and contacts with zero damage leave the stage unchanged. Self-inflicted damage and enemy shields retain their existing calculation.

The HUD and Kristin use the nominal strength stage. Electronic interference still dims the shield visually and affects fractional absorption for other damage sources. It does not display an unrecorded strength percentage or let hostile impact damage through an active shield. The initial and subsequent percentages are 100%, 83%, 67%, 50%, 33% and 17%. The HUD briefly displays SHIELD DEPLETED after the final stage and Kristin plays the existing offline recording once.

The impact recorder retains multiple distinct contacts in the same simulation tick, with one impact sound per tick and up to four visible ripples. The final contact remains visible as the dome collapses. Checkpoints retain the current stage and inventory using the existing schema.
