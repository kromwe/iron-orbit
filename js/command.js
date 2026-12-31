'use strict';

let commandScreen = 'commandHome';
let deploymentTimer = null;
const commandBack = {
  commandMode:['commandHome','newSetup'],
  commandBalanceLab:['commandMode','openBalanceLab'],
  commandChassis:['commandMode'],
  commandGroundVehicle:['commandMode'],
  commandAircraft:['commandMode'],
  commandSettings:['commandHome','settingsSetup']
};

function commandControllerScope() {
  return !$('titleScreen').hidden ? $('titleScreen') : $(commandScreen);
}

function showCommandScreen(screen, focus) {
  $(commandScreen).hidden = true;
  commandScreen = screen;
  const panel = $(screen);
  panel.hidden = false;
  if (screen === 'commandMode') {
    const test = panel.querySelector('[data-command-mode="fortress-test"]');
    const ground = panel.querySelector('[data-command-mode="ground-test"]');
    const air = panel.querySelector('[data-command-mode="aircraft-test"]');
    const dev = menuCombatProfile()==='development';
    if($('openBalanceLab'))$('openBalanceLab').hidden=!dev;
    const stalker=panel.querySelector('[data-command-mode=stalker-test]');
    const jackal=panel.querySelector('[data-command-mode=jackal-test]');
    const heavy=['juggernaut','hellfire','spectre','scorpion','executor','leviathan'].map(id=>panel.querySelector('[data-command-mode='+id+'-test]'));
    for(const card of [test,ground,air,stalker,jackal,...heavy])if(card)card.hidden=!dev;
    if (!dev && ['fortress-test','ground-test','aircraft-test','stalker-test','jackal-test','juggernaut-test','hellfire-test','spectre-test','scorpion-test','executor-test','leviathan-test'].includes($('mode').value)) {
      $('mode').value = 'campaign';
      for(const card of [test,ground,air,stalker,jackal])card?.setAttribute('aria-pressed','false');
      panel.querySelector('[data-command-mode="campaign"]').setAttribute('aria-pressed', 'true');
    }
  }
  if (screen === 'commandGroundVehicle') {
    for (const card of panel.querySelectorAll('[data-ground-vehicle]'))
      card.setAttribute('aria-pressed', String(card.dataset.groundVehicle === $('groundVehicleSelect').value));
  }
  if (screen === 'commandAircraft') {
    for (const card of panel.querySelectorAll('[data-combat-aircraft]'))
      card.setAttribute('aria-pressed', String(card.dataset.combatAircraft === $('aircraftSelect').value));
  }
  const selected = panel.querySelector('[aria-pressed="true"]');
  const target = focus ? $(focus) : selected || panel.querySelector('button:not(:disabled), input');
  if (target && !target.disabled) target.focus({preventScroll:true});
}

function returnCommandScreen() {
  if (deploymentTimer !== null) return;
  const picker = commandScreen==='commandChassis' &&
    {'ground-test':'commandGroundVehicle','aircraft-test':'commandAircraft'}[$('mode').value];
  const previous = picker ? [picker] : commandBack[commandScreen];
  if (previous) showCommandScreen(...previous);
}

function refreshHangar() {
  const t = +$('chassis').value;
  $('hangarName').textContent = types[t][0];
  const profile = menuCombatProfile();
  const armour = chassisMaxHealth(t,profile);
  const armourScale = Math.max(...types.map((_,index) => chassisMaxHealth(index,profile)));
  $('hangarArmour').textContent = armour + ' ARMOUR';
  $('hangarArmourSegments').style.setProperty('--armour', Math.round(armour / armourScale * 10) * 10 + '%');
  $('hangarIndex').textContent = (t+1) + ' / ' + types.length;
  const weapons = arsenal({t});
  $('hangarLoadout').replaceChildren(...chassisWeaponSlots[t].map((slot, position) => {
    const [name, damage, , ammo, category] = weapons[slot];
    const row = document.createElement('li');
    const count = weaponProjectileCount(category);
    const label = document.createElement('span');
    label.textContent = name + ' · ' + damage + ' DMG' + (count > 1 ? ' × ' + count : '') +
      ' · ' + (slot === 0 ? 'Unlimited' : ammo + '/' + ammo);
    row.innerHTML = weaponSlotEmblem(position);
    const profile=weaponProfiles[name];
    row.title=profile.role+' · '+profile.advantage;
    row.append(label);
    return row;
  }));
  if (battleArtReady) preview();
  const thumbnails = $('hangarThumbnails').children;
  for (let i = 0; i < thumbnails.length; i++){
    thumbnails[i].setAttribute('aria-pressed',String(i===t));
  }
  const canvas = $('preview');
  canvas.getAnimations().forEach(animation => animation.cancel());
  if (!windMotionReduced()) canvas.animate([{opacity:.58},{opacity:1}],250);
}

