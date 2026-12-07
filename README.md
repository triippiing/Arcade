# Arcade

Playable browser games, hosted on GitHub Pages: https://triippiing.github.io/Arcade/

Every game runs entirely in your browser. There is no server, no database, and
no analytics. High scores are saved on your own device via localStorage and are
never uploaded, so scores are per person and per browser. The only third party
contact is Google Fonts, which sees each visitor's IP address and user agent.

## Adding a game

1. Create `games/<slug>/index.html`. The slug is lowercase kebab-case and becomes
   the URL: `games/space-mines/` serves at `/Arcade/games/space-mines/`.
2. Declare the game in its `<head>`:

   | Tag | Required | Notes |
   |---|---|---|
   | `<title>` | yes | Card title |
   | `<meta name="description">` | yes | One line blurb |
   | `<meta name="added" content="YYYY-MM-DD">` | yes | Sort key, and a New badge for 30 days |
   | `<meta name="keywords">` | no | Comma separated, shown as tags under the game |
   | `<meta name="game-accent" content="#36e0c8">` | no | Fallback cabinet colour when `arcade.json` gives no `cabinet`; defaults to the house cyan if omitted |
   | `<meta name="game-controls">` | no | For example `Arrows or WASD` |

   The builder expects `name` before `content` on each meta tag, in that order.

3. Optionally drop a `cover.png`, `cover.jpg`, or `cover.webp` in the same folder.
   Without one the index generates a monogram tile from the slug.
4. Optionally add `games/<slug>/arcade.json` to style the game's cabinet on the home page:

   | Key | Required | Notes |
   |---|---|---|
   | `cabinet` | no | Cabinet colour as hex, for example `#1f9d55`. Falls back to the `game-accent` colour, then the house cyan |
   | `marquee` | no | Short text for the cabinet's marquee sign. Falls back to the `<title>` |

   Other keys are ignored. Invalid JSON, a non-hex `cabinet`, or an empty or
   non-string `marquee` fails the build.

5. Push to `main`. The Build index workflow regenerates `index.html` and commits
   it back, which redeploys the site.

A missing required tag fails the build rather than producing a half empty card.
Run `python3 scripts/build_index.py` locally to see the errors before pushing.

## Local preview

```bash
./serve.sh     # http://localhost:8000/
```

## The home page

The home page is a 3D carousel of arcade cabinets drawn with three.js 0.186.1,
vendored and minified in `assets/vendor/three/` (see
[`assets/vendor/three/README.md`](assets/vendor/three/README.md) for its
licence and how the files were made). There is no bundler and no CDN: the page
loads it through an import map.

The scene is the whole page: it fills the screen edge to edge and nothing
scrolls. There is no visible HTML text or button over or under it; every word
and control is on the cabinets. Each screen runs an attract mode, cycling the
game's picture and a HOW TO PLAY page (title, New badge, blurb, controls and
PRESS START).

- In the ring: swipe or drag to turn it, tap a side cabinet to bring it round,
  and tap the front cabinet (it stands on a lit STEP UP decal) to step up to
  eye level with it.
- Stepped up: START, the screen or the coin slot plays the game, BACK returns
  to the ring, and the joystick's left and right move to the previous or next
  game without leaving the close shot.
- Keyboard: Left and Right turn the ring (or move along it when stepped up),
  Enter or Space steps up and then plays, and Escape goes back.

The page's own text stays in the DOM for screen readers, visually hidden: the
tab title and an `h1` say Arcade, the game list is there as real links, and a
live region names the front game (and, stepped up, says "Press Enter to
play."). Tab reaches Previous, Next, Play, Step up and Back, and each shows,
while focused, as a small labelled chip by the matching cabinet control.
Tabbing into the game list turns the ring to each game in turn.

With reduced motion turned on in the system settings the 3D scene stays, but
turns and the step up to a screen cut straight to their end instead of
animating, and the screen does not flicker. Without WebGL 2 or import maps, or
if the scene fails to start or loses its WebGL context, the page shows the
generated game list instead, with the footer line about scores staying on
the device.

## Tests

```bash
python3 -m unittest discover -s scripts -t scripts -v   # builder, standard library only
node --test 'tools/unit/**/*.test.mjs'                  # page logic, Node 22 or later
```

The page itself has Playwright tests (desktop, phone and no-WebGL runs). They
start their own `python3 -m http.server` on port 8123:

```bash
cd tools/e2e
npm ci
npx playwright install chromium
npx playwright test
```

Review stills and a previs clip are a separate run, left out of the default
one; they are written to `~/Desktop/arcade-carousel/`:

```bash
CAPTURE=1 npx playwright test --project=capture
```

## Hosting your own copy

Fork or clone this repo into your own account, then enable Pages in Settings with
the source set to the `main` branch, root folder. Your copy will serve at
`https://<your-user>.github.io/<your-repo-name>/`.

Every path in this site is relative, so it works under any repo name and under a
custom domain. Nothing is tied to this account. Opened straight from the
filesystem (`file://`) the page shows only the game list: browsers do not load
ES modules from `file://`, so the 3D carousel never starts, and the game links
do not resolve a directory to its `index.html` either. Use `serve.sh` for local
preview instead.

Two notes for a fork:

- GitHub disables Actions on forks by default. Enable them under the Actions tab
  if you want the index to rebuild automatically. Nothing breaks if you do not:
  `index.html` is a committed file, it just will not refresh on its own.
- Scores are stored per origin, so your visitors' leaderboards are separate from
  this site's.
