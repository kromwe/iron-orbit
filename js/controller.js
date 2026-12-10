'use strict';

const gamepadDeadzone = .23;
const gamepadRepeatDelay = 290;
const gamepadRepeatInterval = 115;

function bindGamepad() {
  if (!navigator.getGamepads) return;
  const state = {index:null, armed:false, buttons:[], repeatKey:'', nextRepeat:0, nextAim:0};
  const prompt = document.createElement('div');
  prompt.className = 'controller-prompt';
  prompt.hidden = true;
  prompt.setAttribute('aria-hidden','true');
  const relinquish = () => {
    prompt.hidden = true;
    document.documentElement.classList.remove('controller-active');
  };
  const reset = () => { state.armed = false; relinquish(); };
  window.addEventListener('blur',reset);
  document.addEventListener('visibilitychange',reset);
  document.addEventListener('pointerdown',relinquish,true);
  document.addEventListener('keydown',relinquish,true);

  function poll(now) {
    requestAnimationFrame(poll);
    if (document.hidden || !document.hasFocus()) {
      reset();
      return;
    }
    const pads = Array.from(navigator.getGamepads()).filter(pad => pad?.connected && pad.mapping === 'standard');
    const pad = pads.find(item => item.index === state.index) || pads[0];
    if (!pad || state.index !== pad.index || state.id !== pad.id) {
      state.index = pad?.index;
      state.id = pad?.id;
      reset();
    }
    if (!pad) return;
    const buttons = Array.from(pad.buttons, button => button.pressed || button.value > .5);
    const axis = index => {
      const value = pad.axes[index] || 0;
      return Math.abs(value) > gamepadDeadzone ? value : 0;
    };
    const stick = (horizontal, vertical) => Math.abs(horizontal) > Math.abs(vertical) ? horizontal : vertical;
    const reticle = axis(0), leftY = -axis(1), rightX = axis(2), rightY = -axis(3);
    const angle = stick(reticle,leftY), power = stick(rightX,rightY);
    const elapsed = clamp(now - (state.lastFrame ?? now), 0, 100);
    state.lastFrame = now;
    const scope = controllerScope();
    const context = controllerContext(scope);
    if (state.scope !== scope || state.context !== context || state.token !== token || state.turn !== turn) {
      state.armed = false;
      state.scope = scope;
      state.context = context;
      state.token = token;
      state.turn = turn;
    }
    const previous = state.buttons;
    state.buttons = buttons;
    const active = buttons.some(Boolean) || angle || power;
    if (!state.armed) {
      state.armed = !active;
      state.repeatKey = '';
      state.nextAim = 0;
      state.reticle = null;
      if (!prompt.hidden) showControllerPrompt(prompt,scope,context);
      return;
    }
    if (!reticle || context !== 'orbital') state.reticle = null;
    if (!active) {
      state.repeatKey = '';
      state.nextAim = 0;
      return;
    }
    showControllerPrompt(prompt,scope,context);
    const pressed = index => buttons[index] && !previous[index];
    const action = [9,1,3,2,0,4,5].find(pressed);
    if (action !== undefined) {
      controllerButton(action,scope,context);
      return;
    }
    const menuStick = context === 'menu' ? (Math.abs(reticle) > Math.abs(leftY) ?
      Math.abs(reticle) > .45 ? (reticle < 0 ? 14 : 15) : undefined :
      Math.abs(leftY) > .45 ? (leftY > 0 ? 12 : 13) : undefined) : undefined;
    const direction = [12,13,14,15].find(index => buttons[index]) ?? menuStick;
    if (direction !== undefined) {
      if (state.repeatKey !== direction || now >= state.nextRepeat) {
        state.nextRepeat = now + (state.repeatKey === direction ? gamepadRepeatInterval : gamepadRepeatDelay);
        state.repeatKey = direction;
        navigateController(scope,direction);
      }
      return;
    }
    state.repeatKey = '';
    if (context === 'orbital' && reticle) {
      if (buttons[6]) {
        state.reticle = null;
        if (now >= state.nextAim) {
          state.nextAim = now + 90;
          setOrbitalTarget(orbitalAim.x + Math.sign(reticle));
        }
      } else {
        const strength = (Math.abs(reticle) - gamepadDeadzone) / (1 - gamepadDeadzone);
        if (state.reticle === null || Math.round(state.reticle) !== orbitalAim.x) state.reticle = orbitalAim.x;
        state.reticle = clamp(state.reticle + Math.sign(reticle) * (18 + 532 * strength ** 2) * elapsed / 1000, 0, W - 1);
        if (Math.round(state.reticle) !== orbitalAim.x) setOrbitalTarget(state.reticle);
      }
      return;
    }
    if (context !== 'combat' || now < state.nextAim || (!angle && !power)) return;
    state.nextAim = now + 55;
    const step = value => value ? Math.sign(value) * (buttons[6] ? 1 : Math.abs(value) > .76 ? 4 : 2) : 0;
    if (angle) adjustAim('angle',+$('angle').value + step(angle));
    if (power) adjustAim('power',+$('power').value + step(power));
  }
  requestAnimationFrame(poll);
}

