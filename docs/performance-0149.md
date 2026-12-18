# BUILD 0149 performance and offline validation

The test compares merged BUILD 0148 and BUILD 0149 on Ubuntu GitHub Actions runners at 1280×800. It uses fresh isolated Chromium and WebKit contexts, a loopback HTTP origin, and a second navigation through the same profile. The game files are served without an HTTP browser cache so the measured reuse comes from the service worker. This is a controlled browser comparison and does not model a broadband connection or measure Steam Deck frame times.

“Menu usable” is when New Game enables. “Title to menu” includes the title interaction and its animation. “Battle playable” includes the existing deployment scan. Traffic counts server requests and body bytes and includes service-worker downloads. Frame times are requestAnimationFrame intervals on the runner, including missed display intervals. Image bytes are estimated from dimensions at four bytes per pixel. Cumulative image bytes count distinct decoded URLs seen so far and are not resident VRAM. Chromium heap snapshots use CDP after collection. Playwright WebKit does not expose equivalent heap telemetry in this harness.

## Audio

The original WAV masters are unchanged. The browser keeps the approved 36.4 MB Kristin master in signed 16-bit PCM and copies the samples needed by each current announcement into a Web Audio buffer. Previously decoding the entire atlas produced about 145.6 MB of resampled PCM on the test machines. This optimization does not reduce the first Kristin transfer. A future set of signed mission and tactical audio banks could reduce that initial download without duplicating the voices.

An independent scratch experiment encoded all five music masters and the Kristin atlas. FFmpeg reported identical decoded PCM SHA-256 values for the FLAC and WAV candidates. FLAC is the next format to assess for shipping because exact loop boundaries can be retained. Opus produced much smaller files but is lossy. Both trial codecs decoded audibly in Chromium and WebKit. That probe checks compatibility and decode time. Listening, gapless looping and native platform acceptance remain separate requirements. Gameplay effects are synthesized by the existing audio engine, so there are no effects WAV files to replace.

| Master | WAV | FLAC | Opus |
| --- | ---: | ---: | ---: |
| Main theme | 2.54 MB | 1.66 MB | 0.16 MB |
| Highlands | 5.66 MB | 3.64 MB | 0.30 MB |
| Lunar | 5.98 MB | 3.51 MB | 0.38 MB |
| Urban | 4.62 MB | 2.71 MB | 0.28 MB |
| Volcanic | 9.20 MB | 5.38 MB | 0.54 MB |
| Kristin | 36.40 MB | 23.06 MB | 13.48 MB |

## Offline operation and scalability

The atomic shell contains versioned documents and scripts and the checked art required to show the title and Mission Control. Checked runtime assets share a SHA-256-keyed content cache. An active release stays in control until its clients close. Settings reports offline progress and downloads the remaining assets on request. A browser can start from its shell while disconnected and uses available content and existing fallbacks until the full download completes. The local Linux package includes all runtime assets.

Image loads share a priority queue with five active requests, a 64 MiB estimate and a 90-entry target for retained image handles. Active rigs and browser-managed decoded textures have their own lifetimes. The numbers are not a hard GPU-memory cap. New biomes or factions do not add battle sprites to the title path. Existing faction-painted canvases retain their byte-bounded cache. The game scales the active panorama once at battlefield resolution and drops its reference when leaving the scene.

## Remaining measurements

Native Steam Deck frame timing, long-run GPU memory and native Safari testing require physical hardware. The short runner matrix can detect obvious growth and missed frame intervals but cannot certify stable 60 FPS. Profile the full orbital and multi-wreck workload on Steam Deck and an iPad before changing particle budgets. Record the deployment scan and asset readiness separately when deciding whether a sub-two-second deploy target should include the existing cinematic.

## PR 158 review profiling

The paired browser fixture now seeds the actual deployment, including the independent vehicle-arrival RNG. It records biome, roster, positions and terrain for both scenes. The image trace measures request-to-load separately from a fresh decode of the same opening panorama and title asset. The live stress sample reports its first 25 and remaining 75 frames separately. A frozen combat-frame probe alternates the cached panorama and the original direct image draw without removing any of the scene's effects.

Critical battle preparation now covers the environment and visible units. Reserve, salvage and future wreck artwork use background priority. Verified worker responses are served while their Cache Storage writes finish under the fetch event's lifetime, and offline readiness still checks the stored digests. The title's opening beat overlaps script startup. The atmospheric scan reads layout before updating the instrument transforms.

Eligible air support artwork warms during the battlefield scan at background priority. This work is restricted to the current encounter’s faction and battle pools and is skipped on airless worlds. Dispatch timing is unchanged.
