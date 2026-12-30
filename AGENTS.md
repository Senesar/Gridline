# Gridline development

- Reuse a working copy and check the current branch and uncommitted changes before editing. Read PROGRESS.md, the relevant roadmap section and only the source needed. Check DESIGN.md for UI changes.
- Group related edits by player outcome. Prefer one PR per coherent milestone. Keep unrelated changes separate. Use existing components and scripts. Edit src/ or web/ first and regenerate affected tracked public output with build.py.
- Run focused checks during iteration. Use standard checks for a completed batch. Require the complete regression and browser suites before merging application changes. Keep production publishing separate from development. Preserve local files, saved scenes and offline compatibility.
- Start independent verification in parallel where practical. Inspect failing steps and short log excerpts first. Avoid repeated archive builds, full repository reads and polling while other work is possible.
- Record durable decisions once. Update PROGRESS.md at milestones with verification and remaining limitations. Report meaningful outcomes, blockers and decisions briefly.