function controllerScope() {
  return [$('confirmDialog'),$('orbitalContactsDialog'),$('fieldManual'),$('pauseMenu')].find(dialog => dialog.open) ||
    (!$('story').hidden ? $('story') : !inMatch ? commandControllerScope() : !$('result').hidden ? $('result') : $('combatConsole'));
}

function controllerContext(scope) {
  if (scope !== $('combatConsole')) return 'menu';
  if (paused || busy || over || windWarning || battlePresentationActive() || !units[turn] || units[turn].ai) return 'locked';
  if (orbitalAim) return 'orbital';
  return !$('weaponIntel').hidden && weaponIntelPinned ? 'intel' : 'combat';
}

function showControllerPrompt(prompt,scope,context) {
  const labels = {
    menu:'D-pad Navigate · ← / → Change · A Select · B Back',
    combat:'Left stick Angle · Right stick Power · LT Fine · A Fire / Select · X Intel · Y Orbital · LB / RB Weapon',
    orbital:'Left stick Target · LT Fine · A Authorize · B Cancel',
    intel:'X / B Close weapon information',
    locked:'Menu Pause'
  };
  document.documentElement.classList.add('controller-active');
  if (scope === $('titleScreen')) { prompt.hidden = true; return; }
  if (prompt.parentElement !== scope) scope.append(prompt);
  const label = scope === $('fieldManual') ? 'D-pad Navigate · ← / → Change or scroll · B Close' : labels[context];
  if (prompt.textContent !== label) prompt.textContent = label;
  prompt.hidden = false;
}

function controllerControls(scope) {
  return [...scope.querySelectorAll('button, select, input, summary, [tabindex="0"]')].filter(control =>
    !control.matches(':disabled,[aria-disabled="true"],input[type="hidden"],.command-heading-return') &&
    !control.closest('[hidden],[inert]') && control.getClientRects().length);
}

