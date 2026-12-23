# Portfolio

Taylor Olsen-Vogt's public portfolio, live at https://taylorolsen-vogt.com.

GitHub Pages publishes it on every push to main; a small Cloudflare Worker (`.github/domain/`) serves those pages on the domain, and sends www there too. The old address, https://taylorolsen-vogt.github.io, forwards to the domain through a line at the top of each page. Changes can take about 10 minutes to show. Leave the custom domain field in the GitHub Pages settings empty: setting it would make the Worker loop.

## Pages
- `index.html` – the landing page: bio, contact, and the filterable project-tile grid, with an FAQ and a contact form below it. Each tile opens a project panel (picture, summary, facts, links); the write-ups live in the `projects` object near the end of the page's script, and `/#<key>` (for example `/#mach1`) opens a panel directly, even in a tab already showing the site; `/#hardware`, `/#software`, `/#marketing` and `/#venture` show the tiles with that filter on; `/#commercial` goes to the commercial. Opening a panel or the commercial adds a step to the browser's history, so Back closes it and keeps the visitor on the site, and Forward opens it again.
- The tile grid is built from square cells: the row height is computed from the column width, and every tile is placed by name (`grid-template-areas`) in one layout per screen size (5 columns on laptops and wider, 4 on tablets, 2 on phones) and per filter. Each photo tile spans the cells closest to its picture's shape (Mach 1 2×3, Archive 2×1, FORGE 2×2, xyzprint 2×2, MONTRA 1×2, LIDI 1×1, commercial 2×1) and is cropped to fill, never stretched. To add or move a tile, add its name to every layout so each row stays full.
- Mach 1 has two pictures, on its tile and in its panel, with a dot for each and a swipe on phones. The first, `assets/maggie.jpg`, is a picture of the Drive Mach 1 model posed like the photo; when there's a photo of the finished robot, save it under the same name (3:4) and change its caption and description under `photos` in the `projects` object.
- `serious.html` – currently an exact copy of `index.html`. If you edit one, copy the change to the other (or `cp index.html serious.html`).
- `mach-1.html` – Drive Mach 1: the robot in a small 3D room with five socks, a laundry basket and Kiki, a red toy poodle who steals socks. It tidies by itself until a visitor takes over (arrow keys or WASD, click or tap a spot, or drag a finger); "Look closer" flies to each part, and `/mach-1.html#closer` opens there.
  - `assets/mach-1/drive.js` is the room, the driving and the camera; `robot.js` the robot; `kiki.js` the dog.
  - The shell is the robot's own print files (`splat-robot/twin/assets/*.stl` on Taylor's Mac: front cover, back, sump bin, pegs, belly pan), packed into `shell.bin` as int16 in 1/100 mm; the piece order and triangle counts are in `SHELL`. The arm, wheels and cameras are drawn in code from measurements. Waveshare's own arm meshes are not used, because they come without a clear licence.
  - "Take the shell off" fetches `scan.splat` (about 10 MB, only when pressed): the 4 December 2026 Gaussian splat of the robot without its shell, made from 212 photos, trimmed of floor and haze, drawn with the GaussianSplats3D library.
  - After changing anything in `assets/mach-1/`, run `node .github/stamp.mjs`. It updates the `?v=` on each file's address, so returning visitors don't get an old copy their browser saved. `npm test` fails if it's needed.
  - If the 3D can't load, the page shows a photo and a link instead. A visitor's best time is kept only in their own browser.
- `retainer-quote.html` – the retainer quote calculator, with the same prices as the original in the `retainer-quote-calculator-` repo, which has no phone layout. The calculator and panel share base rates in `assets/retainer.js`. Update the panel text when rates change.
- `network.html` – only forwards old links to `mach-1.html`. It was the Network page until December 2026.
- `gideon-confirmation.html` – the page people land on after confirming their email; on an iPhone, iPad or Mac it opens the Gideon app (`gideon1://`), and goes back to the portfolio if the app does not open.
- `404.html` – what visitors see at an address that doesn't exist. It sends the old About and Contact addresses to the home page.
- `assets/` – images, icons and the commercial video. `og-image.jpg` is the link-preview picture.
- `sitemap.xml`, `robots.txt` – search-engine files.

## Working on it
It is plain HTML, CSS and JavaScript with no build step. To preview, run `python3 -m http.server 8000` in this folder and open http://localhost:8000.

Only finished projects go on the site. `node .github/check-site.mjs` fails if a tile, panel or link points at a project that isn't on the finished list in `.github/check-site.mjs`, if a tile is labelled as unfinished ("In design", "Early concept", "Coming soon" ...), or if `serious.html` has drifted from `index.html`. It runs on GitHub for every push and pull request. To have it stop a commit or push on this computer too, run `git config core.hooksPath .github/hooks` once. When a project is finished and Taylor wants it shown, add its key to that list in the same change that adds its tile.

`npm test` runs that check and then `.github/check-back.mjs`, which presses Back, Forward and X on the landing page, and tries the retainer calculator at phone size, in a hidden, muted Chrome (about 20 seconds; it skips if Chrome isn't installed).

## Known gaps
- Power Beaming and Redstone have no picture yet.
- Only finished projects go on the site (Taylor, Nov 2026); planned ones stay in Gideon until they're ready. Black Book, the Drone, AirRemote and Mach 2 were taken off until they are; their tiles and write-ups are in the git history.
- Company names to show: Redstone Laboratories and LIDI.
- Not used by any page right now (kept in case they're wanted): `commercial1_thumbnail.png`, `commercial25.mov`, `IMG_5114.jpg`, `LIDI.png`, `pfp.png`, `resilife-commercial.mp4`.
