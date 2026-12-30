# Gridline development plan

Baseline 0.29.0. These milestones describe intended work. A release is complete only after its acceptance checks pass.

## 0.30 · Elevation and terrain

- Keep each marker’s manual elevation through edits, movement, saves, imports and room updates. Distinguish unknown, automatic and manual heights. Preserve zero and negative values.
- Offer in-page entry when placing a marker without elevation. Allow skipping and correcting it later. Flag carried heights after movement for review.
- Distinguish game estimates from terrain-checked results. Review airburst estimates without a grid. Support an optional intermediate terrain observation per gun–target pair. A single observation cannot verify the whole path.
- Test multiple markers, cancellation, blank input, late terrain loads, local reload, old snapshots and two clients. Never silently substitute zero for missing data.

## 0.31 · Interface

- Keep the map prominent. Group map, markers, view, sharing and settings. Use Import / Export, Saved Layers, Marker List, Map & Elevation Data, Manual Elevation and Map Labels.
- Use consistent icons with text, readable contrast, focus and interaction states, contextual help, collapsible secondary controls, persistent preferences and searchable long lists.
- Verify import discoverability and map space on phone, tablet, desktop and ultrawide layouts with touch and keyboard.

## 0.32 · Saved layers and restrictions

- Extend Workspaces compatibly. Filter by map, display the active layer and unsaved changes, confirm replacements and support Save, Save As, Load, Duplicate, Rename, Delete, Import and Export.
- Default to retaining guns, configurations, points, objectives, teams, manual elevations and restrictions. Exclude wind, camera and temporary pings by default. Allow selective saves.
- Add Main Base and Restricted Area markers with named, team-specific circles or rotatable squares sized in meters. Use distinct icons, red outlines, opaque red fill with adjustable opacity and optional hatching.
- Keep zones visible, editable by dragging or numerical input, lockable and shareable. Warn about markers inside zones. Support multiple zones and moderator protection.
- Test swapping team layouts on one map, restoring legacy saves, rotated boundaries and locked zones.

## 0.33 · Map contributions

Document new and revised maps, asset requirements and installation. Provide a configuration template and validate imagery and elevation with clear missing-file messages. Test one addition and one revision. No editor, package manager or revision system.

## 0.34 · Sharing and multiplayer

Clarify local and hosted capabilities. Preview merge, append and replace operations and explain conflicts. Synchronize layer and marker changes with host and moderator permissions. Test independent edits, reconnects and bandwidth use.

## 1.0 · Release checks

Verify browser compatibility, physical touchscreens, accessibility, performance, memory, offline startup and GitHub Pages. Verify rooms separately on an API host. Update onboarding, shortcuts and documentation. Preserve existing data, local operation and in-page dialogs. Avoid unnecessary dependencies and hosting costs.
