'use strict';

function hud(){let w=worlds[biome];$('planetHUD').textContent=w[0];$('gravHUD').textContent=w[1].toFixed(2)+' g';$('windHUD').textContent=windReadout();$('roundHUD').textContent=String(combatRound).padStart(2,'0')}

function resultScreen(){let el=$('result');el.hidden=!over;if(!over)return;let alive=units.filter(u=>u.hp>0),winner=alive.length===1?alive[0]:null,draw=alive.length===0,win=mode==='local'?!!winner:winner===units[0],advance=win&&mode==='campaign'&&round<(campaign?.length||8);let title=draw?'DRAW':mode==='local'?'PLAYER '+(units.indexOf(winner)+1)+' WINS':win?'YOU WON':'YOU LOST';$('resultTitle').textContent=title;$('resultPanel').style.setProperty('--accent',draw?'#e9bd75':win?'#75e5c4':'#ff8277');$('resultIcon').innerHTML=win?'<svg viewBox="0 0 100 90" fill="none" stroke="currentColor" stroke-width="4"><path d="M50 4 82 17 78 53 50 83 22 53 18 17Z"/><path d="m30 42 14 14 28-30"/><path d="M12 25 3 42 12 59M88 25 97 42 88 59"/></svg>':'<svg viewBox="0 0 100 90" fill="none" stroke="currentColor" stroke-width="4"><path d="M50 4 94 77H6Z"/><path d="M50 28v24m0 9v5"/></svg>';$('resultDetail').textContent=(draw?'Mutual destruction':advance?'Mission secured · campaign continues':win&&mode==='campaign'?'Campaign complete':win?'Battlefield secured':'Combat unit destroyed')+' · '+worlds[biome][0]+' · Round '+combatRound;$('resultAction').textContent=advance?'NEXT BATTLE':'PLAY AGAIN / RESET';$('resultAction').onclick=()=>{if(advance){round++;briefing(true)}else if(mode==='campaign')briefing();else deploy()};}
function sync(selected = +$('weapon').value){
  normalizeAimAngles();
  const [min, max] = aimRange(units[turn]);
  $('angle').min = min;
  $('angle').max = max;
  hud();resultScreen();$('chassis').disabled=busy||over;let u=units[turn];$('roster').innerHTML=units.map((v,i)=>`<div class=unit style="border-color:${types[v.t][2]}">${i===turn?'▶ ':''}P${i+1} ${v.ai?'CPU':''} · ${types[v.t][0]}<br>${Math.max(0,Math.ceil(v.hp))}/${v.max} HP<div class=bar><i style="width:${Math.max(0,v.hp/v.max*100)}%;background:${v.hp/v.max>.6?'#75e5a8':v.hp/v.max>.3?'#ffd16b':'#ff716c'}"></i></div></div>`).join('');$('status').textContent=over?notice:`P${turn+1} ${u.ai?'CPU':'COMMAND'} · Battle ${round}`;$('angle').value=u.angle;$('power').value=u.power;$('weapon').innerHTML='';arsenal(u).forEach((w,i)=>{let o=new Option(w[0]+' ['+(i===0?'∞':u.ammo[i])+']',i);$('weapon').add(o)});$('weapon').value=Number.isInteger(selected)&&selected>=0&&selected<arsenal(u).length&&u.ammo[selected]?selected:0;let lock=busy||over||u.ai;for(let id of ['angle','power','weapon','fire'])$(id).disabled=lock;$('next').hidden=!(over&&mode==='campaign'&&units[0].hp>0&&round<(campaign?.length||8));$('log').textContent=notice;readouts();weaponStats();renderCards()}
function weaponStats(){let w=+$('weapon').value,a=gun(units[turn],w);$('weaponStats').textContent=`${a[1]} HP max${a[4]===2?' × 3':''} · Blast ${a[2]} · ${['Standard shell','Wide explosive','Triple spread','Energy pulse','Focused heavy impact'][a[4]]}`;}
function readouts(){$('av').textContent=$('angle').value+'°';$('pv').textContent=$('power').value+'%'}function finish(){busy=false;let alive=units.filter(u=>u.hp>0);if(alive.length<=1){over=true;notice=alive.length?`P${units.indexOf(alive[0])+1} VICTORY${mode==='campaign'&&round===(campaign?.length||8)&&alive[0]===units[0]?' · CAMPAIGN COMPLETE':''}`:'Mutual destruction';}else if(mode==='campaign'&&units[0].hp<=0){over=true;notice='Campaign defeated'}else{let previous=turn;do{turn=(turn+1)%units.length}while(units[turn].hp<=0);clearResupplyNoticeForTurn(turn);if(turn<=previous){combatRound++;newWind()}}sync();schedule()}

function showMatch(){try{audio??=new (window.AudioContext||window.webkitAudioContext)();audio.resume()}catch(e){}inMatch=true;$('menu').hidden=true;$('match').hidden=false;document.activeElement.blur();}function showMenu() {
  if (inMatch && hasUnsavedProgress() &&
      !confirm('Return to Mission Control? Unsaved progress will be lost.')) return;

  cancelAI();
  if (paused) closePause(false);
  token++;
  inMatch = false;
  busy = false;
  resetMechVisuals();
  $('match').hidden = true;
  $('menu').hidden = false;
  $('story').hidden = true;
  $('chassis').disabled = false;
  $('menuStatus').textContent = '';
  refreshLoadButtons();
  preview();
}

