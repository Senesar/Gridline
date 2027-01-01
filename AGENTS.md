# Gridline development

- Reuse a working copy and check the current branch and uncommitted changes before editing. Read PROGRESS.md, the relevant roadmap section and only the source needed. Check DESIGN.md for UI changes.
- Group related edits by player outcome. Prefer one PR per coherent milestone. Keep unrelated changes separate. Use existing components and scripts. Edit src/ or web/ first and regenerate affected tracked public output with build.py.
- Run focused checks during iteration. Use standard checks for a completed batch. Require the complete regression and browser suites before merging application changes. Keep production publishing separate from development. Preserve local files, saved scenes and offline compatibility.
- Start independent verification in parallel where practical. Inspect failing steps and short log excerpts first. Avoid repeated archive builds, full repository reads and polling while other work is possible.
- Record durable decisions once. Update PROGRESS.md at milestones with verification and remaining limitations. Report meaningful outcomes, blockers and decisions briefly.

## Efficient sessions

- Start with `python verify.py handoff`. Check open PRs once before selecting incomplete work. Use `--base origin/main` to include committed branch changes. Read only the relevant source, roadmap section and failure excerpts.
- Reuse installed dependencies. Run `python verify.py changed` during edits and standard once per batch. Retry only a failed step after diagnosis. Leave full browser coverage to Actions and reserve local full packaging for release candidates.
- Work autonomously within scope. Report milestone outcomes, blockers and consequential decisions briefly. Do not poll CI continuously or publish as part of development.
- Where selectable, use low reasoning for wording and small style edits, medium for routine features and high for complex debugging, architecture, synchronization and compatibility.
- At milestones update PROGRESS.md with the tested revision, limitations and next task. Add player-visible changes to CHANGELOG.md. A fresh session can start with “Continue Gridline using AGENTS.md and the next incomplete roadmap batch. Preserve compatibility. No deployment.”

## Source index

| Area | Start here |
| --- | --- |
| Layout, controls and marker editing | src/page.html, src/ui.js, src/menu.js |
| Terrain, calculations and map rendering | src/assets.js, src/engine.js, src/coverage.js, src/overlays.js, src/sight.js |
| Scene state, transfers and definitions | src/scene.js, src/share.js, src/catalog.json |
| Hosted assets and offline cache | web/load.js, web/storage.js, web/sw.js |
| Rooms and permissions | web/room.html, web/rooms.js, web/sync.js, server/api.mjs, server/validation.mjs, netlify/ |
| Generation and distribution | build.py, import_assets.py, package_offline.py |
| Checks | verify.py, tests/, .github/workflows/ |

## Batch delivery

- Use `python deliver.py plan` and `python deliver.py index --symbol NAME` for targeted navigation. Use `--base COMMIT` to isolate stacked changes. Keep earlier handoffs in docs/history.md.
- Run `python deliver.py check` once for a batch. When it includes the standard build, core, integration and tablet checks, count that as standard verification. Keep full release and Actions requirements. Review failing screenshots and short logs first.
- See [delivery notes](docs/delivery.md) for metrics, reuse limits and separately authorized remote commands. Keep publishing, merging and deployment separate. Benchmark before broad performance changes.

## Multiplayer parity

Make every single-player feature available in multiplayer wherever technically appropriate. Keep personal display and storage preferences local. Synchronize shared edits, respect role and ownership restrictions, and preserve offline saves. Document necessary exceptions in the UI. Test shared features with two clients, including restricted access and reconnects where applicable.
