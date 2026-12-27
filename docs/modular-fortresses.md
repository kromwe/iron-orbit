# Modular fortresses

This development branch is based on the review head of v2.21.3. Merge the corrected v2.21.3 baseline before stamping and validating v2.21.4.

## Authoring an installation

- Register approved artwork and measured ground anchors in `js/fortress-installation-art.js`. Each installation needs operational, damaged and destroyed artwork. Collider bands are sampled from opaque regions of the first two states. Wreckage stays at the foundation and has no projectile collider.
- Set armour, role, weapon, mount geometry and charges in `fortressInstallationRules`. An articulated mount uses the same pivot and transformation for the sprite, collision bands and projectile exit. Add new layers only after aligning them against the complete operational image.
- Add catalogue types to a template in `fortressArchetypes`. Links run from the providing installation to its recipients. Checkpoints store stable types, layout order, the fortress action clock, ammunition, remaining support charges, barrier strength and any telegraphed orbital target.
- Keep repair finite and restricted to living targets. Keep the command center independently targetable. The shield generator protects only linked installations. A generator does not protect itself. Linked power loss only disables the installations it serves.
- The fortress seat still owns one combat opportunity at a time. Artillery and missile weapons use the existing swept projectile path. Support actions use their installation budgets. Command center destruction ends the battle and surviving aircraft use the existing withdrawal sequence.
- The registry offers six templates. A deterministic seed lays out installations. The threat tier changes optional installations, armour and attack damage. These numbers are initial gameplay tuning and need playtesting with damaged chassis and limited supplies.

## Artwork and compatibility

The reserved fortress backgrounds are matched by biome, visual profile and sky requirements. Compatible choices avoid reuse within each sector when possible. A compatible ordinary surface environment supplies the fallback. The ordinary campaign catalog is unchanged. Active legacy fortress checkpoints keep the original terrain, artwork, layout and command protection logic.

The asset manifest inventories installed runtime files and lists the separate components reserved for further registration. The authoring ZIP, concept sheets and preview remain outside the game package. New runtime files are requested per encounter and use the content cache for offline play.

## Validation still required

Run visual playthroughs of every archetype and mounted assembly, reconcile actual compatibility and artwork repetition across the release seed matrix, verify Kristin playback in the browser, exercise loaded Campaign and Arcade fortress battles, tune pacing with the final progression baseline, and run the full configured suite after PR #185 merges. Physical Steam Deck and iPad playtesting remain separate acceptance steps.

The current campaign artwork audit covers 20 siege missions over 12 seeds. Eight of the 19 candidates match their ochre Desert profiles, requiring 12 repeat assignments. The original DEV Fortress Test remains the regression entry point for the seven-structure Khepri IX encounter.

The current Rail Mortar proxy won 36 of 36 seeded exchanges across the six archetypes, three threat tiers and two chassis, including a damaged heavy-configuration fixture. Command-center paths took 5 to 16 player attacks. The proxy omits aircraft and reserve deployments and does not establish human difficulty.
