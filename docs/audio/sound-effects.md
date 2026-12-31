# Cinematic sound effects

Sound effects default to 19% unless a saved preference exists. Ice uses a +4 dB track adjustment before the shared music volume and ducking controls.

BUILD 0190 uses the approved Iron Orbit SFX 01 library. The source archive is retained in the designated authoring location at `Documents/Codex/Iron Orbit SFX 01/Iron-Orbit-SFX-01.zip`. Its SHA-256 is `5a6fb39cf6a8cd7a52f0ef1275f98cd71d919f8065fe07326ccf9ebb3dedf7e0`. The original [audition reference](sfx-source/Audition.html) works beside the original `wav/` directory after extracting that archive. The production audition page under `tools/` uses the shipped assets.

The release ships 168 mono, 16-bit, 32 kHz PCM WAV takes totaling 19,735,728 bytes (18.82 MiB), plus the JSON index. The original 48 kHz masters remain in the source archive. The game schedules no full-library preload. Menu activation warms common interface cues and a deployment warms the currently armed weapons and common battlefield cues. Other cues are loaded when used. On first use, a slow load can invoke the prior synthetic cue where available or stay silent for a cinematic-only cue. Audio loading never gates the battlefield.

## Mixer and authoring

The shared Web Audio context routes music, Combat Computer speech and the effects bus through the master gain and peak compressor. Music, voice and effects have individual preferences. The effects bus applies category levels, cue trims, voice priorities, spatial attenuation and rotation through approved alternate takes. Speech and Orbital Strike apply independent short gain ramps. Audio uses up to 16 active effects, eight tracked loops, three simultaneous file loads and 56 cached decoded takes within 22 MiB. Leaving a battle clears its active effects, queued requests and pending audio sequences.

To add a cue, keep a stable manifest ID and list its category, loop flag, and runtime takes with relative file paths and durations in `assets/audio/sfx/manifest.json`. Wire that ID at the authoritative gameplay event. Use the mixer’s loop lifecycle for persistent voices and the existing clustered-launch cue for delayed members of an authored barrage. Update the asset integrity entries in `sw.js`, regenerate hashes, and run `node tools/dev.cjs test audio`. Browser offline preparation includes the checked runtime audio. Keep the original masters and previews outside distributed runtime assets.

## Cue inventory

