# Developer Toolkit v1.0
Run from a checkout with Node 24 and Git. No dependencies or AI services.
- node tools/dev.cjs status — version/build/cache and git status.
- node tools/dev.cjs units — list stable unit IDs and their public display names.
- node tools/dev.cjs find SYMBOL — bounded literal search of runtime source.
- node tools/dev.cjs test controller|weapons|terrain|campaign|audio|all — existing targeted tests; all runs standalone regressions and excludes comparison/simulation utilities. To also run Phase 1 against its historical source, pass `test all --baseline /path/to/v2.8.4-checkout`. Without the checkout, the command reports an explicit skip.
- node tools/dev.cjs campaign-content — validate the campaign graph, faction references, visual compatibility and strategic art checksums.
- python3 tools/generate-kristin.py audit|generate|build|validate — inspect and extend the lossless voice catalog. See [Kristin production](../docs/kristin-voice.md) for the pinned sources and prerequisites.
- node tools/dev.cjs integrity — existing release validator.
- node tools/dev.cjs hashes — preview refreshed SRI and service worker digests; append --write to apply. Review `git diff -- index.html sw.js` and run integrity. Preview never writes files. Asset manifests still require explicit updates when assets change.
- node tools/dev.cjs log PATH — summarize recent exported input events and Fire rejection reasons. Relative paths are resolved from the directory where you invoke the command. Review the original history for event order before diagnosing a cause.
- Weapon Visual Validation runs the existing regressions and isolated Chromium screenshots on pull requests touching game visuals. It does not build or package the Steam Deck edition.

## Navigation
controller.js: gamepad polling, context, controllerButton; ui.js: weapon inspection, selectCombatWeapon, controls; command.js: title/menu/hangar; combat.js: fire, fireBlockReason, battlefield salvage; config.js: chassis, weapons, gameBuild; collision.js/terrain.js: projectile/terrain; rendering.js: visuals; ai.js: tactics; atmosphere.js: wind and HUD; supply.js: aircraft resupply; mech-damage.js: components; missions.js/story.js: campaign; storage.js: saves; audio.js: soundtrack/SFX. All runtime scripts above are under `js/`. See `index.html` for markup, `css/game.css` for combat styling, `css/command.css` for menu styling and `js/field-manual.js` for player guidance. Read `ARCHITECTURE.md` selectively for deeper context.

## Release
Explicitly update version/build/cache, source commit stamp, runtime asset query versions, manifest, service worker RELEASE/CACHE/PREVIOUS_CACHES, packaging identifiers and relevant documentation. Run hashes after edits, then integrity. Automatic version bump is deliberately deferred until all release naming rules can be tested. No packaging from this toolkit.

