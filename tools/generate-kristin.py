"""Audit, extend and pack the approved Kristin recordings."""
import argparse
import array
from collections import defaultdict
import hashlib
import io
from importlib.metadata import version
import json
from pathlib import Path
import shutil
import subprocess
import tempfile
import wave

ROOT = Path(__file__).resolve().parent.parent
RUNTIME = ROOT / "assets/audio/kristin"
MASTERS = ROOT / "voice-masters/kristin"
APPROVED = "4ad09de5e10bc365c6bdeb0cb4198c93fd8e8320"
RATE = 22050
BANK_LIMIT = 440000  # At most 1.76 MB of decoded mono float samples per bank.
MODEL = "en_US-kristin-medium"
MODEL_SHA = "5849957f929cbf720c258f8458692d6103fff2f0e3d3b19c8259474bb06a18d4"
PIPER = "1.3.0"
PROCESS = ("highpass=f=90,equalizer=f=2400:t=q:w=2:g=1.5,tremolo=f=28:d=0.06,"
           "aecho=0.95:0.95:19|37:0.07|0.035,acompressor=threshold=0.125:ratio=2:"
           "attack=15:release=100,alimiter=limit=0.89")
VOICE = hashlib.sha256((MODEL_SHA + PIPER + PROCESS).encode()).hexdigest()


def command(args, **kwargs):
    return subprocess.run(args, cwd=ROOT, check=True, **kwargs)


def git_source(name):
    try:
        return command(["git", "show", f"{APPROVED}:assets/audio/kristin/{name}"],
                       stdout=subprocess.PIPE, stderr=subprocess.PIPE).stdout
    except subprocess.CalledProcessError as failure:
        raise SystemExit(f"Fetch the approved lossless source with git fetch --depth=1 origin {APPROVED}") from failure


def digest(data):
    return hashlib.sha256(data).hexdigest()


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, indent=2, ensure_ascii=False) + "\n")


def wav_pcm(data):
    with wave.open(io.BytesIO(data), "rb") as source:
        if (source.getnchannels(), source.getsampwidth(), source.getframerate()) != (1, 2, RATE):
            raise ValueError("Unexpected Kristin source format")
        return source.readframes(source.getnframes())


def decode(path):
    if shutil.which("flac"):
        return command(["flac", "--silent", "--decode", "--stdout", "--force-raw-format",
                        "--endian=little", "--sign=signed", str(path)], stdout=subprocess.PIPE).stdout
    return command(["ffmpeg", "-v", "error", "-i", str(path), "-f", "s16le", "-c:a", "pcm_s16le", "-"],
                   stdout=subprocess.PIPE).stdout


def encode(path, pcm, codec="flac", settings=("-compression_level", "8")):
    command(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ac", "1", "-ar", str(RATE), "-i", "-",
             "-map_metadata", "-1", "-fflags", "+bitexact", "-flags:a", "+bitexact",
             "-c:a", codec, *settings, str(path)], input=pcm)


def existing_sources(args, audio=True):
    original = json.loads(args.approved_manifest.read_bytes() if args.approved_manifest else git_source("manifest.json"))
    if not audio:
        return original, {}
    wav = args.approved_atlas.read_bytes() if args.approved_atlas else git_source("announcements.wav")
    if digest(wav) != original["sha256"]:
        raise ValueError("Approved atlas hash differs from its pinned manifest")
    pcm = wav_pcm(wav)
    return original, {key: pcm[2*start:2*(start+length)] for key, (start, length) in original["clips"].items()}


def plan(original, inventory):
    records = inventory["recordings"]
    unregistered = original["clips"].keys() - records.keys()
    if unregistered:
        raise ValueError(f"Approved source recordings missing registry entries: {sorted(unregistered)}")
    stored = json.loads((MASTERS / "generated.json").read_text()) if (MASTERS / "generated.json").exists() else {}
    for key, asset in stored.items():
        if key not in records or asset["spoken"] != records[key]["spoken"] or asset["voice"] != VOICE:
            raise ValueError(f"Published source {key} changed. Add a new stable key instead.")
        if not (MASTERS / asset["file"]).is_file():
            raise ValueError(f"Missing lossless source {asset['file']}")
    missing = [key for key in records if key not in original["clips"] and key not in original.get("fragments", {})
               and key not in stored]
    return stored, missing


