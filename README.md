# Iron Orbit

The battlefield Canvas supports up to 2× rendering resolution. Cached explosions, fire, smoke and Orbital Strike layering use the existing combat timing.

Iron Orbit is a turn-based tactical mech artillery game for desktop browsers and iPad. It offers a campaign and endless Arcade survival, with Fortress Assault on every fifth Arcade battle. It runs from static files and uses Canvas 2D, Web Audio, and browser storage.

## Fortress Assault

Select **Fortress Assault** in Mission Control, choose a chassis and difficulty, and deploy from the briefing. Destroy the command center to win. Open the objective panel to inspect all seven structures. Use the pause menu to save between shots.

Run `node tests/fortress-assault.cjs` for mission regression checks. Add `--simulate` for the seeded six-chassis matrix across both profiles and three difficulties.

## Weapon intelligence

Select ammunition with a tap or click. Hold on touch or hover on desktop for a temporary explanation. The ⓘ button opens details that stay open until dismissed with an outside press, Escape, or a battle transition. Cards identify empty ammunition and destroyed mounts. Weapon information stays available in either state.

## Battlefield recovery

A surviving human pilot dispatches one R-7 drone per attack with an eligible kill. The drone visits each wreck and docks once. The salvage roll rises from 80% at full armour toward 100% as armour falls. Successful scans can restore 5% of maximum armour if neither ammunition nor electronic repair can be delivered. A single-wreck flight takes 4.5 seconds of unpaused simulation. Each additional wreck adds 2.4 seconds. Combat continues during recovery. After the final kill, the cinematic runs alongside pending expeditions. Victory waits for both and for every 4.5-second docking report to exit. Manual checkpoints preserve pending recoveries.

## Tactical aiming and atmosphere

The cyan dotted arc uses neutral gravity and zero wind. Its pulsing reticle marks the first hit on the current terrain under those reference conditions. Actual shots respond to wind and local gravity. The Environmental Scan shows gravity and wind on deployment. The initial scan settles into the corresponding HUD cells. Later shifts expand the wind cell to compare previous and current conditions while combat remains available.

Run `node tests/tactical-aiming-wind.cjs` for muzzle, terrain, turn-wrap, scheduler, classification and migration checks. On physical iPad and iPhone, validate arc visibility, the wind alert, rotation while the warning moves, reduced motion, sound at zero music volume, and a Home Screen offline upgrade with a manual checkpoint.

## Combat profiles and Field Manual

Standard combat triples chassis HP. Enable **DEV MODE** in Mission Control for original-armour battles. The choice is stored on the device and captured for each new Arcade run or campaign. A loaded checkpoint keeps its saved profile and HP.

**INSTRUCTIONS** opens the offline Field Manual. Choose a topic in Contents and select Touch or Mouse / keyboard on the Controls page. Use Back or Escape to close the manual.

## Run locally

From the repository root, run:

```sh
python3 -m http.server 8000
```

Open `http://localhost:8000/`. This is enough for game development. The service worker works on localhost for development. Use HTTPS to test on an iPad or install to the Home Screen. Keep the deployment's full directory structure together. The game uses relative URLs and can run under a GitHub Pages project path such as `/iron-orbit/`.

On iPad, open the HTTPS site in Safari and use **Share → Add to Home Screen**. Launch it online once, allow the worker to finish installing, then check a relaunch offline. Landscape is recommended. Saves use browser storage on the current origin and within the browser or installed app's storage context.

## Develop and verify

Edit the HTML, stylesheet, and classic scripts directly. Changes to the set of runtime files need matching entries in the precache list in `sw.js`. When releasing updates, refresh the versioned URLs and integrity hashes using the release checklist in [Architecture](ARCHITECTURE.md). Test both a clean install and an upgrade from an already cached version. For a quick script syntax check with Node installed:

```sh
for file in js/*.js sw.js; do node --check "$file" || exit 1; done
```

Use [Architecture](ARCHITECTURE.md) for file responsibilities and startup order, [Game design](GAME_DESIGN.md) for current mechanics, [Roadmap](ROADMAP.md) for planned work, and [Changelog](CHANGELOG.md) for version history.

For sprite production details and the physical-device regression checklist, see [Assets and visual testing](ASSETS.md).

### v2.9.8 release verification

Run `node tests/weapon-profiles.cjs`, `node tests/collision-terrain.cjs`, and `node tests/release-integrity.cjs`. Run `node tests/phase1-physics.cjs /path/to/v2.8.4-checkout` for the historical trajectory and AI checks. The phase-one impact checks retain exact baseline behavior for Rail Mortar and spread weapons and verify the intentional specialist splash changes.

Browser validation covered five viewport sizes, pointer-event and keyboard fixtures, all six chassis and weapon slots facing both ways, and a v2.9.7-to-v2.9.8 offline upgrade under project subpaths. Desktop synthetic drawing with eight chassis and 480 particles measured 0.5 ms median and 0.8 ms p95 for Canvas command submission. This does not measure compositor time or physical iPad performance. Browser audio probes detected signal for 57 synthesized weapon events at zero music volume. The browser also verified that pause freezes firing effects and resume advances them.

On physical iPad and iPhone, check normal taps, 500 ms holds, scrolling and persistent information in both orientations. Confirm the split, recoil, effects, damage and destroyed state during play. Listen to each firing and impact style, test music at zero, and repeat an offline Home Screen upgrade with an existing checkpoint. Run longer eight-player battles to check sustained rendering and memory.

### Controllers

Use a standard-mapped Xbox controller or a Steam Input gamepad layout. The game detects the controller when you press a button. Release it once after connecting. D-pad navigates, A activates, B backs out, and Menu pauses. The Field Manual lists the combat controls. Configure the Steam Deck right trackpad as Mouse to use the existing pointer controls.

The cockpit gauges show legal elevation, firing output and orbital charge. Aim with either axis of the assigned stick and hold LT for precision. Tap the pause icon on the battlefield or use Escape or the controller Menu button.

The integrated cockpit includes Tactical Status and a combined orbital charge and targeting control. Battlefield labels identify PLAYER and HOSTILE mechs above their armour meters.

Orbital Weapons Command shows a live heightfield map, tracked contacts, coordinates, acquisition status, strike radius and damage estimates. The cockpit retains the segmented charge dial above a shared SVG satellite display.

Orbital Command separates the tactical map, targeting intelligence and armored Strike control. Moving the reticle acquires the position. The Contacts control keeps longer damage reports available while the friendly warning stays visible.


Mission Control opens after the cinematic title. New Game guides you through mode, chassis, starting AI difficulty and deployment. Settings contains volume and DEV mode. Press B to go back and LB or RB to browse chassis.
