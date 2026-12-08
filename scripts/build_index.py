#!/usr/bin/env python3
"""Regenerate the games grid inside index.html.

Scans games/<slug>/index.html, reads each game's <head> metadata and its
optional games/<slug>/arcade.json (cabinet colour, marquee text), and rewrites
only the region between the generated markers in index.html. Each game becomes
an <li class="game"> carrying data-* attributes that the home page's three.js
carousel reads. Pure standard library: runs on macOS default python3 and on ubuntu-latest.
"""
from __future__ import annotations

import html
import json
import re
import sys
from dataclasses import dataclass
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GAMES_DIR = ROOT / "games"
INDEX = ROOT / "index.html"

BEGIN_MARKER = "<!-- BEGIN GENERATED GAMES -->"
END_MARKER = "<!-- END GENERATED GAMES -->"

# House cyan, the SGC game's own --data colour. Used when a game does not
# declare game-accent.
DEFAULT_ACCENT = "#36e0c8"
COVER_NAMES = ("cover.png", "cover.jpg", "cover.webp")

TITLE_RE = re.compile(r"<title>([\s\S]*?)</title>", re.IGNORECASE)
HEX_RE = re.compile(r"^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$")
SLUG_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")


def meta_re(name: str) -> re.Pattern[str]:
    return re.compile(
        r'<meta\s+name=["\']' + re.escape(name) + r'["\']\s+content=["\']([\s\S]*?)["\']\s*/?>',
        re.IGNORECASE,
    )


DESC_RE = meta_re("description")
KEYWORDS_RE = meta_re("keywords")
ADDED_RE = meta_re("added")
ACCENT_RE = meta_re("game-accent")
CONTROLS_RE = meta_re("game-controls")


@dataclass
class Game:
    slug: str
    title: str
    description: str
    added: date
    tags: list[str]
    accent: str
    controls: str
    cover: str | None
    cabinet: str
    marquee: str


def esc(value: str) -> str:
    """Escape a value for use in HTML text or a quoted attribute."""
    return html.escape(value, quote=True)


def first_group(pattern: re.Pattern[str], text: str) -> str:
    match = pattern.search(text)
    return html.unescape(match.group(1)).strip() if match else ""


def parse_tags(raw: str) -> list[str]:
    return [tag.strip() for tag in raw.split(",") if tag.strip()]


def find_games(games_dir: Path = GAMES_DIR) -> list[Path]:
    """Every games/<slug>/index.html, sorted by slug. One level only."""
    if not games_dir.is_dir():
        return []
    return sorted(p for p in games_dir.glob("*/index.html") if p.is_file())


def find_cover(game_dir: Path) -> str | None:
    for name in COVER_NAMES:
        if (game_dir / name).is_file():
            return name
    return None


def load_arcade_json(game_dir: Path) -> tuple[dict, list[str]]:
    """Read the optional games/<slug>/arcade.json.

    Returns ({"cabinet": str|None, "marquee": str|None}, errors). Only those two
    keys matter; anything else is ignored.
    """
    result: dict = {"cabinet": None, "marquee": None}
    path = game_dir / "arcade.json"
    if not path.is_file():
        return result, []
    try:
        rel = path.relative_to(ROOT).as_posix()
    except ValueError:
        rel = path.as_posix()
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (ValueError, OSError) as exc:
        return result, [f"{rel}: cannot read arcade.json: {exc}"]
    if not isinstance(data, dict):
        return result, [f"{rel}: arcade.json must be a JSON object"]

    errors: list[str] = []
    cabinet = data.get("cabinet")
    if cabinet is not None:
        if isinstance(cabinet, str) and HEX_RE.match(cabinet):
            result["cabinet"] = cabinet
        else:
            errors.append(f"{rel}: arcade.json cabinet is not a hex colour: {cabinet!r}")
    marquee = data.get("marquee")
    if marquee is not None:
        if isinstance(marquee, str) and marquee.strip():
            result["marquee"] = marquee.strip()
        else:
            errors.append(f"{rel}: arcade.json marquee must be a non-empty string")
    return result, errors


def parse_game(path: Path) -> tuple[Game | None, list[str]]:
    """Read one game's metadata.

    Returns (game, []) on success or (None, errors) with every problem found,
    so one build reports all the mistakes rather than one per run.
    """
    rel = path.relative_to(ROOT).as_posix()
    text = path.read_text(encoding="utf-8")
    errors: list[str] = []

    slug = path.parent.name
    if not SLUG_RE.match(slug):
        errors.append(f"{rel}: slug {slug!r} is not lowercase kebab-case")

    title = first_group(TITLE_RE, text)
    description = first_group(DESC_RE, text)
    added_raw = first_group(ADDED_RE, text)
    accent = first_group(ACCENT_RE, text) or DEFAULT_ACCENT
    controls = first_group(CONTROLS_RE, text)
    tags = parse_tags(first_group(KEYWORDS_RE, text))

    if not title:
        errors.append(f"{rel}: missing <title>")
    if not description:
        errors.append(f'{rel}: missing <meta name="description">')

    added: date | None = None
    if not added_raw:
        errors.append(f'{rel}: missing <meta name="added">')
    else:
        try:
            added = date.fromisoformat(added_raw)
        except ValueError:
            errors.append(
                f'{rel}: <meta name="added"> is not a YYYY-MM-DD date: {added_raw!r}'
            )

    if not HEX_RE.match(accent):
        errors.append(
            f'{rel}: <meta name="game-accent"> is not a hex colour: {accent!r}'
        )

    extra, extra_errors = load_arcade_json(path.parent)
    errors.extend(extra_errors)

    if errors:
        return None, errors

    return (
        Game(
            slug=slug,
            title=title,
            description=description,
            added=added,
            tags=tags,
            accent=accent,
            controls=controls,
            cover=find_cover(path.parent),
            cabinet=extra["cabinet"] or accent,
            marquee=extra["marquee"] or title,
        ),
        [],
    )


