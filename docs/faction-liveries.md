# Faction liveries

Faction IDs, relationships, rosters, doctrine and appearance live in the existing force registry. Checkpoints continue to store faction IDs. The four founding marks follow the [approved Phase 3 insignias](design/phase-3/README.md). Campaign and Arcade encounters can choose up to two hostile factions. Dedicated DEV encounters use Crimson Dominion.

- Add one faction record with a stable ID, three palette colours, a short uppercase code, a HUD mark, an existing pattern and an insignia key. Add a simplified vector path to the shared insignia set when the faction has an approved symbol. A generic mark is available for provisional records.
- Register low-chroma armour faces and protected hardware in normalized sprite coordinates in `js/liveries.js`. Existing coloured plates are selected by their source pigment across every relevant sprite layer, including limbs and wreck fragments. Register the original crest and the new stencil on the same panel. Original chassis serials, joints, optics, weapon mechanisms and safety markings belong to separate materials.
- Preview both directions and damaged or detached components before accepting a paint region. Stencils follow the panel perspective and correct reflection in mirrored poses. Opacity checks avoid marking unsupported areas.
- Pass the faction registry and a sector-to-faction-ID map to `factionContrastIssues`. Review flagged neighbours at actual battlefield scale. Factions that never share a sector can reuse similar primary colours.

The renderer generates replacement textures lazily from the approved sprites. It transfers the faction pigment while retaining the source alpha and using the source luminance for relief, wear, shadows and lighting. It reconstructs conflicting printed marks from neighbouring panel pigment before applying the faction stencil. Cached textures are at most 384 pixels on their longest side, with a 224-pixel limit for small articulated parts. The least-recently-used cache stays within 12 MiB.

## Battlefield identity

Tactical windows derive a readable colour from each faction’s primary palette. The outline, pointer, abbreviation and insignia use that colour. For fortress structures, the existing shallow window pairs the faction line with the shorter existing text row, adding width only as needed to keep the original text sizes. The command centre retains its red vulnerability halo.

The command centre and foundation banners reuse their original fabric surfaces. Palette compositing changes the dyed regions and replaces the old crest while keeping folds, shadows and damage marks.

## Rendering evidence and cost

The BUILD 0140 reference measured 400 warmed draws in isolated Linux Chromium at 1280×800. These draws of the same Scorpion averaged approximately 0.14 ms per draw on the original-art path and 0.24 ms with livery. This compares renderer submission time on the same fixture. It does not measure complete game frames or physical Steam Deck and iPad performance. After rendering all four factions across the production fixtures, the cache held 90 entries and approximately 11.90 MiB of overlay and badge pixels. Original sprite buffers and browser allocation overhead are outside that budget.

Run the Playwright harness with `IRON_ORBIT_LIVERY_ONLY=1`. It captures gameplay sprites with the overhead windows hidden for a direct paint comparison. The gallery covers nine faction-bearing mechs, four ground vehicles, four aircraft and seven fortress structures, with four factions and intact, damaged and destroyed poses. Mobile units are shown facing both ways. Separate battlefield captures show the HUD and the original command centre and foundation banners. The six player chassis have no faction assignment and use their original sprites.

The reviewed BUILD 0141 armour pass preserves the approved source images. In Chromium, the selected Hellfire hull and leg, Spectre hull and both Scorpion hull views replaced all 24,408 sampled paint pixels and preserved all 23,176 sampled bare-alloy pixels. Every tested texture retained its source alpha channel. The warmed Scorpion averaged 0.16 ms on the original-art path and 0.20 ms with faction paint. The cache held 11.84 MiB of a 12 MiB budget. This measures draw submission on Linux Chromium. Physical device performance remains unverified.

[Four-faction comparisons and battlefield captures](https://github.com/kromwe/iron-orbit/actions/runs/50183958217/artifacts/17175383481)
