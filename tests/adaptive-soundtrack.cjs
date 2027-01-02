'use strict';

const assert = require('node:assert/strict');
const {readFileSync} = require('node:fs');
const {join} = require('node:path');
const vm = require('node:vm');
const read = file => readFileSync(join(__dirname,'..',file),'utf8');

const controls = new Map();
const handlers = new Map();
const fetches = [];
const sources = [];
const parameters = [];
let releaseUrban;
class MockAudioContext {
  currentTime = 10;
  state = 'suspended';
  resume() { return Promise.resolve(); }
  decodeAudioData(bytes) { return Promise.resolve(bytes); }
  createBufferSource() {
    const source = {connect(){}, disconnect(){}, start(){}, stop(time){ this.stopTime = time; }};
    sources.push(source);
    return source;
  }
  createGain() {
    const gain = {
      value: 1,
      setValueAtTime(value) { this.value = value; },
      linearRampToValueAtTime(value,time) { this.ramp = [value,time]; },
      cancelAndHoldAtTime(){},
      cancelScheduledValues(){},
      setTargetAtTime(...args){this.target=args;},
    };
    parameters.push(gain);
    return {gain, connect(){}, disconnect(){}};
  }
}

const ctx = vm.createContext({
  window:{AudioContext:MockAudioContext, addEventListener(){}},
  document:{
    getElementById(id) {
      if (!controls.has(id)) controls.set(id,{addEventListener(name,fn){ handlers.set(id + name,fn); }});
      return controls.get(id);
    },
    addEventListener(name,fn){ handlers.set(name,fn); },
  },
  localStorage:{getItem:()=> '37', setItem(){}},
  console,
  async fetch(url) {
    fetches.push(url);
    if (url.includes('/urban.')) await new Promise(resolve => {releaseUrban = resolve;});
    return {ok:true, arrayBuffer:async () => url};
  },
});
const run = code => vm.runInContext(code,ctx);
run(read('js/config.js'));
run(read('js/audio.js'));

(async () => {
  await run('themeLoading');
  assert.equal(run('playingTheme'),'main-theme');
  assert.equal(parameters[0].value,.37);
  assert.equal(sources[0].loop,true);
  run("selectBattleSoundtrack('Desert')");
  run("selectBattleSoundtrack('Volcanic',true)");
  assert.equal(sources.length,1,'same track and fortress sustain the current source');
  run("selectBattleSoundtrack('Lunar frontier')");
  await run('themeLoading');
  assert.equal(run('playingTheme'),'lunar');
  assert.equal(sources[0].stopTime,10.45);
  assert.deepEqual(parameters[2].ramp,[1,10.45]);
  run("selectBattleSoundtrack('Ruined city')");
  assert.ok(fetches.at(-1).endsWith('/urban.wav?v=2.23.2.1'));
  run("selectBattleSoundtrack('Volcanic')");
  releaseUrban();
  await run('themeLoading');
  assert.equal(run('playingTheme'),'volcanic');
  assert.equal(sources.length,3,'stale decoded track never starts');
  run("selectBattleSoundtrack('Highlands')");
  await run('themeLoading');
  assert.equal(run('playingTheme'),'highlands');
  assert.ok(fetches.at(-1).endsWith('/highlands.wav?v=2.23.2.1'));
  assert.equal(sources[3].loop,true);
  assert.equal(sources[2].stopTime,10.45);
  assert.deepEqual(parameters[4].ramp,[1,10.45]);
  run("selectBattleSoundtrack('Highlands')");
  assert.equal(sources.length,4,'same biome does not restart the loop');
  run("selectBattleSoundtrack('Highlands',true)");
  await run('themeLoading');
  assert.equal(run('playingTheme'),'main-theme','fortress rules retain the main theme');
  assert.equal(sources[3].stopTime,10.45);
  run('selectBattleSoundtrack()');
  await run('themeLoading');
  assert.equal(run('playingTheme'),'main-theme');
  assert.equal(fetches.filter(url => url.includes('/main-theme.')).length,1);
  run("selectBattleSoundtrack('Frozen')");
  await run('themeLoading');
  assert.equal(run('playingTheme'),'ice');
  assert.ok(fetches.at(-1).endsWith('/ice.wav?v=2.23.2.1'));
  assert.equal(sources.at(-1).loop,true);
  assert.deepEqual(parameters.at(-1).ramp,[10 ** (4/20),10.45],'Ice has a 4 dB boost');
  const iceSource = sources.at(-1);
  run("selectBattleSoundtrack('Frozen')");
  await run('themeLoading');
  assert.equal(sources.at(-1),iceSource,'same frozen biome keeps the loop running');
  run("selectBattleSoundtrack('Frozen',true)");
  await run('themeLoading');
  assert.equal(run('playingTheme'),'main-theme','frozen fortress uses the main theme');
  assert.equal(iceSource.stopTime,10.45);
  assert.deepEqual(parameters.at(-1).ramp,[1,10.45],'main theme returns to unity');
  run('setCombatMusicDuck(true)');
  assert.deepEqual(parameters[0].target,[.37*.60,10,.055]);
  run('setMusicVolume(40)');
  assert.equal(parameters[0].value,.24);
  run('setCombatMusicDuck(false)');
  assert.deepEqual(parameters[0].target,[.40,10,.14]);
  run('setMusicVolume(0)');
  assert.equal(parameters[0].value,0);
  assert.equal(controls.get('pauseMusicPercent').textContent,'0%');
  assert.equal(controls.get('menuMusicPercent').textContent,'0%');
  console.log('Adaptive soundtrack routing, crossfades, stale-load suppression and volume passed.');
})().catch(error => { console.error(error); process.exitCode = 1; });