| Manifest ID | Runtime takes | Playback event |
| --- | ---: | --- |
| `weapons.rail_mortar_fire` | 2 | Rail Mortar at actual weapon discharge |
| `weapons.rail_mortar_impact` | 2 | Rail Mortar on collision or detonation |
| `weapons.pulse_rifle_fire` | 2 | Pulse Rifle at actual weapon discharge |
| `weapons.pulse_rifle_impact` | 2 | Pulse Rifle on collision or detonation |
| `weapons.nova_grenade_fire` | 2 | Nova Grenade at actual weapon discharge |
| `weapons.nova_grenade_impact` | 2 | Nova Grenade on collision or detonation |
| `weapons.ion_lance_fire` | 2 | Ion Lance at actual weapon discharge |
| `weapons.ion_lance_impact` | 2 | Ion Lance on collision or detonation |
| `weapons.hydra_rockets_fire` | 2 | Hydra Rockets at actual weapon discharge |
| `weapons.hydra_rockets_impact` | 2 | Hydra Rockets on collision or detonation |
| `weapons.fragmentation_bomb_fire` | 2 | Fragmentation Bomb at actual weapon discharge |
| `weapons.fragmentation_bomb_impact` | 2 | Fragmentation Bomb on collision or detonation |
| `weapons.inferno_shell_fire` | 2 | Inferno Shell at actual weapon discharge |
| `weapons.inferno_shell_impact` | 2 | Inferno Shell on collision or detonation |
| `weapons.twin_siege_cannons_fire` | 2 | Twin Siege Cannons at actual weapon discharge |
| `weapons.twin_siege_cannons_impact` | 2 | Twin Siege Cannons on collision or detonation |
| `weapons.thunder_missile_fire` | 2 | Thunder Missile at actual weapon discharge |
| `weapons.thunder_missile_impact` | 2 | Thunder Missile on collision or detonation |
| `weapons.graviton_bomb_fire` | 2 | Graviton Bomb at actual weapon discharge |
| `weapons.graviton_bomb_impact` | 2 | Graviton Bomb on collision or detonation |
| `weapons.precision_shell_fire` | 2 | Precision Shell at actual weapon discharge |
| `weapons.precision_shell_impact` | 2 | Precision Shell on collision or detonation |
| `weapons.cluster_barrage_fire` | 2 | Cluster Barrage at actual weapon discharge |
| `weapons.cluster_barrage_impact` | 2 | Cluster Barrage on collision or detonation |
| `weapons.titan_breaker_fire` | 2 | Titan Breaker at actual weapon discharge |
| `weapons.titan_breaker_impact` | 2 | Titan Breaker on collision or detonation |
| `weapons.phase_bolt_fire` | 2 | Phase Bolt at actual weapon discharge |
| `weapons.phase_bolt_impact` | 2 | Phase Bolt on collision or detonation |
| `weapons.emp_charge_fire` | 2 | EMP Charge at actual weapon discharge |
| `weapons.emp_charge_impact` | 2 | EMP Charge on collision or detonation |
| `weapons.phantom_missile_fire` | 2 | Phantom Missile at actual weapon discharge |
| `weapons.phantom_missile_impact` | 2 | Phantom Missile on collision or detonation |
| `weapons.earthshaker_fire` | 2 | Earthshaker at actual weapon discharge |
| `weapons.earthshaker_impact` | 2 | Earthshaker on collision or detonation |
| `weapons.seismic_bomb_fire` | 2 | Seismic Bomb at actual weapon discharge |
| `weapons.seismic_bomb_impact` | 2 | Seismic Bomb on collision or detonation |
| `weapons.apocalypse_cannon_fire` | 2 | Apocalypse Cannon at actual weapon discharge |
| `weapons.apocalypse_cannon_impact` | 2 | Apocalypse Cannon on collision or detonation |
| `weapons.missile_swarm_fire` | 2 | Missile Swarm at actual weapon discharge |
| `weapons.missile_swarm_impact` | 2 | Missile Swarm on collision or detonation |
| `weapons.burrowing_torpedo_fire` | 2 | Burrowing Torpedo at actual weapon discharge |
| `weapons.burrowing_torpedo_impact` | 2 | Burrowing Torpedo on collision or detonation |
| `weapons.bunker_buster_fire` | 2 | Bunker Buster at actual weapon discharge |
| `weapons.bunker_buster_impact` | 2 | Bunker Buster on collision or detonation |
| `weapons.airburst_flak_fire` | 2 | Airburst Flak at actual weapon discharge |
| `weapons.airburst_flak_impact` | 2 | Airburst Flak on collision or detonation |
| `weapons.arc_disruptor_fire` | 2 | Arc Disruptor at actual weapon discharge |
| `weapons.arc_disruptor_impact` | 2 | Arc Disruptor on collision or detonation |
| `weapons.gravity_implosion_fire` | 2 | Gravity Implosion at actual weapon discharge |
| `weapons.gravity_implosion_impact` | 2 | Gravity Implosion on collision or detonation |
| `battle.projectile_separation` | 1 | Cluster payload separation |
| `battle.multiple_projectile_launches` | 1 | Delayed or staggered secondary launch |
| `battle.command_center_missile_booster_ignition` | 1 | Command missile booster ignition |
| `battle.aircraft_weapon_firing` | 1 | Aircraft attack release |
| `battle.aircraft_weapon_impact` | 1 | Aircraft weapon impact |
| `battle.fortress_weapon_firing` | 1 | Installation weapon discharge |
| `battle.fortress_armour_block` | 1 | Command protection rejects a hit |
| `battle.fortress_destruction` | 1 | Fortress victory destruction sequence |
| `battle.end_of_battle_explosions` | 1 | Final battlefield explosion |
| `orbital.authorization_confirmation` | 1 | Orbital strike authorization |
| `orbital.beam_activation` | 1 | Beam activation |
| `orbital.impact_explosion` | 1 | Ground impact and blast |
| `shields.activation` | 1 | Player shield activation |
| `shields.impact` | 1 | Energy barrier contact |
| `shields.offline` | 1 | Individual shield depletion |
| `resupply.authorization` | 1 | Emergency resupply authorization |
| `resupply.armour_stabilization` | 1 | Incoming refit stabilizes armour |
| `resupply.refit_completion` | 1 | Emergency refit completes |
| `pod.thrusters` | 1 | Drop pod retros ignite |
| `pod.touchdown` | 1 | Drop pod touches down |
| `pod.doors_opening` | 1 | Armoured pod doors release |
| `tactical.atmospheric_wind_warning` | 1 | Atmospheric scan or wind warning |
| `tactical.general_warning` | 1 | General tactical warning |
| `tactical.information` | 1 | Tactical information notice |
| `tactical.enemy_notification` | 1 | Enemy tactical notice |
| `tactical.orbital_notification` | 1 | Orbital guidance or recovery notice |
| `interface.mech_selection` | 1 | Chassis selection changes |
| `interface.menu_button_activation` | 1 | Command menu option accepted |
| `interface.deployment_confirmation` | 1 | Audition only. Deploy is silent. |
| `interface.recovery_material_allocation` | 1 | Recovery materials allocated |
| `jump.ignition` | 1 | Jump thrust begins |
| `jump.directional_thrust` | 1 | Loop during launch, relocation, hover and landing |
| `jump.landing` | 1 | Jump-capable unit touches down |
| `damage.metal_impact` | 1 | Ordinary direct armour impact |
| `damage.armour_penetration` | 1 | High-damage direct hit |
| `damage.electrical_arcing` | 1 | New system damage |
| `damage.limb_separation` | 1 | Component detaches |
| `damage.falling_debris` | 1 | Debris fall shortly after detachment |
| `destruction.mech_collapse` | 1 | Combat chassis destroyed |
| `destruction.reactor_explosion` | 1 | Ground vehicle destroyed |
| `destruction.secondary_explosions` | 1 | Later blasts during fortress destruction |
| `vehicles.vehicle_movement` | 1 | Loop while tracked or wheeled units roll into position |
| `aircraft.helicopter_rotors` | 1 | Loop during helicopter operation |
| `aircraft.jet_engines` | 1 | Loop during fixed-wing operation |
| `aircraft.flyover` | 1 | Fixed-wing entry |
| `aircraft.aircraft_crash` | 1 | Aircraft wreck strikes the terrain |
| `projectiles.shell_whistle` | 1 | Prominent descending ballistic shot |
| `projectiles.missile_flight` | 1 | Loop following the lead rocket in a salvo |
| `projectiles.incoming_artillery` | 1 | Heavy hostile artillery descends |
| `projectiles.ricochet` | 1 | Unused. Combat has no projectile ricochet event |
| `fortress.shield_collapse` | 1 | Linked fortress generator or power protection fails |
| `fortress.building_collapse` | 1 | Structure destroyed |
| `fortress.ammunition_cook_off` | 1 | Fortress ammunition depot destroyed |
| `salvage.drone_launch` | 1 | Scavenger expedition launches |
| `salvage.scanning` | 1 | Scavenger reaches a wreck for scanning |
| `salvage.collection` | 1 | Scavenger collects valid salvage |
| `salvage.docking` | 1 | Scavenger returns and docks |
| `equipment.armour_repair` | 1 | Tactical armour repair applied |
| `equipment.ammunition_loading` | 1 | Emergency refit replenishes ammunition |
| `equipment.electronic_systems_repair` | 1 | Electronic systems repair applied |
| `maps.star_selection` | 1 | Galactic or sector map focus changes |
| `maps.map_transition` | 1 | Strategic map view changes |
| `maps.navigation` | 1 | System or mission map focus changes |
| `maps.locked_destination` | 1 | Blocked map selection attempted |
| `recommission.mechanical_assembly` | 1 | Completed reconstruction assembly |
| `recommission.welding` | 1 | Partial reconstruction allocation |
| `recommission.power_up` | 1 | Completed chassis powers up |
| `recommission.restoration_complete` | 1 | Completed reconstruction audio sequence ends |