function selectCommandChassis(index) {
  if (deploymentTimer !== null || index === +$('chassis').value) return;
  $('chassis').value = index;
  refreshHangar();
  if(typeof effectWithFallback==='function')effectWithFallback('interface.mech_selection',undefined,()=>beep(245,.075));
  else if(audio?.state==='running')beep(245,.075);
}

function cycleCommandChassis(offset) {
  let candidate=+$('chassis').value;
  for(let step=0;step<types.length;step++){
    candidate=(candidate+offset+types.length)%types.length;
    selectCommandChassis(candidate);
    break;
  }
}

function handleCommandController(button,scope) {
  if (scope === $('titleScreen')) {
    if (button === 0) $('titleStart').click();
    return true;
  }
  if (!scope.closest('#menu')) return false;
  if (deploymentTimer !== null) return true;
  if (scope === $('commandChassis') && button === 0) {
    $('new').click();
    return true;
  }
  if (button === 1 && commandBack[commandScreen]) {
    returnCommandScreen();
    return true;
  }
  if (scope === $('commandChassis') && (button === 4 || button === 5)) {
    cycleCommandChassis(button === 4 ? -1 : 1);
    return true;
  }
  return false;
}

function animateTitleBattles() {
  const title = $('titleScreen');
  const surface = title.querySelector('.title-surface');
  const bursts = [...surface.children];
  const random = (min, max) => min + Math.random() * (max - min);
  const surfaceTop = x => 32.5 + .056 * x + .00095 * x * x;

  function strike() {
    if (title.hidden) return;
    if (!document.hidden && !windMotionReduced()) {

      const count = Math.random() < .26 ? (Math.random() < .55 ? 2 : 3) : 1;
      let region = Math.floor(random(0,4));
      for (const burst of bursts.filter(node => !node.getAnimations().length).slice(0, count)) {
        const x = random(2 + region * 24, 26 + region * 24);
        const y = random(surfaceTop(x) + 1.5, 98);
        region = (region + 1) % 4;
        const strength = random(.50, .93);
        burst.style.left = x + '%';
        burst.style.top = y + '%';
        burst.style.width = random(3, 9) + '%';
        burst.animate([
          {opacity:0, transform:'scale(.12)', offset:0},
          {opacity:strength, transform:'scale(.32)', offset:.08},
          {opacity:strength * .63, transform:'scale(.65)', offset:.27},
          {opacity:strength * .25, transform:'scale(.92)', offset:.59},
          {opacity:0, transform:'scale(1.25)', offset:1}
        ], {duration:random(650, 1450)});
      }
    }
    setTimeout(strike, random(250, 750));
  }
  strike();
}

