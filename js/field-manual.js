'use strict';

const controlProfiles = {
  'web-touch': {
    label: 'Touch', instructions: [
      'In the bottom Jump Jets panel, tap or drag along green terrain to preview a destination, then confirm. Tap a destination, briefing chassis or weapon card to select it. Weapon descriptions are in the Hangar and Field Manual. Tap the strategic heading to go back. On Galactic Operations it opens the save and exit confirmation.',
      'Touch or drag the Elevation dial and Weapon Power segments, then tap Fire. Each new human turn starts with Rail Mortar selected. Tap the pause icon on the battlefield. Use Resume Game, Save Game, Load Game, or Main Menu from the pause screen.'
    ]
  },
  'gamepad': {
    label: 'Xbox / Steam Deck', instructions: [
      'Use a standard-mapped controller. D-pad and left stick share directional menu navigation. Gold corners and chevrons point to the current training control even when voice is muted. Green briefly confirms success. During training, press A once per highlighted action. Confirm the suggested landing with A. Aim manually. In regular combat, use LB/RB to cycle ordnance, A to fire and X for resupply. On Steam Deck, a Steam Input gamepad layout can map the right trackpad to Mouse. Touch and mouse still work.',
      'A new Campaign starts with Vanguard. Complete the guided colony defense or choose Skip Training to receive Shiverveil. Follow the gold highlight and cockpit text through aiming, firing, automatic Scavenger recovery, Tactical Stores, jump jets, ground contacts and orbital support. Orbital Strike unlocks fully charged in wave five. Galactic Operations highlights a low-threat starting sector. You can choose another. Securing 1, 3, 5 and 8 sectors adds units to the roster. Any eligible sector counts.',
      'At planetary refit, Salvage & Recommissioning opens if you have materials and a disabled chassis. Select a unit and apply one material per confirmation, up to two per unit per refit. Every material lights one segment. Surplus and partial reconstruction carry forward. A chassis returns to service at 100%. Tactical Scavenger rewards are separate. A failed time-sensitive operation closes permanently.',
      'On a Campaign briefing, use Left or Right to select an available chassis. BRIEFING IN PROGRESS changes to Ⓐ DEPLOY when the Combat Computer finishes. The selected chassis shows its Tactical Stores below the armour bar. Press A to deploy. B returns to the planetary map. Damage and supplies persist until planetary liberation. The roster shows acquired units in order. Out-of-commission units cannot deploy until recommissioned. Each chassis retains its own equipment and ammunition, including reserves.',
      'Press A on the opening title. Use the D-pad or left stick to move through Mission Control. Left and Right change a focused selector or slider. In this manual, focus the page and use Left or Right to turn pages. A activates the focused button. B backs out and Menu pauses or resumes.',
      'Vanguard, Shiverveil and Ridgehammer have JUMP in Campaign and Arcade. Move along green terrain with Left or Right. Up nudges right and Down nudges left. A confirms, X hovers and B cancels. Red arrows indicate hostiles outside the map. Hover starts selected and keeps the current position until the next player turn. Relocation and Hover leave your shot available. Vanguard reaches 40% of the field, Shiverveil 55%, and Ridgehammer 25%. They recharge after two, two and three completed combat rounds respectively. Landing requires clear space and stable footing. Damaged jets may limit the route.',
      'Weapon power damage limits maximum output to 75% for the next two player turns. Normal output returns before the third turn. A fresh weapon power fault restarts the timer. Electronic warfare disruption lasts through the affected unit’s next turn.',
      'In combat, use the left stick for elevation and the right stick for weapon power. Up or right increases the value. Down or left decreases it. The stronger direction is used on diagonals. Hold LT for single-step precision. A fires when combat has focus and no other control is selected. LB and RB cycle usable weapons. X authorizes Emergency Resupply when ready.',
      'Tap a weapon card or use LB/RB to cycle weapons and the Equipment bay. Highlight Equipment with LB/RB, press A to open, then use Up/Down and A to activate or B to close. Touch the Equipment card and tap an item to use it. A fresh A press fires after leaving Equipment. Start with one Energy Shield and one Armour Repair Kit. Equipment carries forward and may be recovered by the Scavenger. An active shield blocks hostile impacts. Hits from combat chassis, fighters, bombers and fixed defenses drain one stage per salvo. Vehicle and helicopter hits leave it unchanged. The display shows 100%, 83%, 67%, 50%, 33% and 17% before the shield goes offline. Armour Repair Kits restore 20%, Systems Recovery Kits repair an electronic fault, and Orbital Power Cells add 25 points of charge. Use Menu to pause. Y opens Orbital Strike when ready. Move the reticle horizontally with the left stick. A light tilt moves it slowly. Full tilt crosses the battlefield in about two seconds. Hold LT for single-coordinate moves. Press A once to authorize and B to cancel.'
    ]
  },
  'web-desktop': {
    label: 'Mouse / keyboard', instructions: [
      'In the bottom Jump Jets panel, click or drag on green terrain. Use Left and Right to move, Up and Down to fine-tune, Enter to confirm, X to hover or Escape to cancel. Click an available destination or weapon card to select it. Arrow keys navigate strategic maps, Enter selects and Escape goes back.',
      'Each new human turn starts with Rail Mortar selected. Use the instruments, or let focus leave the controls and use Left/Right to change angle and Up/Down to change power. Click Fire or press Space when focus is outside a control.',
      'Click the battlefield pause icon or press Escape to pause. Escape also resumes from pause. Tab moves between controls.'
    ]
  }
};

