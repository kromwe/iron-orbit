# Project status — 2026-12-14

- PR #108 merged with green [automated validation](https://github.com/kromwe/iron-orbit/actions/runs/49365854706). Verified main is v2.15.12 BUILD 0103, cache v102. PR #107 merged and Actions run [49356867698](https://github.com/kromwe/iron-orbit/actions/runs/49356867698) passed. Physical iPad tests of BUILDs 0102 and 0103 remain pending and will be combined with BUILD 0104.
- v2.15.12 BUILD 0103, cache v102, is the merged ballistic calibration release. It uses the same 1.00 g, zero-wind ballistic step and swept terrain contact as live shots, with a central reference for spread and special weapons. AI now predicts through the live expiry rule. Live tuning is unchanged.
- Local deterministic checks passed across 120,420 environmental cases, all 25 weapons' central trajectories, and 30/60/120 Hz scheduling. Paired Highlands calm contacts reduced median guide error from 20.1 px to 0.0 px. The full regression and isolated Chromium gameplay/offline run passed, and 154 release digests were verified.
- Physical iPad and Steam Deck acceptance is still open. Next is v2.15.13 Randomized Deployment. Roadmap ordering and later scope remain unchanged.

- v2.15.12.1 BUILD 0104, cache v103, is the Highlands soundtrack review candidate. The supplied WAV is integrated byte-for-byte. Final regression and browser/offline evidence for this release are tracked in its PR.
