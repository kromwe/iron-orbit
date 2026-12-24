# Campaign battlefield artwork audit

BUILD 0170 sampled 32 deterministic seeds using the production Campaign generator. Each snapshot contains 20 sectors, 95 standard missions and 20 fortress missions. Run `node tools/audit-campaign-art.cjs` for asset IDs, usage totals, profile and role counts, per-seed results and repeat examples.

Of 56 registered dedicated environments, 28 appeared across the sample and 28 did not. The tool lists both groups by ID. Unused entries include registered alternates with incompatible current mission requirements and the reserved Rust wilderness preview. A sampled campaign used 18–26 different standard backgrounds. There were 4–6 duplicate assignments within sectors and 83–90 additional uses across sectors, counting an environment once per sector before measuring cross-sector repetition. The fortress missions all used the existing Khepri scene.

In seed 291, 21 standard backgrounds covered 95 missions. Elysian Expanse reused Golden Hamlets for Oriel Downs and Ione Fields. Blackstar Dominion reused Desert Industrial Refinery at Nullpoint, and Ashen Covenant reused Amber Geothermal Basin at Sulfur Steppes and Vulcan Stair.

## Production priorities

The table reports the current best-case shortfall with each seed's planetary profiles held fixed. It allows a global reassignment of compatible existing art and ignores the current weighting. The highest sampled deficit per biome is a planning target. Those maxima can occur in different campaigns.

| Biome | Average missions | Average shortfall | Highest shortfall | First production targets |
| --- | ---: | ---: | ---: | --- |
| Highlands | 16.0 | 11.2 | 13 | Temperate agricultural terraces and golden farming settlements |
| Desert | 15.4 | 13.4 | 15 | Ochre and violet-salt refineries with distinct facilities and terrain |
| Frozen | 14.0 | 9.2 | 10 | Glacial research stations, relay sites and terrain that supports their missions |
| Alien | 7.5 | 2.9 | 5 | Crystalline mines and extraction works with different surface geology |
| Ruined city | 21.0 | 17.2 | 18 | Gray and amber transport districts, ports and rail terminals |
| Lunar frontier | 7.5 | 6.5 | 7 | Metal-regolith rail and extraction sites with compatible parent planets |
| Volcanic | 13.6 | 9.7 | 12 | Amber and igneous power installations and geothermal facilities |

Every sampled refining assignment had only one candidate for its planetary profile. The metal-regolith rail mine likewise supplied all 240 applicable lunar mining assignments. The full standard campaign would need at least 39 new environments if all 56 registered environments could be made individually compatible, which is a catalogue-size lower bound. With current profiles and role restrictions, maximum matching still leaves 68–72 standard missions without a unique background per seed. Adding 72 suitably distributed standard scenes is a sampled high-water planning estimate. Validate actual profile and role assignments before production.

A planet shares one orbital visual profile across its missions. Biome, profile surface list and authored role determine eligibility. Purpose tags can further restrict an environment. Artwork with a moon, a ringed satellite or a visible parent body requires compatible celestial metadata. The selector favors unused visual families within the current sector and does not coordinate assignments between sectors.

Fortress uniqueness would require 19 compatible additional battlefield scenes alongside Khepri. Start with several distinct fortress environment families and separate variant passes for siege layout testing. Author terrain, background composition and celestial profiles together during v2.21.4. Galaxy-wide allocation and further artwork production remain planned.