const manualParagraphs = paragraphs => paragraphs.map(text => `<p>${text}</p>`).join('');
const manualFacts = rows => `<dl>${rows.map(([name,value]) => `<dt>${name}</dt><dd>${value}</dd>`).join('')}</dl>`;

function manualChassis() {
  return types.map(([name, base, color], t) => {
    const [, ...weapons] = arsenal({t});
    return `<section class="manual-card" style="--manual-accent:${color}">
      <img src="${chassisArt[t].body}" alt="" loading="lazy">
      <div><h4>${name}</h4>${manualFacts([
        ['DEV armour', base + ' ARMOUR'],
        ['Standard armour', chassisMaxHealth(t, 'standard') + ' ARMOUR'],
        ['Loadout', arsenal({t}).map(w => w[0]).join(', ')]
      ])}
      <p>${base === Math.max(...types.map(type => type[1])) ? 'Highest starting durability.' :
        base === Math.min(...types.map(type => type[1])) ? 'Lowest starting durability.' : 'Mid-range starting durability.'}
        ${weaponProfiles[weapons[0][0]].role} is its first specialist option.</p></div>
    </section>`;
  }).join('');
}

function manualWeaponEntries() {
  return new Map(types.flatMap((_, t) => arsenal({t})).map(weapon => [weapon[0], weapon]));
}

