# Gridline interface decisions

The map is the primary workspace. Keep placement and selection predictable across mouse, touch and keyboard. Keep destructive actions distinct and confirm replacement of saved work.

- Group controls by task. Use consistent verbs, text with recognizable icons and visible focus, disabled and selected states. Prefer searchable controls for long lists.
- Keep dialogs in the page. Restore focus on close. Give touch actions at least 44 pixels of height and keep escape controls reachable on small screens.
- Keep marker labels aligned and readable over imagery. Preserve the current selection during navigation. Separate manual, automatic and missing data. Never substitute zero for an unknown height.
- Preserve mils as the default and wind in degrees. Round for display only. Separate game estimates from terrain-checked information.
- Keep offline, hosted and room-only capabilities clear. Do not introduce runtime network dependencies for the standalone build.

Review new interactions at phone, tablet and desktop sizes. Track physical-device checks separately from emulation.
