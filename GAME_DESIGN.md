# Game design

This document describes the implemented v2.8 game. Planned mechanics are in [Roadmap](ROADMAP.md).

## Battles and controls

Choose a chassis, aim with the angle and power controls, select a weapon, and fire. On desktop, the arrow keys adjust aim and power and Space fires when focus is outside a form control. Local multiplayer supports two to eight combatants on the same device, with per-opponent chassis selection and optional AI. Its battlefields are Highlands, Desert, Ruined city, and Lunar frontier.

The six chassis are Vanguard, Marauder, Titan, Longbow, Phantom, and Behemoth. They have distinct maximum health, art, muzzle geometry, and loadouts. Each has Rail Mortar and three chassis-specific weapons. The three specials use limited ammunition. Weapon data governs blast radius, damage, and shot category, including three spread shots for the multi-projectile category.

World gravity and wind affect projectile flight. Hits apply distance-based blast damage, can affect nearby units including the shooter, and can carve terrain. Turns advance among surviving units after projectiles resolve, with wind changing when play wraps into the next combat round. A local battle ends when at most one unit remains. AI searches candidate shots and applies difficulty-dependent aiming error and weapon choice.

## Campaign and supply

A new campaign generates eight to twelve chapters, selecting biomes with no immediate repeats. Chapter briefings offer a convoy protection or interception choice. The route and choices affect later briefings and deployment. Campaign victories unlock the next chapter until the final battle. Clearing a chapter carries forward the player's ammunition and awards credits based on the prior choice. Losing the player unit ends the campaign battle in defeat.

When a living human-controlled mech drops to 35% health or lower, the supply delay can count down during active projectile simulation. The aircraft flies across the field. A human projectile interception can restore health and replenish special ammunition up to each weapon's limit.

## Presentation and saves

Canvas draws the battle, terrain, mech and weapon art, HUD, previews, and briefing scenes. Web Audio synthesizes effects. The game saves deployment and completed turns to the browser's local storage. Returning to the menu during a shot can discard the shot and resume from the last saved turn.