function manualWeapons() {
  const entries = [...manualWeaponEntries().values()];
  return '<p>Weapon slots run left to right: Standard, Heavy Assault, Area Saturation, Tactical and Signature. Each has its own symbol. Rail Mortar is the shared unlimited Standard weapon. Heavy Assault, Area Saturation and Tactical weapons start with two rounds. Signature starts with one. Capacity upgrades increase the limits of finite weapons. Rail Mortar cuts a rounded crater and throws up a low dust cloud in atmosphere. Missile Swarm leaves overlapping shallow craters, fractured scorch marks and lingering smoke in atmosphere.</p>' +
    entries.map(([name, damage, radius, capacity, category]) => {
    const {slug, role, splash, terrain, advantage, tradeoff} = weaponProfiles[name];
    return `<section class="manual-card">
      <img src="${weaponArtURL(slug)}" alt="" loading="lazy">
      <div><h4>${name}</h4><p>${role}</p>${manualFacts([
        ['Class', weaponFlightClasses[category]],
        ['Direct hit', damage + ' DMG' + (weaponProjectileCount(category) > 1 ? ' per projectile' : '')],
        ['Splash', Math.round(damage * splash) + ' DMG maximum per explosion, falling to zero at ' + splashReach(radius) + ' px'],
        ['Blast / excavation', radius + ' px / ' + Math.round(terrain * 100) + '% of class strength'],
        ['Starting ammunition', capacity === 999 ? 'Unlimited' : capacity]
      ])}
      <p>${weaponFlightDescription(category)}</p>
      <p><strong>Best use</strong> ${advantage}</p><p><strong>Trade-off</strong> ${tradeoff}</p></div>
    </section>`;
  }).join('') + `<section class="manual-card">
    <div class="submunition-art"><img src="${weaponArtURL('hydra-submunition')}" alt="Hydra submunition" loading="lazy">
    <img src="${weaponArtURL('cluster-submunition')}" alt="Shared spread submunition" loading="lazy"></div>
    <div><h4>Spread submunitions</h4><p>Hydra Rockets have their own submunition art. Twin Siege Cannons and Cluster Barrage share the other design. Each spread fires three simulated shots, so their impacts can land separately.</p></div>
  </section><section class="manual-card"><div></div><div><h4>Orbital Strike</h4>
    <p>Every chassis can authorize one satellite strike per battle. A direct hit earns 20% charge and splash-only earns 10%, once per attack. Each opponent destroyed adds 25%. Self-damage earns nothing.</p>
    <p>The Orbital Strike button glows when the strike is ready and available. In targeting, cyan marks a clear beam, red marks hostile contacts, and yellow warns that a friendly or neutral unit may take damage. Reduced motion keeps the colors static.</p>
    <p>Green FRIENDLY windows mark allies. Pale blue-gray NEUTRAL windows mark independent units pursuing their own objectives. Faction insignias still show who owns each unit. The mission determines which forces and facilities must survive or be defeated. A yellow aim warning identifies friendly or neutral units at risk from the predicted shot or strike.</p>
  <p>At STRIKE READY, select the orbital instrument to open targeting. The reticle starts ahead of your unit. Move it with the slider, controller stick, keyboard or battlefield pointer. Deliberate movement acquires the position, while firing still requires explicit authorization. A battlefield click can hold the chosen point while you move the pointer to Authorize.</p><p>Orbital Weapons Command shows the current terrain, friendly and hostile contacts, the strike footprint and the satellite tracking line. The X coordinate is the reticle position and Y is the terrain impact position. A dashed line previews the target. An acquired target uses a bright link. The console keeps friendly-damage caution visible and shows the strike radius and acquisition state. Open Contacts to review every affected target, damage estimate and protected structure. The satellite display does not affect the strike.</p><p>Select Authorize Strike to fire and consume the turn. Press B or Escape, or tap the Orbital Weapons Command heading, to cancel and preserve the charge and turn. The beam strikes every intersecting unit or fortress structure at any altitude, with damage strongest near its center. Aircraft cannot evade it. A central strike destroys a fully exposed Scouter and removes about 95% of the maximum armour of other vehicles and aircraft. In Arcade, light chassis take more central strike damage than heavy chassis. The strike excavates terrain. Gravity and wind do not affect it.</p>
  </div></section>`;
}

function manualAtmosphere() {
  const thresholds = new Map();
  for (let step = 0; step <= projectileTuning.maxWindSteps; step++) {
    const conditions = windConditions(step * projectileTuning.windStep);
    if (!thresholds.has(conditions.level)) thresholds.set(conditions.level, []);
    thresholds.get(conditions.level).push(conditions.speed);
  }
  return manualParagraphs([
    'In ordinary Campaign and Arcade battles you regain control after at most two hostile turns. One allied or neutral unit may also act. The round counter advances after a full cycle of the battlefield roster. Fortress battles use their own turn order.',
    'Read the starting atmosphere before the first turn. Later wind changes arrive between rounds. The arrow shows the direction of push and the bars show relative strength. Calm has no directional push.',
    'The wind display uses calibrated in-game km/h. Gravity changes the projectile arc. Wind shifts the shot sideways. After deployment, wind shifts expand the wind cell to compare the old and new readings without locking combat. Severe shifts are marked in the instrument.',
    'Lunar Frontier is airless. VACUUM in the HUD means zero wind, with no wind shifts. Mist, ash, snow, embers, spores and mining dust are visual effects. Terrain, units and combat structures can intercept rounds. Scenery such as lava and crystals is decorative, and dark crater interiors mark prior impacts.'
  ]) + manualFacts([...thresholds].map(([level, speeds]) => [
    windSeverities[level][0], (speeds.length === 1 ? speeds[0] : speeds[0] + '–' + speeds.at(-1)) + ' km/h'
  ]));
}

