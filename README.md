# Gridline 0.29 · Arma Reforger

Map labels and gun cards round azimuth, elevation, flight time and target range for display only. The per-gun angle setting chooses which unit appears first. Wind direction always uses degrees.

Gridline runs as a Netlify site, a portable Node service, an ordinary static site or a standalone HTML file. The map renderer and calculator run in the browser. Rooms are optional. No account is needed to use the calculator.

## Quick start

| Goal | Start here |
| --- | --- |
| Play offline | Download the ZIP from [Releases](https://github.com/Senesar/Gridline/releases/latest), extract it, then open Gridline-24.html. Keep Terrain beside it. |
| Run a local preview | With Node 22 or newer, run `npm start` from the extracted source folder. Open http://127.0.0.1:8080. On Windows, Preview.cmd opens the same service. |
| Host public rooms | Connect this repository to Netlify using the settings below. |
| Move a scene to another device | Use Share map → Copy map block. Open Share map on the destination, import the block, and review the proposed changes. |

The **24** in the download filename is retained for compatibility. Check the footer for the build number. The single HTML includes overviews and nine elevation grids. The ZIP adds 29 PNG files, bringing the combined coverage to 31 of 41 maps. Neither download includes the full-resolution Maps folder. Existing high-resolution files can be reused.

Before replacing a folder, export important scenes. Extract the update into a separate folder. Keep your original copy until you have checked your maps and imports. The ZIP includes SHA256SUMS for checking extracted files. On Linux, run `sha256sum -c SHA256SUMS` inside the extracted directory.

## Map files and bandwidth

The standard web build serves overviews and elevation from its own host and loads visible detail from [ArmaMapsTiles](https://github.com/ArmaMapTiles/ArmaMapsTiles). The Netlify build keeps map data off Netlify and uses pinned GitHub assets with fallback routes. For fully local detail, extract both existing Gridline-16-Maps-A.zip and Gridline-16-Maps-B.zip into public and run `python3 build.py`. Keep public/data/manifest.json. Confirm public/data/detail/0/3/0-0.bin exists before enabling offline downloads.

Confirm redistribution rights for map and mod assets before republishing them.

## Netlify with rooms

1. Put the extracted project in its own Git repository. Keep netlify.toml and package.json at the repository root. Keep the checked-in public/data files. Leave the optional detail packs out of Netlify builds. No API keys or room data belong in Git.
2. Import the repository into Netlify. Use the root as base, python3 build.py --netlify as the build command, dist as the publish directory, and netlify/functions as the Functions directory. These values are in netlify.toml. Netlify installs the Blobs package from package.json.
3. Room creation is public. No server passphrase is required. Any previous GRIDLINE_HOST_KEY value is ignored and can be removed.
4. Deploy. Open the HTTPS URL, inspect the map and create a test room. Verify a second browser can join as viewer and an editor can update a marker. Test Close for everyone. Confirm the scheduled expiry function runs. Limit access and review billing and request limits before inviting a large group.

A manual static upload of public alone does not install Functions. For large maps, use the Git workflow or Netlify CLI from the project root. With the CLI installed, run npm install, netlify login, netlify init or netlify link, then netlify deploy --build for a preview. Run netlify deploy --build --prod only when ready to publish. Do not upload this entire repository as static files.

## GitHub Pages

The main-branch checks build and deploy `public/` to GitHub Pages after regression tests pass. Enable GitHub Pages with **Settings → Pages → Build and deployment → Source: GitHub Actions** if it is not already enabled. The site URL is `https://senesar.github.io/Gridline/`. Pages hosts the static calculator and maps; it does not run the room API, so Sessions and multiplayer rooms require Netlify or another host with the server API.

## If Netlify becomes unavailable

- **Any static host** can serve public over HTTPS. The calculator and text sharing work independently. Sessions require the room API. No cross-origin API is needed.
- **Another host with Node 22+** can run the same site and rooms with no npm packages. Use a single persistent process. From the repository root set HOST to 0.0.0.0 and PORT to the upstream port. Run node server/local.mjs. Use an HTTPS reverse proxy or a managed HTTPS host. Keep .rooms on a private writable persistent volume. Serve only public. Never expose the project root, logs or .rooms. This implementation is single-instance. For multiple instances implement the atomic storage interface in server/api.mjs with a shared database.
- **No hosting** is required for Gridline-24.html. Keep it alongside the original Maps and Terrain directories. It does not use the web tile packs or the room API. The separate offline ZIP provides Terrain. The two builds can exchange GL1 text snapshots.
- Browser storage is specific to an origin. Before switching domains or retiring a provider, export each important map using Share map → Full map. Import into the replacement site. When replacing a fresh workspace, check Replace entire map and review before confirming. If an open room loses its connection, export before leaving or closing the tab. Room codes and live state do not automatically transfer between servers. Start a new room from the imported snapshot.
- Keep a copy of this release and both map packs outside your hosting provider. A service worker is a convenience for visited areas, not a permanent backup.

## Session behavior and limits

Sessions → Create room publishes the current game scene to the configured server. Editor access defaults to full editing. Hosts can restrict it under Sessions. Send viewers the viewer code only. Keep the host recovery code private. Only the host can close a room. Sign-in restores the current account role, including any hosting transfers. Treat room codes like passwords. Accounts last for the room lifetime. Replace exposed invitations and review the player list.

Visible rooms poll every 2 seconds after changes, 5 seconds during normal use and 15 seconds after a minute without changes. After two idle minutes, a solo room without a standby polls every 30 seconds. Hidden tabs poll every 60 seconds. Offline tabs pause until reconnection. Failed requests back off to 60 seconds. Edits are batched. Read the sync indicator before leaving. Different marker edits merge by stable IDs. If two players edit the same marker from the same revision, the server's accepted edit wins. Local camera and selection are independent. Leaving restores the pre-session copy. Shared data includes all friendly markers. Rooms start with 12 hours of access. Hosts can extend them up to 24 hours total. Expired data is removed by hourly cleanup. Neither server is an encrypted messaging service.

If the service is down, keep using local maps and Share map. With local detail packs installed, Offline maps saves a selected overview and terrain with optional full detail. Otherwise only visited files are cached. App updates preserve map data, but browsers can evict it. A service-worker update takes effect after older tabs close. There is no automatic failover. Everyone in the room can see all shared markers.

## Maintenance and tests

Use Python 3.10+ and Node 22+. Run from the repository root.

    npm test
    python3 build.py --offline
    python3 tests/assets.py
    node tests/cache.mjs
    node tests/smoke15.js
    node tests/check15.cjs
    python3 package_offline.py
    python3 build.py --netlify
    node tests/delivery.mjs

build.py writes public/index.html, scripts and the service worker. It never changes public/data. The offline option also reconstructs Gridline-24.html. Edit src for shared behavior, web for browser transport and caching, server for the common room API, and netlify/functions for the provider adapter. Bump the asset revision in build.py when changing map data. import_assets.py is for rebuilding base map assets from a combined original 0.15 source and terrain directory only.

The Node tests use simulated browser surfaces, a real local HTTP server and temporary room files. The extended run uses `GRIDLINE_ROUNDS=30 node tests/stress.mjs` in a POSIX shell. It tests 360 concurrent edits across 12 editors and checks marker ownership after a restart.

After packaging, run `python3 tests/browser.py` with Playwright and its Chromium, Firefox and WebKit browsers installed. The checks use three viewport sizes and an extracted offline ZIP in Chromium. They do not test physical devices or production infrastructure. Check the deployed site separately with two browser profiles before treating a release as production verified.

## Build 18

Sessions offers recovery after a same-tab reload. The browser keeps the session code, host invitations when applicable, personal scene and pending edits in session storage. Disable recovery on shared devices. Leave or Forget clears the saved entry. Server changes win conflicts. Closing the tab can lose pending edits.

Long-press for 550 ms to open map actions on touchscreens. Drag beyond eight pixels to move instead. The offline HTML uses the existing local map folders. Hosted offline downloads require HTTPS or localhost and a controlling service worker. Stop retains completed files. Retry skips saved files.

Run node tests/cache.mjs for cache migration and download paths. When replacing map data, change the data-v1 namespace in both web/storage.js and web/sw.js and restrict migration to compatible versions.

## Build 19

Controls collapses the desktop sidebar. On screens up to 850 pixels wide, use Controls to open a drawer and Back to map or Escape to dismiss it. Workspaces saves named snapshots in local browser storage. Joining or resuming selects the room map automatically. Hosts and unrestricted editors can open a Workspace for that map, import data, clear positions or load an example. These changes affect everyone. To use another map, open it before creating a new room. Import / Export remains the portable backup. File URLs may have separate storage for each filename, so export before upgrading or moving a local HTML file.

## Build 20

Offline maps shows the selected download's file count and remaining data. Selected and total map estimates use original file sizes, excluding browser overhead. Browser site usage includes other data on the origin. Detail removal retains overview and elevation files. Removal affects only the selected map in Gridline's map cache. Browser HTTP caches and open tabs may retain copies. Viewing the area online can cache it again.

The build refreshes web/sizes.json from available map assets and preserves entries for optional packs. Keep it in source control. The local HTML uses bundled and neighboring files and has no browser download manager.

## Builds 21 and 22 · Rooms and portable hosting

Enter a callsign before creating or joining a room. The Sessions panel lists up to 64 recently active identities and marker counts. It shows the owners of the selected gun and point. Names are display labels and can repeat. Presence refreshes about every 30 seconds and expires after 90 seconds without contact. A disconnect may remain listed until expiry. Keep the host recovery code private.

Choose editor permissions under Sessions and select Apply permissions.

- All markers and wind is the default. New markers retain their creator even when others edit them.
- Own markers only lets editors add markers and change or delete those they created. The host and moderators control wind and can edit every marker. Markers present at creation belong to the host.
- View only pauses editor changes while the host and moderators retain control. Viewer invitations always remain read-only. Viewers can still use their personal map images, elevation files, display preferences and terrain observations. Right-click or long-press to copy a grid callout or center the map.

Permissions apply to everyone using the editor invitation. The server rejects unauthorized changes. A rejected batch restores the shared scene, so wait for synchronization before changing the policy. Same-tab recovery retains the player's identity. Signing in with the same account restores ownership. The host can manage markers left by departed players. Close and recreate the room to invalidate shared invitations.

### Moving to a container host

Extract the optional detail packs into public/data before building. Run these commands from the project root.

    docker build -t gridline:0.23 .
    docker run --rm --name gridline -p 127.0.0.1:8080:8080 -v gridline-rooms:/rooms gridline:0.23

Use an HTTPS reverse proxy for remote access. The image serves the prebuilt public directory. Run python3 build.py first after editing sources. Use one running instance per room volume. For direct Node hosting, GRIDLINE_ROOM_DIR selects a private persistent directory outside public. Restart with the same volume to retain unexpired rooms. No provider-to-provider database migration is included.

Run node tests/stress.mjs for 12 concurrent simulated editors, permission enforcement and restart recovery. The workflow also checks the hosted scripts, offline interface, cache and simulated Netlify storage.

## 0.23 · Session accounts and moderation

Start a new room after upgrading. Older rooms cannot be resumed. Export a map block on the old build before switching. Use HTTPS for remote play. A room creator enters a username, a personal player password. Everyone else enters their invitation, username and own player password. Never send your player password with the invitation.

Names are case-insensitive and reserved on first use for this room only. Up to 64 names can be claimed. Rejoining needs the same type of invitation. There is no password reset. A fresh login replaces the previous login. Leave signs out. Same-tab recovery stores a bearer token and invitations when enabled. It does not store the player password.

Under Sessions select a player, choose an action and confirm. The host can promote editors or demote moderators, lock new registrations and change global editor permissions. Moderators can edit all markers and wind, restrict or restore ordinary editors, disconnect players and block or unblock regular accounts. They cannot act on other moderators or the host. Disconnect allows a new login. Blocking disables the username. Lock registration after the expected players arrive to prevent new claims. Replace compromised invitations and disconnect or block unwanted players.

## Direct visibility

Select a gun and a point and open Line of sight. Optic and point heights are above the terrain at each endpoint. The editable defaults are 1.5 m. The straight profile samples about once per meter, capped at 32,768 intervals. Accuracy depends on the source grid. A missing sample produces an unknown result. This is separate from the projectile model.

The shipped maps have no canopy or building layer. To approximate a stand of trees, click the profile at the desired distance, enter a radius and height, then add the area. A solid circular canopy is tested against the line. Tree areas persist per map in local browser storage and are excluded from shared scenes. No obstruction detected does not guarantee visibility in game.

## Build 24 · Network usage

The Netlify build publishes only the app shell from dist/. The map overviews, grids and PNGs are pinned to a public Gridline commit on raw.githubusercontent.com. Zoom tiles come from a pinned ArmaMapsTiles revision. Keep the repositories public. Update the asset revision in build.py after committing changed data. If GitHub is unreachable, uncached maps can be unavailable. There is no automatic Netlify bandwidth fallback.

The service worker caches successful map responses as the player browses. Browsers may evict cached data. The ordinary python3 build.py target keeps local overview and terrain paths for other hosts. For a fully local server, install both detail packs before building. Close older tabs and reopen after deployment.

Unchanged room reads omit the roster, owners and map state. Changes to roles or the roster still arrive without a map edit. Saved edits are queued promptly. After a successful main-branch test run, the release job publishes the offline ZIP, standalone HTML and checksums at https://github.com/Senesar/Gridline/releases. No downloadable archive is copied into dist/.

### Build 24.2

The Netlify overview uses level 2 from the same ArmaMapsTiles revision as the zoomed-in map. Individual missing images retry through Gridline's GitHub files and jsDelivr. If a tile is still missing the renderer uses level 3 at full extent. Elevations try GitHub and then jsDelivr, verifying both against the build's file hashes. Neither route uses Netlify for map data. The warning distinguishes absent elevation coverage from failed downloads and includes the loader error. Controls → Retry elevation retries without clearing the scene.

### Build 24.3 · Public creation

Anyone can create a room with a username and personal password. The creator is the host for that room only. Existing rooms keep their codes, roles and expiration. Other players still need invitations. The API accepts five valid creation attempts per network address in each fixed ten-minute window. A shared network shares this allowance. The portable server uses its socket peer, so a reverse proxy can pool users. Joining and normal synchronization do not consume this allowance.

## 0.25 · Host handoff and reconnection

In Sessions, promote an editor to moderator. Select that moderator and choose Transfer host for an immediate handoff, or Make standby host for automatic migration. Review and confirm. The former host becomes a moderator and the standby assignment clears. Marker ownership stays with each account.

Only the designated standby can take over automatically, on its next sync after the host leaves or goes three minutes without a recorded check-in. A suspended browser can trigger this timeout. With no standby the host keeps the role. Use Remove standby to cancel. The original creator still signs in with the private creator code. Other players, including a transferred host, use their original invitation type and password.

Replace invitations generates fresh editor and viewer codes. Existing sessions stay connected. Old invitations cannot start new sessions. A new host can issue codes this way even if previous codes are unavailable. Block or disconnect unwanted accounts separately.

The map status shows pending changes, synchronization, retry delays and successful revisions. Reconnection retries automatically after temporary failures and when the browser returns online. Retry sync in Sessions bypasses the wait. Expired rooms and revoked sessions require leaving or signing in again. Export unsent edits before leaving.

## 0.25.1 · Shared editing

- Undo my edit and Redo my edit in Sessions operate on your own synchronized changes. Use Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z outside text fields. Edits batched into one sync are undone together. Wait for pending edits to sync first.
- The server retains up to 24 edit batches per room within 192 KiB. Another player's change to the same marker retires the overlapping batch. Current editing permissions apply. Restores preserve ownership and stop if a marker number is already taken.
- Recent activity shows up to 20 changes. Colored dots on markers match the roster. The selected marker's owner is also shown by name when active.
- Right-click the map and choose Ping team. Each player can send one ping every two seconds. Up to 16 appear for 20 seconds each. They arrive on the next sync and stay out of exports. Background tabs can miss them.
- Sessions shows time remaining. The host can add two hours at a time, up to 24 hours total.

## 0.26 · Map controls

Open Marker List to filter guns, points and friendlies. Words match across ID, name, team, grid and type. Select a result or press Enter to center a placed marker. Unplaced entries remain selectable.

Automatic labels use short IDs when names cannot fit. Large text increases font size. Selected only keeps the active point, selected gun and team pings. Browser preferences remember label mode, card visibility and terrain shading. Explicit workspace views still apply when opened.

Pinch to zoom and pan with two fingers. A second contact cancels a pending marker drag or long press. Swipe narrow toolbars horizontally to reach more actions.

## 0.27 · Offline recovery and public hosting

The current manifest covers 31 of 41 maps. The 29 PNGs and nine grids overlap on seven maps. Kolguyev, Zarichne, Arland, Yunakivka, Ruha, Rostov, Grotov, Chervonopilia, Lysychansk and Kupiansk lack packaged elevation. Dunaj is relief only.

On those ten maps, open Controls → Map & Elevation Data → Elevation PNG. Import a compatible ArmaCalc elevation image and select Save elevation on device. Check the displayed map and expected dimensions before importing. The app checks the PNG header, dimensions and decode. It cannot establish that the pixels represent the right map or elevation scale. Only use a trusted matching file.

The saved copy is local to this browser and hosted site path. Forget saved PNG removes it from future loads. The current map keeps its active data until reset. Browser storage can be cleared or evicted. Keep original files for offline use. The standalone file still supports the adjacent Terrain folder.

Retry map images clears the current in-memory imagery and requests the map again without clearing positions. Retry elevation revalidates corrupted downloads. A blocked cache falls back to network access when available.

Room requests require JSON and are bounded to 150,000 bytes during reading. The server rejects browser requests marked cross-site. These checks complement account checks and creation throttling. They do not cap aggregate public traffic. Run node tests/recovery.mjs to check map coverage, cache recovery and isolation of locally stored files.

## 0.28 · Room compatibility and smaller edits

Gridline advertises room protocol 1 in requests and the X-Gridline-Protocol response header. Clients without a protocol field keep the full-scene path. This client uses full writes with servers that omit the header. If a server reports an incompatible protocol, export pending changes before reloading.

Small updates to existing markers or wind use the exact last synchronized revision. The server rebuilds and validates the scene, including current ownership and editor policy. A client one revision behind can receive the changed rows and retain its ownership list. Full scenes are used for structural edits, recovery, conflicts, and larger gaps between revisions.

Run node tests/protocol.mjs to reproduce the payload comparison. With 32 points and one renamed point, uncompressed write request JSON fell from 2,884 to 230 bytes. The next viewer read response fell from 5,199 to 787 bytes. These measurements exclude HTTP headers, compression, function execution and database traffic. Polling frequency is unchanged.

The portable server checks resolved file paths against the public directory, keeps room storage outside it, and sends anti-framing and referrer headers. Keep the public directory read-only to untrusted users. The room API also checks update revisions, protocol compatibility and relative ordering of markers protected by the ownership policy.

Elevation coverage remains at 31 of 41 maps. No new terrain dataset was added.

## Elevation and terrain in 0.30

After placing a marker without a height, enter meters or choose Skip. Use the elevation shortcut beside Pan to return later. A manual height follows a marker when moved on the map. Choose Keep or correct the value. Clearing the manual checkbox restores automatic terrain sampling where available.

Grid checked refers to the sampled game terrain. Buildings and other objects can still be missing. If target terrain is unavailable, an explicit manual target height can provide a 20 m airburst estimate where the game model supports it. The intervening path remains unchecked. An unknown height stays blank.

Open Terrain observation in Controls for the selected gun and point. Enter an intermediate distance from the gun and a terrain height in meters. The result applies at one position only. It cannot verify the whole path. Each pair has one personal sample for its current coordinates. It is available during multiplayer, stays out of room updates and exports, and clears when the scene reopens.
