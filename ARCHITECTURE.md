# Architecture

Current implementation: v2.23.1.4 / BUILD 0187. Iron Orbit uses static HTML and CSS, classic scripts sharing browser state, Canvas 2D for battles, DOM and SVG for strategic charts, and Web Audio for music, effects and Kristin speech.

## Systems

| Paths | Responsibility |
| --- | --- |
| `js/config.js`, `js/combat-balance.js`, `js/force-registry.js` | Public unit names, stable seats, arsenal and equipment data, formation weights, doctrines, faction identities and relations. |
| `js/game.js`, `js/ui.js`, `js/ai.js` | Deployment, the fixed-step combat loop, action settlement, HUD and input routing, and scheduled enemy actions. |
| `js/turn-rotation.js` | Rotates eligible stable roster seats, caps hostile turns and tracks actor clocks in ordinary Campaign and Arcade combat. |
| `js/combat.js`, `js/collision.js`, `js/terrain.js`, `js/atmosphere.js` | Launch and swept contact, damage and salvage, excavation, gravity and wind, and the neutral-conditions aim preview. |
| `js/campaign-content.js`, `js/sector-campaign.js`, `js/strategic-chart.js`, `assets/campaign/` | Authored sector libraries, deterministic campaign snapshots, map layout and navigation, dispatch, ownership and progression. |
| `js/campaign-regions.js` | Seeded faction territories and persisted Campaign encounter plans. |
| `js/campaign-threat.js` | Deterministic predeployment intelligence derived from mission assignments, fleet data and pending objectives. |
| `js/campaign-objectives.js`, `js/campaign-mission-art.js` | Ordinary Campaign mission rules, passive targets, reinforcement and convoy motion, display and collision geometry derived from mission art. |
| `js/rendering.js`, `js/deployment.js`, `js/ground-vehicles.js`, `js/aircraft.js` | Battlefield drawing, world-space placement and terrain clearance, support unit action and wreckage. |
| `js/supply.js`, `js/field-manual.js`, `js/controller.js` | ER-81 state and rendering, player instructions, input scopes and gamepad parity. |
| `js/storage.js` | Validates automatic and manual Campaign checkpoints separately from other operations. |
| `js/audio.js`, `js/combat-computer.js`, `js/voice-clips.js` | Web Audio activation and gain, prioritized Kristin announcements, reusable phrase IDs and lossless bank playback. |
| `js/register-sw.js`, `sw.js` | Verified release shell, on-demand content-addressed media and explicit offline preparation. |

