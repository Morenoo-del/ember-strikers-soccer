# Ember Strikers

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/morenoo-del/ember-strikers-soccer/rank.svg)](https://make.fun/c/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/morenoo-del/ember-strikers-soccer/reward.svg)](https://make.fun/c/best-soccer-game-20261207-1600)

**Ember Strikers** is a complete, original 2D soccer game that runs offline in a
desktop browser from static files — no network request, no build step. Open
`game/index.html` and play.

## The match

Ember Strikers (red) vs Azure Tide (blue), 5-a-side on a marked pitch with two
goals, a ball with real physics, a scoreboard and a 2:00 match clock. When the
clock hits zero the full-time screen shows the result and offers a restart.

## How to play

- **Move** — WASD or arrow keys (you control the Ember player nearest the ball)
- **Shoot** — Space (aims at the far post from the keeper; tired legs miss wide)
- **Pass** — K, or click anywhere on the pitch to pass toward that spot
- **Sprint** — Shift, draining stamina (the bar under your player)
- **Tackle** — run into the ball carrier to win it back
- **Mute** — M · **Restart after full time** — R or click · **Kick off** — Enter or click

## What is inside

- **Passing, pressing and shooting** — teammates make runs, the two nearest
  opponents press the carrier, and shooting inside the box picks the far post.
- **Stamina** — sprinting drains it, standing off restores it, and a tired
  shot loses accuracy, so shaping a move beats chasing the ball.
- **Feel** — passes travel, shots rise and fall, the ball pings off the posts,
  and the crowd jumps and cheers when the ball crosses the line.
- **A match that ends** — 2:00 on the clock, a GOAL! banner after every goal,
  kick-offs to the team that conceded, then full time and a restart.

## Files

- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` (Node 22, standard library only).
- `game/` — the playable game: `index.html` plus one module per job under
  `game/src/` (`config`, `input`, `audio`, `physics`, `ai`, `render`,
  `shots`, `main`). Sounds are synthesised with WebAudio; there are no
  audio or image files and no library.
- `screenshots/` — four real renders of the game's own code: kick-off, open
  play, a goal, and full time.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## Play it locally

```sh
# serve game/ any static way, e.g. with the kit's layout:
node --run serve 2>/dev/null || (cd game && python3 -m http.server 8080)
# then open http://localhost:8080
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
