# Galactic campaign authoring

BUILD 0147 opens the Frontier galaxy and one playable agricultural sector. The player secures food production, reclaims mining or technology resources, restores a refinery or geothermal station, reopens a spaceport and defeats the existing Command Center. Names, supporting installations, opposing factions, encounter sizes and recorded briefing variants are seeded. Additional authored sectors appear at campaign creation. Cross-sector travel in a running campaign, diplomacy and faction economies are later milestones.

## Add content through the catalogs

1. Define sectors in [sector-campaign.js](../js/sector-campaign.js). Give each authored sector, system, stage and site a stable ID. Use system coordinates as map display hints. When two objectives share a planet, reuse the same site ID and biome in that system.
2. Define stage order, objective text, eligible sites, foe counts and whether a stage is a fortress. The final objective should resolve the sector’s original problem. Use purpose tags from the artwork catalog and a briefing category that reflects the objective.
3. Reference existing faction IDs or add validated records to the [shared force registry](../js/force-registry.js). Sector presence and battlefield participants are distinct. The generator selects an occupying faction and a rival, and the encounter selector limits each battlefield to two hostiles without adding enemy seats. Regular strategic battles cap heavy opposition at one mech.
4. Refer to an existing biome for physics, music, weather and terrain. Register additional artwork using the [environment authoring procedure](campaign-environments.md). Artwork is assigned once when a sector is generated. Strategic cards load thumbnails for their own locations.
5. Add complete sentences to `sectorVoiceBriefings` or `sectorVoiceCallouts` in [voice-clips.js](../js/voice-clips.js), then use the [Kristin workflow](kristin-voice.md). Preserve existing clip keys to keep checkpoint briefing text playable.

The generator derives stable hierarchical IDs and retains a complete versioned snapshot in manual battle checkpoints. Completed objectives stay complete after reload. A planet becomes player-controlled once its remaining objectives are secure. Keep saved schema readers compatible when adding a generator version. Older BUILD 0146 chapter checkpoints keep their existing chapter route. Continue saves remain manual through the existing pause controls, including after-action reports. Strategic screens do not create saves.

Run `node tests/sector-campaign.cjs` for seed, identity, scale, faction, progression and save contracts. The Campaign environment validation workflow also exercises the complete sector route in the actual browser, including strategic input, speech playback, reserve deployment, interrupted mission restoration and the fortress outcome.
