# Faction liveries

Faction IDs, relationships, rosters, doctrine and appearance live in the [force registry](../js/force-registry.js). The four founding factions are Crimson Dominion, Obsidian Syndicate, Iron Marauders and Helix Coalition. The five expansion identities are Axiom Directorate, Zenith Ascendancy, Bastion Authority, Frontier Collective and Local Militia. Checkpoints continue to store faction IDs. The four founding marks follow the [approved Phase 3 insignias](design/phase-3/README.md). Campaign and Arcade encounters can choose up to two hostile factions. Dedicated DEV encounters use Crimson Dominion.

- Add one faction record with a stable ID, three palette colours, a short uppercase code, a HUD mark, an existing pattern and an insignia key. Add a simplified vector path to the shared insignia set when the faction has an approved symbol. A generic mark is available for provisional records.
- Register low-chroma armour faces and protected hardware in normalized sprite coordinates in `js/liveries.js`. Existing coloured plates are selected by their source pigment across every relevant sprite layer, including limbs and wreck fragments. Register the original crest and the new stencil on the same panel. Original chassis serials, joints, optics, weapon mechanisms and safety markings belong to separate materials.
- Preview both directions and damaged or detached components before accepting a paint region. Stencils follow the panel perspective and correct reflection in mirrored poses. Opacity checks avoid marking unsupported areas.
- Pass the faction registry and a sector-to-faction-ID map to `factionContrastIssues`. Review flagged neighbours at actual battlefield scale. Factions that never share a sector can reuse similar primary colours.

The renderer generates replacement textures lazily from the approved sprites. It transfers the faction pigment while retaining the source alpha and using the source luminance for relief, wear, shadows and lighting. It reconstructs conflicting printed marks from neighbouring panel pigment before applying the faction stencil. Cached textures are at most 384 pixels on their longest side, with a 224-pixel limit for small articulated parts. The least-recently-used cache stays within 12 MiB.

## Battlefield identity

Tactical windows place the faction insignia immediately before the unit or structure name. Hostile outlines and pointers use the faction colour. Friendly windows show FRIENDLY in green and neutral windows show NEUTRAL in steel blue, independent of their owning faction. The player keeps a separate PLAYER window. The command centre retains its red vulnerability halo. Painted armour and insignias keep the owning faction even when a relationship changes.

The command centre and foundation banners reuse their original fabric surfaces. Palette compositing changes the dyed regions and replaces the old crest while keeping folds, shadows and damage marks.

## Rendering evidence and cost

The BUILD 0140 reference measured 400 warmed draws in isolated Linux Chromium at 1280×800. These draws of the same Scorpion averaged approximately 0.14 ms per draw on the original-art path and 0.24 ms with livery. This compares renderer submission time on the same fixture. It does not measure complete game frames or physical Steam Deck and iPad performance. After rendering all four factions across the production fixtures, the cache held 90 entries and approximately 11.90 MiB of overlay and badge pixels. Original sprite buffers and browser allocation overhead are outside that budget.

Run the Playwright harness with `IRON_ORBIT_LIVERY_ONLY=1`. It captures gameplay sprites with the overhead windows hidden for a direct paint comparison. The gallery covers nine faction-bearing chassis, four ground vehicles, four aircraft and seven fortress structures, with four factions and intact, damaged and destroyed poses. Mobile units are shown facing both ways. Separate battlefield captures show the HUD and the original command centre and foundation banners. The six player chassis have no faction assignment and use their original sprites.

The reviewed BUILD 0141 armour pass preserves the approved source images. In Chromium, the selected Hellfire hull and leg, Spectre hull and both Scorpion hull views replaced all 24,408 sampled paint pixels and preserved all 23,176 sampled bare-alloy pixels. Every tested texture retained its source alpha channel. The warmed Scorpion averaged 0.16 ms on the original-art path and 0.20 ms with faction paint. The cache held 11.84 MiB of a 12 MiB budget. This measures draw submission on Linux Chromium. Physical device performance remains unverified.

[Four-faction comparisons and battlefield captures](https://github.com/kromwe/iron-orbit/actions/runs/50183958217/artifacts/17175383481)


## Faction doctrines and mission relationships

`js/combat-balance.js` defines formation weights by chassis class, role multipliers, vehicle and aircraft weights, and encounter limits. Its behavior profiles control range preference, threat retaliation, coordination, accuracy, ammunition thrift, jump propensity, air dispatch and electronic interference. These values adjust the decisions of units with existing capabilities. Arcade's attack budgets and unlock tiers are unchanged. Campaign uses the same formation selector with the mission's authored count and a unit-cost ceiling.

Mission participants store a relationship toward the player and a separate relationship toward the other participating faction. Friendly AI engages hostile forces. Neutral AI deploys when the mission gives it a hostile counterpart. Story-only neutral participants remain in the briefing. Player attack previews distinguish friendly and neutral units at risk, using the same yellow caution.

The [approved expansion sheet](design/phase-3/artwork/factions/expansion-insignias.png) defines five shared vector insignias. Local Militia has an explicit allowlist: Stalker, Jackal, Enforcer, Scouter and Rampart. Local names are display aliases and do not imply planetary ownership. The existing Kristin production workflow generated their offline name clips. Mining Militia and Farmstead Defenders are mission display names. Normal random opposition excludes Local Militia unless a campaign mission explicitly assigns them. Colonial Guard is also an authored display alias.

## Public unit identities

The [runtime identity table](../js/config.js) maps existing stable IDs and checkpoint seats to public names. The player roster is Vanguard, Ridgehammer, Gravemast, Horizon Pike, Shiverveil and Dreadmass. Production enemy chassis are Dustneedle, Riftspur, Breachhound, Signalbane, Siegeback, Platecrusher, Flarebank, Executor and Leviathan. Razorvane is concept-only. Ground vehicles are Scouter, Rampart, Barrage and Stormcarriage. Aircraft are Galehook, Shadejet, Harbinger and Rotorhook. Keep stable artwork paths and gameplay IDs when changing a public label.

## Iron Orbit

Iron Orbit is the independent commander faction for Campaign and Arcade. The IO registry entry uses platinum and gold and an empty enemy fielding list. Its tactical and cinematic insignias are loaded on demand. Existing tactical allegiance colors and Local Multiplayer participant labels remain in use.
