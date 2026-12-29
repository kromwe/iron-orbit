# Iron Orbit agent instructions
Developer Toolkit v1.0. Start with tools/README.md and only the relevant source files. Use existing tests, not a new framework. Preserve unrelated gameplay, Campaign autosaves, manual checkpoints, approved art and human-composed audio. Do not package Steam Deck unless explicitly authorized; keep workflow_dispatch only and Node 24 actions. Keep changes on a branch and open an unmerged PR. Report actual tests and physical-device limitations. Do not reread entire architecture/changelog or binary assets routinely. Use git diff and targeted searches. Do not change release identifiers for developer-only changes. For game releases use the release skill and integrity check. Controller mode uses X for Emergency Resupply, A to fire and LB/RB to select weapons. Touch and mouse can select weapon cards. Physical acceptance of v2.14.8 remains pending. Keep diagnostics until approved to disable. Use the smallest relevant test set while iterating, then release integrity before PR. Never hide failed tests.

## Documentation maintenance

Every release PR must update affected player instructions and Field Manual topics, technical and authoring guides, both roadmaps, project status and the changelog. Verify claims against the runtime and configured tests. Clearly label features as implemented, planned or awaiting validation. Preserve historical changelog entries. Follow the [release checklist](tools/README.md#release-checklist) before requesting review.

## Player-facing terminology

Avoid “mech” and “mechs” in visible copy, player guides and spoken lines. Use chassis for the hardware, unit for a battlefield actor, and friendly, hostile or reserve unit where the role matters. Preserve stable code, asset and save identifiers. Refer to the speaker as Combat Computer, Tactical Guidance or Mission Briefing in player-facing text and dialogue. Kristin remains the internal production voice identity.

## Controller design requirement

Route D-pad and left-stick directions through the same input resolver, context handler and repeat timer. Coalesce simultaneous input so each direction produces one action. Require neutral input when changing screens or input contexts. Preserve right-stick and action-button mappings. Validate both directional sources in combat and interface regressions.

## Zero-scroll and handheld readability

All player-facing screens must fit within the viewport, including menus, settings, maps, briefings, roster and reserves, combat HUD and dialogs, equipment, resupply, results, Field Manual and tutorials. Keep all essential content and controls visible, readable and unobstructed. Use controller-accessible pages for long collections. Preserve intentional strategic map panning. Reserve a stable intelligence-panel footprint so changes in map focus or copy never move labels.

Use 1280 × 800 as the handheld design reference. Target 20–24 px for strategic headings, 13–14 px for labels, 14–16 px for values, 14 px for threat ratings, 15–16 px for mission copy and about 12 px for map status. Adapt spacing and layout before reducing readable text sizes. Preserve the cinematic military interface, insignia and faction and threat colors.

Validate at 1280 × 800, 1280 × 720, 1112 × 834, 1920 × 1080 and 2560 × 1440 in Chromium and WebKit. Exercise controller, keyboard, mouse and touch. Check long names, maximum information content and different progression states. Assert that content and controls fit, remain accessible and do not overlap or scroll. Record comprehensive physical-device readability acceptance under v2.23.0.

## Design standards

All weapons must have unique, high-quality artwork, firing behavior, launch animations, projectile effects, impact animations, damage characteristics, crater profiles, tactical purposes and sound identities. Generic recolouring is insufficient.

All new interface graphics, buttons, equipment, mech animations and battlefield effects must meet a consistent cinematic military science-fiction quality standard while maintaining readability and performance.

## Data-driven content

Iron Orbit is a data-driven game engine. New universe content should be created through validated definitions and reusable assets rather than mission-specific programming. Prefer stable IDs, validated registries and reusable behavior handlers. Version changes to seeded generation and document migration and authoring checks in the same PR.

## Validation policy

Run `node tools/dev.cjs validate auto` to classify the complete diff. Use Fast (3–5 minutes), Standard (5–10 minutes) or Full (20–30 minutes) according to the highest risk. Escalate ambiguous or shared-system changes to Full. Keep independent overnight Full validation at approximately 2 a.m. Eastern. Preserve every existing test and approval rule. Request review with the actual tier, results, elapsed time, deferred checks and relevant artifacts. See [Validation](docs/validation.md).
