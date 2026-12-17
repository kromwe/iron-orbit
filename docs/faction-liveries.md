# Faction liveries

Faction IDs, relationships, rosters, doctrine and appearance live in the existing force registry. Checkpoints continue to store faction IDs. The four founding marks follow the [approved Phase 3 insignias](design/phase-3/README.md). Campaign and Arcade encounters can choose up to two hostile factions. Dedicated DEV encounters use Crimson Dominion.

- Add one faction record with a stable ID, three palette colours, a short uppercase code, a HUD mark, an existing pattern and an insignia key. Add a simplified vector path to the shared insignia set when the faction has an approved symbol. A generic mark is available for provisional records.
- Register paintable regions with normalized sprite coordinates in `js/liveries.js`. A mask defines the paintable surface. A paint site defines the emblem centre, width, height and rotation and may include a small overpaint region for existing printed pigment. Keep serial numbers, joints, weapon mechanisms and lighting outside those regions.
- Preview both directions and damaged or detached components before accepting a paint region. Stencils follow the panel perspective and correct reflection in mirrored poses. Opacity checks avoid marking unsupported areas.
- Pass the faction registry and a sector-to-faction-ID map to `factionContrastIssues`. Review flagged neighbours at actual battlefield scale. Factions that never share a sector can reuse similar primary colours.

Livery generation is lazy. It retains the full-resolution source artwork, creates an overlay of at most 384 pixels on its longest side, and counts the paint overlay pixel buffers against a 12 MiB least-recently-used budget. The cache and palette have no effect on hitboxes, terrain contact or saved data.

## Battlefield identity

Tactical windows derive a readable colour from each faction’s primary palette. The outline, pointer, abbreviation and insignia use that colour. For fortress structures, the existing shallow window pairs the faction line with the shorter existing text row, adding width only as needed to keep the original text sizes. The command centre retains its red vulnerability halo.

The command centre and foundation banners reuse their original fabric surfaces. Palette compositing changes the dyed regions and replaces the old crest while keeping folds, shadows and damage marks.

## Rendering cost

The BUILD 0140 reference measured 400 warmed draws in isolated Linux Chromium at 1280×800. These draws of the same Scorpion averaged approximately 0.14 ms per draw on the original-art path and 0.24 ms with livery. This compares renderer submission time on the same fixture. It does not measure complete game frames or physical Steam Deck and iPad performance. After rendering all four factions across the production fixtures, the cache held 90 entries and approximately 11.90 MiB of overlay and badge pixels. Original sprite buffers and browser allocation overhead are outside that budget.

BUILD 0141 used the same 400-draw fixture at 1280×800. The original-art path averaged 0.11 ms per draw and the painted path averaged 0.27 ms. The end-to-end gallery left 97 entries using 11.72 MiB of the 12 MiB overlay budget.

Run the Playwright harness with `IRON_ORBIT_LIVERY_ONLY=1`. It captures actual game art in faction contact sheets and a shared battlefield, and logs the warmed-render timings and cache statistics.
