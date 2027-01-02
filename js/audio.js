'use strict';

let audio;
if(typeof initSoundEffectsControls==='function')initSoundEffectsControls();
const masterAudioOutput=context=>typeof soundEffects==='undefined'?context.destination:soundEffects.output(context);
const fallbackEffectsOutput=context=>typeof soundEffects==='undefined'?context.destination:soundEffects.fallbackOutput(context);

function effectWithFallback(id,x,fallback,options={}){
  if(typeof soundEffects==='undefined')fallback?.();
  else soundEffects.play(id,{x,fallback,...options});
}

function beep(f,d){try{audio??=new (window.AudioContext||window.webkitAudioContext)();let o=audio.createOscillator(),v=audio.createGain();o.type='triangle';o.frequency.setValueAtTime(f,audio.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(30,f/4),audio.currentTime+d);v.gain.setValueAtTime(.09,audio.currentTime);v.gain.exponentialRampToValueAtTime(.001,audio.currentTime+d);o.connect(v);v.connect(fallbackEffectsOutput(audio));o.start();o.stop(audio.currentTime+d)}catch(e){}}

const soundtrackUrls = {
  'main-theme':'./assets/audio/main-theme.wav?v=2.23.2.2',
  highlands:'./assets/audio/highlands.wav?v=2.23.2.2',
  ice:'./assets/audio/ice.wav?v=2.23.2.2',
  lunar:'./assets/audio/lunar.wav?v=2.23.2.2',
  urban:'./assets/audio/urban.wav?v=2.23.2.2',
  volcanic:'./assets/audio/volcanic.wav?v=2.23.2.2',
};
const mainTheme = 'main-theme';
const biomeThemes = {highlands:'highlands', frozen:'ice', lunar:'lunar', urban:'urban', volcanic:'volcanic'};
const soundtrackTrimDb = {ice: 4};
const musicFadeSeconds = .45;
const soundtrackRetryDelays = [350, 1200];
const musicVolumeKey = 'ironOrbitMusicVolume';
const musicControls = ['menu', 'pause'].map(prefix => ({
  slider: document.getElementById(prefix + 'MusicVolume'),
  percent: document.getElementById(prefix + 'MusicPercent'),
}));
let musicVolume = readMusicVolume();
let themeGain, themeSource, trackGain, themeLoading, mainThemeBuffer;
let combatMusicDucked = false, orbitalMusicDucked=false;
const currentMusicGain=()=>musicVolume/100*(combatMusicDucked ? .60 : 1)*(orbitalMusicDucked ? .76 : 1);
let requestedTheme = mainTheme, playingTheme;
let soundtrackRetry = null, soundtrackFailures = 0;

function readMusicVolume() {
  try {
    const saved = localStorage.getItem(musicVolumeKey);
    if (saved !== null && /^\d{1,3}$/.test(saved) && Number(saved) <= 100) return Number(saved);
  } catch {
    // The slider still works for this session if browser storage is unavailable.
  }
  return 30;
}

function setMusicVolume(volume) {
  musicVolume = volume;
  for (const {slider, percent} of musicControls) {
    slider.value = volume;
    percent.textContent = volume + '%';
  }
  if (themeGain) {
    themeGain.gain.cancelScheduledValues(audio.currentTime);
    themeGain.gain.value=currentMusicGain();
  }
}

function setCombatMusicDuck(ducked) {
  if (combatMusicDucked===ducked) return;
  combatMusicDucked=ducked;
  if(typeof soundEffects!=='undefined')soundEffects.speech(ducked);
  updateMusicDucking(ducked);
}

function setOrbitalAudioDuck(ducked){
  if(orbitalMusicDucked===ducked)return;
  orbitalMusicDucked=ducked;
  if(typeof soundEffects!=='undefined')soundEffects.orbital(ducked);
  updateMusicDucking(ducked);
}

function updateMusicDucking(ducked){
  if (themeGain) {
    const gain=themeGain.gain;
    const now=audio.currentTime;
    if(gain.cancelAndHoldAtTime)gain.cancelAndHoldAtTime(now);
    else gain.cancelScheduledValues(now);
    gain.setTargetAtTime(currentMusicGain(),now,ducked ? .055 : .14);
  }
}

function selectBattleSoundtrack(biome, fortress = false) {
  const name = (!fortress && biomeThemes[environmentDefinitions[biome]?.music??environmentDefinitions[biome]?.id]) || mainTheme;
  if (name !== requestedTheme) {
    requestedTheme = name;
    resetSoundtrackRetry();
  }
  initializeTheme();
}

async function decodeTheme(context, name) {
  if (name === mainTheme && mainThemeBuffer) return mainThemeBuffer;
  const response = await fetch(soundtrackUrls[name]);
  if (!response.ok) throw new Error('Could not load Iron Orbit soundtrack: ' + name);
  const buffer = await context.decodeAudioData(await response.arrayBuffer());
  if (name === mainTheme) mainThemeBuffer = buffer;
  return buffer;
}

