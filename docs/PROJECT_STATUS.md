# Project status — 2026-12-14

- PR #108 merged with green [automated validation](https://github.com/kromwe/iron-orbit/actions/runs/49365854706). Verified main is v2.15.13 BUILD 0105, cache v104. [PR #110](https://github.com/kromwe/iron-orbit/pull/110) merged with green [automated validation](https://github.com/kromwe/iron-orbit/actions/runs/49378944999). PR #109 merged with green [automated validation](https://github.com/kromwe/iron-orbit/actions/runs/49374885949). PR #107 merged and Actions run [49356867698](https://github.com/kromwe/iron-orbit/actions/runs/49356867698) passed. Physical iPad tests of BUILDs 0102 and 0103 remain pending and along with BUILD 0104 remain open.
- v2.15.12 BUILD 0103, cache v102, is the merged ballistic calibration release. It uses the same 1.00 g, zero-wind ballistic step and swept terrain contact as live shots, with a central reference for spread and special weapons. AI now predicts through the live expiry rule. Live tuning is unchanged.
- Local deterministic checks passed across 120,420 environmental cases, all 25 weapons' central trajectories, and 30/60/120 Hz scheduling. Paired Highlands calm contacts reduced median guide error from 20.1 px to 0.0 px. The full regression and isolated Chromium gameplay/offline run passed, and 154 release digests were verified.
- Physical iPad and Steam Deck acceptance is still open. v2.15.13 Randomized Deployment is merged. Roadmap ordering and later scope remain unchanged.

- v2.15.12.1 BUILD 0104, cache v103, is the merged Highlands soundtrack release. The supplied WAV is integrated byte-for-byte. Its regression suite and browser playback/offline checks passed.

- BUILD 0105 keeps player placement and supports randomized enemy formations in standard Campaign/Arcade. A 1,120-deployment seeded sample across all seven biomes produced 1,023 unique patterns with zero invalid placements, overlap or separation violations. There were 32 deterministic graded-range fallbacks, and 0 level fallbacks in the sample. A deliberately blocked fixture exercised level recovery. Median generation was 0.83 ms and p95 2.39 ms in a local Node VM. Final CI passed; physical checks remain open. Next design work is enemy factions, ten mechs and ground vehicles, with final order and versions awaiting roadmap confirmation.

## Phase 3 design archive

The [approved reference archive](design/phase-3/README.md) records four founding faction insignias on one sheet, ten enemy mechs, four ground combat vehicles, and four aircraft including the Viper. All 19 original PNGs match the supplied [SHA-256 manifest](design/phase-3/SHA256SUMS). The archive is documentation only. Gameplay statistics, capabilities and implementation remain pending.

## Outstanding BUILD 0105 reports

- The first hit on an invulnerable fortress command center is missing the Kristin announcement.
- The left joystick cannot select a weapon upgrade slot.

Both reports remain open. This archive import does not investigate or resolve them.


## v2.15.13.1 — BUILD 0106 (candidate)
- Enable left-stick horizontal navigation in the weapon capacity reward context; preserve D-pad and A confirmation.
- Fortress protected-command voice report deferred by user; voice assets and logic unchanged.
- Automated validation pending; no Steam Deck package requested.
