# Gridline development handoff

0.29.0 baseline. PRs #6 and #5 merged into main at 967f179. The local branch also includes workflow tooling and multiplayer manual heights. Older clients must update to join rooms with overrides.

The local delivery batch passed Node checks, workflow fixtures, Chromium phone and tablet interactions, eight layout cases and room reconnect. See [delivery notes](docs/delivery.md) for samples and [history](docs/history.md) for earlier milestones. Remote automation and full release checks remain unverified.

The multiplayer Workspaces batch based on f887833 passed focused and integration checks, offline smoke, map cache checks, layout audits and Chromium phone, tablet and two-profile room tests. The editor joined from a different map and received a shared Workspace replacement. Rooms retain a fixed map. Full Actions checks remain pending.

Next 0.30 work covers optional height entry on placement and reviewing heights after movement. Preserve personal saves, offline GL1 transfers and room compatibility.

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