function startTheme(context, name, buffer) {
  if (!themeGain) {
    themeGain = context.createGain();
    themeGain.gain.value = currentMusicGain();
    themeGain.connect(masterAudioOutput(context));
  }
  const now = context.currentTime;
  const gain = context.createGain();
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(gain);
  gain.connect(themeGain);
  const level = 10 ** ((soundtrackTrimDb[name] ?? 0) / 20);
  gain.gain.setValueAtTime(themeSource ? 0 : level, now);
  if (themeSource) {
    gain.gain.linearRampToValueAtTime(level, now + musicFadeSeconds);
    if (trackGain.gain.cancelAndHoldAtTime) trackGain.gain.cancelAndHoldAtTime(now);
    else trackGain.gain.setValueAtTime(trackGain.gain.value, now);
    trackGain.gain.linearRampToValueAtTime(0, now + musicFadeSeconds);
    themeSource.stop(now + musicFadeSeconds);
  }
  source.onended = () => {
    source.disconnect();
    gain.disconnect();
  };
  source.start(now);
  trackGain = gain;
  themeSource = source;
  playingTheme = name;
}

async function updateSoundtrack(context) {
  while (requestedTheme !== playingTheme) {
    const name = requestedTheme;
    try {
      const buffer = await decodeTheme(context, name);
      if (name === requestedTheme) startTheme(context, name, buffer);
    } catch (error) {
      if (name === requestedTheme) throw error;
    }
  }
}

function resumeAudio() {
  if (audio && audio.state !== 'running' && audio.state !== 'closed') {
    audio.resume().catch(() => {});
  }
}

function unlockAudio(event) {
  if (!event.isTrusted) return;
  initializeTheme();
}

function resetSoundtrackRetry() {
  if (soundtrackRetry !== null) window.clearTimeout(soundtrackRetry);
  soundtrackRetry = null;
  soundtrackFailures = 0;
}

function retrySoundtrack(error) {
  const delay = soundtrackRetryDelays[soundtrackFailures++];
  if (delay === undefined) {
    console.warn(error.message);
    return;
  }
  soundtrackRetry = window.setTimeout(() => {
    soundtrackRetry = null;
    initializeTheme();
  }, delay);
}

function initializeTheme() {
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    // Request permission synchronously while the browser still sees the gesture.
    resumeAudio();
    if (requestedTheme !== playingTheme && !themeLoading && soundtrackRetry === null) {
      themeLoading = updateSoundtrack(audio).then(resetSoundtrackRetry, retrySoundtrack)
        .finally(() => { themeLoading = null; });
    }
  } catch {
    // A later interaction can retry if audio is temporarily unavailable.
  }
}

setMusicVolume(musicVolume);
initializeTheme();
for (const {slider} of musicControls) {
  slider.addEventListener('input', () => {
    setMusicVolume(Number(slider.value));
    try {
      localStorage.setItem(musicVolumeKey, String(musicVolume));
    } catch {
      // Keep the in-memory volume if this browser disallows saving preferences.
    }
  });
}
for (const type of ['pointerdown', 'pointerup', 'touchend', 'keydown']) {
  document.addEventListener(type, unlockAudio, {passive: true});
}
function resumeForegroundAudio() {
  if (!document.hidden) initializeTheme();
}
document.addEventListener('visibilitychange', resumeForegroundAudio);
window.addEventListener('pageshow', resumeForegroundAudio);
window.addEventListener('online', () => {
  resetSoundtrackRetry();
  initializeTheme();
});

let weaponNoise;
function makeWeaponNoise() {
  const buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * .5), audio.sampleRate);
  const samples = buffer.getChannelData(0);
  let seed = 15485863;
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    samples[i] = seed / 2147483648 - 1;
  }
  return buffer;
}

// Original synthesized effects share the combat audio context and bypass music gain.
const specialWeaponCues={
  'command-boost':'battle.command_center_missile_booster_ignition',
  separate:'battle.projectile_separation',member:'battle.multiple_projectile_launches',
  'air-fire':'battle.aircraft_weapon_firing','air-impact':'battle.aircraft_weapon_impact',
  'air-crash':'aircraft.aircraft_crash','fortress-fire':'battle.fortress_weapon_firing',
  'fortress-impact':'fortress.building_collapse','fortress-block':'battle.fortress_armour_block',
  'fortress-victory':'battle.fortress_destruction','end-blast':'battle.end_of_battle_explosions'
};

