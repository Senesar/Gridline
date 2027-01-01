# Gridline development history before delivery automation

Baseline 0.29.0. This file records milestones. Check GitHub for current merge and deployment status.

- Batch A introduces focused verification, parallel regression and browser jobs with separate responsibilities, PR cancellation, browser caching and short project notes. Validation details follow below.
- Batch B started in [PR 5](https://github.com/Senesar/Gridline/pull/5), which also carries ROADMAP.md. That branch covers local elevation overrides and imports. Room synchronization is implemented locally.
- Next batches cover the interface, saved layers and restricted areas, map documentation and multiplayer, then release verification. Track the details in ROADMAP.md. Physical touch testing and production verification are separate checks.

## Local integration

PR #6 at 9d6ee17 and PR #5 at fb311ba were combined locally at 4201f91. Check GitHub before treating either as merged. Next 0.30 work is optional elevation entry at placement and review of carried heights after movement. Preserve standalone saves and GL1 compatibility.

The workflow update passed the web build, seven Node checks and the 820 × 1180 tablet check on Node 22 and Python 3.12. The tablet step used system Chromium after the Playwright download was missing. Tooling fixtures and simulated CI summaries passed. Full browser and offline coverage remain for Actions.

Room heights at b09cb33 passed focused checks, standard verification and a two-profile Chromium reconnect, resume and clear test with the local server. Use matching server and web versions. Clients without manual height support receive 426 when overrides are present. Full Actions coverage remains pending.