def synthesize(voice, phrase, temp):
    raw, processed = temp / "raw.wav", temp / "processed.wav"
    with wave.open(str(raw), "wb") as target:
        voice.synthesize_wav(phrase, target)
    command(["ffmpeg", "-v", "error", "-y", "-i", str(raw), "-af", PROCESS, "-c:a", "pcm_s16le", str(processed)])
    samples = array.array("h")
    samples.frombytes(wav_pcm(processed.read_bytes()))
    audible = [i for i, sample in enumerate(samples) if abs(sample) > 110]
    if not audible or max(abs(sample) for sample in samples) >= 32767:
        raise ValueError(f"Silent or clipped phrase: {phrase}")
    payload = samples[max(0, audible[0] - 220):min(len(samples), audible[-1] + 1100)]
    for i in range(min(64, len(payload) // 2)):
        payload[i] = int(payload[i] * i / 64)
        payload[-1-i] = int(payload[-1-i] * i / 64)
    return payload.tobytes()


def generate(records, stored, missing):
    if not missing:
        return
    from piper import PiperVoice
    model = ROOT / (MODEL + ".onnx")
    if digest(model.read_bytes()) != MODEL_SHA:
        raise ValueError("Kristin model hash differs from the pinned source")
    if version("piper-tts") != PIPER:
        raise ValueError("Use the pinned Piper version " + PIPER)
    downloaded = json.loads(model.with_suffix(".onnx.json").read_text())
    if downloaded != json.loads((RUNTIME / "model-config.json").read_text()):
        raise ValueError("Kristin model configuration differs from the approved settings")
    voice = PiperVoice.load(str(model))
    MASTERS.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for key in missing:
            phrase = records[key]["spoken"]
            pcm = synthesize(voice, phrase, Path(tmp))
            # Source filenames follow stable IDs and never enter the runtime assets directory.
            name = digest(key.encode())[:20] + ".flac"
            encode(MASTERS / name, pcm)
            if decode(MASTERS / name) != pcm:
                raise ValueError(f"Lossless source round trip failed: {key}")
            stored[key] = {"file": name, "spoken": phrase, "voice": VOICE, "pcmSha256": digest(pcm)}
    write_json(MASTERS / "generated.json", stored)


def previous_runtime():
    previous = json.loads((RUNTIME / "manifest.json").read_text())
    return previous if previous.get("schema") == 2 else {}


def bank_layout(records, clips, previous):
    banks, clip_ranges = defaultdict(list), {}
    for key, data in clips.items():
        count = len(data) // 2
        if not 0 < count <= BANK_LIMIT:
            raise ValueError(f"Invalid Kristin duration: {key}")
        saved = previous.get("clips", {}).get(key)
        category = records[key]["category"]
        if saved and saved[2].startswith(category + "-"):
            banks[saved[2]].append(key)
        else:
            bank_number = 1
            while True:
                bank = f"{category}-{bank_number:02}"
                if count + sum(len(clips[old]) // 2 for old in banks[bank]) <= BANK_LIMIT:
                    banks[bank].append(key)
                    break
                bank_number += 1
    # Published ranges are retained when appending. Reordering catalog sources
    # does not change otherwise identical banks or invalidate cached bytes.
    old_ranges = previous.get("clips", {})
    for bank, members in banks.items():
        members.sort(key=lambda key: old_ranges.get(key, [BANK_LIMIT])[0])
        position = 0
        for key in members:
            length = len(clips[key]) // 2
            clip_ranges[key] = [position, length, bank]
            position += length
        if position > BANK_LIMIT:
            raise ValueError(f"Bank exceeds its decoded size budget: {bank}")
    return banks, clip_ranges


def build(original, inventory, clips, stored, validate_only=False):
    for key, entry in stored.items():
        pcm = decode(MASTERS / entry["file"])
        if digest(pcm) != entry["pcmSha256"]:
            raise ValueError(f"Independent source PCM changed: {key}")
        clips[key] = pcm
    records = inventory["recordings"]
    previous = previous_runtime()
    banks, ranges = bank_layout(records, clips, previous)
    assets = {}
    for bank, members in sorted(banks.items()):
        file = bank + ".flac"
        target = RUNTIME / file
        pcm = b"".join(clips[key] for key in members)
        metadata = previous.get("banks", {}).get(bank, {})
        reusable = (target.is_file() and metadata.get("pcmSha256") == digest(pcm)
                    and metadata.get("sha256") == digest(target.read_bytes()))
        if not reusable and not validate_only:
            encode(target, pcm)
        if decode(target) != pcm:
            raise ValueError(f"Runtime encoding differs from source PCM: {bank}")
        assets[bank] = {"file": file, "frames": len(pcm) // 2, "bytes": target.stat().st_size,
                        "sha256": digest(target.read_bytes()), "pcmSha256": digest(pcm)}
    manifest = {"schema": 2, "codec": "flac", "sampleRate": RATE, "banks": assets, "clips": ranges,
                "fragments": {}, "destinations": inventory["destinations"], "factions": inventory["factions"],
                "missionBriefings": inventory["missionBriefings"]}
    for key, (start, length) in original.get("fragments", {}).items():
        owner = next(source for source, (offset, count) in original["clips"].items()
                     if offset <= start and start + length <= offset + count)
        offset, _, bank = ranges[owner]
        manifest["fragments"][key] = [offset + start - original["clips"][owner][0], length, bank]
        clips[key] = clips[owner][2*(start-original["clips"][owner][0]):2*(start-original["clips"][owner][0]+length)]
    registry = {"voice": {"model": MODEL, "modelSha256": MODEL_SHA, "piper": PIPER, "processing": PROCESS,
                          "generation": VOICE, "approvedSource": APPROVED},
                "recordings": {}}
    for key, record in records.items():
        _, length, bank = ranges.get(key) or manifest["fragments"][key]
        registry["recordings"][key] = {**record, "bank": bank, "frames": length, "seconds": round(length/RATE, 6),
                                       "pcmSha256": digest(clips[key]), "source": stored.get(key, {}).get("file", APPROVED)}
    if validate_only:
        if manifest != previous or registry != json.loads((MASTERS / "registry.json").read_text()):
            raise ValueError("Published Kristin indexes differ from the audited data")
    else:
        for asset in RUNTIME.glob("*.flac"):
            if asset.stem not in banks:
                asset.unlink()
        write_json(RUNTIME / "manifest.json", manifest)
        write_json(MASTERS / "registry.json", registry)
    print(f"Verified {len(original['clips'])} unchanged approved clips and {len(stored)} new source clips; "
          f"{len(banks)} banks, {sum(asset['bytes'] for asset in assets.values()):,} compressed bytes.")


def compare_codecs(clips):
    wanted = ["computer online", "critical armor twenty five percent", "wind calm", "moon selene seven"]
    pcm = b"".join(clips[key] for key in wanted if key in clips)
    with tempfile.TemporaryDirectory() as tmp:
        path = Path(tmp)
        wav = path / "reference.wav"
        with wave.open(str(wav), "wb") as target:
            target.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
            target.writeframes(pcm)
        options = [("lossless.flac", "flac", ("-compression_level", "8")), ("lossy.ogg", "libopus", ("-b:a", "32k")),
                   ("lossy.m4a", "aac", ("-b:a", "48k"))]
        print("Reference WAV:", wav.stat().st_size)
        for name, codec, settings in options:
            file = path / name
            encode(file, pcm, codec, settings)
            roundtrip = command(["ffmpeg", "-v", "error", "-i", str(file), "-ar", str(RATE), "-f", "s16le", "-"],
                                stdout=subprocess.PIPE).stdout
            print(name, file.stat().st_size, "bytes;", len(roundtrip)//2, "samples; PCM identical:", pcm == roundtrip)
    return pcm


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["audit", "generate", "build", "validate", "codecs"])
    parser.add_argument("--approved-manifest", type=Path)
    parser.add_argument("--approved-atlas", type=Path)
    args = parser.parse_args()
    original, clips = existing_sources(args, audio=args.action in {"build", "validate", "codecs"})
    inventory = json.loads(command(["node", "tools/kristin-catalog.cjs"], stdout=subprocess.PIPE).stdout)
    stored, missing = plan(original, inventory)
    if args.action == "audit":
        print(f"{len(original['clips'])} original clips, {len(stored)} new source clips, {len(missing)} missing; "
              f"{len(inventory['destinations'])} destinations and {len(inventory['factions'])} active factions.")
        for key in missing:
            print(key, "-", inventory["recordings"][key]["spoken"])
    elif args.action == "generate":
        generate(inventory["recordings"], stored, missing)
        print(f"Generated {len(missing)} missing clips. Existing source PCM was not rewritten.")
    elif args.action == "codecs":
        compare_codecs(clips)
    else:
        if missing:
            raise SystemExit(f"{len(missing)} recordings missing. Run audit and generate before packing banks.")
        build(original, inventory, clips, stored, validate_only=args.action == "validate")


if __name__ == "__main__":
    main()