function playWeaponSound(profile,event,x){
  if(typeof soundEffects==='undefined'){synthesizeWeaponSound(profile,event);return;}
  const id=specialWeaponCues[event]??weaponSoundCue(profile,event);
  const firing=event==='fire';
  const heavy=['Titan Breaker','Earthshaker','Twin Siege Cannons','Apocalypse Cannon',
    'Bunker Buster','Seismic Bomb'].includes(profile?.name);
  effectWithFallback(id,x,()=>synthesizeWeaponSound(profile,
    event.includes('impact')||event.includes('crash')||event.includes('blast')?'impact':event),
    {cooldown:firing?0:event==='member'?155:85,gain:heavy?1.2:1,priority:heavy?6:undefined});
}

function synthesizeWeaponSound(profile, event) {
  if (!profile || !audio || audio.state !== 'running') return;
  const {style, tone} = profile;
  const boost = event === 'command-boost';
  const impact = event === 'impact';
  const separate = event === 'separate';
  const energy = style === 'energy';
  const heavy = style === 'siege' || style === 'blast';
  const start = audio.currentTime;
  const length = boost ? .36 : separate ? .09 : heavy ? (impact ? .46 : .28) : impact ? .24 : .15;
  const base = boost ? 118 : (energy ? 420 : heavy ? 68 : style === 'rocket' ? 155 : 107) * (1 + tone * .027);
  const envelope = audio.createGain();
  envelope.gain.setValueAtTime(.0001, start);
  envelope.gain.exponentialRampToValueAtTime(boost ? .088 : separate ? .034 : .068, start + .008);
  envelope.gain.exponentialRampToValueAtTime(.0001, start + length);
  envelope.connect(fallbackEffectsOutput(audio));
  let voices = energy ? 2 : 3;
  const disconnectVoice = () => { if (--voices === 0) envelope.disconnect(); };
  if (!energy) {
    const noise = audio.createBufferSource();
    noise.buffer = weaponNoise ??= makeWeaponNoise();
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(boost ? 3200 : heavy ? 760 : style === 'rocket' ? 1850 : 1260, start);
    filter.frequency.exponentialRampToValueAtTime(boost ? 160 : heavy ? 85 : 290, start + length);
    noise.connect(filter);
    filter.connect(envelope);
    noise.start(start);
    noise.stop(start + length);
    noise.onended = () => {
      noise.disconnect();
      filter.disconnect();
      disconnectVoice();
    };
  }
  for (const harmonic of [1, energy ? 2.53 : 1.47]) {
    const oscillator = audio.createOscillator();
    oscillator.type = energy ? 'sine' : harmonic === 1 ? 'triangle' : 'square';
    oscillator.frequency.setValueAtTime(base * harmonic * (impact ? .72 : separate ? 2.3 : 1), start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(26, base * harmonic * (energy ? 1.3 : .39)), start + length);
    oscillator.connect(envelope);
    oscillator.start(start);
    oscillator.stop(start + length);
    oscillator.onended = () => {
      oscillator.disconnect();
      disconnectVoice();
    };
  }
}

// Three onboard-computer tones sharing the effects output.
let windAudioResume;
function playWindWarning() {
  if (!audio) return false;
  if (audio.state !== 'running') {
    if (audio.state === 'closed') return true;
    if (windAudioResume !== audio) {
      const context = audio;
      windAudioResume = context;
      context.resume().catch(() => {});
    }
    return false;
  }
  windAudioResume = null;
  if (audio.currentTime < tacticalSoundUntil) return false;
  playTacticalCue('atmospheric');
  return true;
}

let tacticalSoundUntil = 0;
const tacticalCuePitches = {
  atmospheric:[740,980,560], warning:[980,580,980], info:[440,660,880],
  enemy:[620,490], orbital:[440,580,760,1050]
};

const tacticalCues={atmospheric:'atmospheric_wind_warning',warning:'general_warning',
  info:'information',enemy:'enemy_notification',orbital:'orbital_notification'};
function playTacticalCue(kind) {
  if(!audio||audio.state!=='running'||audio.currentTime<tacticalSoundUntil)return;
  tacticalSoundUntil=audio.currentTime+(kind==='atmospheric' ? .70 : .34);
  effectWithFallback('tactical.'+(tacticalCues[kind]??tacticalCues.info),undefined,()=>synthesizeTacticalCue(kind));
}
function synthesizeTacticalCue(kind) {
  if (!audio || audio.state !== 'running') return;
  const pitches = tacticalCuePitches[kind]??tacticalCuePitches.info;
  for (const [i, pitch] of pitches.entries()) {
    const start = audio.currentTime + i * .085;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(pitch, start);
    oscillator.frequency.exponentialRampToValueAtTime(pitch * .86, start + .10);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(.047, start + .012);
    gain.gain.exponentialRampToValueAtTime(.0001, start + .12);
    oscillator.connect(gain);
    gain.connect(fallbackEffectsOutput(audio));
    oscillator.start(start);
    oscillator.stop(start + .12);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }
}

