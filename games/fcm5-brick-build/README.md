# FCM5 Brick Build

Build IBM's FlashCore Module 5 brick by brick: 207 pieces behind 12 doors, one door each weekday from 9 to 24 December 2026 (9, 10, 11, 14, 15, 16, 17, 18, 21, 22, 23 and 24 December). Each door brings new pieces and a fact about the real drive.

This folder is the finished, built game. It needs no build step and no server code: any static host serves it, GitHub Pages included. All of its paths are relative, so it works from any address.

## Adding it to your fork

**Don't use GitHub's "Sync fork" button.** Since your fork was made, both repos have changed `games/apple-bobbing/index.html` and the home page `index.html`, so a sync stops on conflicts. GitHub then offers "Discard commits", which would throw away your own changes, including your Apple Bobbing work.

Copy just this folder instead:

1. Download or clone this repo, then copy the whole `games/fcm5-brick-build/` folder into `games/` in your fork. Keep it as one folder, including `assets/`, `parts.glb`, `parts-plain.glb` and `cover.png`.
2. Commit and push. Your fork's "Build index" workflow adds the home page card from the game's `<meta>` tags and `cover.png`. Forks start with GitHub Actions turned off. If no card appears, either turn Actions on in the fork's Actions tab, or run `python3 scripts/build_index.py` yourself, then commit and push `index.html`.
3. The game is then live at `https://<your-pages-site>/Arcade/games/fcm5-brick-build/`.

Nothing else in your fork changes. To take up a later update of the game, replace the folder the same way.

## Good to know

- **Doors:** each door opens at midnight on the player's own device clock, on its date. Before the first door, the calendar counts down.
- **Saves:** progress is kept in the player's browser, separately for each website, so saves on your site and on ours never mix.
- **Facts:** ten of the 12 day facts come from IBM's published documentation: the IBM FlashCore Module Product Guide (Redpaper REDP-5725, 2026 edition) and the IBM Docs FlashSystem 7600 "Drives" page. Days 8 and 10 are about validating Safeguarded Copies in a Predatar CleanRoom (Predatar, with their OK).
- **Credits:** see `CREDITS.md` in this folder. Keep it with the game.
