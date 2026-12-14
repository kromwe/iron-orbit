# Project status — 2026-12-14
Repository: https://github.com/kromwe/iron-orbit
Play: https://kromwe.github.io/iron-orbit/
Last verified in current conversation: v2.15.11.4 build 0101, cache v100. PR #105 merged, main merge commit 492c658fb8dda0b3a4c2b4e4a9f19d5e2e4edd1e. Workflow run 49345739682 passed, including Chromium gameplay/offline and 154 release digests. User subsequently reported everything else looks good, except orbital completion voice sometimes preempted by mission victory. No new Steam Deck build requested.

PR #104 integrated five Kristin clips; PR #105 equipment focus, remaining count, voice priority and version/cache bump. Earlier CI failures were stale asset/test versions; corrected before successful merge. Original armour voice root cause not conclusively isolated; user reported other behavior good, but no separate physical-device test log recovered.

Next approved bug: enforce orbital completion voice before mission victory without overlap/discard; preserve cinematic timing. Proposed release v2.15.11.5, next build number to verify against main. Then finish remaining Phase 2 roadmap and confirm enemy design/mobility ordering.

This reference is based on the supplied printed roadmap, current conversation and recovered prior context, not a new exhaustive repository audit. Historical details marked REPORTED or VERIFY need checking against current code before implementation. User approved the reference baseline on 2026-12-14.

Candidate v2.15.11.5 build 0102: orbital completion priority above mission result; regression tests for normal and fortress victories. Validation pending; do not treat as released until merged.