const shieldCuePitches={activate:[330,495,740],impact:[510,245],offline:[360,240,115]};
function playEnergyShieldCue(event,x) {
  const key=event==='activate'?'activation':event;
  effectWithFallback('shields.'+key,x,()=>synthesizeEnergyShieldCue(event),{cooldown:event==='impact'?75:0});
}
function synthesizeEnergyShieldCue(event) {
  const pitches=shieldCuePitches[event];
  if(!audio||audio.state!=='running')return;
  for(const [i,pitch] of pitches.entries()){
    const at=audio.currentTime+i*.066,osc=audio.createOscillator(),level=audio.createGain();
    osc.type=event==='impact'?'triangle':'sine';
    osc.frequency.setValueAtTime(pitch,at);
    osc.frequency.exponentialRampToValueAtTime(pitch*(event==='activate'?1.42:.54),at+.12);
    level.gain.setValueAtTime(.0001,at);
    level.gain.exponentialRampToValueAtTime(.034,at+.014);
    level.gain.exponentialRampToValueAtTime(.0001,at+.14);
    osc.connect(level);
    level.connect(fallbackEffectsOutput(audio));
    osc.start(at);
    osc.stop(at+.14);
    osc.onended=()=>{osc.disconnect();level.disconnect();};
  }
}

function playOrbitalSound(beam,x) {
  if(beam===false)setOrbitalAudioDuck(true);
  const cue=beam==='impact'?'impact_explosion':beam?'beam_activation':'authorization_confirmation';
  effectWithFallback('orbital.'+cue,x,()=>synthesizeOrbitalSound(beam));
}
function synthesizeOrbitalSound(beam) {
  if (!audio || audio.state !== 'running') return;
  const now = audio.currentTime;
  for (const [i, frequency] of (beam === 'impact' ? [42,70,105] : beam ? [68, 137, 336] : [440, 660]).entries()) {
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    const start = now + i * .045;
    const end = start + (beam ? .48 : .11);
    oscillator.type = beam && i < 2 ? 'triangle' : 'sine';
    oscillator.frequency.setValueAtTime(frequency, start);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * (beam ? .43 : 1.2), end);
    gain.gain.setValueAtTime(.0001, start);
    gain.gain.exponentialRampToValueAtTime(beam ? .052 : .032, start + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, end);
    oscillator.connect(gain);
    gain.connect(fallbackEffectsOutput(audio));
    oscillator.start(start);
    oscillator.stop(end);
    oscillator.onended = () => { oscillator.disconnect(); gain.disconnect(); };
  }
}


// Reserve effects share the existing combat noise buffer and audio output.
function playReservePodCue(cue,flightTime=1,x){
  effectWithFallback('pod.'+(cue==='doors'?'doors_opening':cue),x,()=>synthesizeReservePodCue(cue,flightTime));
}
function synthesizeReservePodCue(cue, flightTime = 1) {
  if (!audio || audio.state !== 'running') return;
  const settings = cue === 'thrusters' ? [flightTime,.055,770,170,105,57] :
    cue === 'touchdown' ? [.38,.085,920,95,92,35] : [.54,.041,2400,460,315,126];
  const [length,level,startFilter,endFilter,startPitch,endPitch] = settings;
  const start = audio.currentTime, end = start+length;
  const noise = audio.createBufferSource();
  const filter = audio.createBiquadFilter();
  const motor = audio.createOscillator();
  const mix = audio.createGain();
  noise.buffer = weaponNoise ??= makeWeaponNoise();
  noise.loop = length > .49;
  filter.type = cue === 'doors' ? 'bandpass' : 'lowpass';
  filter.frequency.setValueAtTime(startFilter,start);
  filter.frequency.exponentialRampToValueAtTime(endFilter,end);
  motor.type = cue === 'doors' ? 'triangle' : 'sine';
  motor.frequency.setValueAtTime(startPitch,start);
  motor.frequency.exponentialRampToValueAtTime(endPitch,end);
  mix.gain.setValueAtTime(.0001,start);
  mix.gain.exponentialRampToValueAtTime(level,start+(cue==='thrusters'?.12:.012));
  if (cue==='doors') {
    mix.gain.exponentialRampToValueAtTime(.004,start+.075);
    mix.gain.exponentialRampToValueAtTime(.030,start+.16);
    mix.gain.exponentialRampToValueAtTime(.019,end-.07);
  }
  mix.gain.exponentialRampToValueAtTime(.0001,end);
  noise.connect(filter);
  filter.connect(mix);
  motor.connect(mix);
  mix.connect(fallbackEffectsOutput(audio));
  noise.start(start);
  motor.start(start);
  noise.stop(end);
  motor.stop(end);
  noise.onended = () => { noise.disconnect(); filter.disconnect(); };
  motor.onended = () => { motor.disconnect(); mix.disconnect(); };
}
