'use strict';

let audio;

function beep(f,d){try{audio??=new (window.AudioContext||window.webkitAudioContext)();let o=audio.createOscillator(),v=audio.createGain();o.type='triangle';o.frequency.setValueAtTime(f,audio.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(30,f/4),audio.currentTime+d);v.gain.setValueAtTime(.09,audio.currentTime);v.gain.exponentialRampToValueAtTime(.001,audio.currentTime+d);o.connect(v);v.connect(audio.destination);o.start();o.stop(audio.currentTime+d)}catch(e){}}

const themeUrl = './assets/audio/Iron_theme.wav?v=2.9.6.1';
const musicVolumeKey = 'ironOrbitMusicVolume';
const musicControls = ['menu', 'pause'].map(prefix => ({
  slider: document.getElementById(prefix + 'MusicVolume'),
  percent: document.getElementById(prefix + 'MusicPercent'),
}));
let musicVolume = readMusicVolume();
let themeGain, themeSource, themeLoading;

function readMusicVolume() {
  try {
    const saved = localStorage.getItem(musicVolumeKey);
    if (saved !== null && /^\d{1,3}$/.test(saved) && Number(saved) <= 100) return Number(saved);
  } catch {
    // The slider still works for this session if browser storage is unavailable.
  }
  return 20;
}

function setMusicVolume(volume) {
  musicVolume = volume;
  for (const {slider, percent} of musicControls) {
    slider.value = volume;
    percent.value = volume + '%';
  }
  if (themeGain) themeGain.gain.value = volume / 100;
}

async function loadTheme(context) {
  const response = await fetch(themeUrl);
  if (!response.ok) throw new Error('Could not load Iron Orbit theme');
  const buffer = await context.decodeAudioData(await response.arrayBuffer());
  const gain = context.createGain();
  gain.gain.value = musicVolume / 100;
  gain.connect(context.destination);
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  source.connect(gain);
  source.start();
  themeGain = gain;
  themeSource = source;
}

function resumeAudio() {
  if (audio && audio.state !== 'running' && audio.state !== 'closed') {
    audio.resume().catch(() => {});
  }
}

function unlockAudio(event) {
  if (!event.isTrusted) return;
  try {
    audio ??= new (window.AudioContext || window.webkitAudioContext)();
    // Request permission synchronously while the browser still sees the gesture.
    resumeAudio();
    if (!themeSource && !themeLoading) {
      themeLoading = loadTheme(audio).catch(error => console.warn(error.message))
        .finally(() => { themeLoading = null; });
    }
  } catch {
    // A later interaction can retry if audio is temporarily unavailable.
  }
}

setMusicVolume(musicVolume);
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
  if (!document.hidden && (themeSource || themeLoading)) resumeAudio();
}
document.addEventListener('visibilitychange', resumeForegroundAudio);
window.addEventListener('pageshow', resumeForegroundAudio);
