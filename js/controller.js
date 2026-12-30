'use strict';

const gamepadDeadzone = .23;
const gamepadRepeatDelay = 290;
const gamepadRepeatInterval = 115;
const gamepadActionButtons = [9,1,3,2,0,4,5];
const gamepadButtonDown = button => Boolean(button?.pressed || button?.value > .5);

function gamepadActionHeld() {
  try {
    return Array.from(navigator.getGamepads()).some(pad => pad?.connected && pad.mapping === 'standard' &&
      gamepadActionButtons.some(index => gamepadButtonDown(pad.buttons[index])));
  } catch {
    return false;
  }
}

const inputHistory = [];
let inputDiagnosticsEnabled = false;
let inputDiagnosticsPending = false;
let inputDiagnosticsContext = '';
const inputPoll = {count:0,last:null,pad:null,state:null,status:'waiting for polling'};
let lastFireDiagnostic = '—';

function describeInputPoll(status, pad = null, state = null) {
  if (!inputDiagnosticsEnabled || !inMatch) return;
  inputPoll.pad = pad;
  inputPoll.state = state;
  if (inputPoll.status === status) return;
  inputPoll.status = status;
  recordInputDiagnostic('poll: ' + status);
}

function recordFireDiagnostic(message) {
  if (!inputDiagnosticsEnabled || !inMatch) return;
  lastFireDiagnostic = message;
  recordInputDiagnostic(message);
}

const gamepadButtonNames = ['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS','Up','Down','Left','Right','Guide'];

function diagnosticTarget(node) {
  if (!(node instanceof Element)) return '—';
  return node.id ? '#' + node.id : node.tagName.toLowerCase() +
    (node.classList.length ? '.' + node.classList[0] : '');
}

function refreshInputDiagnostics() {
  if (!inputDiagnosticsEnabled || inputDiagnosticsPending) return;
  inputDiagnosticsPending = true;
  requestAnimationFrame(() => {
    inputDiagnosticsPending = false;
    if (!inputDiagnosticsEnabled) return;
    const scope = controllerScope();
    const context = diagnosticTarget(scope) + ' / ' + controllerContext(scope);
    const focus = diagnosticTarget(document.activeElement);
    const overlay = $('inputDiagnostics');
    const {pad,state,count,last,status} = inputPoll;
    const held = pad ? Array.from(pad.buttons, (button,index) =>
      button.pressed || button.value > .5 ? gamepadButtonNames[index] || String(index) : '').filter(Boolean) : [];
    const raw = pad ? Array.from(pad.axes, value => value.toFixed(2)).join(' / ') : '—';
    const age = last === null ? '—' : Math.round(performance.now() - last) + ' ms ago';
    const text = [
      'INPUT DIAGNOSTICS · newest events first',
      pad ? 'Connected · ' + (pad.mapping || 'unmapped') + ' · index ' + pad.index : 'Disconnected / unavailable',
      'Poll #' + count + ' · ' + age + ' · ' + status,
      'Buttons ' + (held.join(' ') || 'none') + ' · Raw axes ' + raw,
      context + ' · armed B/L/R ' + [state?.armed,state?.leftArmed,state?.rightArmed].map(value => value ? '1' : '0').join('/'),
      'Focus ' + focus + (controllerOrdnanceMode ? ' · Controller' : ' · Pointer'),
      'Combat lock: ' + (combatInputLock() || 'none'),
      'Last Fire: ' + lastFireDiagnostic,
      ...inputHistory.slice(-18).reverse()
    ].join('\n');
    if (overlay.textContent !== text) overlay.textContent = text;
  });
}

function recordInputDiagnostic(message) {
  if (!inputDiagnosticsEnabled || !inMatch) return;
  inputHistory.push(Math.round(performance.now()) + '  ' + message);
  if (inputHistory.length > 160) inputHistory.shift();
  refreshInputDiagnostics();
}

