'use strict';

let commandScreen = 'commandHome';
const commandBack = {
  commandMode:['commandHome','newSetup'],
  commandChassis:['commandMode'],
  commandDeploy:['commandChassis','confirmChassis'],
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
  const selected = panel.querySelector('[aria-pressed="true"]');
  const target = focus ? $(focus) : selected || panel.querySelector('button:not(:disabled), input');
  if (target && !target.disabled) target.focus({preventScroll:true});
}

function returnCommandScreen() {
  const previous = commandBack[commandScreen];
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
  $('hangarLoadout').replaceChildren(...arsenal({t}).map(([name,damage,,ammo]) => {
    const row = document.createElement('li');
    row.textContent = name + ' · ' + damage + ' DMG · ' + (ammo === 999 ? 'Unlimited' : ammo + (ammo === 1 ? ' round' : ' rounds'));
    return row;
  }));
  if (battleArtReady) preview();
  const view = $('preview').parentElement;
  view.getAnimations().forEach(animation => animation.cancel());
  if (!windMotionReduced()) view.animate([{filter:'brightness(1.4)'},{filter:'brightness(1)'}],480);
}

function cycleCommandChassis(offset) {
  $('chassis').value = (+$('chassis').value+offset+types.length)%types.length;
  refreshHangar();
}

function handleCommandController(button,scope) {
  if (scope === $('titleScreen')) {
    if (button === 0) $('titleStart').click();
    return true;
  }
  if (!scope.closest('#menu')) return false;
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

function bindCommandInterface() {
  const buildLabel = 'v' + gameBuild.version + ' | BUILD ' + gameBuild.build;
  $('titleBuild').textContent = buildLabel;
  $('pauseBuild').textContent = buildLabel;
  $('settingsVersion').textContent = 'v' + gameBuild.version;
  $('settingsBuild').textContent = gameBuild.build;
  $('settingsCommit').textContent = gameBuild.commit;
  $('settingsCache').textContent = gameBuild.cache;
  const start = $('titleStart');
  start.disabled = true;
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
  },1000);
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
  };
  document.addEventListener('keydown',event => {
    if (!$('titleScreen').hidden && !event.repeat && (event.key === 'Enter' || event.code === 'Space')) {
      event.preventDefault();
      start.click();
    } else if (event.key === 'Escape' && commandBack[commandScreen] && !$('menu').hidden && !$('fieldManual').open) {
      event.preventDefault();
      returnCommandScreen();
    }
  });
  $('newSetup').onclick = () => showCommandScreen('commandMode');
  $('settingsSetup').onclick = () => showCommandScreen('commandSettings','menuMusicVolume');
  $('previousChassis').onclick = () => cycleCommandChassis(-1);
  $('nextChassis').onclick = () => cycleCommandChassis(1);
  const choose = (buttons, attr, input, next) => {
    for (const button of buttons) {
      button.setAttribute('aria-pressed',String(button.dataset[attr] === $(input).value));
      button.onclick = () => {
        $(input).value = button.dataset[attr];
        for (const choice of buttons) choice.setAttribute('aria-pressed',String(choice === button));
        if (audio?.state === 'running') beep(420,.09);
        next();
      };
    }
  };
  choose(document.querySelectorAll('[data-command-mode]'),'commandMode','mode',() => {
    refreshHangar();
    showCommandScreen('commandChassis','confirmChassis');
  });
  $('confirmChassis').onclick = () => {
    const arcadeMode = $('mode').value === 'arcade';
    $('deploymentSummary').textContent = [arcadeMode ? 'ARCADE' : 'CAMPAIGN', types[+$('chassis').value][0],
      menuCombatProfile() === 'development' ? 'DEV' : 'STANDARD'].join(' · ');
    $('deploymentBrief').textContent = arcadeMode ? 'Four randomized planetary battles precede each fortress assault.' :
      'The first battlefield is assigned when the campaign begins.';
    showCommandScreen('commandDeploy','new');
  };
  for (const button of document.querySelectorAll('[data-command-back]')) button.onclick = returnCommandScreen;
}
