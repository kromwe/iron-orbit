"""Build the release voice atlas with the approved Kristin audition settings."""
import array
import hashlib
import json
from pathlib import Path
import subprocess
import tempfile
import wave

from piper import PiperVoice

MODEL = Path("en_US-kristin-medium.onnx")
MODEL_SHA = "5849957f929cbf720c258f8458692d6103fff2f0e3d3b19c8259474bb06a18d4"
PROCESS = ("highpass=f=90,equalizer=f=2400:t=q:w=2:g=1.5,tremolo=f=28:d=0.06,"
           "aecho=0.95:0.95:19|37:0.07|0.035,acompressor=threshold=0.125:ratio=2:"
           "attack=15:release=100,alimiter=limit=0.89")

if hashlib.sha256(MODEL.read_bytes()).hexdigest() != MODEL_SHA:
    raise SystemExit("Kristin model hash differs from the pinned source")

voice = PiperVoice.load(str(MODEL))
output = Path("assets/audio/kristin")
output.mkdir(parents=True, exist_ok=True)
phrases = json.loads(subprocess.check_output(["node", "-e", """
const fs=require('node:fs'),vm=require('node:vm');
const list=vm.runInNewContext(fs.readFileSync('js/voice-clips.js','utf8')+
  '\\ncombatVoicePhrases().map(text=>[combatVoiceKey(text),text]);');
console.log(JSON.stringify(list));
"""]))
manifest = {"model": MODEL.stem, "modelSha256": MODEL_SHA, "piper": "1.3.0",
            "sampleRate": 22050, "clips": {}}

with tempfile.TemporaryDirectory() as directory, wave.open(str(output / "announcements.wav"), "wb") as atlas:
    raw, processed = Path(directory) / "raw.wav", Path(directory) / "processed.wav"
    atlas.setparams((1, 2, 22050, 0, "NONE", "not compressed"))
    cursor = 0
    for key, phrase in phrases:
        with wave.open(str(raw), "wb") as target:
            voice.synthesize_wav(phrase, target)
        subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(raw),
                        "-af", PROCESS, "-c:a", "pcm_s16le", str(processed)], check=True)
        with wave.open(str(processed), "rb") as audio:
            if (audio.getnchannels(), audio.getsampwidth(), audio.getframerate()) != (1, 2, 22050):
                raise ValueError(f"Unexpected WAV encoding for {key}")
            samples = array.array("h")
            samples.frombytes(audio.readframes(audio.getnframes()))
        audible = [i for i, sample in enumerate(samples) if abs(sample) > 110]
        if not audible or max(abs(sample) for sample in samples) >= 32767:
            raise ValueError(f"Silent or clipped phrase: {key}")
        # Trim only leading/trailing quiet padding. Keep the processed echo tail.
        start = max(0, audible[0] - 220)
        end = min(len(samples), audible[-1] + 1100)
        payload = samples[start:end]
        for i in range(min(64, len(payload) // 2)):
            payload[i] = int(payload[i] * i / 64)
            payload[-1-i] = int(payload[-1-i] * i / 64)
        atlas.writeframesraw(payload.tobytes())
        manifest["clips"][key] = [cursor, len(payload)]
        cursor += len(payload)

recording = output / "announcements.wav"
manifest["sha256"] = hashlib.sha256(recording.read_bytes()).hexdigest()
manifest["bytes"] = recording.stat().st_size
(output / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n")
(output / "model-config.json").write_bytes(Path(str(MODEL) + ".json").read_bytes())
print(f"Generated {len(manifest['clips'])} clips, {cursor / 22050:.1f} seconds, {manifest['bytes']} bytes.")
