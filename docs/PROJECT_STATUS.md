# Project status — 2026-12-14

- Verified main is v2.15.11.5 BUILD 0102, cache v101. PR #107 merged and Actions run [49356867698](https://github.com/kromwe/iron-orbit/actions/runs/49356867698) passed. Physical iPad testing of BUILD 0102 remains pending and is combined with BUILD 0103.
- v2.15.12 BUILD 0103, cache v102, is the ballistic calibration review candidate. It uses the same 1.00 g, zero-wind ballistic step and swept terrain contact as live shots, with a central reference for spread and special weapons. AI now predicts through the live expiry rule. Live tuning is unchanged.
- Local deterministic checks passed across 120,420 environmental cases, all 25 weapons' central trajectories, and 30/60/120 Hz scheduling. Paired Highlands calm contacts reduced median guide error from 20.1 px to 0.0 px. Final full regression, browser/offline evidence and generated integrity digests are recorded by the branch validation workflow and linked from the review.
- Physical iPad and Steam Deck acceptance is still open. Next is v2.15.13 Randomized Deployment. Roadmap ordering and later scope remain unchanged.
