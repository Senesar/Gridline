# Gridline development handoff

Baseline 0.29.0. This file records milestones. Check GitHub for current merge and deployment status.

- Batch A introduces focused verification, parallel regression and browser jobs with separate responsibilities, PR cancellation, browser caching and short project notes. Validation details follow below.
- Batch B started in [PR 5](https://github.com/Senesar/Gridline/pull/5), which also carries ROADMAP.md. That branch covers local elevation overrides and imports. Synchronizing overrides in live rooms remains pending.
- Next batches cover the interface, saved layers and restricted areas, map documentation and multiplayer, then release verification. Track the details in ROADMAP.md once landed. Physical touch testing and production verification are separate checks.

## Verification

Use Python 3.12 and Node 22. Run from a checkout with map data for integration tests. For browser checks, install the pinned tools in a virtual environment once.

    python -m pip install -r tests/browser-requirements.txt
    python -m playwright install --with-deps chromium firefox webkit

| Level | Command | Coverage |
| --- | --- | --- |
| Quick | python verify.py quick | Terrain and recovery tests without building or packaging |
| Focused | python verify.py quick src/ui.js tests/recovery.mjs | Check selected files and run standalone test scripts. Build-dependent scripts get syntax checks only. |
| Standard | python verify.py standard | Web build, core and room integration tests, one Chromium tablet pass |
| Full | python verify.py full | Hosted, offline and Netlify builds, asset, delivery, stress, interaction, room and browser tests, verified ZIP |

Standard and full runs write generated output. Full also replaces the local offline archive after package verification. Neither publishes. CI verifies extracted checksums separately. Run both PR jobs before merging code. Markdown-only updates skip application CI. Feature branch pushes without a PR use local verification. Main retains its deployment and versioned release jobs for application changes.

Inspect failures before rerunning. Record the tested revision and any skipped environments. Compare timings across similar successful PRs after the browser cache warms.