function manualCampaignObjectives() {
  const objectives = [
    ['assault', 'Eliminate the required hostile combat units, including remaining hostile aircraft.'],
    ['rescue', 'Clear the field and keep the required number of disabled friendly units alive. The mission fails if too few units survive. Disabled units use light local or allied chassis.'],
    ['colony', 'Clear the attackers and keep the required civilian facilities intact. Falling below the survival target fails the mission.'],
    ['convoy', 'Destroy the required transports before they escape. The objective display estimates the rounds before the next transport escapes. The operation fails if too many escape.'],
    ['commander', 'Destroy the marked commander. Surviving hostile forces withdraw.'],
    ['infrastructure', 'Clear the occupying force and keep the required industrial sites intact. Falling below the survival target fails the mission.'],
    ['hold', 'Defend the position for the displayed rounds. Losing the required facilities fails the mission. Watch for directional warnings as hostile units approach from an edge or arrive by drop pod.'],
    ['joint', 'Fight alongside active allied units and defeat the common opposition.'],
    ['ambush', 'Defeat the attackers. Hostiles can deploy on both sides of your unit.'],
    ['contested', 'Defeat the forces hostile to you. Neutral forces can fight other factions without joining your side.']
  ];
  return manualFacts(objectives.map(([kind, detail]) => [campaignObjectiveProfiles[kind].label, detail])) +
    manualParagraphs([
      'Campaign destination labels and mission briefings show estimated threat from LOW through EXTREME. THREAT LEVEL summarizes the remaining encounters. PEAK THREAT shows the hardest remaining encounter. SECURED means every objective there is complete. You can choose any available sector, whatever its rating. The estimate does not change the battle or depend on your roster.',
      'Losing your last available chassis ends the campaign. Failure of a protected objective or convoy interception lets you retry from Planetary Operations with damage, supplies and chassis losses carried forward. The briefing gives the exact requirement. Track survivors, intercepted transports or the defense window in the central Control Hub. The Combat Computer warns when all remaining protected assets must survive.',
      'If the HUD lists an optional communications relay, destroying it prevents new aircraft dispatch. An aircraft already on a sortie can continue.'
    ]);
}

