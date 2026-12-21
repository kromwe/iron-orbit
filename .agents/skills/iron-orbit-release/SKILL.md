---
name: iron-orbit-release
description: Prepare Iron Orbit version and integrity metadata without packaging.
---

Follow the release checklist in tools/README.md, including the same-PR player instructions, technical guides, roadmaps and changelog audit. Run `node tools/dev.cjs hashes` to preview, `node tools/dev.cjs hashes --write` to apply, and `node tools/dev.cjs integrity` to validate. Review diff. Never dispatch Steam Deck packaging without explicit authorization.