function exportInputDiagnostics() {
  const snapshot = $('inputDiagnostics').textContent.split('\n').slice(0,8).join('\n');
  const report = ['Iron Orbit v' + gameBuild.version + ' BUILD ' + gameBuild.build,
    new Date().toISOString(), snapshot, '', 'Recent events (newest first)',
    ...inputHistory.slice().reverse()].join('\n');
  const url = URL.createObjectURL(new Blob([report],{type:'text/plain'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'iron-orbit-input-build-' + gameBuild.build + '.txt';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}

function bindInputDiagnostics() {
  $('exportInputDiagnosticsSettings').onclick = exportInputDiagnostics;
  $('exportInputDiagnosticsPause').onclick = exportInputDiagnostics;
  const toggle = $('inputDiagnosticsToggle');
  const apply = () => {
    inputDiagnosticsEnabled = toggle.checked;
    inputHistory.length = 0;
    inputDiagnosticsContext = '';
    lastFireDiagnostic = '—';
    $('inputDiagnostics').hidden = !inputDiagnosticsEnabled;
    refreshInputDiagnostics();
  };
  toggle.addEventListener('change',apply);
  apply();
  setInterval(() => {if (inMatch) refreshInputDiagnostics();},200);
  for (const type of ['keydown','keyup','pointerdown','pointerup','pointercancel','click','focusin','focusout']) {
    document.addEventListener(type, event => {
      if (!inputDiagnosticsEnabled || !inMatch || event.repeat) return;
      const data = 'key' in event ? ' ' + JSON.stringify(event.key) + '/' + event.code :
        'detail' in event ? ' detail=' + event.detail + (event.pointerType ? ' ' + event.pointerType : '') : '';
      recordInputDiagnostic(type + ' ' + diagnosticTarget(event.target) + data + (event.isTrusted ? '' : ' synthetic'));
    }, {capture:true, passive:true});
  }
}

// Use the physical stick whenever it is active. Otherwise, a D-pad direction
// supplies a full-deflection stick sample with the same up-positive convention.
function controllerLeftAxes(buttons, x, y) {
  if (x || y) return [x, -y];
  if (buttons[12]) return [0, 1];
  if (buttons[13]) return [0, -1];
  if (buttons[14]) return [-1, 0];
  if (buttons[15]) return [1, 0];
  return [0, 0];
}

function controllerMenuStick(context, reticle, leftY, inHangar) {
  if(context==='jump')return Math.abs(reticle)>Math.abs(leftY)&&Math.abs(reticle)>.45?(reticle<0?14:15):undefined;
  if (context !== 'menu' && context !== 'capacity-reward') return undefined;
  return Math.abs(reticle) > Math.abs(leftY) ?
    !inHangar && Math.abs(reticle) > .45 ? (reticle < 0 ? 14 : 15) : undefined :
    Math.abs(leftY) > .45 ? (leftY > 0 ? 12 : 13) : undefined;
}

// Use the same eight directions for both sources, in screen coordinates.
function controllerChartDirection(x,y){
  if(Math.hypot(x,y)<=.45)return;
  return (Math.round(Math.atan2(-y,x)/(Math.PI/4))+8)%8;
}

function bindGamepad() {
  bindInputDiagnostics();
  if (!navigator.getGamepads) {inputPoll.status = 'Gamepad API unavailable';return;}
  const state = {index:null, armed:false, buttons:[], repeatKey:'', nextRepeat:0, nextAim:0};
  let sawController = false;
  const relinquish = () => document.documentElement.classList.remove('controller-active');
  const reset = () => {
    state.armed = false;
    state.leftArmed = state.rightArmed = false;
    relinquish();
  };
  window.addEventListener('blur',reset);
  document.addEventListener('visibilitychange',reset);
  document.addEventListener('pointerdown',relinquish,true);
  document.addEventListener('keydown',relinquish,true);

  function poll(now) {
    requestAnimationFrame(poll);
    if (document.documentElement.hasAttribute('data-updating-release')) return;
    if (document.hidden || !document.hasFocus()) {
      reset();
      describeInputPoll(document.hidden ? 'page hidden' : 'window unfocused',inputPoll.pad,state);
      return;
    }
    let connected;
    try {
      connected = Array.from(navigator.getGamepads()).filter(pad => pad?.connected);
      if (inputDiagnosticsEnabled && inMatch) {
        inputPoll.last = now;
        inputPoll.count++;
      }
    } catch (error) {
      reset();
      describeInputPoll('Gamepad API ' + (error.name || 'error'));
      return;
    }
    const pads = connected.filter(pad => pad.mapping === 'standard');
    const pad = pads.find(item => item.index === state.index) || pads[0];
    setControllerOrdnanceMode(Boolean(pad));
    if (!pad || state.index !== pad.index || state.id !== pad.id) {
      state.index = pad?.index;
      state.id = pad?.id;
      reset();
    }
    if (!pad) {
      describeInputPoll(connected.length ? 'unsupported mapping' : 'no gamepad',connected[0],state);
      return;
    }
    const buttons = Array.from(pad.buttons, gamepadButtonDown);
    const axis = index => {
      const value = pad.axes[index] || 0;
      return Math.abs(value) > gamepadDeadzone ? value : 0;
    };
    const stick = (horizontal, vertical) => Math.abs(horizontal) > Math.abs(vertical) ? horizontal : vertical;
    const elapsed = clamp(now - (state.lastFrame ?? now), 0, 100);
    state.lastFrame = now;
    const scope = controllerScope();
    const context = controllerContext(scope);
    const screen = scope?.dataset?.view;
    if (state.scope !== scope || state.screen !== screen || state.context !== context || state.token !== token || state.turn !== turn) {
      state.screen = screen;
      state.armed = false;
      state.leftArmed = state.rightArmed = false;
      state.hangarDirection = 0;
      state.scope = scope;
      state.context = context;
      state.token = token;
      state.turn = turn;
    }
    const axes = [axis(0), axis(1), axis(2), -axis(3)];
    if (!axes[0] && !axes[1]) state.leftArmed = true;
    if (!axes[2] && !axes[3]) state.rightArmed = true;
    const [reticle,leftY] = controllerLeftAxes(buttons, ...(state.leftArmed ? axes.slice(0,2) : [0,0]));
    const [rightX,rightY] = state.rightArmed ? axes.slice(2) : [0,0];
    const angle = stick(reticle,leftY), power = stick(rightX,rightY);
    const previous = state.buttons;
    if (inputDiagnosticsEnabled && inMatch) {
      const activeContext = diagnosticTarget(scope) + ' / ' + context;
      if (activeContext !== inputDiagnosticsContext) {
        inputDiagnosticsContext = activeContext;
        recordInputDiagnostic('context ' + activeContext);
      }
      buttons.forEach((pressed, index) => {
        if (pressed !== Boolean(previous[index])) recordInputDiagnostic(
          'pad ' + (gamepadButtonNames[index] || index) + (pressed ? ' down' : ' up'));
      });
    }
    state.buttons = buttons;
    const buttonActive = buttons.some(Boolean);
    const active = buttonActive || angle || power;
    // Some browsers expose the first pad only when its first button is pressed.
    const firstPad = !sawController;
    sawController = true;
    if (firstPad && scope === $('titleScreen') && !$('titleStart').disabled &&
        buttons[0] && buttons.filter(Boolean).length === 1 && axes.every(value => !value)) {
      controllerButton(0,scope,context);
      return;
    }
    if (!state.armed) {
      state.armed = !buttonActive;
      if (state.armed && (!state.leftArmed || !state.rightArmed)) recordInputDiagnostic('buttons armed; waiting for neutral sticks');
      state.repeatKey = '';
      state.nextAim = 0;
      state.reticle = null;
      describeInputPoll(state.armed ? 'buttons armed' : 'waiting for button release',pad,state);
      if (inMatch && scope === $('combatConsole') && buttons[0] && !previous[0])
        recordFireDiagnostic('A rejected: waiting for button release');
      return;
    }
    describeInputPoll(!state.leftArmed || !state.rightArmed ? 'waiting for neutral stick' : 'polling',pad,state);
    const inHangar = scope === $('commandChassis');
    const inReserve = context === 'reserve';
    if ((inHangar || inReserve) && Math.abs(reticle) < .30) state.hangarDirection = 0;
    if (!reticle || context !== 'orbital') state.reticle = null;
    if (!active) {
      state.repeatKey = '';
      state.nextAim = 0;
      return;
    }
    document.documentElement.classList.add('controller-active');
    const pressed = index => buttons[index] && !previous[index];
    const action = gamepadActionButtons.find(pressed);
    if (action !== undefined) {
      controllerButton(action,scope,context);
      return;
    }
    if (inHangar && deploymentTimer !== null) return;
    if ((inHangar || inReserve) && Math.abs(reticle) >= .55) {
      if (!state.hangarDirection) {
        state.hangarDirection = Math.sign(reticle);
        const cycle = inReserve ? cycleReserveChassis : cycleCommandChassis;
        cycle(state.hangarDirection);
      }
      return;
    }
    const chart=scope===$('strategy')&&typeof strategyLayout!=='undefined'&&strategyLayout?.points.some(point=>point.available);
    const direction=chart?controllerChartDirection(reticle,leftY):controllerMenuStick(context,reticle,leftY,inHangar);
    if (direction !== undefined) {
      if (state.repeatKey !== direction || now >= state.nextRepeat) {
        state.nextRepeat = now + (state.repeatKey === direction ? gamepadRepeatInterval : gamepadRepeatDelay);
        state.repeatKey = direction;
        if(chart)strategyMoveFocus(Math.cos(direction*Math.PI/4),Math.sin(direction*Math.PI/4));
        else navigateController(scope,direction);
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
  if (typeof reserveDeployment !== 'undefined' && reserveDeployment?.phase === 'selection') return $('reserveOverlay');
  if($('deploymentIssue')?.open)return $('deploymentIssue');
  if($('deploymentDetails')?.hidden===false&&!$('windWarning').hidden)return $('windWarning');
  return (typeof equipmentInventoryOpen==='function' && equipmentInventoryOpen() ? $('equipmentInventory') : null) ||
    [$('confirmDialog'),$('orbitalContactsDialog'),$('fieldManual'),$('pauseMenu')].find(dialog => dialog?.open) ||
    ($('strategy')?.hidden===false ? $('strategy') : !$('story').hidden ? $('story') : !inMatch ? commandControllerScope() : !$('result').hidden ? $('result') : $('combatConsole'));
}

function combatInputLock() {
  if (!inMatch) return 'outside battle';
  if (paused) return 'paused';
  if(typeof battleAssetsPending!=='undefined'&&battleAssetsPending)return 'battlefield artwork loading';
  if (busy || typeof activeRotatingAirTurn==='function'&&activeRotatingAirTurn()) return 'attack or turn in progress';
  if (over) return 'battle over';
  if (windWarning) return 'atmospheric briefing';
  if (battlePresentationActive()) return 'battle presentation';
  if (!units[turn]) return 'no active unit';
  if (units[turn].ai) return 'AI turn';
  return '';
}

function controllerContext(scope) {
  if (scope && scope === $('reserveOverlay')) return 'reserve';
  if (scope === $('result') && (terminalCampaignDefeat()||mode==='arcade'&&over&&units[0]?.hp<=0)) return 'campaign-defeat';
  if (scope === $('result') && $('ammoUpgradePanel') && $('resultAction').disabled) return 'capacity-reward';
  if (scope !== $('combatConsole')) return 'menu';
  if (combatInputLock()) return 'locked';
  if(typeof jumpTargeting!=='undefined'&&jumpTargeting)return 'jump';
  if (orbitalAim) return 'orbital';
  return 'combat';
}

function controllerControls(scope) {
  return [...scope.querySelectorAll('button, select, input, textarea, summary, [tabindex="0"]')].filter(control =>
    !control.matches(':disabled,[aria-disabled="true"],input[type="hidden"],.command-heading-return') &&
    !control.closest('[hidden],[inert]') && control.getClientRects().length);
}

function navigateController(scope,direction) {
  if(scope===$('combatConsole')&&typeof jumpTargeting!=='undefined'&&jumpTargeting){
    if(direction===14||direction===15)stepJumpDestination(direction===14?-1:1);
    return;
  }
  if(scope===$('strategy')&&scope.dataset.view==='recommission'){
    navigateCampaignRecovery(direction===12||direction===14?-1:1);
    return;
  }
  if(scope === $('equipmentInventory')){
    if(direction===12||direction===13)selectEquipmentItem(direction===12?-1:1);
    return;
  }
  if(scope===$('result') && controllerContext(scope)==='capacity-reward'){
    if(direction!==14&&direction!==15)return;
    const cards=[...$('ammoUpgradeCards').querySelectorAll('button:not(:disabled)')];
    const current=cards.indexOf(document.activeElement), delta=direction===14?-1:1;
    if(cards.length)cards[current<0?0:(current+delta+cards.length)%cards.length].focus();
    return;
  }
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
    if(focused===$('manualPage')&&typeof changeManualPage==='function'){
      changeManualPage(delta);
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
  if(context==='jump'){
    if(button===0)executeJumpTargeting();
    if(button===1)cancelJumpTargeting();
    if(button===9)openPause();
    return;
  }
  if(scope===$('windWarning')){
    if(button===0)showDeploymentIssue();
    return;
  }
  if(scope===$('deploymentIssue')&&button===1){
    if(!battlefieldLoad?.failed)$('deploymentIssue').close();
    return;
  }
  if(context==='campaign-defeat'){
    if(button===0)$('resultAction').click();
    return;
  }
  if (context === 'reserve') {
    if (button === 0) authorizeReserve();
    return;
  }
  if (scope === $('equipmentInventory')) {
    if(button===0)confirmEquipment();
    else if(button===1)closeEquipmentInventory(true);

    return;
  }
  if(button===0&&scope===$('strategy')&&['briefing','tutorial'].includes(strategyView)&&
    (document.activeElement?.matches('[data-briefing-chassis]')||document.activeElement===$('strategyAction'))){
    if(strategyView==='tutorial')deployCampaignTutorial();
    else deploySectorMission();
    return;
  }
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
    else if (scope === $('strategy')) returnFromStrategy();
    else if (scope === $('story')) {
      $('story').hidden = true;
      showMenu();
    }
    else if (context === 'orbital') cancelOrbitalTargeting();
    else if (scope === $('combatConsole')) openPause();
    return;
  }
  if (context === 'locked') {
    if (button === 0) recordFireDiagnostic('A rejected: ' + combatInputLock());
    return;
  }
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
  if (context === 'combat') {
    if(button===0&&typeof confirmCampaignGuideControl==='function'&&confirmCampaignGuideControl())return;
    const browsing=typeof equipmentSelected!=='undefined'&&equipmentSelected;
    const jump=typeof vanguardJumpSelected!=='undefined'&&vanguardJumpSelected;
    if(jump&&button===0){
      vanguardJumpSelected=false;
      beginJumpTargeting(units[0]);
      return;
    }
    if(browsing && button===0){openEquipmentInventory();return;}
    const slot = +$('weapon').value;
    if (button === 0) {
      if (document.activeElement === $('resupplyAction') && !$('resupplyAction').disabled) {
        $('resupplyAction').click();
        return;
      }
      // Combat A is a game action unless a logistics control is explicitly focused.
      fire(slot);
      return;
    }
    if (button === 3) {
      $('orbitalControl').click();
      return;
    }
    if (button === 2) {
      if (!$('resupplyAction').disabled) $('resupplyAction').click();
      return;
    }
    if (button === 4 || button === 5) {
      const unit = controlUnit();
      const slots=[...chassisWeaponSlots[unit.t]];
      if($('vanguardJump'))slots.push('jump');
      slots.push('equipment');
      const position=slots.indexOf(jump?'jump':browsing?'equipment':slot);
      for(let step=1;step<slots.length;step++){
        const next=slots[(position+(button===4?-step:step)+slots.length)%slots.length];
        if(next==='equipment'?selectEquipmentCard():next==='jump'?selectVanguardJumpCard():selectCombatWeapon(unit,next))break;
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
  } else controls[0]?.focus();
}

