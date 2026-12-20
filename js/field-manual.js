'use strict';

const controlProfiles = {
  'web-touch': {
    label: 'Touch', instructions: [
      'Tap a weapon card to select it. Weapon descriptions are available in the Hangar and Field Manual.',
      'Touch or drag the Elevation dial and Weapon Power segments, then tap Fire. Each new human turn starts with Rail Mortar selected. Tap the pause icon on the battlefield. Use Resume Game, Save Game, Load Game, or Main Menu from the pause screen.'
    ]
  },
  'gamepad': {
    label: 'Xbox / Steam Deck', instructions: [
      'Use a standard-mapped controller. On Steam Deck, choose a Steam Input gamepad layout and map the right trackpad to Mouse if you prefer a pointer. Touch and mouse still work.',
      'On a Campaign briefing, use Left or Right to select an available chassis. A deploys and B returns to the planetary map. Damage and supplies persist between sorties until the planet is secured.',
      'Press A on the opening title. Use the D-pad or left stick to move through Mission Control. Left and Right change a focused selector or slider. In this manual, focus the page and use Left or Right to scroll. A activates the focused button. B backs out and Menu pauses or resumes.',
      'Vanguard has a JUMP card in Campaign and Arcade. Tap it or highlight it with LB/RB and press A. It lifts straight up, leaves your shot available and lands before your next turn. After two cooldown turns, JUMP is ready again. Destroyed jump jets disable the card.',
      'Weapon power damage limits maximum output to 75% for the next two player turns. Normal output returns before the third turn. A fresh weapon power fault restarts the timer. Electronic warfare disruption lasts one round.',
      'In combat, use the left stick for elevation and the right stick for weapon power. Up or right increases the value. Down or left decreases it. The stronger direction is used on diagonals. Hold LT for single-step precision. A fires when combat has focus and no other control is selected. LB and RB cycle usable weapons. X authorizes Emergency Resupply when ready.',
      'Tap a weapon card or use LB/RB to cycle weapons and the Equipment bay. Highlight Equipment with LB/RB, press A to open, then use Up/Down and A to activate or B to close. Touch the Equipment card and tap an item to use it. A fresh A press fires after leaving Equipment. Start with one Energy Shield and one Armor Repair Kit. Equipment carries forward and may be recovered by the Scavenger. An active shield blocks hostile impacts. Mech, fighter, bomber and fixed defense hits drain one stage per salvo. Vehicle and helicopter hits leave it unchanged. The display shows 100%, 83%, 67%, 50%, 33% and 17% before the shield goes offline. Armor Repair Kits restore 20%, Systems Recovery Kits repair an electronic fault, and Orbital Power Cells add 25 points of charge. Use Menu to pause. Y opens Orbital Strike when ready. Move the reticle horizontally with the left stick. A light tilt moves it slowly. Full tilt crosses the battlefield in about two seconds. Hold LT for single-coordinate moves. Press A once to authorize and B to cancel.'
    ]
  },
  'web-desktop': {
    label: 'Mouse / keyboard', instructions: [
      'Click a weapon card to select it.',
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
  return '<p>Weapon slots run left to right: Standard, Heavy Assault, Area Saturation, Tactical and Signature. Each has its own symbol. Rail Mortar is the shared unlimited Standard weapon. Each Signature weapon starts with one round and holds at most one. Rail Mortar cuts a rounded crater and throws up a low dust cloud in atmosphere. Missile Swarm leaves overlapping shallow craters, fractured scorch marks and lingering smoke in atmosphere.</p>' +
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
    <p>The Orbital Strike button glows when the strike is ready and available. In targeting, red means the strike can damage a hostile target. Pulsing yellow takes priority when the strike can damage a friendly unit. Reduced motion keeps the colors static.</p>
    <p>Green FRIENDLY windows mark allies. Steel-blue NEUTRAL windows mark independent units pursuing their own objectives. You can finish the mission while either group survives. A yellow aim warning identifies friendly or neutral units at risk from the predicted shot or strike.</p>
  <p>At STRIKE READY, select the orbital instrument to open targeting. The reticle starts ahead of your mech. Move it with the slider, controller stick, keyboard or battlefield pointer. Deliberate movement acquires the position, while firing still requires explicit authorization. A battlefield click can hold the chosen point while you move the pointer to Authorize. Orbital Weapons Command shows the current terrain, friendly and hostile contacts, the strike footprint and the satellite tracking line. The X coordinate is the reticle position and Y is the terrain impact position. A dashed line previews the target. An acquired target uses a bright link. The console keeps friendly-damage caution visible and shows the strike radius and acquisition state. Open Contacts to review every affected target, damage estimate and protected structure. The satellite display does not affect the strike. Select Authorize Strike to fire and consume the turn. Press B or Escape, or tap the Orbital Weapons Command heading, to cancel and preserve the charge and turn. The beam strikes every intersecting unit or fortress structure at any altitude, with damage strongest near its center. Aircraft cannot evade it. A central strike destroys a fully exposed Scouter and removes about 95% of the maximum armour of other vehicles and aircraft. Arcade light mechs take more central strike damage than heavy mechs. The strike excavates terrain. Gravity and wind do not affect it.</p>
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
    'Read the starting atmosphere before the first turn. Later wind changes arrive between rounds. The arrow shows the direction of push and the bars show relative strength. Calm has no directional push.',
    'The wind display uses calibrated in-game km/h. Gravity changes the projectile arc. Wind shifts the shot sideways. After deployment, wind shifts expand the wind cell to compare the old and new readings without locking combat. Severe shifts are marked in the instrument.',
    'Campaign navigation moves from Galactic Operations to the Sector Map, Star System Map and combined mission briefing. Select an available destination with A or Enter. B or Escape returns one chart level. Unavailable map objects provide context and cannot be selected.',
    'Lunar Frontier is airless. VACUUM in the HUD means zero wind, with no wind shifts. Mist, ash, snow, embers, spores and mining dust are visual effects. Only the ground heightfield stops rounds. Scenery such as lava and crystals is decorative, and dark crater interiors mark prior impacts.'
  ]) + manualFacts([...thresholds].map(([level, speeds]) => [
    windSeverities[level][0], (speeds.length === 1 ? speeds[0] : speeds[0] + '–' + speeds.at(-1)) + ' km/h'
  ]));
}

