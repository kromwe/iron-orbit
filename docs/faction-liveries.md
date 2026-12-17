# Faction liveries

Faction IDs, relationships, rosters, doctrine and appearance live in the existing force registry. Checkpoints continue to store faction IDs. The four founding marks follow the [approved Phase 3 insignias](design/phase-3/README.md). Campaign and Arcade encounters can choose up to two hostile factions. Dedicated DEV encounters use Crimson Dominion.

- Add one faction record with a stable ID, three palette colours, a short uppercase code, a HUD mark, an existing pattern and an insignia key. Add a simplified vector path to the shared insignia set when the faction has an approved symbol. A generic mark is available for provisional records.
- Register paintable regions with normalized sprite coordinates in `js/liveries.js`. Choose an existing mask or define feathered plate regions and an optional insignia anchor. Apply the mask to armour layers only. Keep joints, weapon mechanisms, exhaust and effects on their original render paths.
- Preview both directions and damaged or detached components before accepting a paint region. Badges compensate for mirrored transforms, and anchor opacity checks prevent stamping a badge into transparent space.
- Pass the faction registry and a sector-to-faction-ID map to `factionContrastIssues`. Review flagged neighbours at actual battlefield scale. Factions that never share a sector can reuse similar primary colours.

Livery generation is lazy. It retains the full-resolution source artwork, creates an overlay of at most 384 pixels on its longest side, and counts overlay and badge pixel buffers against a 12 MiB least-recently-used budget. The cache and palette have no effect on hitboxes, terrain contact or saved data.

## Rendering cost

In isolated Linux Chromium at 1280×800, 400 warmed draws of the same Scorpion averaged approximately 0.12 ms per draw on the original-art path and 0.29 ms with livery. This compares renderer submission time on the same fixture. It does not measure complete game frames or physical Steam Deck and iPad performance. After rendering all four factions across the production fixtures, the cache held 90 entries and approximately 11.90 MiB of overlay and badge pixels. Original sprite buffers and browser allocation overhead are outside that budget.

Run the Playwright harness with `IRON_ORBIT_LIVERY_ONLY=1`. It captures actual game art in faction contact sheets and a shared battlefield, and logs the warmed-render timings and cache statistics.
