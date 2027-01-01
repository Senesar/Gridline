# Gridline batch delivery

Start with `python verify.py handoff`. Use `python deliver.py plan` to see the scope since the merge base with origin/main, including uncommitted work. Fetch main once if stale. For a stacked branch pass the same `--base` to plan and check. Find declarations with `python deliver.py index --symbol capture`.

## Local checks

`python deliver.py check` validates local Markdown file links, runs source checks and selected tests, builds once when needed and shares one Chromium launch across selected routes. Unknown code selects broader coverage. Package script changes also regenerate the offline HTML and ZIP. Run full verification before releases. Chromium can use the installed executable via GRIDLINE_CHROMIUM.

`check --reuse` can reuse the last successful clean local check with the same Git tree, paths, routes, tests and recorded runtime. A changed tree or failed check invalidates reuse. Omit this option after changing ignored assets, installed dependencies or browser binaries. Reuse never skips required Actions jobs, publication checks or release verification.

Ignored .gridline-cache files include delivery.jsonl for local durations, failures and scope, benchmark.json for viewport samples, rooms.json for aggregate completed request counts and body sizes, and screenshots on failed layout checks. These metrics cannot measure ChatGPT tokens. Room logs exclude credentials and message content.

## Remote actions

Use an authenticated GitHub CLI in the Senesar/Gridline checkout. Each stage is separate and requires authorization for its effects.

- `python deliver.py publish` runs checks, pushes a clean feature revision and creates or reuses its PR against main.
- `python deliver.py watch` waits at one-minute intervals and checks both workflows for the exact head.
- `python deliver.py merge` includes watch, pins the merge to the local commit and compares the merged tree. Main triggers the existing release and Pages workflows. Markdown-only PRs without those checks require manual review.
- `python deliver.py deployment --revision FULL_MERGE_SHA` reads the Pages job once. It does not deploy or verify the live site.

## Local baseline

System Chromium, loopback server, external tiles blocked. Each viewport used 15 demo updates. At 390×844, 844×390, 820×1180 and 1440×900 the respective median update times changed from 1.7, 1.7, 1.7 and 2.3 ms to 1.5, 1.4, 1.7 and 1.7 ms. Unchanged marker options survived every sample. Resource transfers were about 8.57 MB per fresh page. The two-profile reconnect scenario recorded 14 completed room requests with 3,120 bytes sent and 8,638 received in bodies. Poll timing varies.

These are diagnostic samples. Repeat under controlled conditions before changing cache budgets, startup or network cadence. The layout audit checks visible map space, page overflow and header controls at two root font sizes. It cannot certify all dialogs, physical touch devices or accessibility. Production hosting cost, long-session memory and sustained redraw load remain unmeasured.
