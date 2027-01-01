# Iron Orbit validation

| Tier | Target | Scope |
| --- | --- | --- |
| Fast | 2–3 minutes | Syntax, release metadata and asset integrity, targeted checks for music routing, sound effects, controls and campaign reserves, and a focused Chromium training run at handheld, tablet and desktop resolutions |
| Standard | 5–8 minutes | Fast plus targeted gameplay, collision, campaign, persistence and audio checks, and Campaign startup and checkpoint runs in Chromium and WebKit |
| Full | 15–25 minutes | All configured regressions, campaign content, voice, browser and viewport matrices, offline and cache migration scenarios, fortress combat and source-based Linux Electron |

Run `node tools/dev.cjs validate auto` to check the risk of the complete diff, or run `validate fast`, `validate standard` or `validate full` explicitly. Local Full runs syntax, release integrity, campaign content and the unit suite. Dispatch Full in Actions for the hosted browser matrices and Linux Electron. See the workflow summary for actual coverage and timing. The upper performance objectives are 5 minutes for Fast, 10 for Standard and 30 for Full. These are reporting objectives. They do not replace the test timeouts.

The classifier compares complete before-and-after files. A focused presentation change can remain Fast in a shared script if it only affects an approved presentation function. Fast also covers isolated numeric edits to master, effects and music defaults (0–100), matching slider markup, existing effects category and cue gains (0–2), and the Ice track trim (±12 dB). Both audio unit suites run in Fast. Changing cue names, priorities, concurrency, playback logic or test code still selects Full. Existing audio file replacements and localized gameplay changes can select Standard. Shared, ambiguous, missing or infrastructure changes select Full. Version stamping and generated hashes are recognized only when surrounding code and the integrity key set are unchanged. A `validation:fast`, `validation:standard` or `validation:full` label and the manual dispatch input set a minimum, never a maximum.

PR runs cancel superseded runs for the same PR. Full runs retain separate browser sessions for resource-intensive scenarios. Fast uses the pinned Chromium headless shell on Ubuntu 24.04 and caches it by OS image, architecture and Playwright version. Standard and Full browser matrices use the matching digest-pinned Microsoft Playwright Noble image, which includes Chromium, WebKit and their system libraries. The test package and its npm cache are versioned separately. Update the package and container together. The Full browser and artwork matrices run in parallel, with separate processes for individual scenarios. Optional performance workflows and manual Steam Deck packaging are separate. Classification uses a sparse, blobless checkout and inventories every changed path. It fetches old and new blobs only for source and stamp comparisons. The gate uses a three-file checkout and keeps validating required results if timing data is unavailable. Its summary reports wall time through gate evaluation, initial scheduling delay, and per-job checkout, classification, dependencies, browser preparation, cache or image source, test and upload times. Parallel job durations overlap.

## Required status rollout


WebKit starts a fresh browser process for each independent startup and checkpoint scenario, heavy artwork batch, and viewport group. The long interactive training walkthrough resumes its actual autosave in a fresh browser before the combined-arms and orbital waves. Related steps within each wave group keep their original state. Browser-process isolation is important here because closing a page alone can leave its renderer and decoded surfaces alive while the next renderer starts. Baseline Linux fortress probes observed two WPE renderers concurrently near 1 GiB RSS each across a viewport transition. The probes did not see a cgroup OOM kill or exhaust shared memory. The historical logs do not establish the native crash trigger.

A crashed scenario gets one fresh-browser retry only when Playwright confirms a page crash or the browser exits abnormally with a corresponding closed-target error. Assertions, timeouts, game exceptions and unconfirmed target closures fail normally. Cleanup keeps the original test error and force-stops a browser process if graceful shutdown stops responding. Browser artifacts include `webkit-diagnostics/<scenario>/attempt-*.json` with process exits, context and page events, browser stderr, sampled process RSS, available Linux memory counters and checkpoints for decoded artwork and canvas resources. Process-tree RSS can count shared pages more than once. Screenshots created by a failed attempt are saved separately before retrying. Open the uploaded visual artifacts for the complete faction contact sheets and HUD previews.

Full remains active for every PR until a maintainer enables tiered execution. Existing check names are retained. This change does not edit repository rules.

1. In **Settings → Rules → Rulesets** and **Settings → Branches**, inspect all protections applying to `main`.
2. Verify **Iron Orbit — Required Validation** from the **Campaign environment validation** workflow has passed with every Full job from the PR's tested revision. Add that GitHub Actions check as required on `main`.
3. Once the replacement check is visible and verified, remove only the required individual contexts from that same workflow that depend on tier selection. Keep unrelated required checks and other protection rules.
4. Under **Settings → Secrets and variables → Actions → Variables**, set `IRON_ORBIT_TIERED_GATE` to `enabled`. Confirm a low-risk PR runs Fast and passes the aggregate check while the non-selected jobs skip. Removing the variable restores unconditional Full.

## Nightly regression

**Iron Orbit — Nightly Full Regression** runs at about 2:10 a.m. Eastern. The two UTC triggers account for daylight saving time and only the applicable trigger runs Full. On the spring transition, the missing 2:10 a.m. slot moves to 3:10 a.m. Each run pins the latest `main` revision. Manual dispatch always uses the latest `main`. There is no commit deduplication policy.

Failures open or update one nightly issue with the revision, build, failing jobs and artifact links. A successful later Full nightly run records the recovery and closes the issue. Nightly performs no deployments, asset publishing or Steam Deck packaging. Keep physical controller, display and performance acceptance in the playtest record.