const fieldManualSections = [
  ['Getting Started', () => `<ol>
    <li>Choose Campaign to open Galactic Operations. Choose Arcade for its own setup flow. DEV mode provides a direct Fortress Test. Select an available chassis before deploying.</li>
    <li>Review the mission briefing and choose your chassis. Deploy becomes available after the Combat Computer finishes, or when the full text briefing is available without audio. Read the planet classification, starting gravity and wind in the Environmental Scan before the first turn.</li>
    <li>Select a weapon, set angle and power, and read the dotted reference arc and terrain crosshair at 1.00 g and zero wind. Use the previous salvo to adjust for actual conditions. The guide shows the central ballistic path for spread and special-effect weapons.</li>
    <li>Fire. The turn passes after all projectiles and the current action resolve. Complete the objective in the briefing and follow specialized objective progress in the Control Hub.</li></ol>`],
  ['Controls', () => `<label for="manualControlProfile">Control guide <select id="manualControlProfile">
    ${Object.entries(controlProfiles).map(([key, profile]) => `<option value="${key}">${profile.label}</option>`).join('')}
    </select></label><div id="manualControlDetails"></div>`],
  ['Campaign and Arcade', () => manualParagraphs([
    'In Campaign, a destroyed chassis remains out of commission until reconstructed. In Arcade, the loss lasts for the run. Campaign refits restore surviving chassis after every objective on the planet is complete. Select a reserve with the left stick, D-pad, mouse or touch, then Deploy. Your Campaign reserve arrives in its saved condition. Arcade reserves arrive with full armour and standard supplies. The battlefield and Orbital Strike charge carry on. The run ends when no reserves remain. At final Campaign defeat, return to Mission Control and start a new campaign. The defeated campaign cannot be resumed. Campaign autosaves reserve losses after the mission. You can save from Pause once deployment is complete.',
    'Campaign has 20 sectors and 115 missions. Galactic Operations leads to the Sector Map, Star System Map, Planetary Operations and the combined mission briefing and chassis selection. Choose any accessible sector or system. Unfinished ordinary objectives can be selected in any order. Base and fortress assaults unlock when their configured prerequisites are resolved. A or Enter selects, and controller B or Escape returns one level. Select an amber LOCKED marker to inspect prerequisites. Secured destinations show a green check. Permanently closed destinations show only the name. Neither can be deployed to again. Progress segments count resolved operations and mute segments for unsuccessful one-time operations.',
    'Choose unfinished sectors, systems, planets and ordinary missions in any order. Bases, fortresses and final assaults unlock after their local requirements are resolved. Threat describes the encounter. Force Readiness considers your selected chassis, reserves and supplies. Both are advisory. Ordinary deployments favor artillery range. Ambushes can begin closer. After each operation, return to the current planet while objectives remain. The next map opens when its child location is fully secured. Liberated locations are marked green. Secure every required sector to win. Armour, damaged systems and supplies persist until planetary refit. The strategic chart retains each planet’s progress and saved artwork.',
    'Arcade is an endless survival run. Every fifth battle brings a different fortress design, with more advanced installations as the run progresses. Select NEXT MISSION after each victory. Losing all six chassis ends the run. Choose Ⓐ PLAY AGAIN for a fresh run or Ⓑ MAIN MENU to return to Mission Control. Escape also returns to Mission Control. Personal bests are stored separately for DEV and Standard. Use a manual checkpoint to resume a run.',
    'Arcade factions field varied light and medium formations with at most one heavy or superheavy and one dedicated electronic warfare unit. Stronger missile systems may need a turn to recharge. Fortress victory is often followed by an easier battle.'
  ])],
  ['Campaign Mission Objectives', manualCampaignObjectives],
  ['Aiming and Firing', () => manualParagraphs([
    'Angle sets the firing direction and power sets launch speed. Available angles depend on which sides have surviving opponents. Each weapon fires from the mounted weapon muzzle. Your previous ballistic angle and power appear in the combat console on your next turn.',
    'Every new battle and reserve deployment starts at 5° elevation, 20% weapon power and Rail Mortar. Mid-battle checkpoints restore the saved aim and weapon. If opponents are only to the left, adjust elevation to face them. The cockpit gauge places 0° on the left, 90° at the top and 180° on the right. Ballistic direction still follows the firing model.',
    'The square insignia at the far left identifies the acting faction. The console frame takes its colour from that faction. Turn Status names the faction and identifies your turn, hostile, friendly, neutral or fortress actions. It also shows readiness, objective progress, component faults and the previous salvo. The Fire control depresses and flashes when a valid shot launches. Weapon Power uses progressive segments and shows unavailable output after power damage. The orbital ring shows charge and link status over the animated planet. The dedicated targeting display uses bright red for an acquired hostile target and faster yellow illumination for friendly damage risk. Targeting damage leaves manual aim available. The dotted arc uses fixed reference gravity and zero wind. The crosshair marks its first terrain contact. Hills and crater walls intercept it. When the reference leaves the battlefield, the crosshair is absent.',
    'Actual shots respond to local gravity and wind. On your next turn the red dotted lines replay your last ballistic salvo, with rings at contacts. Each spread projectile is recorded separately. Orbital Strike leaves that history intact. Its targeting view shows the blast radius and can be canceled before firing.'
  ])],
  ['Atmospheric Conditions', manualAtmosphere],
  ['Chassis Guide', manualChassis],
  ['Weapons Guide', manualWeapons],
  ['Damage and Destruction', () => manualParagraphs([
    'Battlefield windows show PLAYER for your unit and a faction insignia next to each enemy unit or structure name. The segmented meter shows current and maximum armour. At 25% armour or less, unit windows show CRITICAL. At 50%, 25%, and 10% armour, surviving chassis can lose a system. The tactical alert and status show which failed. Rail Mortar stays available.' ,
    'A lost targeting computer disables the aiming reference. Manual aim remains available. A destroyed mount disables its specialist weapons. Weapon power faults cap maximum output at 75%. Communications faults block Orbital Strike.',
    `Below full armour there is light wear. Damage intensifies at ${[...damageHealthThresholds].reverse().map(ratio => Math.round(ratio * 100) + '%').join(', ')} remaining, with heavier smoke, fire and embers. Repair can move the chassis back to a less damaged stage. At zero armour it stops fighting, loses its overhead display, and becomes a noncolliding wreck that may keep burning.`
  ])],
  ['Emergency Resupply and Repairs', () => manualParagraphs([
    'Normal battles rely on the R-7 Scavenger. Emergency resupply is available in boss and fortress battles, or after the primary pilot docks with an Emergency Refit Beacon, when armour is at or below 60%. Explicitly authorize one request per battle from the logistics control in the combat console. Authorization commits the request without consuming a firing turn.',
    'The ER-81 Field Refit Craft arrives after one or two complete combat rounds. On landing it restores 5% of maximum armour, capped at full armour. It then services your unit for one full combat round. Combat continues throughout. On completion, the existing repair, ammunition and electronic-system rewards apply within current capacities and restrictions, with armour restored to at least 50%. The HUD reports the actual recovery. Pending operation state is preserved in manual checkpoints.'
  ])],
  ['Battlefield Salvage', () => manualParagraphs([
    'After an eligible kill, a surviving human pilot dispatches an R-7 recovery drone. Friendly faction kills can also earn salvage from hostile wrecks. A single attack with multiple kills sends one drone to visit the wrecks in nearest-first order. Salvage chance rises from 80% at full armour toward 100% as armour falls. Outside regular Arcade, the standard rewards are 60% ammunition, 30% one electronic repair, or 10% both. Regular Arcade also awards armour directly and favours repairs more when the pilot is below 40% armour.',
    'Ammunition respects normal capacity and cannot refill a destroyed mount or charge Orbital Strike. Repairs can restore targeting, power or communications, without replacing destroyed mounts. Regular Arcade armour recovery is 3–6% from vehicles or aircraft, 8–12% from light wrecks, 10–15% from medium wrecks and 15–20% from heavy wrecks. Recovery cannot exceed missing armour. Each completed scan reports its discoveries or lack of useful salvage, and rewards are delivered only on docking. Successful eligible mid-battle scans have a 10% chance in regular Arcade and 5% elsewhere to find a beacon that unlocks one ER-81 request for the current battle. Final-kill base cargo contains only useful ammunition. An eligible expedition can still award a separate equipment or weapon capacity bonus. Recovery and the destruction cinematic run together. Victory waits until both are complete and every 4.5-second discovery report has exited. Recovery reports appear independently of enemy alerts and diagnostics.',
    'A successful expedition can also recover one piece of equipment. Energy Shields have a 5% recovery chance and each other equipment type has a 2.5% chance. Equipment at capacity cannot be recovered.',
    'A manual checkpoint keeps pending drone missions, recovered ammunition and repaired systems in the current battle. Unused salvaged rounds and capacity upgrades carry forward within the current Campaign or Arcade run. Finite weapons can gain up to three extra rounds of capacity. Upgrades also add one loaded round. Successful final recovery in an ordinary battle has a 20% bonus upgrade chance. Boss and fortress victories let you choose one upgrade when any weapon can still accept it.'
  ])],
  ['Fortress Assault', () => manualParagraphs([
    `Destroy the command center to secure the installation. First remove ${fortressCommandUnlockPercent}% of the supporting structures’ combined armour. The next attack can damage the command center. Expand the objective panel to track damage and operational status. From round one, the modular Command Center fires a gun burst or a staggered pair of missiles during each defense turn, alongside the installation action. Its weapons operate while command armour is protected or shielded. Once its missiles run out, it continues firing gun bursts.`,
    'Target support systems to reduce incoming fire. Radar guides linked defenses. The fortress dome reduces damage to every installation except its exposed shield generator. Target the generator or its required power supply to collapse the dome. Shielded emplacements retain their own barriers. Repair facilities and ammunition depots have finite supplies. Destroy a hangar or its fuel supply to prevent further launches.',
    'The unlimited Rail Mortar can damage every installation. Specialist weapons and Orbital Strike give you extra options. Watch for missile launch and orbital warnings.',
    'Campaign and Arcade can deploy a reserve. Surviving aircraft withdraw when the command center falls. Checkpoints retain installation damage and support supplies. Older battles and the original DEV Fortress Test use the original Khepri IX layout and command protection rules.'
  ])],
  ['Tactical Notifications', () => manualParagraphs([
    'The initial Environmental Scan presents gravity and wind before combat. If required artwork fails to load, select Retry Deployment or Return to Mission Control. Loading Diagnostics can export an artwork and deployment report. Later wind shifts appear in the wind instrument.',
    'The upper stack reports enemy events. Player faults, resupply and private R-7 reports use separate lower channels. During final recovery, victory waits for the discovery reports and docking and the destruction cinematic.'
  ])],
  ['Manual Saves and Offline Play', () => manualParagraphs([
    'Campaign saves automatically on creation, after each battle and its rewards, and when you confirm Save and Exit on Galactic Operations. Use Pause → Save Game between resolved actions for a mid-battle checkpoint. The most recent successful Campaign save replaces the previous Campaign checkpoint.',
    'Choose Resume Campaign in Mission Control when available. It restores the latest Campaign battle or map checkpoint. Load Game in Pause stays with the current operation. Arcade uses a separate manual slot. Confirm before replacing a saved campaign with a new one.',
    'Open the web game online and use Settings → Download for Offline Play to cache optional art and audio. Keep browser or Home Screen website data to preserve the manual checkpoint. To pick up a downloaded update, close all open game pages and reopen.'
  ])],
  ['Settings and Development Mode', () => manualParagraphs([
    'Master Volume adjusts all audio. In Settings, Music, Sound Effects and Combat Computer Voice can be adjusted independently. The pause screen also has a Music Volume control. The game remembers your preferences. Lunar Frontier, Ruined City and Volcanic have their own battle tracks.',
    'In setup, use B or Escape to go back. On a touchscreen, tap the operation or chassis heading to return to the previous screen.',
    'DEV MODE is optional and uses original armour for rapid combat testing. Standard is the default and gives every chassis three times its base armour while keeping weapon damage and ammunition intact.',
    'Nine factions use distinct military doctrines. ▰ CD Crimson Dominion favors heavy armor and siege fire. ◆ OS Obsidian Syndicate favors precision, electronic warfare and repositioning. ▲ IM Iron Marauders pursue aggressive retaliation. ✚ HC Helix Coalition fields balanced support. These preferences preserve campaign unlocks.',
    'Identify enemy factions by their painted insignias, armour patterns and colour-matched battlefield windows. Axiom favours artillery, Zenith favours air support, Bastion favours sustained fire, and Frontier favours flexible forces. Local Militia use salvaged light and medium equipment and may fight alongside you or pursue their own objectives.',
    'Some battles feature two rival factions. Allies coordinate their attacks and avoid friendly fire. Recent damage can draw retaliation, and hostility fades over subsequent rounds. The mission briefing determines whether you must eliminate all hostile forces or secure a specific objective.',
    `Enable DEV in Settings, then choose New Game → Ground Vehicle Test and select a ground opponent before entering the hangar. Campaign encounters use supplemental vehicles according to regional threat, mission limits and faction capabilities. Low-threat eligible battles often field one light reconnaissance vehicle, with an occasional Barrage where the faction can deploy it. In Arcade, Scouter and Rampart can deploy from battle one, Barrage from battle two and ${unitIdentities.thunderbolt.callSign} from battle six. Vehicles occupy gaps in mixed formations and usually deploy in distinct types. New base and fortress stages contain fixed defenses and may include aircraft. They have no supplemental ground vehicles.`,
    `${unitIdentities.stalker.callSign} and ${unitIdentities.jackal.callSign} can jump vertically to hover, land at a new firing position, or hover after relocating. They land by their next attack. Light jumper relocation targets 220–550 logical pixels on the standard battlefield. Terrain and damage can shorten or prevent jumps.`,
    `A direct ${unitIdentities.spectre.callSign} EMP hit can temporarily jam targeting, communications, power or the active Energy Shield for one combat round. A system gets a recovery window before it can be jammed again. Permanent damage requires repairs.`,
    `${unitIdentities.jackal.callSign} Test deploys a single JK-02. Early Campaign and Arcade formations can use ${unitIdentities.jackal.callSign}, ${unitIdentities.stalker.callSign} and the ${unitIdentities.enforcer.callSign}. ${unitIdentities.enforcer.callSign} uses a heavy precision cannon and a destructible directional shield and stays grounded. ${unitIdentities.jackal.callSign} uses the existing ${unitIdentities.longbow.callSign}-derived armour, weapons and ammunition. Twin cannons share one attack per turn. The ${unitIdentities.jackal.callSign} favors forward movement and jumps less frequently than ${unitIdentities.stalker.callSign}.`,
    `${unitIdentities.stalker.callSign} Test pits your chosen chassis against the ST-01. ${unitIdentities.stalker.callSign} is a dedicated Campaign and Arcade enemy combat unit. It can jump vertically to hover, relocate and land, or relocate and hover. An airborne ${unitIdentities.stalker.callSign} holds its position until its next turn. Its weapon and armour values inherit the former enemy slot.`,
    'Executor enters at battle seven. Destroy its weapon arm to disable its Precision Shell cannon. Its separate torso Rail Mortar can still fire. Leviathan leads the final Campaign battle and late Arcade waves. Its shield generator and command radar can be disabled independently. Both are grounded and have separate DEV encounters.',
    `${unitIdentities.spectre.callSign} enters Campaign and Arcade at battle three and briefly disrupts enemy targeting with EMP. ${unitIdentities.scorpion.callSign} enters at battle five and braces before firing. Both are grounded, and DEV offers a separate test for each chassis.`,
    `${unitIdentities.juggernaut.callSign} and ${unitIdentities.hellfire.callSign} are grounded heavy enemy chassis. ${unitIdentities.juggernaut.callSign} enters Campaign and Arcade from battle four, and ${unitIdentities.hellfire.callSign} from battle six. Their weapons can be disabled independently. DEV offers a separate test for each chassis.`,
    `Aircraft Test lets you select ${unitIdentities.talon.callSign}, ${unitIdentities.wraith.callSign}, Harbinger or ${unitIdentities.viper.callSign}. Air support requires an atmosphere. In Campaign, eligible aircraft vary with the territory and faction. In Arcade, ${unitIdentities.talon.callSign} and ${unitIdentities.viper.callSign} can arrive from battle three, ${unitIdentities.wraith.callSign} from battle six and Harbinger from battle eight. Support can arrive starting in combat round two. Fixed-wing aircraft pass through the area over several rounds. ${unitIdentities.viper.callSign} stays and repositions until destroyed or the battle ends. Fire at airborne targets between their attack runs. Clear-the-field missions require remaining hostile aircraft to be destroyed or to leave. Command Center destruction and other objective-specific victories use their own end conditions. Your Orbital Strike remains available.`,
    'The setting is stored on this device. New Arcade runs and campaigns use the menu preference. A campaign keeps its selected profile through later missions. Loading a checkpoint uses its saved profile.'
  ])]
];