Stellar activity uses CSS-only rotation and opacity layers inside each fixed system-map star. The viewport geometry pass never runs from the stellar animation. Campaign threat is derived when strategic panels open and shared by destination labels and intelligence readouts. Strategic charts reserve the intelligence panel envelope and selected-marker clearance when placing labels. Changing focus updates styling. Layout runs when a chart opens, its viewport changes, or the player pans to reveal offscreen destinations. The galactic preview and battle deployment share the seeded regional plan. New snapshots persist ownership, force choices, support policies and fortress supply. Old snapshots keep their original encounter generation. Threat ratings are derived from pending objectives and are never stored. See [threat assessment](docs/campaign-authoring.md#threat-assessment).

## Campaign progression

`js/campaign-progression.js` owns progression rules, tutorial state, material costs, reward claims, faction report data and recommissioning. Campaign combat uses the existing runtime. The introductory battle has one ordinary hostile on a registered Highlands battlefield and is excluded from sector liberation. `sector.completed` records successes. When a one-time opportunity fails, `sector.resolved` records ordered terminal outcomes and `sector.failed` records failures. Map focus and deployment share one eligibility rule. Briefing playback is optional: Deploy closes the strategic view, invalidates its narration monitor, and stops or removes all queued strategic voice clips before battle startup. Mission order is a display preference. Scoped assault gates count successful mandatory operations and resolved optional opportunities. Victory rewards use success. The separate arrays preserve old saves. Strategic saves commit the roster, resulting destination, materials and claims together. Each chassis record holds its armour, component damage, ammunition, weapon upgrades and tactical inventory. Lost chassis keep a nondeployable inventory archive. Legacy shared supplies are assigned once to the saved carrier. Reserve deployment reads the replacement chassis record, while strategic materials belong to Iron Orbit.

## Runtime and persistence

The HTML order defines classic-script dependencies. Title and Mission Control load before optional campaign libraries and media. Campaign briefing warms the selected battlefield, relevant sprite families and voice banks. Full terrain and strategic views use lazy loading and bounded caches. Keep source artwork and recordings out of runtime manifests.

The simulation runs at 60 Hz with a capped elapsed contribution per frame. Projectile, movement or scripted action owns its tick until settled. Convoy movement retains its active turn. Convoy battles smooth their initial route after deployment pads are applied. Transport art and collision share the terrain-aligned pose. The final motion tick clears the motion state and settles exactly once before ordinary combat can resume. A pause freezes simulation and preserves the AI's remaining delay. Resume resets the frame anchor and rearms that delay. Reserve deployments and pending recovery stay within the current match. The last Campaign loss writes a terminal record to the Campaign slot before the defeat cinematic. The record blocks Resume and takes precedence over legacy manual Campaign saves until a new Campaign is saved.

The scheduler settles an action only after its projectiles and motion complete. Stable ground seats index the roster, reinforcements append and reserves replace seat zero. An aircraft sortie spends one hostile action. An unsuccessful dispatch check spends none. Scripted convoy movement does not spend a hostile action. The battlefield clock drives objectives, aircraft dispatch, weather and logistics. Actor clocks drive readiness, component recovery, temporary interference and hazard ticks. Battle saves carry the cursor, active seat, elapsed opportunities, cycle and interval state. Legacy battle saves seed the rotation at the saved seat and translate active hazard lifetimes into actor clocks. Fortress, Local Multiplayer and specialized DEV modes retain their prior scheduler.

Live projectiles and AI predictions share muzzle geometry, ballistic integration and swept collision. The central aiming reference uses 1.00 g and zero wind. The last salvo uses actual recorded points. Mission objects participate in the same collision and impact paths. Their intact alpha silhouette supplies the segmented hit geometry, and the wreck sprite retains the ground anchor.

Campaign stores one verified snapshot under `ironOrbitCampaign`. Automatic checkpoints capture the initial chart, the settled post-result destination and confirmed strategic exit. A mandatory capacity reward choice is saved as a settled combat result until the player makes the selection. Mission completion and the planetary refit ledger are committed after rewards. A manual save between actions writes the same slot. Existing Campaign records in `ironOrbit2Manual` remain readable and are migrated before a non-Campaign operation replaces that legacy slot. Writes validate the new snapshot before replacing the previous valid value. Failed writes leave the previous checkpoint intact, and exit confirmation stays open for a retry or cancel. The service worker never accesses these saves.

Use the [in-game manual](js/field-manual.js) and [game design](GAME_DESIGN.md) for current rules, [campaign authoring](docs/campaign-authoring.md) for schemas and the [Toolkit release checklist](tools/README.md#release-checklist) for verification and documentation maintenance.

## Historical architecture notes

The dated sections below describe implementation at the named build. Use the current overview and focused subsystem guides for production behavior.

## Mech damage rendering

Positive HP loss queues a short hit effect alongside the existing floating number. The transition from positive HP to zero queues a single destruction burst. Subsequent impacts skip the destroyed unit under the existing collision and damage rules. The game ticks these effects at 60 Hz and pauses them with the rest of the battle. The hit queue and visual tick reset on deployment and load.

The battle renderer derives the wear stage from current HP. It lazily caches alpha-clipped scorch and plating marks on a small offscreen Canvas per chassis and stage. Smoke, electrical sparks, fire, and bursts use deterministic drawing functions and the visual tick. Neither the cache nor the effects use gameplay randomness. At zero HP, the renderer draws the chassis as a collapsed, charred wreck and skips the overhead HUD. Wrecks are visual only and reconstruct from the unit's saved HP and facing without an explosion. Menu previews and briefing scenes use the original art.


## Release caching and the v2.9.2 investigation

A live GitHub Pages check found `Cache-Control: max-age=600` on the project HTML. The HTML, worker, UI, combat, and damage script bytes sampled at the time matched approved commit `39ee9138b19cb66c02459dacc47803aeae76189a`. The earlier iPad responses were unavailable. A stale release is consistent with the four missing behaviors. Mixed HTML and scripts were also possible under the old policy because asset URLs were reused, the worker fetched cache misses from the network, and `skipWaiting()` plus `clients.claim()` could switch the worker beneath existing pages. The original incident cannot distinguish an entirely stale release from mixed files.

GitHub Pages publishes a deployment after the source changes, and publishes asynchronously. The browser's service-worker lifecycle adds a separate waiting period before a new release can control a page. [GitHub Pages deployment timing](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site) · [Service-worker update lifecycle](https://web.dev/learn/pwa/update)

For v2.9.3, the HTML pins stylesheet and script URLs to the release and supplies their Subresource Integrity hashes. The worker atomically precaches the shell, manifest, runtime files and assets. The worker verifies the SHA-256 hashes of the shell, manifest, CSS, and JavaScript. If any required fetch fails or any checked bytes differ, the existing worker stays active. Cache misses for checked paths can only fetch the same verified bytes. First-time visitors with incompatible dependencies see a load error with Deploy and Load disabled.

A verified worker waits for the old controlled pages to close. The game shows a passive notice in Mission Control and the pause menu when it detects a waiting update. There is no forced reload, and cache activation only deletes the explicitly listed old Iron Orbit caches. It never reads or changes localStorage. Saves live in the same browser storage context across this update.

To prepare a subsequent release, advance the displayed version, asset query suffixes, `RELEASE`, and the cache name, and add the superseded cache to the retirement list. Refresh the CSS and JavaScript digest attributes in the HTML. Then compute the worker's expected digests from the final HTML, manifest, CSS and JavaScript bytes. Generate a digest with `openssl dgst -sha256 -binary path/to/file | openssl base64 -A` and prefix it with `sha256-`. Confirm with `node tests/release-integrity.cjs`, and test failed and successful upgrades against the previously deployed worker. If caching appears stale on iPad, verify the displayed version, save if possible, then close all Iron Orbit pages and reopen online. Preserve website data to keep the manual save.

## v2.9.4 collision and terrain baseline

Through v2.9.3, flight tested the projectile's end point once per 60 Hz tick. Mech collisions shared a 36 × 50 px rectangle near the feet, regardless of silhouette, chassis, or facing. Thin terrain and body sections could lie entirely between tested points, and the first five ticks excluded every mech. The AI called the same end-point predicate, but neither path found the crossing point. Splash centered 25 px above the ground, so that same falloff would severely discount a direct hit high on the new body geometry.

The terrain was rendered as a polyline, while collision rounded x to one sample. Excavation used an absolute semicircle based on the projectile's end point, took the deeper of old ground and that profile, and hard-clamped each sample at the floor. On slopes, deep contacts and overlapping craters, this could produce abrupt shoulders and flat floors. The existing terrain array is the common source for rendering, collision and checkpoints.

### v2.9.4 collision and excavation

`js/collision.js` shares the original sprite aspect ratios with rendering. Each facing mirrors three convex sections around the sprite anchor. The sections approximate major armor and legs and leave out most small protrusions. Sweeps use an outer bounds check before clipping the segment to those sections. Both the live shot and the AI use the same earliest-contact solver. Terrain uses interpolation between samples, including the right edge. Only the firing unit is exempt from mech collision for the first five ticks. Aircraft retain their interception box and human-only eligibility and must be reached before a solid contact.

A directly contacted mech takes the weapon's existing listed damage, limited by remaining HP. Other mechs retain the existing distance falloff and blast radius. The AI retains its search grid, target policy, difficulty offsets, and weapon probabilities. It favors body hits over misses and separates grazing from centered hits in its ranking.

`js/terrain.js` applies a feathered bowl to the existing terrain samples. The width varies slightly on either side. Depth softens near the excavation limit, and a slope limit on fresh cuts protects steep overlaps. Excavation never fills terrain, and sprites retain their ground anchor without falling or taking environmental damage. Deterministic dust, debris and scorch use the existing effect timer and terrain palettes. No new visual state is serialized.

## Vanguard sprite rig and resupply notice

The Vanguard body uses the existing 104 px ground anchor and its source aspect ratio. The weapon is placed around pixel (68, 60.5) of its source image. Its rendered scale maps the horizontal barrel center at (326.5, 60.5) to the existing muzzle distance. The rig therefore shares the old mount with live and AI launches and the dotted reference. Only the Vanguard has the new body hull, and the weapon graphic remains outside the body collision geometry. In v2.9.7 all six chassis use the same sprite rig and independent wreck effects.

The resupply banner is transient UI state. It counts 300 unpaused 60 Hz ticks even between shots and clears early when turn rotation returns to its recipient. Starting or loading a battle clears the banner and ignores legacy banner fields. Supply state and awarded health and ammunition remain in the manual checkpoint. The release verifier also checks the three versioned prototype PNGs.

## Theme audio

The Web Audio context serves the theme and synthesized combat effects. The first permitted gesture resumes the context and requests the verified theme WAV. One in-flight fetch/decode and one looping buffer source serve every game screen. A separate gain node affects only music. Foreground and subsequent gesture handlers retry context resume after suspension or interruption without replacing the source. If loading fails, another gesture can retry. Combat audio remains available.

The paired range controls share the `ironOrbitMusicVolume` preference. This preference is outside the manual checkpoint. v2.9.6.1 uses a 20% default when a valid preference is absent. The original stereo WAV is versioned and verified in the service-worker precache. A full fetch and decode allows the same sample-based loop offline without media range requests.


## Chassis rendering and damage in v2.9.7

The roster loads eighteen PNGs as six sets of body, weapon, and wreck. `chassisArt` defines normalized anchors, weapon pivot and muzzle coordinates, main and secondary wear origins, and a wreck origin and intensity for each chassis. PNG dimensions supply the source aspect ratio for weapons and wrecks. Bodies retain the existing height, width, and ground anchor. The renderer scales and rotates weapon art to the existing `mount()` and muzzle vector. This keeps trajectories and collision data independent of render assets. Preview and briefing draws skip wear.

The prototype's cached soft sprites and analytic particles run on the existing fixed visual tick. The renderer mirrors each attachment with its chassis, adds a second origin at critical HP, and bends plumes using wind divided by the configured wind limit. The caches hold at most 12 particle textures and 24 living damage overlays. Wreck smoke, fire and embers are computed through the same renderer, including Vanguard. Deployment, manual load, and return to Mission Control reset battle-specific effects. Restore reconstructs persistent wear from HP and skips one-time hits and explosions. Save shape and music preferences are unchanged.

## v2.9.8 weapons

`config.js` pairs the original loadout entries with tactical profiles keyed by weapon name. Combat reads the two balance modifiers at impact. Launch speed, gravity, wind, swept collision and angle bounds still use the existing solver. `rendering.js` caches decoded images and uses a WeakMap for per-projectile cosmetic metadata. Recoil and discharge advance on fixed ticks, stop on pause and reset at battle boundaries. Effects use deterministic geometry and keep the baseline impact particle RNG calls in the same order. The selector derives counts and statistics from the active unit and the same configuration used by combat.

`audio.js` synthesizes event envelopes on the existing combat AudioContext independently of theme gain. No new audio downloads are required. The worker verifies the ordnance PNGs and the unchanged theme, waits for old clients to close before activating, then retires cache v13. Manual checkpoints and music preferences retain their existing keys and schema.

## v2.9.9 aiming and atmosphere

`js/atmosphere.js` owns the reference trajectory cache, wind intervals, warning clock, and DOM transition. The trajectory uses the live muzzle and launch velocity, neutral gravity of 0.23 Canvas pixels per simulation tick squared, and zero wind. The swept terrain routine evaluates each discrete flight segment across the piecewise-linear terrain. A side exit clips the trajectory without a reticle. Flight above the canvas can return to view under the existing projectile rules. Cache keys include terrain identity and excavation revision, chassis, facing, position, angle, power and weapon slot.

At turn wrap, the game first resolves shots and all immediate damage, then counts one surviving-combatant cycle. On a shift the next combatant stays selected, and firing and AI scheduling wait for the warning. The fixed-step loop drives the curve pulse and warning clock. The warning uses the permanent DOM indicator's actual rectangle and CSS transforms, so position is recalculated through a size change. Reduced motion replaces the travel with a shorter notification and HUD emphasis. UI rendering consumes no gameplay randomness.

The existing manual checkpoint key gains `windDuration` and `windRounds`. Older saves keep their normalized wind acceleration and start a five-round interval with zero completed rounds. Transient warning state is discarded on load and battle exit. The service worker uses the existing waiting lifecycle, verifies 58 resources and retires v14 once v15 activates.

## v2.9.9.1 wind HUD placement

The permanent DOM indicator is anchored to the original third tactical cell of the letterboxed battlefield canvas. A resize observer maps the canvas coordinate rectangle to the displayed viewport, and the warning uses the resulting indicator bounds. A new deployment samples wind once, then starts the same presentation used by subsequent shifts. Checkpoint restore clears the warning, and pause preserves its clock. Cache v16 verifies the same 58 release resources and retires v15 after activation.

## v2.9.10 combat profiles and manual

`config.js` owns the two HP multipliers and the `ironOrbitDevMode` preference. Deployment initializes each unit’s HP and max from its base chassis exactly once. A campaign captures its profile at the first briefing and carries it through mission advancement. Checkpoints add the profile identifier and profile version; loading keeps saved HP, max and ammunition and never recalculates them. Checkpoints without a profile are development-equivalent. The preference is independent of a loaded battle.

`field-manual.js` renders one selected section at a time into a native dialog and keeps section scroll offsets for the current page session. Shared gameplay prose is independent of the `controlProfiles` registry. Add a new control profile there when the corresponding platform input is implemented. Chassis stats come from `types` and the combat multiplier; weapon details come from `arsenal` and `weaponProfiles`, including the shared class and flight descriptions. Wind thresholds are derived with `windConditions`. Artwork uses the existing versioned paths and the browser image cache. The v18 service worker verifies 59 resources and retires both v16 and the earlier v17 review cache after clients close.

### Atmospheric briefing refinements

All four tactical HUD cells share a Canvas renderer for their chamfered panel, translucency, border, left rule and text layout. The DOM briefing animates its independent gravity and wind readings using centers derived from those same Canvas cell coordinates and the displayed letterbox. Its frame fades without moving. The permanent HUD remains present at every phase. The initial deployment displays gravity and wind from the new battle. Subsequent shifts reuse only the wind reading. Pause and checkpoint restore use the existing lifecycle.

### v2.9.11 orbital state

Combat keeps one charge ledger per projectile attack, including the three members of a spread. The fixed combat tick drives authorization, damage and turn completion. Manual checkpoints store charge and the spent flag on each mech; older saves start at zero and retain slot-indexed ammo. Authorization and beam state are transient. The guide uses its own gravity setting, independent of the live projectile solver.

### v2.9.12 systems and replays

Combat owns the chassis mount map and per-unit failure list, consumed threshold mask, and previous salvo. Weapon selection, firing, AI, and the orbital control share the same availability and power rules. The existing warning UI drains a consolidated fault batch at a turn boundary after any pending wind alert. The existing damage art and health HUD provide visible feedback. The same fixed clock freezes alerts on pause.

Manual checkpoints store up to three paths with 120 points each per unit. Restore validates the bounded arrays and starts older saves intact with empty history. Older saves mark already crossed bands as consumed. New battles reset both damage and history. The v20 worker retires v19 through the existing waiting lifecycle.

### v2.10 environment and terrain foundation

Environment definitions specify gravity, atmosphere, wind policy, weather, background and optional materials. Legacy biome keys, sector names and campaign routes remain valid. The renderer swaps in the supplied Khepri IX mining background and material textures. The other biomes retain their artwork. Lunar Frontier uses its existing 0.50 g and a vacuum profile, so new and restored battles have zero wind and no wind-shift scheduler. Other environments retain their gravity and wind calibration.

An offscreen 1100 × 510 terrain canvas is reused until the biome, heightfield identity or excavation revision changes. Only the heightfield feeds collision. Desert material layers and scorch are clipped to it. Save data holds up to 32 recent crater marks as optional cosmetic metadata; v2.9.12 saves retain their terrain geometry and begin with no stored marks. Seven ambient dust draws share three decoded sprites and advance on the fixed visual clock. Pause freezes the clock, and reduced motion suppresses dust. Debris reuses the impact-effect budget. Cache v21 verifies the new assets and retires v20 through the waiting lifecycle.

Desktop fixture measured 0.10 ms median and 0.30 ms p95 for Canvas command submission on Desert cache rebuilds. Warm blits were below timer resolution. These figures exclude GPU composition and device render latency.

### v2.10.1 planetary expansion

The environment selector comes from the configuration. All seven arenas are available in local play and ordinary campaign route generation. A new campaign draws from unvisited environments before repeating, while existing saved routes retain the missions already assigned. The renderer preloads battle backgrounds for campaign briefing reuse. Terrain materials and weather textures load for the active arena, and their readiness invalidates the existing terrain cache once. Switching arenas releases the renderer’s references to the previous terrain and weather assets. Heightfield collision, scar persistence and pause behavior retain their existing paths.

Weather styles are visual only and draw at most seven low-opacity sprites per frame. Reduced motion suppresses animated weather. Lunar Frontier retains vacuum with no weather overlay. In the desktop browser, 20 terrain rebuild command submissions per arena gave median times of 0.00–0.10 ms at timer precision, with a worst per-arena p95 of 0.20 ms. These timings exclude GPU composition and physical iPad frame latency. Offline cache v22 precaches all supplied art and retires v21 after activation.

### v2.11 tactical AI

The existing AI timer gates a bounded search of legal angle and power settings. Candidates use the live launch solver and swept terrain and chassis collision. A shortlist gets difficulty-specific refinement and small offset probes to favor forgiving shots. Weapon utility uses the same direct/splash damage formula, spread angles and orbital damage as live combat. It values results against vulnerable and damaged opponents, avoids self-damage and penalizes spending scarce ammunition. AI and human control share mount, power, targeting and communications restrictions.

Previous salvo end points and transient per-mech observations add a correction candidate after misses or changing winds. Restoring a checkpoint keeps the existing shot history; transient observations rebuild after the next AI shot. Campaign difficulty pacing is unchanged. The menu displays Normal and the checkpoint retains the historical Medium value. Search is bounded below 650 paths per turn and 450 ticks per path. Cache v23 retires v22 using normal waiting activation.

### Fortress missions

The classic script `js/missions.js` loads before `game.js`. A mission definition holds the layout, objective, sprites, collision bands, health multipliers and attack parameters. Standard skirmishes retain their existing campaign and local turn rules. Fortress Assault uses one human mech and one AI scheduling seat. The seat owns no battlefield geometry or mission health. Living structures supply geometry to the same swept collision solver that handles mechs and terrain.

The desert heightfield and fixed foundation are separate layers. Foundation, wrecks and shield art are decorative. Intact structures register calibrated hitboxes, and impacts use existing splash falloff and terrain excavation. A grouped alert queues behind an active wind warning and animates into the objective panel. The defense search reuses the flight integrator, terrain and swept collision, with a difficulty-specific grid and at most one attack per turn.

Checkpoints store the mission type and bounded health by structure ID in addition to the existing turn and combat state. Destruction, shield, power and objective completion derive from those values. Legacy checkpoints omit the mission field and restore a skirmish as before. Cache v24 verifies the sprites and manifest and retains the existing waiting worker lifecycle.

### Fortress visuals in v2.12.0.1

`js/fortress-visuals.js` draws the installation around one deck plane. The front edge of the registered foundation overlaps the feet of the operational and wreck variants. An offscreen Canvas caches the foundation stage and composites up to 36 damage decals using foundation alpha. Stage changes and new marks invalidate the cache. Checkpoints accept legacy mission records without marks and validate and bound loaded marks. The shield and foundation layers remain cosmetic.

The deploy-only 0.70 chassis scale applies to the body, swept hull, muzzle and effect origins. The aiming guide shares the launch helper. The world scale, terrain heightfield, gravity, wind and projectile integrator are unchanged. Foundation animation shares the mech visual clock, freezes on pause and reduces motion when requested.

### Fortress integration in v2.12.0.2

The fortress definition specifies intact image dimensions, per-sprite foot registration and armored mounting heights. Rendering, collision, defense muzzles and splash samples use the same registered frames. Wrecks use their decoded aspect ratios and share the mounting points. A cosmetic armor collar spans the seam below the sprites.

The Canvas shield calculates a rounded dome around intact and wreck frames and the foundation, including weapons and antennae excluded from collision. Ripples and secondary explosions use capped queues. Smoke, fire and embers share the wind-aware mech plume renderer and simulation clock. Reduced motion keeps the geometry and omits the animated damage plumes and shield transitions.

Deployment and turn advancement share `initializeTurn()`. It selects Rail Mortar for human seats, updates the firing controls and closes stale weapon inspection. Pause and checkpoint restoration use their existing paths and keep the current valid selection. AI still chooses its own weapons.

### Fortress armor in v2.12.0.3

Fortress configuration sets the support damage threshold. Every weapon and the orbital beam enter the shared structure damage handler. It discards protected command center damage before any HP, credit or charge updates. Turn completion applies the permanent unlock after the whole attack has settled, including split rounds. The mission event queue displays one cyan vulnerability briefing with the tactical alert animation. It holds for about three seconds and shrinks into the objective unless reduced motion disables the movement. Manual checkpoints store the unlock boolean. Older saves infer it from support HP and keep their command HP.

The shield caches a rounded profile from the intact and wreck frames and the facade. It extends locally at the shoulders and remains outside the collision solver. The traveling wave, ripple and collapse share the existing animation clock.

### Fortress weapons and tactical notices in v2.12.0.4

The three guns use separate pixel masks, pivots and tips from the approved intact assets. The renderer caches receiver and barrel layers. The body stays fixed while the barrel elevates, recoils and settles at the last firing angle. The AI predictor and firing use the same muzzle transform. Safe sweep limits fit the original dome. The pending aim holds the turn and checkpoint lock, and reduced motion fires without the elevation tween. Reloading a checkpoint restores the neutral cosmetic barrel poses.

One simulation-clock queue serializes tactical notices. A notice holds for 240 ticks, followed by a separate transition. Reduced motion fades without travel. Protection feedback and resupply enter the queue during combat and appear once the shot resolves. Checkpoints do not store transient notices.

### Fortress victory presentation

Victory starts a 300-tick cinematic after the winning attack resolves. Eight scheduled explosions and at most 14 rendered debris fragments per active blast use the visual clock without writing combat state or consuming combat randomness. At tick 180, remaining structures use the existing wreck art and plumes. Victory clears pending tactical alerts. Completed checkpoints show the aftermath without replaying the cinematic.

### Combat alerts and cinematic effects in v2.12.0.8

Attack completion schedules combat alerts for 75 simulation ticks later. They display for 240 ticks in a pointer-transparent panel below the environmental HUD. Wind and gravity keep their existing presentation. Combat alerts do not participate in the wind briefing lock. Pause freezes the alert clock, and victory, deployment and checkpoint load clear transient notices.

The foreground cinematic composites four cached procedural flame textures with existing smoke textures, debris and ground dust. It uses the same visual clock and five-second result gate.

### Tactical presentation and Orbital Strike in v2.12.0.9

Combat alerts retain the 75-tick delay and 240-tick display. Ready player warnings move ahead of pending intelligence and support cards. The existing atmospheric lock is separate from combat cards.

Orbital Strike resolves damage and excavation once at tick 42. The existing beam state holds the turn until tick 240, so a strike that wins a fortress battle finishes before the five-second destruction sequence begins. New effects are cosmetic. The HUD and pointer transform are outside the world shake transform. Temporary effects are excluded from checkpoints.

### Interface and cinematic effects in v2.12.0.10

Tactical cards use simulation-driven entrance and exit phases around 240 fully readable ticks. The 75-tick post-attack delay and the total atmospheric lock remain the same. The scan computes separate wind and gravity destinations from the arena layout every frame during the transition. Reduced motion skips combat card transitions and fades the scan in place.

Modular fortresses keep the existing synthetic defense seat and use a separate installation action clock. The [installation registry and authoring guide](docs/modular-fortresses.md) documents dependency edges, terrain anchors, shared aiming geometry, resource limits and the legacy checkpoint path. Ordinary rotating turns continue to use their original clocks.

Orbital authorization and firing audio remain at tick 42. At tick 108 a single branch resolves damage, component failures and terrain excavation alongside the main impact effects. The strike still ends at tick 240 and a winning fortress hit starts its destruction sequence after that point. The renderer keeps the 1100 × 510 world and uses localized Canvas gradients, deterministic sparks, and cached 256 px procedural fire and smoke. Fortress victory shares the fire cache.

### Combat interface in v2.12.0.11

Routine wind changes use a 90-tick HUD highlight separate from the atmospheric input lock. Deployment and severe shifts retain the existing full scan. The combat console derives turn and attack status from simulation state. Human units record the effective angle and power of their last ballistic salvo as optional checkpoint fields on each unit. Legacy saves may omit them. The confirmation dialog holds the existing pause state, or temporarily pauses simulation and AI when opened from the results screen.

### Combat presentation in v2.12.0.12

Later wind shifts expand a pointer-transparent instrument anchored to the Canvas HUD. Its simulation clock provides 240 fully readable ticks and separate transitions, and preserves pending audio retry. The deployment scan alone gates combat. An enemy ballistic aim pose holds the accepted firing solution for up to ten simulation ticks before a single launch. Reduced motion skips the pose. Mech reactions, recoil and collapse affect drawing only and use bounded transient state. The after-action report derives health, destroyed targets and Orbital Strike usage from the existing checkpoint fields.

### Tactical identification panels in v2.12.0.12.1

Mech and fortress labels share a Canvas renderer. It measures headings and health text when content changes, places panels within the battlefield below the tactical HUD, and staggers overlapping panels. The displayed number always comes from authoritative HP. The segmented fill interpolates on the paused simulation clock, snaps under reduced motion, and resets with the existing visual state on deployment and restore.

### Combat flow in v2.12.0.12.2

The ballistic grid keeps fixed responsive rows, including space for variable status and previous-shot readings. The Orbital Strike view overlays the same console footprint. Target acquisition only updates the existing targeting state. The authorize button commits the usual strike and restores the ballistic view.

The battle stores one AI-only Orbital Strike allowance, sampled at initialization and consumed on commitment. Checkpoints preserve that allowance. Legacy checkpoints remain conservatively unauthorized. An outcome locks combat immediately. Ordinary results and fortress defeat wait for a 300-tick cosmetic presentation. Fortress victory retains its existing timer. Checkpoint writes wait for the presentation to complete.

### Planetary scan and salvage in v2.12.0.12.5

The deployment scan holds for 210 readable ticks instead of 240. PLANET, GRAVITY and WIND animate into the sector, gravity and wind HUD cells. Later wind shifts keep their existing timing.

Salvage consumes the attack-level defeated-mech set after combat determines the outcome. An independent random stream supplies rolls and reward selections. Rewards mutate the existing ammunition and component fields, and a recipient-specific logistics notice can appear only in the owning human pilot’s view. Unused salvaged ammunition carries forward through the existing campaign ammunition copy. Repaired systems follow the existing new-battle reset. There are no new checkpoint fields.

### Scavenger drone in v2.12.0.12.6

A queue of at most seven wrecks stores pilot and wreck indexes, elapsed simulation ticks, and preselected reward rolls from the separate salvage random stream. The renderer draws one drone at a time using a five-stage Canvas path and no collision body. Docking checks the pilot's current eligibility and can enqueue a private report. A completed battle settles the queue silently for surviving human pilots. Manual checkpoints store the bounded queue only when needed. Legacy saves begin with an empty queue.

### R-7 expeditions in v2.12.0.12.7

One attack schedules one nearest-first route with independent reward selections per wreck. The checkpoint stores the route and elapsed simulation ticks; completed scans and loaded state are derived from that progress. Old single-wreck saves migrate as single-stop routes. Docking revalidates each wreck's reward before issuing a consolidated report. At victory the existing cinematic runs first, then expeditions and their reports finish before the combat result appears. The battlefield remains locked throughout.

### Concurrent battlefield recovery in v2.12.0.12.9

The final-attack transition locks combat and starts the existing mech cinematic and scavenger simulation in parallel. The result screen waits for the cinematic timer, the expedition queue and recovery-specific reports, including their exits. The drone draws in front of the world effects. Each successful wreck can provide a 5% maximum-armour fallback, rounded to whole HP and capped at missing armour, when neither specialist ammunition nor electronic repairs can be delivered at docking. Checkpoints keep the existing HP field, route and predetermined outcomes.

### Tactical notification channels in v2.12.0.12.8

Each wreck rolls independently using 30% plus 45 percentage points times the missing-health fraction, clamped to 30–75%. Pending checkpoint outcomes retain their original roll.

Resolved impacts publish enemy intelligence and player diagnostics immediately. Attack-level command protection and vulnerability still resolve after the whole attack so a single attack cannot announce both. A fixed pool of three upper cards slides left by simulation time and clips at the arena boundary. Lower diagnostics and logistics have independent lifetimes, with up to two private recovery reports readable together. Environmental presentation remains separate. Sounds use the existing shared throttle.

Final enemy recovery runs before the existing victory destruction cinematic. The outcome stays locked while the drone docks and any five-second recovery reports enter, hold and exit. Other tactical notices clear at the end of combat and cannot hold the result.

### High-resolution cinematic rendering in v2.12.0.13

The fitted battlefield and device pixel ratio determine a 1× to 2× backing scale. The renderer keeps the 1100 × 510 logical space. A resize observer invalidates the backing size, and pointer input continues to project from the fitted CSS rectangle into logical coordinates. Menus and previews keep their original canvases.

Impact flares, plume variants, material dust and the Orbital Strike spectrum are baked into small reusable canvases before deployment. Frame effects derive from existing simulation ticks and deterministic visual hashes. Damage plumes follow existing armour stages and stay out of vacuum, where sparks, ejecta and brief vents mark damage. The terrain cache rebuilds on its existing heightfield or material invalidation. The R-7 draws above destruction effects.

### Controller input in v2.12.0.13.1

A presentation loop polls one standard-mapped gamepad and waits for neutral input after connection, focus loss, scope changes and turn changes. It routes actions through the existing controls and combat guards. Modal focus takes precedence over battlefield controls. Orbital movement updates the shared targeting readout, while a fresh A press invokes the existing authorization control. Controller focus and prompts yield to pointer or keyboard input.

### Arcade survival in v2.12.0.13.2

Arcade uses the campaign’s difficulty bands, enemy counts and deployment carryover. It draws four distinct skirmish environments per cycle and uses the existing Khepri IX fortress for the fifth battle. Manual checkpoints store the battle number, outcomes and the current set of environments. The terrain, roster and fortress snapshot preserve the assigned encounter. Personal best counters use separate local keys for DEV and Standard. Legacy local multiplayer checkpoints still use their previous rules.

### Cockpit instruments in v2.12.0.13.3

The cockpit uses the existing accessible range controls and shared readout updates. SVG and CSS represent legal angle, damage-limited power and orbital charge without changing simulation values. The controller routes the physical left stick or a full-deflection D-pad sample through the same handlers. The dominant left axis adjusts combat elevation, including vertical input. The right stick independently adjusts firing power. The left horizontal axis retains its proportional orbital reticle speed and trigger-assisted precision. The R-7 scan is drawn from expedition progress and shared wreck dimensions using clean flight or loaded artwork.

### Integrated cockpit and tactical identification in v2.12.0.13.4

The elevation dial keeps an undistorted SVG viewport and converts pointer positions through the inverse screen transform. Orbital charge and activation use one button. Ballistic availability and the Fire control share the combat guard, and the visual press runs after a successful launch. Tactical mech labels are laid out against the current mech sprites and previously placed labels. Fortress readouts keep their two-line format.

### Holographic orbital display in v2.12.0.13.5

Both orbital displays share inline SVG symbols. CSS drives their decorative motion in the visible console and pauses it when a modal opens. The targeting readouts use the current reticle and heightfield alongside the existing orbital analysis. Links appear only after acquisition.

### Orbital tactical map in v2.12.0.13.6

The command view projects the current collision heightfield and caches its SVG path by terrain identity and revision. It refreshes contact nodes only when geometry or status changes. The visible game loop advances one shared satellite and beam position at up to 30 Hz. Target acquisition, damage and protection come from the existing Orbital Strike analysis.

### Orbital authorization presentation in v2.12.0.13.7

All targeting inputs acquire through the existing guarded setter. The strike launches through the existing authorization path. After a successful launch, a pointer-inert copy of the Strike face plays the press animation over the cockpit while the simulation continues. The compact readout keeps friendly damage visible and exposes the full analysis in a modal contact list.


The command screens write to the previous configuration inputs before deploying. Controller arming resets on screen changes. The title uses independently animated CSS masks and lighting over provided artwork. The two menu images and command stylesheet and script are integrity-checked in cache v57.

## Current subsystem references

### Unit identity and checkpoint stability

`js/config.js` owns the public unit identity table and its formatter. Player chassis retain their numeric seat and stable ID order. The force registry combines the same names with existing enemy, vehicle and aircraft definitions. Command cards, the Field Manual and Combat Balance Lab resolve labels from that table. The balance configuration and Toolkit retain stable ID keys for presets and commands.

Checkpoint records store seats and IDs. The identity table changes their presentation on load without rewriting damage, equipment, ammunition, campaign progress or loss records. Keep weapon keys, animation identifiers and asset paths stable when updating public labels. See the [IP review](docs/IP-REVIEW.md) for release decisions.

### Galactic campaign

The [sector story libraries](assets/campaign/) define authored templates. `js/sector-campaign.js` resolves them through a versioned seeded generator. The checkpoint stores the resulting sector, system and planet IDs, ownership, missions, selected briefing text and artwork IDs, plus the existing combat save. Loading restores those records directly. Chapter-era checkpoints retain their original campaign flow.

Mission dispatch passes the already assigned biome, enemy-faction pool and formation size to the existing battle engine. Fortress missions use the existing fortress encounter. Results commit each objective once before returning to the strategic map. Reserves, inventory and aiming state follow existing campaign carryover rules.

Strategic maps render the star field, territorial markers and orbits separately from selectable location controls. Planetary Operations requests the selected native orbital composition, and its briefing requests the matching battlefield image and warms deployment. Combat artwork stays behind the environment loader, and strategic speech uses the same prioritized Kristin queue as tactical speech. [Campaign authoring](docs/campaign-authoring.md) describes the data and validation boundaries.


### Aircraft crash presentation

Destroyed aircraft reuse their saved crash origin, facing, elapsed ticks and wreck coordinates. The renderer anchors smoke and combustion to transformed engine or fuselage positions. Aircraft-specific roll and descent run within the existing crash lifecycle. Grounded wrecks use cached support samples from the approved sprite and refresh their resting pose when the terrain changes. Bounded, time-derived trails, debris and smoke leave combat scheduling and salvage to the existing aircraft engine.


### Asset loading and offline storage

The browser starts with the title, Mission Control and script dependencies. The strategic briefing warms the assigned battlefield and chassis. The active roster selects enemy art, builds fallback chassis handles and queues reserve resources. The ground scan runs alongside resource loading and waits for combat resources before releasing the turn and retains the existing asset fallbacks when a request fails. Completed loads use a bounded decoded-image index. Strategic maps unlink images from retired markers and stellar objects before replacing the chart so cached images cannot retain the old controls or their handlers. Active siege and enemy maps release inactive families between encounters. Battlefield rendering caches the scaled panorama at canvas size and leaves the approved source artwork intact.

The service worker atomically installs the release-specific shell plus required title artwork. Checked artwork and audio use separate SHA-256 content keys. A later worker can reuse unchanged content and removes retired keys only after activation. Settings can download the remaining checked content in batches of three for full browser offline play. The packaged application ships all battlefield and music assets and continues to serve them locally through its secured Electron protocol.

Kristin decodes approved lossless FLAC banks on demand under an eight-bank or 8 MiB budget. Only active assembled speech becomes a Web Audio source. Music decodes on demand through the established Web Audio path. The [performance methodology and codec notes](docs/performance-0149.md) describe the measurement boundaries. The performance workflow measures the release and the pinned BUILD 0148 baseline and runs a scratch codec comparison.

## Strategic development history

### Galactic Interface in BUILD 0150

`campaign-content.js` holds campaign templates and the approved reusable visuals. Generated sector snapshots retain the selected world, orbital profile and battle environment. `strategic-chart.js` composes artwork, responsive SVG trajectories and registry-derived insignia, while `sector-campaign.js` routes accessible destinations and Kristin briefings. The existing release-worker content cache covers strategic art without adding it to shell installation. See [campaign content and expansion](docs/galactic-interface.md).

### Campaign Expansion in BUILD 0151

The existing generator resolves the on-demand sector library in `assets/campaign` into version-one snapshots. Each selected world keeps its seeded orbital profile and compatible surface selection. Fortress worlds restrict those choices to the established ochre profile. Completed sectors are archived inside the ongoing campaign and remain visible with their resolved names and ownership.

The production workflow uses the pinned Kristin model and keeps existing clip PCM unchanged. That release loaded the expanded atlas on the first voice request. Later releases moved to the banked runtime described above. See [campaign authoring](docs/galactic-interface.md) and [voice provenance](docs/kristin-voice.md).

### Viewport layout and pagination

Player screens are viewport-bound. Strategic labels reserve a fixed intelligence-panel envelope for each viewport. Sector and planetary maps select a clear corner using chart geometry. Changing focus replaces text in that envelope while existing labels and leader lines hold their positions. Map panning remains part of intentional chart navigation. The Field Manual paginates its content against the available article height and keeps the contents selector and page controls visible. It rebuilds the page boundaries when the viewport or control profile changes. See AGENTS.md for the shared readability targets and required viewport checks.

New battles and reserve deployments initialize 5° elevation, 20% power and Rail Mortar. Mid-battle checkpoint restoration keeps the saved aim and weapon selection. Dustneedle's swept collision applies the same leg warp and torso crouch used to render its traced armour. Kristin's salvage assembly retains recorded sample offsets and inserts word and reward pauses.

## Campaign environment allocation

New campaigns load both story libraries before saving the first Galactic Operations view. The artwork planner uses seeded site and celestial data to reserve one profile per planet and one background per standard mission. A scarcity-ordered augmenting-path matcher resolves assignments within each biome. Profile search is bounded and checks an optimistic matching bound when needed. A shortage or search-limit diagnostic records affected missions and compatible alternatives. Saved plans contain stable planet and mission IDs. Legacy saves keep their resolved profiles and original selector, including sectors that have not yet been visited. Renderers load the same saved artwork on demand in briefing and battle. Canonical material paths let different environments share the same source texture and cache entry.

## Content boundaries and generation compatibility

Iron Orbit is a data-driven game engine. New universe content should be created through validated definitions and reusable assets rather than mission-specific programming.

| System | Current boundary |
| --- | --- |
| Universe and visuals | Sector libraries define systems, routes, missions and factions. Seeded placement and shared biome/astronomy registries resolve assets. BUILD 0175 adds an opt-in fortress assignment revision with checked parent-world compatibility. |
| Combat and logistics | Existing weapon, chassis, equipment, faction, threat and installation registries supply parameters. Projectile resolution, formation planning, progression, repairs and salvage use shared engine handlers. |
| Campaign roster and difficulty | Ownership is ordered and persisted per run. Briefing and reserve screens share the roster card renderer and a segmented armour readout. Award rules reference the player chassis registry and existing armour, wreck and portrait layers. The acquisition report uses the shared Kristin waveform and current campaign progress. Regional profiles define force composition and support. Versioned generation calibrates hostile armour, firing accuracy and fortification using the shared threat estimator. Existing plans are frozen on save. |
| Training and briefing | Guided steps bind instruction copy, Kristin cues, action predicates, allowed fire and HUD targets. Accepted gameplay actions update the current step in the Campaign checkpoint. Galactic chart previews cache summaries per Campaign, generation settings and definition identity. Stage records specify participants, deployment, scripted conditions, text, reusable Kristin cues, transitions and rewards. The training save carries its stage and optional chassis state independently of the campaign roster. |
| Incremental authoring debt | Some legacy stats, biome/weather parameters, progression and salvage rules still live in JavaScript tables. Extract independently when those systems change. Preserve save and RNG behavior at each boundary. |

A missing generation policy means legacy Campaign generation. Existing sector snapshots are never regenerated during migration. A new policy overlays definitions before generating a sector and allocating art. Mission and prerequisite identifiers remain stable.

## Campaign outcomes and map eligibility

Use `sectorMissionOutcome()` and `sectorOperations()` to read the mission ledgers and aggregate outcomes at any strategic level. The existing `completed` ledger tracks victories, `failed` tracks unsuccessful one-time operations and `resolved` tracks either terminal outcome. Legacy sector liberation fields still record operational milestones for rewards and routes. Derive successful liberation from available snapshots and preserve historical milestone IDs when a snapshot is absent.

The chart, deployment gate and automatic routing share outcome eligibility. A locked marker can show authored prerequisite requirements. Secured and closed markers have no activation or directional focus. Progress segments separate wins from all other terminal outcomes. Lock scopes and mission identities remain data-driven.

## Shared battlefield structures

`battlefieldStructureRegistry` supplies installation identity, base armour, artwork registration, roles and weapon metadata. Fortress templates instantiate linked structures on a platform. Objective assignments can instantiate the same registry types on ordinary terrain, individually or in a group. Both use the same state sprites, measured anchors and collision bands. Whether an instance is a passive objective or an acting fortress installation is determined by its encounter. Standalone sites in this release are passive.

The registry contains 18 fortress types and five civilian and industrial types. The ordinary relay aliases the fortress relay. All six ordinary stationary objectives retain their authored IDs, names and armour. New tactical saves record a structure type for shared artwork. Existing tactical saves without that field load the original sprite and geometry. A modular structure with an authored faction uses the existing relationship resolver for labels and targeting risk. Foundation placement uses the local terrain and can be disabled per standalone placement.


## Battlefield layout profiles

The fixed-size viewport projects the active world extent onto the complete combat canvas. Standard and fortress use the original extent. Expanded and wide increase horizontal and vertical space uniformly, while terrain, swept collision, physics, ordnance, vehicles and salvage retain their world units. Canvas HUD and information-window text retain their screen scale. Pointer input maps back into world coordinates.

Profile selection uses the deployed formation’s footprint, mission structures and protected assets, and reserved room for movement. An operation may specify `battlefieldLayout` as `standard`, `expanded` or `wide`. Structure footprints and terrain grade establish sites and spacing. The ballistic deployment probe can reject terrain grades that leave targets unreachable. The versioned tactical checkpoint records the selected extent. Historical engagements keep their original terrain and coordinates.

## BUILD 0178 combat and interface integration

The force registry resolves exclusive chassis ownership separately from numeric tactical seats. New rescue deployments select production light NPC chassis. Existing rescue checkpoints retain their original incarnation until the battle ends.

Vehicle sprites and swept collision polygons use the same terrain-supported pose. Splash distance uses the same pose. Wreckage is scenery and is drawn beneath living units. Information bubbles solve placement in battlefield coordinates and retain readable screen-space type as the camera changes. Ground windows place first, with aircraft windows selecting a nearby clear side when available.

Modular fortress command defenses are part of the existing fortress turn. The command salvo resolves before the normal support or weapons action, and the module clock advances once. The saved command defense state tracks the round fired, remaining missile salvos and next missile availability. One salvo launches two rockets 14 simulation ticks apart. Existing saves keep their scheduled cooldown. New cooldowns are 5, 5, 3, 3 and 2 defense turns in ascending threat order. The shield fits once to the full foundation and the installed artwork, radar motion and weapon sweep. An operational generator protects the entire installation except itself. Existing generator power dependencies still apply. BUILD 0177 Last Stand records migrate their existing missile inventory and cooldown.

Orbital charge updates during impacts. Readiness feedback waits for turn settlement and is cleared when the mission ends. Campaign training and briefings use Combat Computer as the visible speaker identity. The production bank retains its approved source name.

Ordinary battle layouts use a deployment profile to reserve friendly sites and spread the opposing force by measured footprints. The placement pass checks swept Rail Mortar routes with the battle’s gravity and wind. Terrain grading preserves the best firing lanes and uses the original terrain where it already works. Convoy profiles can move the firing position without moving the transport route. Ambushes retain their flanks. Tactical ground motion and jumps use the profile’s standoff and existing faction aggression while retaining the established animation, movement and terrain checks.

### Battlefield initialization recovery

Image requests have a five-slot priority queue, a deadline per transfer, one bounded retry and a queue lifetime. Finishing, failing or canceling clears timers, listeners and slots. The service worker bounds verified network and cache operations so a stalled coalesced request cannot poison later retries. Siege registration requests follow the same recovery policy. Battle-scoped work is invalidated when leaving or replacing a deployment.

Optional artwork failures use the existing procedural or intact-art fallback. Missing active player chassis and weapon artwork or modular command center art opens a recovery dialog. Retry reacquires the artwork for the current terrain, seed, units and campaign state. Returning to Mission Control leaves the previous save available. The scan still waits for artwork settlement and real ground vehicle arrival. The Loading Diagnostics export captures the build, destination, phase, seed, asset paths, queue and retry state, pending operations and available memory statistics.


### Mobile vehicle terrain support

Ground vehicles and convoy transports share a track and axle bearing solver. It filters isolated spikes and checks that several contacts span the projected centre of mass. A narrow crater can leave usable support on both sides. When settlement is needed, simulation ticks update the hull position and pitch under bounded gravity, damping and slide speed. Collision, drawing, muzzle placement, splash, targeting and tactical labels use that same pose. A checkpoint retains the current terrain and horizontal position, then resolves support from them at load. Convoy travel retains its existing scripted turn schedule, and stationary installations keep their foundations.


### Reinforcement arrivals and enemy mounts

Hold operations use the configured reinforcement rounds and optional `reinforcementArrival` policy. Policies can choose a preferred side, flank probability, minimum engagement separation, methods and faction-eligible supplemental vehicle types. A bounded approach search considers unit footprints and terrain bearing. A wave waits in the tactical checkpoint as a plan until it reaches the field. The arrival gates the current turn without advancing the clock. Older snapshots keep the completed-wave counter and require no arrival migration.

Siege weapon slots map to their named physical mounts. Executor retains its original arm cannon and its prior ammunition behaviour. A separately registered torso port fires the shared unlimited Rail Mortar. Existing one-slot tactical checkpoints gain the standard starting capacity for the new slot. The torso port never depends on the free-arm damage bit.

## Training presentation and validation

Campaign training chooses the active controls and existing voice cue. The guidance overlay observes their layout, stays out of the input path and times reminders only while the battle accepts player actions. Training progression and save data remain in the campaign system.

The local toolkit and Actions share one diff classifier. Generated release references count as routine only when the rest of the file, including service-worker behavior, is unchanged. The final PR gate checks actual scheduled job results. The nightly workflow calls the same Full validation against a pinned main commit. See [Validation](docs/validation.md).

## Force Readiness and build transitions

`campaignReadinessBalance` in `js/campaign-threat.js` owns the advisory weights and four thresholds. The score combines baseline readiness (16), armour (up to 30), usable ordnance (17), electronic systems (8), tactical equipment (10) and supplies and health of operational reserves (15). It subtracts 0.85 times the existing mission threat score once. The threat score already captures encounter composition, reinforcements, fortress defenses, mission constraints and friendly assistance. Scores below 0 indicate Critical Risk, 0–21.99 Understrength, 22–46.99 Prepared and 47 or higher Superior. Unavailable data suppresses the badge. The assessment reads campaign state and never writes to generation, eligibility, reward or save data.

The waiting service worker installs the complete versioned shell before offering activation. The game checks for updates online and only requests takeover on the title or Mission Control without an open dialog or deployment. The worker refuses takeover while another game window is open. The client locks input during an accepted update and reloads when its controller changes. Content-addressed images and audio are reused across releases. Local checkpoint and preference keys live outside the service worker cache. The full browser audit and playtest checklist are in [BUILD 0182 validation](docs/build-0182-validation.md).

## Tactical mobility and reconstruction

The three player mobility profiles live in `js/config.js` and are exposed by the force registry. Tactical positioning uses a sampled eased path and the current battlefield heightfield, stance contacts and collision bodies. Preview and animation use the same path. Confirmation revalidates the destination. A saved `vanguardJump` record keeps its existing key, with a combat-round clock flag for new charge cycles. Older saves retain their original turn-clock semantics until the next activation. Live positioning and motion stay out of checkpoints.

Campaign recovery materials are separate from battlefield salvage. The planetary liberation event creates a persistent allocation ID. Each save records the investment per chassis and the amount spent on that chassis during this refit. Each confirmation updates exactly one material and persists the complete transaction before playing the presentation. The claim set prevents reopening a consumed allocation. Legacy non-refit reports carry their balance and partial investments forward to the next eligible refit. The artwork resolver uses investment divided by chassis cost for both the recovery and selection screens.

## v2.23.1.2 · BUILD 0185

Training resolves the current lesson selector on each fresh combat confirmation. Inventory, landing confirmation and orbital targeting keep their existing input contexts. HUD refreshes never execute actions.

## v2.23.1.3 · BUILD 0186

The first four training definitions set orbitalLocked. Combat checks the active wave before awarding charge, using orbital equipment or testing readiness. The HUD uses the same rule even for older checkpoints with saved charge.

## Combat console faction identity

The lower console reads the current ground seat, active aircraft action or fortress installation through the existing HUD refresh. The faction registry provides the name, palette and official insignia. The console caches each rendered insignia and sets the CSS accent only on a faction change. The separately styled functional states still own authorization, faults, objective status, tutorial guidance and charge. A faction change affects presentation only. It writes no campaign or checkpoint state.

## Energy shield rendering and Arcade results

Portable shield rendering reads the chassis base position used by the battlefield renderer. The player sprite frames and posed Leviathan layers supply coverage bounds. Impact offsets remain relative to the shield as the chassis moves or loses terrain support. Collision and absorption rules are independent of these visual bounds.

Arcade records a settled battle before the result actions are shown and ignores repeat recording for the same battle of a run. The latest completed run and existing personal best are stored per combat profile and excluded for Balance Lab. The final report invalidates both actions before leaving the battle. Play Again starts a fresh run through the same entry point as setup, while Mission Control retains existing stored records.

## Cinematic sound effects

The approved effect manifest feeds a single Web Audio mixer in `js/sound-effects.js`. Combat and interface code publish cue IDs with optional battlefield coordinates. Music and Combat Computer speech reuse the same context and keep their own gains. The mixer owns spatial attenuation, event priority, alternate takes, bounded loading and loop cleanup. See the [sound effects guide](docs/audio/sound-effects.md) for routing, authoring and cue assignments.


## Jump Jets tactical map

The Jump Jets and Orbital Strike projections share tacticalContacts and tacticalContactIcons in js/ui.js. Jump scans integer world coordinates on open, draws the validated paths and rechecks the selected landing before launch. Touch shortcuts are separate from physical clearance. No changes to persistence.

The mobility console overlays the inert ballistic panel within its existing footprint. The battlefield landing preview uses the same selected world coordinates as the tactical map. The guided ridge exercise uses the same panel and requires deliberate selection.