def monogram(slug: str) -> str:
    """Two letters standing in for a game with no cover art.

    Taken from the slug rather than the title, because slugs are short and
    predictable: safeguarded-copy gives SC, tetris gives TE.
    """
    parts = [p for p in re.split(r"[^0-9A-Za-z]+", slug) if p]
    if not parts:
        return "??"
    if len(parts) == 1:
        return parts[0][:2].upper()
    return (parts[0][0] + parts[1][0]).upper()


def fallback_tile(game: Game) -> str:
    """Inline SVG card art for a game that has no cover image."""
    return (
        f'<svg class="tile" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" '
        f'role="img" aria-hidden="true">'
        f'<rect width="320" height="180" fill="{game.accent}" fill-opacity="0.10"/>'
        f'<rect x="0.5" y="0.5" width="319" height="179" fill="none" '
        f'stroke="{game.accent}" stroke-opacity="0.40"/>'
        f'<text x="160" y="112" text-anchor="middle" font-size="72" font-weight="700" '
        f'font-family="IBM Plex Mono, ui-monospace, monospace" letter-spacing="6" '
        f'fill="{game.accent}" fill-opacity="0.85">{esc(monogram(game.slug))}</text>'
        f"</svg>"
    )


# A game added within this many days is badged as new on the index.
NEW_DAYS = 30


def sort_games(games: list[Game]) -> list[Game]:
    """Newest first, then title, so the output is stable run to run."""
    return sorted(games, key=lambda g: (-g.added.toordinal(), g.title.lower()))


def render_card(game: Game, today: date) -> str:
    slug = esc(game.slug)
    is_new = (today - game.added).days <= NEW_DAYS
    cover_path = f"games/{game.slug}/{game.cover}" if game.cover else ""

    if game.cover:
        art = f'<img src="{esc(cover_path)}" alt="" loading="lazy">'
    else:
        art = fallback_tile(game)

    badge = '<span class="badge">New</span>' if is_new else ""

    tags = ""
    if game.tags:
        items = "".join(f"<li>{esc(tag)}</li>" for tag in game.tags)
        tags = f'\n  <ul class="game-tags" role="list">{items}</ul>'

    controls = ""
    if game.controls:
        controls = (
            f'\n  <p class="game-controls"><span>Controls</span> {esc(game.controls)}</p>'
        )

    attrs = (
        f'data-slug="{slug}" data-title="{esc(game.title)}" '
        f'data-marquee="{esc(game.marquee)}" data-cabinet="{esc(game.cabinet)}"\n'
        f'      data-cover="{esc(cover_path)}" data-monogram="{esc(monogram(game.slug))}" '
        f'data-new="{"1" if is_new else "0"}"\n'
        f'      data-tags="{esc(",".join(game.tags))}" '
        f'data-controls="{esc(game.controls)}"'
    )
    return (
        f'<li class="game" {attrs}>\n'
        f'  <a class="game-link" href="games/{slug}/">\n'
        f'    <span class="game-art">{art}</span>\n'
        f'    <span class="game-body">\n'
        f'      <h2 class="game-title">{esc(game.title)}{badge}</h2>\n'
        f'      <span class="game-blurb">{esc(game.description)}</span>\n'
        f"    </span>\n"
        f"  </a>{tags}{controls}\n"
        f"</li>"
    )


def render_grid(games: list[Game], today: date) -> str:
    if not games:
        return '<p class="empty">No games yet.</p>'
    cards = "\n".join(render_card(game, today) for game in games)
    return f'<ul class="games" id="games" role="list">\n{cards}\n</ul>'


def splice(index_text: str, block: str) -> str:
    """Replace the region between the markers, leaving the rest untouched."""
    start = index_text.find(BEGIN_MARKER)
    end = index_text.find(END_MARKER)
    if start == -1 or end == -1 or end < start:
        raise ValueError(
            f"index.html must contain {BEGIN_MARKER} then {END_MARKER}"
        )
    head = index_text[: start + len(BEGIN_MARKER)]
    tail = index_text[end:]
    return f"{head}\n{block}\n{tail}"


def main() -> int:
    games: list[Game] = []
    errors: list[str] = []
    for path in find_games(GAMES_DIR):
        game, problems = parse_game(path)
        if problems:
            errors.extend(problems)
        else:
            games.append(game)

    if errors:
        for problem in errors:
            print(f"error: {problem}", file=sys.stderr)
        print(
            f"{len(errors)} problem(s) found, index.html not written",
            file=sys.stderr,
        )
        return 1

    block = render_grid(sort_games(games), date.today())
    text = INDEX.read_text(encoding="utf-8")
    try:
        updated = splice(text, block)
    except ValueError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 1

    if updated == text:
        print(f"index.html already current, {len(games)} game(s)")
    else:
        INDEX.write_text(updated, encoding="utf-8")
        print(f"index.html updated, {len(games)} game(s)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
