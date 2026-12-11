# Developer Toolkit v1.0
Run from a checkout with Node 24 and Git. No dependencies or AI services.
- node tools/dev.cjs status — version/build/cache and git status.
- node tools/dev.cjs find SYMBOL — bounded literal search of runtime source.
- node tools/dev.cjs test controller|weapons|terrain|campaign|audio|all — existing targeted tests; all includes historical tests, excludes simulation utilities.
- node tools/dev.cjs integrity — existing release validator.
- node tools/dev.cjs hashes — preview refreshed SRI and service worker digests; append --write to apply. Review diff and run integrity. Asset manifests still require explicit updates when assets change.
- node tools/dev.cjs log PATH — count recent exported input events; not a root-cause diagnosis.

## Navigation
controller.js: gamepad polling, context, controllerButton; ui.js: weapon inspection, selectCombatWeapon, controls; command.js: title/menu/hangar; combat.js: fire, fireBlockReason; config.js: chassis, weapons, gameBuild; collision.js/terrain.js: projectile/terrain; rendering.js: visuals; ai.js: tactics; atmosphere.js: wind and HUD; supply.js: salvage/resupply; mech-damage.js: components; missions.js/story.js: campaign; storage.js: saves; audio.js: soundtrack/SFX. All under js/. index.html and css/ hold UI. Read ARCHITECTURE.md selectively for deeper context.

## Release
Explicitly update version/build/cache, source commit stamp, runtime asset query versions, manifest, service worker RELEASE/CACHE/PREVIOUS_CACHES, packaging identifiers and relevant documentation. Run hashes after edits, then integrity. Automatic version bump is deliberately deferred until all release naming rules can be tested. No packaging from this toolkit.