const fieldManualSections = [
  ['Getting Started', () => `<ol>
    <li>Choose Campaign or Arcade. Browse chassis with the left stick, D-pad, LB/RB, or the touch arrows and thumbnails. Choose Deploy to start the launch sequence. Campaign starts at Normal. Arcade opens with gentler encounters and mixes stronger and easier formations as the run progresses.</li>
    <li>Review the mission briefing when shown, then deploy. Read the planet classification, starting gravity and wind in the Environmental Scan before the first turn.</li>
    <li>Select a weapon, set angle and power, and read the dotted reference arc and terrain crosshair at 1.00 g and zero wind. Use the previous salvo to adjust for actual conditions. The guide shows the central ballistic path for spread and special-effect weapons.</li>
    <li>Fire. When all shots resolve, the turn passes to the next surviving combatant. Win by outlasting the opposition.</li></ol>`],
  ['Controls', () => `<label for="manualControlProfile">Control guide <select id="manualControlProfile">
    ${Object.entries(controlProfiles).map(([key, profile]) => `<option value="${key}">${profile.label}</option>`).join('')}
    </select></label><div id="manualControlDetails"></div>`],
  ['Campaign and Arcade', () => manualParagraphs([
    'In Campaign and Arcade, a destroyed chassis is lost for the rest of the run. Campaign refits restore surviving mechs after every objective on the planet is complete. Select a reserve with the left stick, D-pad, mouse or touch, then Deploy. The new unit arrives with full armour and a standard loadout while the battlefield and Orbital Strike charge carry on. The run ends when no reserves remain. Save through Pause after deployment to record the losses.',
    'Choose a chassis in Mission Control. New Game deploys directly into the first campaign battle. A new campaign visits all seven environments before repeating any. Victories unlock the next mission. NEXT MISSION deploys directly after the combat report. Opponents progress from Easy to Normal and Hard as the campaign advances. Save manually between shots.',
    'Agricultural Valley 01 is a Campaign battlefield on Veridian IV. It uses Highlands weather and gravity. Craters and scorched ground remove nearby grass without affecting collision. Arcade is an endless survival run. Deploy immediately and fight four mech battles on different planets drawn from all seven, then assault the fortress on Khepri IX. Every fifth battle is a fortress assault. Select NEXT MISSION after each victory. Losing all six chassis ends the run and shows battles won, fortresses destroyed and enemy mechs destroyed. Personal bests are stored separately for DEV and Standard. After defeat, Main Menu returns directly to Mission Control. Use a manual checkpoint to resume a run.',
    'Arcade factions field varied light and medium formations with at most one heavy or superheavy and one dedicated electronic warfare mech. Stronger missile systems may need a turn to recharge. Fortress victory is often followed by an easier battle.'
  ])],
  ['Aiming and Firing', () => manualParagraphs([
    'Angle sets the firing direction and power sets launch speed. Available angles depend on which sides have surviving opponents. Each weapon fires from the mounted weapon muzzle. Your previous ballistic angle and power appear in the combat console on your next turn.',
    'Human aim starts at 5° and 5% each battle. If opponents are only to the left, the game clamps elevation to the legal range. The cockpit gauge places 0° on the left, 90° at the top and 180° on the right. Ballistic direction still follows the firing model.',
    'The cockpit runs from Elevation and Weapon Power through Tactical Status, Orbital Strike and Fire. Tactical Status shows readiness, component faults and the previous salvo. The Fire control depresses and flashes when a valid shot launches. Weapon Power uses progressive segments and shows unavailable output after power damage. The orbital ring shows charge and link status over the animated planet. The dedicated targeting display uses bright red for an acquired hostile target and faster yellow illumination for friendly damage risk. Targeting damage leaves manual aim available. The dotted arc uses fixed reference gravity and zero wind. The crosshair marks its first terrain contact. Hills and crater walls intercept it. When the reference leaves the battlefield, the crosshair is absent.',
    'Actual shots respond to local gravity and wind. On your next turn the red dotted lines replay your last ballistic salvo, with rings at contacts. Each spread projectile is recorded separately. Orbital Strike leaves that history intact. Its targeting view shows the blast radius and can be canceled before firing.'
  ])],
  ['Atmospheric Conditions', manualAtmosphere],
  ['Chassis Guide', manualChassis],
  ['Weapons Guide', manualWeapons],
  ['Damage and Destruction', () => manualParagraphs([
    'Battlefield windows show PLAYER for your mech and a faction insignia next to each enemy unit or structure name. The segmented meter shows current and maximum armour. At 25% armour or less, unit windows show CRITICAL. At 50%, 25%, and 10% armour, surviving mechs can lose a system. The tactical alert and status show which failed. Rail Mortar stays available.' ,
    'A lost targeting computer hides both arcs and their markers. A destroyed mount disables its specialist weapons. Weapon power faults cap maximum output at 75%. Communications faults block Orbital Strike.',
    `Below full armour there is light wear. Damage intensifies at ${[...damageHealthThresholds].reverse().map(ratio => Math.round(ratio * 100) + '%').join(', ')} remaining, with heavier smoke, fire and embers. Repair can move the chassis back to a less damaged stage. At zero armour it stops fighting, loses its overhead display, and becomes a noncolliding wreck that may keep burning.`
  ])],
  ['Emergency Resupply and Repairs', () => manualParagraphs([
    'Normal battles rely on the R-7 Scavenger. Emergency resupply is available in boss and fortress battles, or after the primary pilot docks with an Emergency Refit Beacon, when armour is at or below 60%. Explicitly authorize one request per battle from the logistics control in the combat console. Authorization commits the request without consuming a firing turn.',
    'The ER-81 Field Refit Craft arrives after one or two complete combat rounds. On landing it restores 5% of maximum armour, capped at full armour. It then services your mech for one full combat round. Combat continues throughout. On completion, the existing repair, ammunition and electronic-system rewards apply within current capacities and restrictions, with armour restored to at least 50%. The HUD reports the actual recovery. Pending operation state is preserved in manual checkpoints.'
  ])],
  ['Battlefield Salvage', () => manualParagraphs([
    'After an eligible kill, a surviving human pilot dispatches an R-7 recovery drone. A single attack with multiple kills sends one drone to visit the wrecks in nearest-first order. Salvage chance rises from 80% at full armour toward 100% as armour falls. Outside regular Arcade, the standard rewards are 60% ammunition, 30% one electronic repair, or 10% both. Regular Arcade also awards armour directly and favours repairs more when the pilot is below 40% armour.',
    'Ammunition respects normal capacity and cannot refill a destroyed mount or charge Orbital Strike. Repairs can restore targeting, power or communications, without replacing destroyed mounts. Regular Arcade armour recovery is 3–6% from vehicles or aircraft, 8–12% from light wrecks, 10–15% from medium wrecks and 15–20% from heavy wrecks. Recovery cannot exceed missing armour. Each completed scan reports its discoveries or lack of useful salvage, and rewards are delivered only on docking. Successful eligible mid-battle scans have a 10% chance in regular Arcade and 5% elsewhere to find a beacon that unlocks one ER-81 request for the current battle. Final-kill salvage contains only useful ammunition. Recovery and the destruction cinematic run together. Victory waits until both are complete and every 4.5-second discovery report has exited. Recovery reports appear independently of enemy alerts and diagnostics.',
    'A successful expedition can also recover one piece of equipment. Energy Shields have a 5% recovery chance and each other equipment type has a 2.5% chance. Equipment at capacity cannot be recovered.',
    'A manual checkpoint keeps pending drone missions, recovered ammunition and repaired systems in the current battle. Unused salvaged rounds and capacity upgrades carry forward within the current Campaign or Arcade run. Finite weapons can gain up to three extra rounds of capacity. Upgrades also add one loaded round. Successful final recovery in an ordinary battle has a 20% bonus upgrade chance. Boss and fortress victories let you choose one upgrade when any weapon can still accept it.'
  ])],
  ['Fortress Assault', () => manualParagraphs([
    'Deploy one mech on Khepri IX and destroy the command center. Expand the objective panel for structure names, armour and status. Each of the seven structures can be hit independently.',
    'Radar improves defensive aim. Destroy the shield generator to remove incoming damage reduction. Cutting power weakens both turrets and the heavy artillery. Only one operational weapon aims and fires each defense turn. The tactical notification explains what each loss changes. The shield’s cyan sweep is cosmetic.',
    'Aim at the structures. The shield dome reduces damage but does not stop shells. The foundation is decorative. Damage effects show active fires and electrical faults. A manual checkpoint preserves scorch marks.',
    'Ballistic and Orbital Strike damage can affect structures. Use the unlimited Rail Mortar when specialists run out. The command center’s protection blocks all damage until the six other structures lose 60% of their combined armour. The attack that crosses 60% can disable protection for later attacks. Destroying the shield or power generator alone cannot disengage it. The mission ends in defeat if your mech is destroyed. A manual checkpoint retains structure damage and whose turn is next.'
  ])],
  ['Tactical Notifications', () => manualParagraphs([
    'The initial Environmental Scan presents gravity and wind before combat. Later wind shifts animate in the wind instrument without blocking play.',
    'The upper stack reports enemy events. Player faults, resupply and private R-7 reports use separate lower channels. During final recovery, victory waits for the discovery reports and docking and the destruction cinematic.'
  ])],
  ['Manual Saves and Offline Play', () => manualParagraphs([
    'Pause between shots and select Save Game to create a manual checkpoint. Each save replaces the previous checkpoint. Resume Game returns to the current battle.',
    'Use Load Game in Mission Control or the pause menu to load the latest manual checkpoint. It restores the saved combat profile, armour, ammunition and atmosphere. Older checkpoints keep their original armour.',
    'Open the web game online once so it can cache the release for offline play. Keep browser or Home Screen website data to preserve the manual checkpoint. To pick up a downloaded update, close all open game pages and reopen.'
  ])],
  ['Settings and Development Mode', () => manualParagraphs([
    'Music Volume controls the soundtrack in the menu and pause screen. Setting it to zero still leaves weapon and warning sounds audible. Lunar Frontier, Ruined City and Volcanic have their own battle tracks.',
    'In setup, use B or Escape to go back. On a touchscreen, tap the operation or chassis heading to return to the previous screen.',
    'DEV MODE is optional and uses original armour for rapid combat testing. Standard is the default and gives every chassis three times its base armour while keeping weapon damage and ammunition intact.',
    'Nine factions use distinct military doctrines. ▰ CD Crimson Dominion favors heavy armor and siege fire. ◆ OS Obsidian Syndicate favors precision, electronic warfare and repositioning. ▲ IM Iron Marauders pursue aggressive retaliation. ✚ HC Helix Coalition fields balanced support. These preferences preserve campaign unlocks.',
    'Identify enemy factions by their painted insignias, armour patterns and colour-matched battlefield windows. Axiom favours artillery, Zenith favours air support, Bastion favours sustained fire, and Frontier favours flexible forces. Local Militia use salvaged light and medium equipment and may fight alongside you or pursue their own objectives.',
    'Some battles feature two rival factions. Allies coordinate their attacks and avoid friendly fire. Recent damage can draw retaliation, and hostility fades over subsequent rounds. All remaining hostile forces must be defeated.',
    `Enable DEV in Settings, then choose New Game → Ground Vehicle Test and select a ground opponent before entering the hangar. Campaign and Arcade formations include supplemental ground vehicles from the first battle. Scouter and Rampart deploy early, Barrage joins in battle three and ${unitIdentities.thunderbolt.callSign} in battle six. Vehicles occupy gaps in mixed formations and usually deploy in distinct types. New base and fortress stages contain fixed defenses and may include aircraft. They have no supplemental ground vehicles.`,
    `${unitIdentities.stalker.callSign} and ${unitIdentities.jackal.callSign} can jump vertically to hover, land at a new firing position, or hover after relocating. They land by their next attack. Light jumper relocation targets 220–550 logical pixels on the standard battlefield. Terrain and damage can shorten or prevent jumps.`,
    `A direct ${unitIdentities.spectre.callSign} EMP hit can temporarily jam targeting, communications, power or the active Energy Shield for one combat round. A system gets a recovery window before it can be jammed again. Permanent damage requires repairs.`,
    `${unitIdentities.jackal.callSign} Test deploys a single JK-02. New Campaign and Arcade enemy mech formations use ${unitIdentities.jackal.callSign}, ${unitIdentities.stalker.callSign} and the ${unitIdentities.enforcer.callSign}. ${unitIdentities.enforcer.callSign} uses a heavy precision cannon and a destructible directional shield and stays grounded. ${unitIdentities.jackal.callSign} uses the existing ${unitIdentities.longbow.callSign}-derived armour, weapons and ammunition. Twin cannons share one attack per turn. The ${unitIdentities.jackal.callSign} favors forward movement and jumps less frequently than ${unitIdentities.stalker.callSign}.`,
    `${unitIdentities.stalker.callSign} Test pits your chosen chassis against the ST-01. ${unitIdentities.stalker.callSign} is a dedicated Campaign and Arcade enemy mech. It can jump vertically to hover, relocate and land, or relocate and hover. An airborne ${unitIdentities.stalker.callSign} holds its position until its next turn. Its weapon and armour values inherit the former enemy slot.`,
    'Executor enters at battle seven. Leviathan leads the final Campaign battle and late Arcade waves. Its shield generator and command radar can be disabled independently. Both are grounded and have separate DEV encounters.',
    `${unitIdentities.spectre.callSign} enters Campaign and Arcade at battle three and briefly disrupts enemy targeting with EMP. ${unitIdentities.scorpion.callSign} enters at battle five and braces before firing. Both are grounded, and DEV offers a separate test for each chassis.`,
    `${unitIdentities.juggernaut.callSign} and ${unitIdentities.hellfire.callSign} are grounded heavy enemy mechs. ${unitIdentities.juggernaut.callSign} enters Campaign and Arcade from battle four, and ${unitIdentities.hellfire.callSign} from battle six. Their weapons can be disabled independently. DEV offers a separate test for each chassis.`,
    `Aircraft Test lets you select ${unitIdentities.talon.callSign}, ${unitIdentities.wraith.callSign}, Harbinger or ${unitIdentities.viper.callSign}. On atmospheric Campaign and Arcade missions, ${unitIdentities.talon.callSign} and ${unitIdentities.viper.callSign} can arrive from battle three, ${unitIdentities.wraith.callSign} from battle six and Harbinger from battle eight. Support can arrive starting in combat round two. Fixed-wing aircraft pass through the area over several rounds. ${unitIdentities.viper.callSign} stays and repositions until destroyed or the battle ends. Fire at airborne targets between their attack runs. Remaining hostile aircraft must be destroyed or leave before victory. Your Orbital Strike remains available.`,
    'The setting is stored on this device. New Arcade runs and campaigns use the menu preference. A campaign keeps its selected profile through later missions. Loading a checkpoint uses its saved profile.'
  ])]
];

let selectedControlProfile = 'web-touch';

function bindFieldManual() {
  const dialog = $('fieldManual');
  const contents = $('manualSection');
  const page = $('manualPage');
  const positions = new Map();
  let previousSection;
  for (const [i, [title]] of fieldManualSections.entries()) contents.add(new Option(title, i));
  function render() {
    if (previousSection !== undefined) positions.set(previousSection, page.scrollTop);
    const [title, content] = fieldManualSections[+contents.value];
    page.innerHTML = `<h3 id="manualHeading">${title}</h3>${content()}`;
    previousSection = contents.value;
    page.scrollTop = positions.get(previousSection) || 0;
    const control = $('manualControlProfile');
    if (control) {
      control.value = selectedControlProfile;
      const update = () => {
        selectedControlProfile = control.value;
        $('manualControlDetails').innerHTML = manualParagraphs(controlProfiles[selectedControlProfile].instructions);
      };
      control.onchange = update;
      update();
    }
  }
  contents.onchange = render;
  $('openManual').onclick = () => {
    dialog.showModal();
    if (previousSection === undefined) render();
  };
  $('closeManual').onclick = () => dialog.close();
  dialog.addEventListener('close', () => $('openManual').focus());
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

