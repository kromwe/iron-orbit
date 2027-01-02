# Iron Orbit

Iron Orbit is a turn-based artillery game with armoured combat chassis for desktop browsers, iPad and Steam Deck. The game uses Canvas 2D, Web Audio and manual checkpoints. This branch is **v2.23.2.3 · BUILD 0193 · cache v192**. New campaigns reserve compatible battlefield artwork across all sectors at creation. Strategic labels show overall threat. The intelligence panel also shows the hardest remaining encounter. Individual missions and briefings show Force Readiness for the selected chassis and its reserves. Hostile reinforcements announce their approach and enter via battlefield edges or drop pods. Select any available sector to choose your own route. Fortress encounters use six installation templates with independently damageable defenses and support systems. New campaigns open with Vanguard and Rail Mortar selected in a guided colony defense. The first enemy repositions after your first shot so you can practise reacquiring a moving target. Press A to deploy during any mission briefing and immediately stop its narration. Press A once for each highlighted action during training. Aim manually. In Jump, move right or tap the highlighted pad beyond the ridge, then confirm. Fire while the jets recharge and practise Hover. Follow the pulsing gold HUD prompts to fire, recover salvage, use Tactical Stores, jump, identify contacts and authorize orbital support. Orbital Strike unlocks in wave five. Completing or skipping training adds Shiverveil. The Combat Computer announces new chassis on the reward report. Resolving all operations in 1, 3, 5 and 8 sectors expands the roster further. The initial galaxy offers all 20 sectors for selection, with multiple Low and Moderate starting options. New campaigns assign a unique compatible scene to each of the 20 fortresses. Older campaigns retain their world generation rules. See the [roadmap](ROADMAP.md) for merged releases, development and planned work.

## Play

- You command **Iron Orbit**, an independent force. New Campaigns begin with Vanguard and a short, skippable introductory operation. Shiverveil joins after completion or skip. Other chassis come from campaign accomplishments.
- **Campaign** has 20 sectors and 115 missions. Choose any available sector or system and choose any unfinished planet or ordinary mission. Galactic Operations, Sector Map and Star System Map lead to Planetary Operations, then the combined mission briefing and chassis selection. Green checks identify secured locations. Closed locations with an unsuccessful objective retain a muted name. Inspect amber locked markers for their outstanding prerequisites. Failed one-time objectives advance operational progress without granting mission victory rewards.
- **Arcade** is an endless run with a fortress on every fifth battle. The legacy **Local Multiplayer** runtime remains in the code and checkpoint tests. Current Mission Control offers Campaign and Arcade. Enable DEV mode to use **Fortress Test**. Campaign objective variants apply to ordinary Campaign battles. When the Arcade run ends, choose Play Again for a fresh run or Main Menu to return to Mission Control. Controller B and Escape return directly. Personal bests carry over.
- In ordinary **Campaign and Arcade** encounters, you regain control after at most two hostile turns. An allied or neutral unit may also act between your turns.
- The combat console shows the faction taking the current turn. Its square insignia sits to the left of Elevation. Turn Status identifies friendly, neutral, hostile and fortress turns.
- **Campaign and Arcade** lose destroyed chassis. Campaign can recommission them through the post-mission recovery report. Strategic recovery materials can fund a partial reconstruction across several missions. Arcade keeps losses for the entire run. Pick an available reserve and deploy from a drop pod into the same battle. In Campaign, armour, component damage, ammunition and equipment persist per chassis. Surviving chassis receive a full refit after all objectives on a planet are resolved if at least one was successful.
- **Campaign saves** automatically on creation, after battle resolution and rewards, and on confirmed exit from Galactic Operations. Use **Pause → Save Game** for a settled mid-battle checkpoint. **Resume Campaign** restores the latest valid Campaign save. Arcade uses a separate manual slot.

The [game guide](GAME_DESIGN.md) covers all ten mission variants, faction relations, weapons, shields, salvage, resupply and Orbital Strike. In game, open **FIELD MANUAL** for the offline Field Manual, weapon guide and input profiles.

## Controls

| Input | Menu and maps | Combat |
| --- | --- | --- |
| Controller | Press A at the title. D-pad or left stick moves focus, A selects, B returns one level. On Galactic Operations, B opens the campaign exit dialog. | Left stick or D-pad adjusts elevation. Right stick adjusts power. Hold LT for precision. LB/RB cycles usable weapons and other available cards. A fires or uses the focused action. X authorizes eligible resupply. Y opens a ready Orbital Strike. Menu pauses. |
| Keyboard and mouse | Click a destination or use arrows and Enter. Escape returns one level or opens the Galactic Operations exit dialog. | Click the instruments and a weapon card. Outside form controls, Left/Right adjusts angle, Up/Down adjusts power and Space fires. Escape pauses. |
| iPad touch | Use landscape and tap available destinations, a briefing chassis and Deploy. | Tap cards and use the elevation and power instruments. Tap Fire, the ready Resupply or Orbital control, or the battlefield pause icon. Tap the strategic heading to go back or open the Galactic Operations exit confirmation. |

Use a standard-mapped controller. For Steam Deck, use the Gamepad Steam Input template and optionally set the right trackpad to Mouse. See the [Steam Deck installation and controls](steam-deck/INSTALL.md).

## Run locally and play offline

From the repository root:

```sh
python3 -m http.server 8000
```

Open [the local game](http://localhost:8000/). Serve the full directory tree. The service worker works on localhost, and other hosts need HTTPS. On iPad, open the HTTPS deployment in Safari and use **Share → Add to Home Screen**. Launch online and use **Settings → Download for Offline Play** to cache optional campaign art and speech. Verify an offline relaunch before disconnecting. Browser and installed-app storage may be separate. Keep website data to retain checkpoints when updating.

## Development

Use Node.js 24 and the [Developer Toolkit](tools/README.md). Run targeted tests during edits, then run campaign content and release integrity validation and the required CI checks. Update affected documentation, instructions and the changelog in the same PR. See [AGENTS.md](AGENTS.md), [Architecture](ARCHITECTURE.md), [Campaign authoring](docs/campaign-authoring.md), [Assets and visual testing](ASSETS.md) and the [Changelog](CHANGELOG.md). Physical iPad and Steam Deck acceptance is tracked separately from isolated browser tests.

### Validation

Run `node tools/dev.cjs validate auto` to select a tier for the complete diff. See the [validation guide](docs/validation.md) for the local commands, hosted coverage and nightly regression.

When a browser update is ready, return to Mission Control. If another Iron Orbit tab or installed window is open, close it first. The updated shell uses the same saves and preferences.

Vanguard, Shiverveil and Ridgehammer can preview tactical jumps or Hover, then fire during the same turn. Jump replaces the bottom control panel while the battlefield stays visible. Gold marks your chassis. Green terrain shows safe landings. Drag or tap the map, or use Left/Right to move and Up/Down to nudge right/left. A or Enter confirms, X hovers and B or Escape cancels. Red edge arrows indicate off-map hostiles. At a planetary refit, assign up to two recovery materials per disabled chassis and carry surplus to a later refit. See [BUILD 0184 testing and controls](docs/build-0183-validation.md).

Command Centers open with a gun burst, then fire a staggered pair of missiles on round two. Listen for two launches and look for the bright exhaust trails. Higher-threat installations reload faster and fire guns between salvos.

The Settings screen has separate Master Volume, Music Volume, Sound Effects Volume and Voice Volume controls. Browse the [cinematic sound effects guide](docs/audio/sound-effects.md) for the production cue inventory.
