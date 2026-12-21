# Iron Orbit agent instructions
Developer Toolkit v1.0. Start with tools/README.md and only the relevant source files. Use existing tests, not a new framework. Preserve unrelated gameplay, Campaign autosaves, manual checkpoints, approved art and human-composed audio. Do not package Steam Deck unless explicitly authorized; keep workflow_dispatch only and Node 24 actions. Keep changes on a branch and open an unmerged PR. Report actual tests and physical-device limitations. Do not reread entire architecture/changelog or binary assets routinely. Use git diff and targeted searches. Do not change release identifiers for developer-only changes. For game releases use the release skill and integrity check. Controller mode uses X for Emergency Resupply, A to fire and LB/RB to select weapons. Touch and mouse can select weapon cards. Physical acceptance of v2.14.8 remains pending. Keep diagnostics until approved to disable. Use the smallest relevant test set while iterating, then release integrity before PR. Never hide failed tests.

## Documentation maintenance

Every release PR must update affected player instructions and Field Manual topics, technical and authoring guides, both roadmaps, project status and the changelog. Verify claims against the runtime and configured tests. Clearly label features as implemented, planned or awaiting validation. Preserve historical changelog entries. Follow the [release checklist](tools/README.md#release-checklist) before requesting review.

## Player-facing terminology

Avoid “mech” and “mechs” in visible copy, player guides and spoken lines. Use chassis for the hardware, unit for a battlefield actor, and friendly, hostile or reserve unit where the role matters. Preserve stable code, asset and save identifiers.

## Controller design requirement

Route D-pad and left-stick directions through the same input resolver, context handler and repeat timer. Coalesce simultaneous input so each direction produces one action. Require neutral input when changing screens or input contexts. Preserve right-stick and action-button mappings. Validate both directional sources in combat and interface regressions.

## Design standards

All weapons must have unique, high-quality artwork, firing behavior, launch animations, projectile effects, impact animations, damage characteristics, crater profiles, tactical purposes and sound identities. Generic recolouring is insufficient.

All new interface graphics, buttons, equipment, mech animations and battlefield effects must meet a consistent cinematic military science-fiction quality standard while maintaining readability and performance.
