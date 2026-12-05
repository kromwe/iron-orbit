# Iron Orbit

Iron Orbit is a turn-based tactical mech artillery game for desktop browsers and iPad. It offers a campaign and local multiplayer with optional computer opponents. It runs from static files and uses Canvas 2D, Web Audio, and browser storage.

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
