# Development rules
- GitHub kromwe/iron-orbit is source of truth. Read current status, roadmap, design and decision log at start of each development session. Check current main and open PRs before editing.
- Preserve existing functionality, approved artwork, audio, automatic Campaign persistence and manual checkpoints. No shortcuts. Work one approved phase at a time. Do not silently add features or change design.
- Use Codex Lite where appropriate; use higher effort or direct GitHub work when necessary for quality. This is a working preference, not a requirement to use Codex for every change.
- Branch, test, review PR and merge only after required validation passes. Report actual tests, failures, blockers and unapproved decisions. Never claim physical device testing unless performed. User previously approved squash merges for PRs 1–9; verify merge preference for later PRs.
- Increment published version/build/cache consistently; update all asset URLs and version-dependent tests; regenerate integrity digests; verify offline reload and title build. Do not weaken tests to obtain green CI.
- Preserve iPad and Steam Deck usability. Keep controller and screen-fit regressions covered and report physical testing separately. Create a Steam Deck package only on explicit request.
- Update affected in-game and external player instructions, technical and authoring guides, both roadmaps, project status and the changelog in the same release PR. Preserve historical changelog entries and distinguish implemented work, planned work and pending validation. Record new design decisions without promoting proposals to approvals.
- User composes music; preserve approved tracks and art. Review licensing before commercial release.