function bindCommandInterface() {
  for(const label of document.querySelectorAll('[data-unit-name]')){
    const {unitName:id,unitStyle}=label.dataset;
    label.textContent=unitStyle==='test'?unitIdentities[id].callSign+' Test':
      unitStyle==='call'?unitIdentities[id].callSign:unitDisplayName(id);
  }
  const buildLabel = 'v' + gameBuild.version + ' | BUILD ' + gameBuild.build;
  $('titleBuild').textContent = buildLabel;
  $('pauseBuild').textContent = buildLabel;
  $('settingsVersion').textContent = 'v' + gameBuild.version;
  $('settingsBuild').textContent = gameBuild.build;
  $('settingsCommit').textContent = gameBuild.commit;
  $('settingsCache').textContent = gameBuild.cache;
  const start = $('titleStart');
  start.disabled = true;
  // Count the opening beat from navigation. The title is already laid out
  // while deferred scripts are being read from the service worker.
  const openingDelay=Math.max(0,1000-performance.now());
  setTimeout(() => {
    if ($('titleScreen').hidden) return;
    start.disabled = false;
    start.classList.add('shown');
    start.focus({preventScroll:true});
    const flashes = document.querySelectorAll('.title-surface i');
    const seeds = new Uint32Array(flashes.length);
    crypto.getRandomValues(seeds);
    flashes.forEach((flash,index) => {
      flash.style.animationDelay = -(seeds[index]%6500/1000)+'s';
      flash.style.animationDuration = (5.5+seeds[index]%25/10)+'s';
    });
  },openingDelay);
  start.onclick = () => {
    if (start.disabled || $('titleScreen').hidden) return;
    const title = $('titleScreen');
    start.disabled = true;
    title.classList.add('leaving');
    setTimeout(() => {
      title.hidden = true;
      $('menu').hidden = false;
      showCommandScreen('commandHome','newSetup');
    },windMotionReduced() ? 0 : 240);
    if (typeof initializeTheme === 'function') initializeTheme();
    if(typeof soundEffects!=='undefined')soundEffects.warm([
      'interface.menu_button_activation','interface.mech_selection','interface.deployment_confirmation',
      'maps.map_transition','maps.star_selection','maps.navigation','maps.locked_destination']);
  };
  document.addEventListener('keydown',event => {
    if (deploymentTimer !== null) {
      if (event.key === 'Escape') event.preventDefault();
      return;
    }
    if (!$('titleScreen').hidden && !event.repeat && (event.key === 'Enter' || event.code === 'Space')) {
      event.preventDefault();
      start.click();
    } else if (event.key === 'Escape' && commandBack[commandScreen] && !$('menu').hidden && !$('fieldManual').open) {
      event.preventDefault();
      returnCommandScreen();
    }
  });
  $('newSetup').onclick = () => {
    if(typeof emitSound==='function')emitSound('interface.menu_button_activation');
    showCommandScreen('commandMode');
  };
  $('settingsSetup').onclick = () => {
    if(typeof emitSound==='function')emitSound('interface.menu_button_activation');
    showCommandScreen('commandSettings','menuMusicVolume');
  };
  $('previousChassis').onclick = () => cycleCommandChassis(-1);
  $('nextChassis').onclick = () => cycleCommandChassis(1);
  const choose = (buttons, attr, input, next) => {
    for (const button of buttons) {
      button.setAttribute('aria-pressed',String(button.dataset[attr] === $(input).value));
      button.onclick = () => {
        if (button.hidden) return;
        $(input).value = button.dataset[attr];
        for (const choice of buttons) choice.setAttribute('aria-pressed',String(choice === button));
        if(typeof effectWithFallback==='function')effectWithFallback('interface.menu_button_activation',undefined,()=>beep(420,.09));
        else if(audio?.state==='running')beep(420,.09);
        next();
      };
    }
  };
  const openHangar = () => {
    refreshHangar();
    showCommandScreen('commandChassis','new');
  };
  choose(document.querySelectorAll('[data-command-mode]'),'commandMode','mode',() => {
    if ($('mode').value === 'ground-test') showCommandScreen('commandGroundVehicle');
    else if ($('mode').value === 'aircraft-test') showCommandScreen('commandAircraft');
    else if ($('mode').value === 'campaign') startCampaign();
    else openHangar();
  });
  choose(document.querySelectorAll('[data-ground-vehicle]'),'groundVehicle','groundVehicleSelect',openHangar);
  choose(document.querySelectorAll('[data-combat-aircraft]'),'combatAircraft','aircraftSelect',openHangar);
  const deployButton = $('new');
  const deploy = deployButton.onclick;
  if (deploy) {
    const hangar = $('commandChassis');
    for (const [index, [name]] of types.entries()) {
      const thumbnail = document.createElement('button');
      const image = document.createElement('img');
      thumbnail.type = 'button';
      thumbnail.setAttribute('aria-label',name);
      image.src = chassisArt[index].body;
      image.alt = '';
      thumbnail.append(image);
      thumbnail.onclick = () => selectCommandChassis(index);
      $('hangarThumbnails').append(thumbnail);
    }
    function finishDeployment() {
      if (deploymentTimer === null) return;
      clearTimeout(deploymentTimer);
      deploymentTimer = null;
      hangar.classList.remove('deploying');
      hangar.inert = false;
      deployButton.disabled = false;
      deploy();
    }
    deployButton.onclick = () => {
      if (deploymentTimer !== null) return;
      deployButton.disabled = true;
      hangar.inert = true;
      hangar.classList.add('deploying');
      if(typeof effectWithFallback==='function')effectWithFallback('interface.deployment_confirmation',undefined,()=>beep(175,.34));
      else if(audio?.state==='running')beep(175,.34);
      deploymentTimer = setTimeout(finishDeployment,windMotionReduced() ? 350 : 1050);
    };
  }
  for (const button of document.querySelectorAll('[data-command-back]')) button.onclick = returnCommandScreen;
}

