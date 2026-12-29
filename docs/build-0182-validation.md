# BUILD 0182 stabilization audit

## Campaign and Arcade

The 128-seed regional audit covered 20 sectors and 115 missions per seed. It found 7–12 Low or Moderate starting sectors per seed and 2,153 of 2,560 sector samples where the peak mission exceeded the overall rating. Low-threat opening vehicle eligibility produced 45 of 64 sampled Scouter deployments. The existing regional tests verify faction territory grouping, progression budgets, vehicle ceilings, support availability and seeded fortress and reinforcement parameters. Separate objective tests exercised all ten operations and 320 seeded deployments. Acquisition, reconstruction, the distinction between tactical supplies and campaign materials, and terminal results were checked in the checkpoint suite.

Arcade validation covered 2,000 seeded formations and 32 runs through battle 180. All six fortress archetypes and 18 installations occurred without consecutive archetype repeats. Progression, faction and scenery variety, reserve handling, salvage, records and equipment limits remain governed by the existing rules.

Physical playtesting should compare convoy and defense pressure, shield-generator exposure, recovery scarcity and the +1/+3/+5/+8 sector acquisition milestones before changing any balance values.

## Artwork coverage

The 32-seed audit uses current production generation and checks all 197 standard and 24 fortress art records. Each sampled galaxy assigned 95 unique compatible standard environments and 20 unique compatible fortress environments, with zero duplicate standard panorama digests, unsupported assignments or fortress fallbacks. Runtime paths and registered digests were present. Forty-one standard alternatives were not selected in these samples. Four fortress alternatives were not selected by the current Campaign and remain available to eligible encounters. This does not imply that a standard alternative is unreachable.

The legacy fortress plan has eight compatible scenes for its 20 authored missions and therefore repeats at least 12 per galaxy. Keep its saved visual identities. Additional art is optional for current Campaign coverage. If expanding the legacy palette, prioritize compatibility with legacy orbital profiles and atmospheric cues using newly authored scenes. For new content, run `node tools/audit-campaign-art.cjs` and use `--legacy` to review previous generation rules. The audit reports local file presence and registered digests. Release integrity verifies the bytes in a complete checkout.

## Resource and save checks

Image loading already bounds queue occupancy, retries and decoded cache use. Groups now retain readiness instead of the decoded results they awaited. The deployment regression exercises stalled requests, retry, obsolete callbacks and consecutive operations in one session. Voice banks use a bounded decoded cache, and audio and strategic image resources reuse their existing lifetimes. Browser coverage is a functional stress check. It does not measure physical-device memory consumption or frame pacing.

Terminal result markers take precedence over older playable slots even if the terminal payload was created by an older schema. Keep the raw save data. The first upgrade from BUILD 0181 can still use the normal service-worker lifecycle after the last older window closes. From BUILD 0182, foreground update checks can activate a prepared build at the title or Mission Control. A waiting update leaves battles and the current Campaign screen alone.

## Manual acceptance

- On physical Steam Deck, check 1280 × 800 and 1280 × 720. Start Campaign and Arcade, compare D-pad and left stick, hold and release A and B across transitions, and verify equipment, reserve, recovery and terminal results.
- On iPad in landscape, check tap selection, the mission briefing and chassis swap. Verify there is room for threat, readiness, long objectives, factions and controls without scrolling.
- Keep a Campaign open across several biomes and a fortress. Observe battlefield initialization, frame pacing, audio and memory before and after returning to Mission Control.
- Open two windows, deploy a new build, return to Mission Control and close the other window. Verify the displayed build, resume the saved campaign, then reopen offline. Repeat in a browser and an installed PWA.
- Play representative Low and Moderate openings, a late fortress, a convoy interception, a defense with reinforcements, and milestone matches in Arcade. Log a campaign seed, location, mission and observed issue for balance review.