function navigateController(scope,direction) {
  const controls = controllerControls(scope);
  if (!controls.length) return;
  const focused = document.activeElement;
  const index = controls.indexOf(focused);
  const delta = direction === 12 || direction === 14 ? -1 : 1;
  const horizontal = direction >= 14;
  if (index >= 0 && horizontal) {
    if (focused.matches('select')) {
      let next = focused.selectedIndex + delta;
      while (focused.options[next]?.disabled || focused.options[next]?.hidden) next += delta;
      if (focused.options[next]) {
        focused.selectedIndex = next;
        focused.dispatchEvent(new Event('change',{bubbles:true}));
      }
      return;
    }
    if (focused === $('orbitalPosition') && orbitalAim) {
      setOrbitalTarget(orbitalAim.x + delta);
      return;
    }
    if (focused.matches('input[type="range"]')) {
      focused.value = clamp(+focused.value + delta * (+focused.step || 1),+focused.min,+focused.max);
      focused.dispatchEvent(new Event('input',{bubbles:true}));
      return;
    }
    if (focused === $('manualPage') || focused === $('orbitalContactList')) {
      focused.scrollTop += delta * 120;
      return;
    }
  }
  if (scope.closest('#menu') && index >= 0) {
    const origin = focused.getBoundingClientRect();
    const center = rect => horizontal ? [rect.x+rect.width/2,rect.y+rect.height/2] :
      [rect.y+rect.height/2,rect.x+rect.width/2];
    const [along,across] = center(origin);
    let target, best = Infinity;
    for (const control of controls) {
      if (control === focused) continue;
      const [p,q] = center(control.getBoundingClientRect());
      const distance = (p-along)*delta;
      if (distance < 6) continue;
      const score = distance + Math.abs(q-across)*2;
      if (score < best) { target = control; best = score; }
    }
    if (target) { target.focus(); return; }
    if (horizontal) return;
  }
  controls[index < 0 ? (delta > 0 ? 0 : controls.length - 1) : (index + delta + controls.length) % controls.length].focus();
}

function controllerButton(button,scope,context) {
  if (handleCommandController(button,scope)) return;
  if (button === 9) {
    if (scope === $('pauseMenu')) closePause();
    else if (scope === $('combatConsole') || scope === $('result')) openPause();
    return;
  }
  if (button === 1) {
    if (scope === $('confirmDialog')) scope.querySelector('[value="cancel"]').click();
    else if (scope === $('orbitalContactsDialog')) $('orbitalContactsClose').click();
    else if (scope === $('fieldManual')) $('closeManual').click();
    else if (scope === $('pauseMenu')) closePause();
    else if (scope === $('result') && !$('resultMenu').hidden) $('resultMenu').click();
    else if (scope === $('story')) {
      $('story').hidden = true;
      showMenu();
    }
    else if (context === 'orbital') cancelOrbitalTargeting();
    else if (context === 'intel') closeWeaponIntel(true);
    else if (scope === $('combatConsole')) openPause();
    return;
  }
  if (context === 'locked') return;
  if (context === 'orbital') {
    if (button === 0) {
      if (document.activeElement === $('orbitalContacts') && !$('orbitalContacts').hidden) {
        $('orbitalContacts').click();
      } else {
        setOrbitalTarget(orbitalAim.x);
        $('orbitalAuthorize').click();
      }
    }
    return;
  }
  if (context === 'intel') {
    if (button === 2) closeWeaponIntel(true);
    return;
  }
  if (context === 'combat') {
    const slot = +$('weapon').value;
    if (button === 3) {
      $('orbitalControl').click();
      return;
    }
    if (button === 2) {
      const card = $('weaponCards').children[slot]?.firstElementChild;
      if (card) openWeaponIntel(controlUnit(),slot,card,true);
      return;
    }
    if (button === 4 || button === 5) {
      const cards = $('weaponCards').children;
      for (let step=1;step<cards.length;step++) {
        const next = (slot + (button === 4 ? -step : step) + cards.length) % cards.length;
        const card = cards[next].firstElementChild;
        if (card.getAttribute('aria-disabled') !== 'true') {
          card.click();
          $('fire').focus({preventScroll:true});
          break;
        }
      }
      return;
    }
  }
  if (button !== 0) return;
  const controls = controllerControls(scope);
  const focused = document.activeElement;
  if (controls.includes(focused)) {
    if (focused.matches('button, summary, input[type="checkbox"]')) focused.click();
    else navigateController(scope,13);
  } else if (context === 'combat' && !$('fire').disabled) $('fire').click();
  else controls[0]?.focus();
}
