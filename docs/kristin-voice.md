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

## Campaign briefing programs

The saved operation determines what Kristin says. Standard assaults retain the approved site narrative. Modular fortress assaults select one reusable recording for the installation's actual role. Original fortress checkpoints use a command-center narrative followed by the established protection warning. Specialized operations use the applicable order and any configured survivor, interception or defense requirement, preceded by an exact recorded location designation when available. The written briefing provides the sector conflict and participating factions. The complete written instructions remain available when audio is muted or unavailable.

The voice index documents the programs under `missionBriefings`. The campaign content validator checks the index, recorded lines, legacy snapshots and configured counts across all 115 missions and 128 seeds. Successful voice playback unlocks deployment at the end of the sequence. The battlefield uses the same objective rules and keeps its live critical alerts. Strategic deployments skip a repeat of the already briefed order.

Use unit, combat chassis or a role such as friendly unit in new spoken lines. Preserve existing recording IDs and archived masters. When replacing a phrase, register the approved wording as a new clip and update its playback call site.

## Add a destination, faction or briefing

1. Follow [campaign content authoring](galactic-interface.md) to add or update a sector. A destination ID comes from `sector/system/site`; keep it stable. The production catalog scans every candidate site and uses `Planet ...` or `Moon ...` from its kind. Terminal Roman numerals and numbered designations expand to words. Add an exact-ID override to `tools/kristin-pronunciation.json` if needed. Changing pronunciation does not change the displayed name. When a designation is missing, the written briefing still shows the exact destination name.
2. Register a faction in the existing force catalog. Tooling discovers active factions and records a terminal name plus a coordinating `name and` form. Existing approved full pair recordings are still available. New combinations use those two name recordings per faction.
3. Reuse a `sectorVoiceBriefings` category appropriate to the objective. To opt into nonrepeating seeded variants, set `briefPurpose` using `missionBriefingCatalog`. Add `compatibleBriefings` only where the briefings are also accurate for that site. Keep bespoke recordings with compatible standard or fortress operations. Specialized operations ignore saved site instructions and resolve the actual order from the stored objective.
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

## Campaign progression recordings

BUILD 0173 adds Iron Orbit designation fragments and shared lines for the tutorial, workshop, acquisitions, closed opportunities and terminal Campaign reports. The existing approved workflow validates new banks against lossless masters. The tutorial uses the standard briefing lock with a separate skip action. Results remain actionable while Kristin speaks.

## Fortress recordings

Six reusable installation briefings and four combat warnings cover the modular encounters. The warning lines identify an incoming orbital strike, missile launch, destroyed aircraft hangar and destroyed orbital uplink. Existing radar, shield and reduced-firepower alerts remain available.

## Campaign training cues

The six training records reference reusable `sectorVoiceCallouts` keys. BUILD 0175 adds `trainingStores`, `trainingCombined`, `trainingRelations`, `trainingOrbital` and `trainingRefit` to the strategic bank. Use the existing briefing transmission state and visual copy. Deployment is available during narration and stops any remaining briefing audio. The basic engagement and reward reuse their original recordings.

BUILD 0176 adds sixteen reusable `guide*` recordings to the approved Kristin banks. Guided faction and orbital exercises reuse `trainingRelations` and `trainingOrbital`. The final report reuses `trainingRefit`, `newUnitAcquired` and `tutorialComplete`. The shared queue finishes the current recording and discards superseded queued instructions. Muting voice leaves the cockpit instruction available.


BUILD 0177 skips the opening `guideMortar` cue and retains it in the offline voice bank. The moving-target exercise uses the recorded `guideCorrect` cue with a more specific written instruction. Command Center Last Stand reuses the recorded “Systems online.” once per fortress, accompanied by a named tactical notification.

BUILD 0178 introduces Combat Computer as the player-facing speaker identity. The production workflow generated one new introduction, “The combat computer will guide you through basic combat operations.” The previous introduction and all other recordings remain available from their established clips. Keep the production speaker name in technical authoring references only.

BUILD 0183 uses the pinned `en_US-kristin-medium` Piper model, existing pronunciation rules and lossless bank workflow. Earlier recordings of “Jump jets ready”, “Jump jets offline” and “Refit complete” are reused. Tactical positioning and reconstruction narration use the Combat Computer identity. The new guidance and completion recordings are part of the same offline bank index. Keep the original masters and phrase keys, and generate only missing recordings when editing a future release.

BUILD 0184 ships PR #198’s `trainingWelcome` and `trainingColonyBriefing` through the same pinned production pipeline. The welcome is 6.486 seconds and the colony briefing is 6.634 seconds. The new Campaign entry point adds the welcome before the colony briefing. Restored briefings and retries use the colony briefing alone. Both clips use the normal briefing transmission state and text fallback. Deployment can interrupt either clip. The previous introductions are retained in the catalog and offline banks.

## v2.23.1.2 · BUILD 0185

The guided landing previews a destination and uses the existing guideMobilityConfirm recording. Reserve guideMobilityDirection for steps that require manual navigation.

## v2.23.1.3 · BUILD 0186

Use the existing tutorialComplete clip for the colony offer on every new chassis report. The transmission follows the reward on screen. Skip Training goes straight to the map with the generic newUnitAcquired line.
