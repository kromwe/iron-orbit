# Kristin voice provenance

The approved source is **en_US-kristin-medium**, American English, one speaker, 22,050 Hz. The model SHA-256 is `5849957f929cbf720c258f8458692d6103fff2f0e3d3b19c8259474bb06a18d4`. The generator verifies it before inference and retains the original model configuration and model card beside the voice index. The project distributes the resulting recordings and their index, with no Piper engine or ONNX model in the game.

Bryce Beattie documents training Kristin from scratch on about 11.5 hours of LibriVox recordings and lists the model as public domain. Piper lists Kristin among voices with public-domain training data and explains the limits of that finding. LibriVox describes its US public-domain policy and cautions that other jurisdictions may differ. The identity of the narrator, explicit consent for AI voice replication, and international personality rights remain unresolved. Final commercial release is conditional on resolving those questions.

- [Original Kristin model card](https://huggingface.co/rhasspy/piper-voices/blob/main/en/en_US/kristin/medium/MODEL_CARD)
- [Bryce Beattie's training and licensing statement](https://brycebeattie.com/files/tts/)
- [LibriVox public domain guidance](https://librivox.org/pages/public-domain/)
- [Piper commercial use reference](https://github.com/OHF-Voice/piper1-gpl/blob/main/docs/COMMERCIAL_USE.md)

The generation job extends the approved audition workflow at `9e8ae28da8870ea20a7a33749c32d557f9e4a992`. It uses Piper 1.3.0, native configuration, and this exact FFmpeg filter chain.

```text
highpass=f=90,equalizer=f=2400:t=q:w=2:g=1.5,tremolo=f=28:d=0.06,aecho=0.95:0.95:19|37:0.07|0.035,acompressor=threshold=0.125:ratio=2:attack=15:release=100,alimiter=limit=0.89
```

## Lossless masters and runtime banks

BUILD 0151's 51,128,888-byte approved WAV remains in the immutable source commit `4ad09de5e10bc365c6bdeb0cb4198c93fd8e8320`. Newly generated lossless masters and their canonical registry are under `voice-masters/kristin/`, outside the game bundle and service worker. The registry records the normalized recording ID, written text, spoken text, destination pronunciation, source references, voice fingerprint, PCM digest, duration and runtime bank. The distributed game includes only the 22,050 Hz mono FLAC banks and compact playback index. Every bank is decoded and checked against the source PCM during production.

There are separate bank groups for core alerts, number grammar, environmental conditions, logistics, faction names, destinations, reusable briefings and strategic callouts. Banks cap at 440,000 samples each. The runtime shares concurrent requests, limits decode work to three banks at a time and retains at most eight banks or 8 MiB of decoded bank buffers. The assembled active speech has its own lifetime, so bank eviction and pause/resume leave it intact. A selected mission warms its own briefing, designation and core deployment bank. On a cold visit the full audio library is never required. The service worker includes the banks when the player prepares all offline assets. Stable bank files and hashes allow unchanged verified content to be reused across updates.

## Mission objectives in BUILD 0164

Ordinary Campaign operations append one reusable order to the existing narrative briefing when available. The nine specialized lines are registered through `campaignObjectiveProfiles` and use the same bank pipeline as other briefings. Standard Assault uses its existing recording. The visual briefing and objective HUD remain readable if a clip is unavailable. Voice production checks the approved source PCM and preserves existing recordings when generating missing phrases. See [mission objectives](campaign-mission-objectives.md#kristin).

## BUILD 0165 requirement announcements

The production inventory resolves the authored mission profiles and records the six distinct requirement sentences and two critical alerts. The briefing and deployment use the same recordings, and saved alert states suppress replay. Keep the existing objective orders and recording identifiers when extending mission configuration.

Use unit, combat chassis or a role such as friendly unit in new spoken lines. Preserve existing recording IDs and archived masters. When replacing a phrase, register the approved wording as a new clip and update its playback call site.

## Add a destination, faction or briefing

1. Follow [campaign content authoring](galactic-interface.md) to add or update a sector. A destination ID comes from `sector/system/site`; keep it stable. The production catalog scans every candidate site and uses `Planet ...` or `Moon ...` from its kind. Terminal Roman numerals and numbered designations expand to words. Add an exact-ID override to `tools/kristin-pronunciation.json` if needed. Changing pronunciation does not change the displayed name. An unrecorded new destination is omitted in deployment speech.
2. Register a faction in the existing force catalog. Tooling discovers active factions and records a terminal name plus a coordinating `name and` form. Existing approved full pair recordings are still available. New combinations use those two name recordings per faction.
3. Reuse a `sectorVoiceBriefings` category appropriate to the objective. To opt into nonrepeating seeded variants, set `briefPurpose` using `missionBriefingCatalog`. Add `compatibleBriefings` only where the briefings are also accurate for that site. Keep authored narrative missions bound to their approved bespoke recordings. Displayed and spoken briefing text are the same. A saved briefing continues to use its saved text.
4. When a new audio line is necessary, use a new stable phrase or category. Production reports missing entries and deduplicates matching spoken text with the same voice settings.

Run from the repository root with Node.js 24, Python 3, FFmpeg and the approved voice model for the generation step.

```sh
git fetch --depth=1 origin 4ad09de5e10bc365c6bdeb0cb4198c93fd8e8320
python3 tools/generate-kristin.py audit
python3 -m pip install piper-tts==1.3.0
python3 -m piper.download_voices en_US-kristin-medium
python3 tools/generate-kristin.py generate
python3 tools/generate-kristin.py build
python3 tools/generate-kristin.py validate
node tools/dev.cjs hashes --write
node tools/dev.cjs campaign-content
node tools/dev.cjs integrity
```

Use `audit` for a dry run. The Toolkit registers the bank filenames from the runtime index and refreshes the checked-file digests. The branch-only Kristin production workflow can run the same audio steps. Keep inference tooling, downloads and masters outside runtime asset paths. For a codec comparison run `python3 tools/generate-kristin.py codecs`; it reports encoded size, decoded sample count and PCM equivalence against the same approved excerpts.

## Campaign briefing programs

Every briefing resolves its spoken instructions from the saved operation kind. Standard assaults retain the approved site narrative and fortress briefings retain the approved command-center objective with the protection warning. Other operation types combine existing order and threshold recordings with available location designations. The written briefing names the destination and opposing forces and uses the sector context. It remains the source of information when audio cannot play.

Use the same objective rules for briefing and battlefield outcomes. The Campaign content validator checks the voice manifest's mission programs, recorded lines, legacy snapshots and configured counts across all 115 missions and 128 seeds. Add reusable order or threshold recordings through the pinned production pipeline when introducing a requirement that the existing banks cannot cover.
