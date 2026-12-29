# Developer Toolkit v1.0
Run from a checkout with Node 24 and Git. No dependencies or AI services.
- node tools/dev.cjs status — version/build/cache and git status.
- node tools/dev.cjs units — list stable unit IDs and their public display names.
- node tools/dev.cjs find SYMBOL — bounded literal search of runtime source.
- node tools/dev.cjs test controller|weapons|terrain|campaign|audio|all — existing targeted tests; all runs standalone regressions and excludes comparison/simulation utilities. To also run Phase 1 against its historical source, pass `test all --baseline /path/to/v2.8.4-checkout`. Without the checkout, the command reports an explicit skip.
- node tests/campaign-regions.cjs --report — deterministic regional force, territorial and threat distribution across 128 campaigns.
- node tools/dev.cjs campaign-content — validate the campaign graph, faction references, briefing programs, visual compatibility and strategic art checksums.
- node tools/audit-campaign-art.cjs — report per-biome and per-profile catalogue coverage, repeated art, missing files and shortages across 32 seeds.
- node tests/campaign-artwork.cjs — exercise production assignment, content hashes, save stability and fallback across all 1,024 reference seeds.
- python3 tools/generate-kristin.py audit|generate|build|validate — inspect and extend the lossless voice catalog. See [Kristin production](../docs/kristin-voice.md) for the pinned sources and prerequisites.
- node tools/dev.cjs integrity — existing release validator.
- node tools/dev.cjs hashes — preview refreshed SRI and service worker digests; append --write to apply. Review `git diff -- index.html sw.js` and run integrity. Preview never writes files. Asset manifests still require explicit updates when assets change.
- node tools/dev.cjs log PATH — summarize recent exported input events and Fire rejection reasons. Relative paths are resolved from the directory where you invoke the command. Review the original history for event order before diagnosing a cause.
- Weapon Visual Validation runs the existing regressions and isolated Chromium screenshots on pull requests touching game visuals. It does not build or package the Steam Deck edition.

## Navigation
controller.js: gamepad polling, context, controllerButton; ui.js: weapon inspection, selectCombatWeapon, controls; command.js: title/menu/hangar; combat.js: fire, fireBlockReason, battlefield salvage; config.js: chassis, weapons, gameBuild; collision.js/terrain.js: projectile/terrain; rendering.js: visuals; ai.js: tactics; atmosphere.js: wind and HUD; supply.js: aircraft resupply; mech-damage.js: components; missions.js/story.js: campaign; storage.js: saves; audio.js: soundtrack/SFX. All runtime scripts above are under `js/`. See `index.html` for markup, `css/game.css` for combat styling, `css/command.css` for menu styling and `js/field-manual.js` for player guidance. Read `ARCHITECTURE.md` selectively for deeper context.

Use `node tests/turn-rotation.cjs` for turn order, reserve cursor integration through the reserve suite, pause, hazards and checkpoint migration. The regional Campaign Playwright case fires real projectiles across multiple rotations. Compare pacing using `node tests/simulate-turn-rotation.cjs`, which pairs fixed ground rosters and an AI-controlled stand-in for the player. Its timings estimate projectile flight and enemy reaction and aiming delays.

## Release checklist

1. Update version, build and cache, the source commit stamp, URL query versions, web manifest, worker cache retirement and package metadata together. Check generated asset manifests and stable save IDs.
2. In the same PR, update affected player instructions and Field Manual, README or game design, technical and authoring guides, both roadmaps, project status and changelog. Preserve older changelog entries. Separate implemented behavior, plans and pending physical validation. Review controls, migration, assets and offline behavior where affected.
3. Run `node tools/dev.cjs hashes` to preview and `node tools/dev.cjs hashes --write` to apply. Review the resulting `index.html` and `sw.js` diff and run `node tools/dev.cjs integrity`.
4. Run targeted tests for touched systems. For documentation and instruction changes, check links and use the existing `combat-profiles` Field Manual test. For campaign changes, run `campaign-content`, the objective and save tests, and the required Chromium and WebKit CI jobs. Use `test all` for the configured suite. The historical Phase 1 comparison needs its separate baseline checkout.
5. For UI changes, verify the five viewport sizes in AGENTS.md. Use Chromium and WebKit with controller, keyboard, mouse and touch. Check maximum-content states for scrolling, clipping, overlapping controls and access to every page.
6. Verify the clean install, prior-cache upgrade and manual checkpoint continuity. Report actual job results and pending physical-device tests. Steam Deck packaging is manual and needs authorization. When authorized, use the [Steam Deck Edition workflow](../steam-deck/INSTALL.md#build-validation) on the review branch to verify the packaged Linux app and retrieve the ZIP, checksum and screenshots.


Campaign progression coverage lives in `tests/sector-campaign.cjs` and the isolated Campaign startup browser case. See the [progression playtesting checklist](../docs/campaign-progression.md#checkpoints-and-playtesting) for tutorial, economy and report acceptance.

For the fortress geography revision, `campaign-content` checks the 20 authored assignments and compatibility over 1,024 seeds. The Campaign startup browser case drives the guided actions, immediate salvage, muted instruction flow and tactical checkpoint restoration. The focused regional balance test checks 128 new campaigns, independent peak threat and preview agreement. The Campaign startup test captures the approved acquisition report and workshop at handheld and desktop sizes. The expanded briefing test checks one through six cards and decodes all six wreck sprites outside combat. The Steam Deck source smoke still runs without publishing a package.

BUILD 0176 profiling samples the production Galactic Operations destination-summary work in Node. On the local development host, 25 repeated visits to 20 sectors took a median 18.815 ms with recomputation and 0.005 ms with cached summaries. This compares catalogue processing alone. Browser startup, rendering frame pacing, memory on Steam Deck and physical input acceptance need separate measurements.

For BUILD 0179 vehicle settlement and guided HUD checks, run `node tests/ground-vehicles.cjs`, `node tests/campaign-objectives.cjs` and the Playwright harness with `IRON_ORBIT_VEHICLE_TRAINING_POLISH=1`. Set `IRON_ORBIT_BROWSER=webkit` for WebKit. The focused browser mode uses all five supported viewport sizes and saves Chromium captures at the Steam Deck, iPad and desktop reference sizes.

## Validation tiers

Run `node tools/dev.cjs validate auto` to classify staged, unstaged and untracked work against `origin/main`. Set `IRON_ORBIT_VALIDATION_BASE` if working from another committed baseline. Use `validate fast`, `validate standard` or `validate full` to run the chosen suite. Fast needs the pinned Chromium headless shell. Standard also needs WebKit. In CI, the browser matrices and the npm package use the same pinned Playwright version. When updating it, refresh the Noble image digest, run Fast cold and warm, and run both engines in Full. Use Actions **Campaign environment validation** with **full** for the hosted browser matrices and Linux Electron. Record the results and update the affected player instructions, technical documentation, roadmap and changelog before review. See [Validation tiers and rollout](../docs/validation.md).