function openPause() {
  if (!inMatch || paused) return;

  paused = true;
  pauseAI();
  $('pauseSave').disabled = busy;
  const checkpoint = refreshLoadButtons();
  $('pauseStatus').textContent = busy ? 'Finish the current shot before saving.' :
    (checkpoint.error || (hasUnsavedProgress() ? 'Unsaved progress.' : ''));
  $('pauseMenu').showModal();
}

function closePause(resume = true) {
  if (!paused) return;
  paused = false;
  $('pauseMenu').close();
  if (document.activeElement === $('menuBack')) $('menuBack').blur();
  last = performance.now();
  if (resume) resumeAI();
}

function saveManualCheckpoint() {
  if (!paused || busy) return;
  const saved = saveCheckpoint();
  $('pauseStatus').textContent = saved ? 'GAME SAVED' : 'Could not save the game. Check browser storage and try again.';
  refreshLoadButtons();
}

function refreshLoadButtons() {
  const result = readCheckpoint();
  const ready = battleArtReady && !document.documentElement.hasAttribute('data-release-load-failed');
  $('resume').disabled = !ready || !result.state;
  $('pauseLoad').disabled = !result.state;
  if (!inMatch && ready) {
    $('menuStatus').textContent = result.state || result.error === 'No manual save available.' ? '' : result.error;
  }
  return result;
}

function loadManualCheckpoint() {
  if (!paused) return;
  const result = refreshLoadButtons();
  if (!result.state) {
    $('pauseStatus').textContent = result.error;
    return;
  }
  if (confirm('Load the manual save? The current battle will be replaced.')) applyCheckpoint(result);
}

function localConfig(){let local=$('mode').value==='local';$('localSetup').hidden=!local;for(const id of ['count','map']){$(id).closest('label').hidden=!local;$(id).disabled=!local;}let el=$('localSetup');el.innerHTML='';for(let i=1;i<+$('count').value;i++){let row=document.createElement('section');row.innerHTML='<label>Player '+(i+1)+' chassis<select id="localCh'+i+'"></select></label><label>Computer opponent<input type="checkbox" id="localAI'+i+'"></label>';el.append(row);types.forEach((t,j)=>$('localCh'+i).add(new Option(t[0],j)));$('localCh'+i).value=i%6;}}

function renderCards(){let u=units[turn],sel=+$('weapon').value,lock=busy||over||u.ai;let el=$('weaponCards');el.innerHTML='';arsenal(u).forEach((w,i)=>{let b=document.createElement('button'),c=fxColors[w[4]],shape=w[4]===3?'<circle cx="60" cy="20" r="12" fill="'+c+'"/><ellipse cx="60" cy="20" rx="21" ry="7" fill="none" stroke="#fff"/>':w[4]===2?'<path d="M20 8h55l12 4-12 4H20z M30 17h55l12 4-12 4H30z M20 26h55l12 4-12 4H20z" fill="'+c+'"/>':'<path d="M18 13h66l20 7-20 7H18z" fill="'+c+'" stroke="#e4f2fa"/><path d="M20 13l-8-8h20l10 8M20 27l-8 8h20l10-8" fill="#647b8a"/>';b.className='weaponCard';b.type='button';b.disabled=lock||!u.ammo[i];b.setAttribute('aria-pressed',String(sel===i));b.innerHTML='<svg viewBox="0 0 120 40" aria-hidden="true">'+shape+'</svg><strong>'+w[0]+'</strong><small>'+w[1]+' HP'+(w[4]===2?' × 3':'')+' · Blast '+w[2]+'</small><b>'+(i?u.ammo[i]+' / '+w[3]:'∞')+' AMMO</b>';b.onclick=()=>{if(paused)return;$('weapon').value=i;weaponStats();renderCards();b.blur()};el.append(b)})}

function bindControls() {
  $('weapon').onchange = weaponStats;
  $('chassis').onchange = preview;
  $('new').onclick = () => $('mode').value === 'campaign' ? briefing() : deploy();
  $('resume').onclick = () => restore();
  $('menuBack').onclick = openPause;
  $('resultMenu').onclick = showMenu;
  $('pauseMain').onclick = showMenu;
  $('pauseResume').onclick = () => closePause();
  $('pauseSave').onclick = saveManualCheckpoint;
  $('pauseLoad').onclick = loadManualCheckpoint;
  window.addEventListener('storage', event => {
    if (event.key === manualSaveKey || event.key === null) refreshLoadButtons();
  });
  $('pauseMenu').addEventListener('cancel', event => {
    event.preventDefault();
    closePause();
  });
  $('next').onclick = () => {round++;briefing(true)};
  $('fire').onclick = () => fire();
  $('angle').oninput = () => {
    if (paused) return;
    setAimAngle(units[turn], +$('angle').value);
    $('angle').value = units[turn].angle;
    readouts();
  };
  $('power').oninput = () => {
    if (paused) return;
    units[turn].power = +$('power').value;
    readouts();
  };
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && inMatch) {
      event.preventDefault();
      if (paused) closePause();
      else openPause();
      return;
    }
    if (!inMatch || paused || $('fire').disabled ||
        ['INPUT', 'SELECT', 'BUTTON'].includes(document.activeElement.tagName)) return;
    const u = units[turn];
    if (event.code === 'Space') {
      event.preventDefault();
      fire();
      return;
    }
    switch (event.key) {
      case 'ArrowLeft': setAimAngle(u, u.angle + 1); break;
      case 'ArrowRight': setAimAngle(u, u.angle - 1); break;
      case 'ArrowUp': u.power = clamp(u.power + 1, 5, 100); break;
      case 'ArrowDown': u.power = clamp(u.power - 1, 5, 100); break;
      default: return;
    }
    event.preventDefault();
    sync();
  });
}