let selectedControlProfile='web-touch';
let manualPages=[],manualIndex=0;

function showManualPage(index){
  if(!manualPages.length)return;
  const body=$('manualBody');
  manualIndex=clamp(index,0,manualPages.length-1);
  body.replaceChildren(...manualPages[manualIndex]);
  const profile=$('manualControlProfile');
  if(profile){
    profile.value=selectedControlProfile;
    profile.onchange=()=>{
      selectedControlProfile=profile.value;
      $('manualSection').dispatchEvent(new Event('change',{bubbles:true}));
      $('manualControlProfile')?.focus({preventScroll:true});
    };
  }
  $('manualPageNumber').textContent='PAGE '+(manualIndex+1)+' OF '+manualPages.length;
  for(const [id,disabled] of [['manualPrevious',manualIndex===0],['manualNext',manualIndex===manualPages.length-1]]){
    const button=$(id);
    if(disabled&&document.activeElement===button)$('manualPage').focus({preventScroll:true});
    button.disabled=disabled;
  }
}

function changeManualPage(delta){
  showManualPage(manualIndex+delta);
}

function bindFieldManual(){
  const dialog=$('fieldManual'),contents=$('manualSection'),page=$('manualPage'),body=$('manualBody');
  for(const [index,[title]] of fieldManualSections.entries())contents.add(new Option(title,index));
  function paginate(index=0){
    if(!dialog.open)return;
    const [title,content]=fieldManualSections[+contents.value];
    $('manualHeading').textContent=title;
    const template=document.createElement('template');
    template.innerHTML=content();
    const instructions=template.content.querySelector('#manualControlDetails');
    if(instructions){
      instructions.innerHTML=manualParagraphs(controlProfiles[selectedControlProfile].instructions);
      instructions.replaceWith(...instructions.children);
    }
    const blocks=[...template.content.children];
    const overflows=()=>body.scrollHeight>body.clientHeight+1;
    manualPages=[];
    body.replaceChildren();
    let current=[];
    for(const block of blocks){
      body.append(block);
      if(current.length&&overflows()){
        manualPages.push(current);
        current=[];
        body.replaceChildren(block);
      }
      if(overflows()&&block.matches('.manual-card')){
        const details=block.lastElementChild;
        const [heading,...content]=details.children;
        let filled=false;
        details.replaceChildren(heading);
        for(const part of content){
          details.append(part);
          if(filled&&overflows()){
            part.remove();
            manualPages.push([block.cloneNode(true)]);
            details.replaceChildren(heading,part);
          }
          filled=true;
        }
      }
      current.push(block);
    }
    if(current.length)manualPages.push(current);
    showManualPage(index);
  }
  contents.onchange=()=>paginate();
  $('manualPrevious').onclick=()=>changeManualPage(-1);
  $('manualNext').onclick=()=>changeManualPage(1);
  page.onkeydown=event=>{
    if(event.target!==page||!['ArrowLeft','ArrowRight'].includes(event.key))return;
    event.preventDefault();
    changeManualPage(event.key==='ArrowLeft'?-1:1);
  };
  $('openManual').onclick=()=>{
    dialog.showModal();
    paginate(manualIndex);
  };
  $('closeManual').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>$('openManual').focus());
  window.addEventListener('resize',()=>paginate(manualIndex));
}

function bindDevMode() {
  const input = $('devMode');
  const update = () => {
    $('devModeState').textContent = input.checked ? 'ON' : 'OFF';
    $('devModeDescription').textContent = input.checked ? 'Rapid combat testing' : 'Standard combat experience';
  };
  input.checked = menuCombatProfile() === 'development';
  update();
  input.onchange = () => {
    setMenuCombatProfile(input.checked);
    update();
    if (battleArtReady) preview();
  };
}

