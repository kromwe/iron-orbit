# Iron Orbit v2.19.7.1 destruction validation

BUILD 0139 · cache v138

## Reproduction and changes

The [main-branch Behemoth reproduction](https://github.com/kromwe/iron-orbit/actions/runs/50151887433) used the real swept projectile step to kill a mech and cut about 29 pixels into the terrain beneath it. A second projectile deepened the center to about 63 pixels below its initial height in the later-impact case. The original player save was unavailable. Main rendered the dying unit from the newly lowered terrain support without storing a pre-impact base. A horizontal silhouette could rest on the crater lip while much of the hull extended above the pit.

The new visual origin is captured before excavation. Wrecks tend toward terrain support using local visual gravity and chassis mass. The support search uses opaque sprite outlines. When a later crater lowers the support, the wreck falls again from its last rendered position. Independent components retain their existing world position records. The revised Hellfire rig separates into its approved sprite layers. Executor uses its original sprite-local origin, while Leviathan's contact samples include the visible outer armour. These are visual positions and do not change collision, combat gravity, or Scavenger eligibility.

## Validation matrix

Each chassis ran flat, uphill, downhill, crater-bottom, crater-wall, fatal-cut and later-cut scenarios in both directions, for 210 fatal projectile fixtures. The left-facing pass uses vacuum and prior damage and the right-facing pass uses an atmosphere. The uphill atmospheric fixture uses 1.15 g, vacuum uses 0.50 g, and the remaining atmospheric fixtures use 1.00 g. The vacuum wall case also uses reduced motion. Stalker and Jackal receive direct fatal hits while airborne in wall fixtures, with a separate ground impact beneath the fall. The tests use the game's swept projectile step with a controlled final flight segment, rather than an automated aiming policy.

Signed contact gaps below are in battlefield pixels. They measure the closest opaque wreck pixel to the terrain profile with smoke and flames excluded from the mask. Small negative values reflect the sampled terrain edge and antialiasing tolerance. The mask checks contact at settled ticks 110 and 210, including the second impact at tick 120 in the later-cut case. The visual capture inspects the body posture and disconnected parts in addition to the numeric contact check.

| Chassis | Scenarios passed | Closest contact gap in pixels | Defect or change |
|---|---:|---|---|
| Vanguard | 14/14 | -0.1 to 1.4 | Captured the pre-impact pose and eased the transition into the grounded wreck. |
| Marauder | 14/14 | 0.4 to 1.8 | Uses the shared gravity-driven wreck pose. |
| Titan | 14/14 | 0.3 to 1.6 | Uses a heavier settling rate and terrain-fitted resting angle. |
| Longbow | 14/14 | 0.0 to 1.6 | Fits the existing wide wreck silhouette to the grade. |
| Phantom | 14/14 | 0.1 to 1.7 | Preserves the light silhouette and settles after later erosion. |
| Behemoth | 14/14 | -0.1 to 1.7 | Reproduced the fatal crater on main. The replacement pose now falls toward revised support. |
| Stalker | 14/14 | -0.4 to 1.0 | Uses pre-impact altitude and keeps an already separated weapon out of the final hull. |
| Jackal | 14/14 | -2.1 to 1.4 | Preserves airborne crash salvage and transitions to a layered wreck when an arm is already lost. |
| Enforcer | 14/14 | -0.7 to 2.5 | Folds the surviving rig during collapse. The detached shield remains independent. |
| Juggernaut | 14/14 | -0.9 to 1.4 | Uses a folding heavy rig. Expanded the composite outline so hanging armour is not clipped from collision sampling. |
| Hellfire | 14/14 | -1.0 to 0.8 | Replaced the crouched wreck with individually falling chassis, legs, arms and missile banks. |
| Spectre | 14/14 | 0.0 to 0.6 | Retains the existing articulated collapse and adds terrain-following settling for individual fragments. |
| Scorpion | 14/14 | 0.1 to 0.8 | Retains the approved articulated collapse. Settled pieces respond to subsequent craters. |
| Executor | 14/14 | -0.5 to 0.5 | Uses the original sprite-local origin when measuring opaque wreck fragments. |
| Leviathan | 14/14 | -0.7 to 0.5 | Uses the visible sprite outline where the authored hull does not cover outer armour. |

### Visual and compatibility evidence

The [contact sheets and short recordings](https://github.com/kromwe/iron-orbit/actions/runs/50154723126/artifacts/17161703794) include before, fatal impact, mid-collapse, terrain impact, settled and persistent effects for each of the 15 chassis. These recordings use fixed-step sampled frames to make comparisons reproducible. Visual review checked wreck contact, the independent fragment silhouettes and localized effects. Existing quadruped checkpoint and both Campaign/Arcade reserve browser checks ran separately. The matrix pairs environmental settings with facing, rather than running every possible cross-product. Native Steam Deck performance and human playtesting remain unverified.

## Fortress victory and aircraft

Destroying the Command Center establishes fortress victory without waiting for surviving aircraft. Active attack and evasion state is cleared. The remaining craft animates through a presentation-only withdrawal along a clearance-aware route. Withdrawal has no bearing on scoring, the cinematic or turn scheduling. Aircraft killed by the same strike still crash and remain eligible for salvage. Existing salvage operations continue.

The browser and deterministic tests covered approaching, hovering, attacking and already-departing aircraft in Campaign and Arcade. They also covered a single Orbital Strike destroying both the Command Center and an aircraft, preserving crash salvage. Normal battles still wait for eligible surviving aircraft.

[Final CI](https://github.com/kromwe/iron-orbit/actions/runs/50154723126) passed the configured regression suite, 370 digests, all rendered contact and withdrawal cases, the quadruped restore checks, and Campaign and Arcade reserves at 1280×800 and 1112×834. The optional historical v2.8.4 physics comparison was unavailable.
