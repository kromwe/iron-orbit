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

The mono 16-bit PCM atlas trims quiet edge padding while retaining the echo tail and applies a short edge fade at each edit. There is no additional loudness normalization. The manifest records the sample ranges, file size and digest. The browser assembles only the needed clips with short pauses. Full recordings cover common environmental reports and alerts. Reusable number and grammar segments cover variable salvage and repair counts.

## Strategic briefings

The sector stores the category, variation index and actual briefing text. `sectorVoiceBriefings` and `sectorVoiceCallouts` register full recording keys in the existing atlas. Use the same pinned Piper model and `tools/generate-kristin.py` to extend the atlas, preserving prior clip PCM. Refresh the manifest and release digests after generating recordings. Keep the model and inference tooling outside runtime assets.

Briefings enter the existing priority queue as complete recordings. Entering a mission briefing plays its recording automatically. Leaving or deploying immediately cancels strategic speech and allows a later visit to play the current briefing again. Higher-priority tactical messages keep their existing order. The mission screen displays the same text as the audio, with generated names and factions shown separately. The initial operations have three variants per category and the sector conclusion has one.

## BUILD 0151 production

The sector workflow generated the 48 approved Sector Story Library briefings with the pinned Piper 1.3.0 configuration. It verified 340 pre-existing clips byte for byte. The resulting 388-clip PCM atlas is 51,128,888 bytes. The title screen fetches no voice atlas. The first requested announcement loads the atlas, and the browser prepares one announcement buffer at a time. Battlefield readouts use the saved destination name. The existing deployment callout continues with environmental conditions and hostile intelligence when no approved recording exists for that destination name.
