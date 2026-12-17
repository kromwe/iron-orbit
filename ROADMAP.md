# Roadmap

## Current roadmap — December 17, 2026

Latest game version on `main`: **v2.19.4.1 (BUILD 0132)**. The roadmap below supersedes the earlier planned release sequence; version numbers for future milestones are targets, not release promises.

### Phase 3 — Expanded combat systems

| Version | Milestone | Status |
| --- | --- | --- |
| v2.19.4.1 | Fortress Field Manual correction and Spectre destruction sparks | Merged |
| v2.19.5 | Advanced component damage, electronic warfare and jump-jet improvements | In development |
| v2.19.6 | Faction formations and tactical AI | Next |
| v2.19.7 | Combat balancing and regression testing | Planned |

**v2.19.5 acceptance targets:** consistent component failures and AI restrictions; temporary electronic warfare lasting one combat round with Kristin disruption and recovery announcements; meaningful jump relocation (light mechs up to roughly half the battlefield); one-round hovering; no vertical jump that lands in the same place before firing; preservation of manual checkpoints and existing combat systems.

**v2.19.6:** Build distinct force preferences and tactical doctrines for the Crimson Dominion, Obsidian Syndicate, Iron Marauders and Helix Coalition. Reuse existing production mechs, ground vehicles and aircraft; avoid new art unless separately approved.

**Scope decision:** Dedicated anti-aircraft weapons, dedicated air-defense equipment and new anti-air units are removed from the roadmap. Existing weapons and Orbital Strike remain capable of engaging airborne targets. No additional anti-air development is planned.

### Phases 4–5 — Campaign and release

| Target version | Milestone | Status |
| --- | --- | --- |
| v2.20.0 | Galactic map and strategic campaign | Planned |
| v2.21.0 | Expanded story, planets and missions | Planned |
| v2.22.0 | Expanded Arcade replayability | Planned |
| v2.23.0 | Feature completion and polish | Planned |
| v3.0.0 | Steam release target | Planned |

Keep the campaign primarily linear with meaningful story moments. Retain the HTML game as the source of truth for current development, preserve manual-only saves and approved artwork/audio, and complete physical-device acceptance and release packaging only when authorized. No Steam Deck build is included in this documentation update.

---

## Historical roadmap notes

### v2.8 foundations

- v2.8.1 audited the existing architecture and inline assets.
- v2.8.2 extracted the images with offline precaching.
- v2.8.3 separated HTML, CSS, and classic JavaScript.
- v2.8.4 separates the existing JavaScript systems and documents their dependencies.

### v2.9 Phase 1 implemented

Projectile tuning, shared player/AI integration and collision checks, and the dotted ideal-condition aiming reference are implemented.

### v2.9 planned phases

3. **Weapons.** Give weapons distinct mechanics.
4. **Campaign.** Develop a primarily linear storyline with scenery that matches each level.

### v2.9.1 Phase 1.1 implemented

In-battle pause and resume, a separate manual checkpoint, and position-based firing-angle limits are implemented.


### v2.9.2 Phase 2 implemented

Progressive mech wear, hit feedback, destruction and persistent wreckage, and one Load Game action are implemented. Phase 3 weapon redesign remains planned.

### v2.9.3 maintenance release

Manual-only checkpoints and verified offline updates are implemented. Phase 3 weapon redesign remains planned.

### v2.9.4 collision and terrain

Swept collision, chassis body geometry, curved craters, and terrain impact effects are implemented. Phase 3 weapon redesign remains planned.

### v2.9.5 Vanguard visual prototype

The XR-01 Vanguard prototype and the resupply notice timing update are implemented. The other five chassis retain their existing artwork. Further chassis redesigns and Phase 3 weapon mechanics remain outside this release.

### v2.9.6 theme music

The owner's theme loop and persistent music volume controls are implemented. The follow-up release completes the animated fire and smoke upgrade. Weapon redesign remains outside this release.

### v2.9.7 chassis visuals and damage

The remaining five chassis receive new bodies, separate weapon sprites, and wrecks. The Vanguard retains its established body and weapon with an updated wreck. All six share chassis-specific animated damage. Weapon redesign and the Unity port remain future work.

### v2.9.8 weapon overhaul

Adds weapon artwork, differentiated splash and excavation, tactical intelligence and combat presentation. Physical iPad acceptance follows pull request review.

### v2.9.9 tactical aiming and dynamic wind

Adds a standardized, zero-wind curved reference and terrain reticle, with periodic wind shifts and a cockpit warning. Actual shots continue to depend on planetary gravity and current wind.

### v2.9.10 development mode, extended combat and Field Manual

Adds the optional original-health development profile, standard extended battles and the offline guide. No environment redesign is included.

### Earlier planned releases (superseded)

- v2.10 — Environment and Terrain Overhaul
- v2.11 — Campaign Storyline and Mission Design
- v2.12 — AI and Difficulty Improvements
- v2.13 — Interface and Overall Polish
- v3.0 — Feature-complete HTML game
- Future standalone packaging, including possible Electron packaging
- Future Steam Deck support and Steam integration


### v2.13

Holographic title, Mission Control, setup and settings are implemented in the development branch. Steam Deck and iPad hardware acceptance remains pending.
