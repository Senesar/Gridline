# Gridline development handoff

0.29.0 baseline. PRs #6 and #5 merged into main at 967f179. The local branch also includes workflow tooling and multiplayer manual heights. Older clients must update to join rooms with overrides.

[PR #7](https://github.com/Senesar/Gridline/pull/7) passed both workflows at 2304a4f. Confirm final head checks on GitHub before merging. See [delivery notes](docs/delivery.md) and [history](docs/history.md).

The follow-up adds height prompts, retained-height review, explicit game estimates and personal terrain observations. Standalone smoke, terrain, recovery, simulated rooms, layout audit, Chromium phone, tablet and two-profile reconnect tests passed locally. Observations are temporary and position-specific. Physical touch and production checks remain separate.

The parity audit enabled personal terrain files and read-only map menus. Role tests, integration, layout audit, phone, tablet and reconnect checks passed. Next 0.31 work covers control grouping, keyboard navigation and import discoverability. Preserve multiplayer parity and the offline workflow.

## Verification

Use Python 3.12 and Node 22. Run from a checkout with map data for integration tests. For browser checks, install the pinned tools in a virtual environment once.

    python -m pip install -r tests/browser-requirements.txt
    python -m playwright install --with-deps chromium firefox webkit

| Level | Command | Coverage |
| --- | --- | --- |
| Handoff | `python verify.py handoff` | Current branch, recent commits, changed paths and milestone notes |
| Changed | `python verify.py changed` | Working tree including staged and untracked files. Add `--base origin/main` to either command for branch changes. |
| Tooling | `python tests/workflow.py` | Test selection and temporary build fixtures |
| Quick | python verify.py quick | Terrain and recovery tests without building or packaging |
| Focused | python verify.py quick src/ui.js tests/recovery.mjs | Check selected files and run standalone test scripts. Build-dependent scripts get syntax checks only. |
| Standard | python verify.py standard | Web build, core and room integration tests, one Chromium tablet pass |
| Full | python verify.py full | Hosted, offline and Netlify builds, asset, delivery, stress, interaction, room and browser tests, verified ZIP |

Standard and full runs write generated output. Full also replaces the local offline archive after package verification. Neither publishes. CI verifies extracted checksums separately. Run both PR jobs before merging code. Markdown-only updates skip application CI. Feature branch pushes without a PR use local verification. Main retains its deployment and versioned release jobs for application changes.

Inspect failures before rerunning. Record the tested revision and any skipped environments. Compare timings across similar successful PRs after the browser cache warms.


Changed mode checks source syntax and selects standalone tests. Markdown skips tests. Unknown paths run core checks. UI and generated output still need standard and Actions coverage. Failed commands show the last 16 lines (up to 4 KiB). Run the printed command directly for complete logs. Set GRIDLINE_CHROMIUM to an installed Chromium executable for the local tablet pass if necessary.

Web builds preserve unchanged output files. For repeated local Netlify builds, `python build.py --netlify --incremental` reuses terrain hashes in .gridline-cache based on file metadata. Omit the flag for clean verification and publishing. No cache is required by the app.
