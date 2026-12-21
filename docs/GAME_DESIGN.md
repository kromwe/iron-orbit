# Iron Orbit design reference

For the current game, start with the [implemented game guide](../GAME_DESIGN.md). The [decision log](DECISION_LOG.md) records earlier approvals and design constraints. The [roadmap](ROADMAP.md) reflects the current milestone order. BUILD 0164 adds campaign mission variety. Campaign economy and logistics follow in v2.21.3, followed by fortress and boss redesign in v2.21.4.

## Design principles

- Angle, power, wind and local gravity define artillery combat. The central aiming reference gives the player a neutral-conditions baseline. Preserve distinct weapon roles and approved effects.
- Strategic freedom allows selecting an available sector or system while keeping the story order inside a system. The launch scope is 20 sectors and 115 missions. The [mission objective guide](campaign-mission-objectives.md) documents the ten implemented ordinary operations.
- Keep owning faction and battlefield relationship independent. Reuse faction palettes and insignias across chassis. A new pairing should not require a separate sprite. The [faction guide](faction-liveries.md) describes the implemented registry.
- Movement is chassis-specific. Standard player jump support is limited to Vanguard in Campaign and Arcade. Dustneedle and Riftspur use enemy jump manoeuvres. Heavy and superheavy chassis remain grounded. Ground vehicles and atmospheric aircraft are implemented support forces.
- Retain approved art, music and Kristin recordings. The [Phase 3 archive](design/phase-3/README.md) preserves original concept names and art. The [public identity review](IP-REVIEW.md) tracks later names and unresolved commercial-clearance questions.
- Preserve one explicit manual checkpoint. Planetary refits restore surviving chassis. A destroyed chassis stays lost for that campaign or Arcade run.
- Keep controls legible and equivalent across pointer, touch and supported controllers. Physical-device acceptance remains separate from browser validation.
