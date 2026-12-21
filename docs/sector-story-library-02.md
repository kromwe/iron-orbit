# Sector Story Library 02

The 20-sector catalogue contains 115 missions. The eight new sectors retain the planned counts of 3, 8, 6, 8, 12, 5, 8 and 12. Each has its own chart, star systems, identified occupier, objectives and written conclusion. Survey worlds provide astronomical context without unlocking missions.

Galactic Operations loads both libraries through the verified asset cache. Ordered mission progression remains local to the selected system. Library 01 retains its original mission IDs. BUILD 0164 adds configured objective variants to applicable missions in both libraries. Saves retain their existing seed, sector snapshot and stable IDs. New missions record an optional `aftermath` hook. It identifies the local change after victory for future consequences and rewards.

- [Artwork audit and production manifest](design/sector-story-library-02-artwork.json) maps each mission to approved art observed across 128 seeds and specifies new themed environment requests.
- [Briefings and Kristin production manifest](design/sector-story-library-02-kristin.json) records the written mission lines, reused briefing categories, new designations and proposed sector conclusion recordings. Approved offline files carry the launch missions. The new recording list is a separate production input.

To integrate a requested environment, register its approved WebP artwork, footprint and terrain layers in the campaign environment catalogue, associate it with a compatible orbital profile and mission role, then run campaign-content and integrity validation. Add future Kristin recordings using the existing lossless bank workflow and stable destination IDs in the production manifest.

Planetary Operations maps the saved sprite identity to native orbital artwork. It can use deterministic surface relief when art is missing. For authored basemaps, use the strategic asset registry for the WebP and set `site.operations.background` to its asset ID in the story library. Optional `site.operations.sites` entries use full mission IDs and percentage coordinates from the upper left. Supply the same site definition wherever a world is reused. Unspecified art and coordinates use generated relief and facility placement. Progress and markers use the actual mission records.


### Planetary sortie state

Campaign stores a parked operational roster by planet ID. Revisiting an operation restores its saved roster condition. New destinations inherit the current roster condition while equipment inventory, ammunition, shield charges and permanent capacity rewards remain shared. Leaving and returning cannot restore ammunition or shield charges already spent on a different planet. Older checkpoints initialize this state on their first deployment. Defeat and recovery continue to use the active battle save; strategic saves record creation, resolved battle outcomes and confirmed exits in BUILD 0165.

Each mission's optional `aftermath.effect` resolves through `planetaryConsequences`. Published effects appear in planetary intelligence. Fuel, materiel and transit objectives award 25 additional credits once, when the mission completes. Securing communications delays the first air-support opportunity by one round in later battles on that planet. Completing every mission on a planet grants one full refit, tracked in the campaign save separately from credits, capacity rewards and temporary equipment.
