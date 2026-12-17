# THE RESTORER'S LIE

[![make.fun · best-spot-the-difference-game-20261216-0400](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/nightride0211-png/restorers-lie-game/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/nightride0211-png/restorers-lie-game/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400?utm_source=github&utm_medium=readme&utm_campaign=best-spot-the-difference-game-20261216-0400)

**Circle every lie before the auction hammer falls — the restorer erases what you find.**

You are **Ines Vale**, auction-house authenticator. 144 paintings hang in 12 wings, and every
one has a forged twin. Each pair hides **9 lies** — 1,296 differences in all, drawn from
**20 kinds of lie** (missing cats, flipped flags, dark windows, forged signatures…).
Circle them all before auctioneer **Marta Quill** brings the hammer down, while
**Tomas the Restorer** hovers at the forgery's edge with his swab: every 18 seconds he
erases one lie you already found, and you must spot it again.

## How to play

- **Click / tap** a difference in either painting — it is circled in both. Faster streaks score more.
- A wrong click costs **5 seconds** and breaks your streak.
- **H** — hint (pulsing ring, −3s) · **L** — magnifying lens · **C** — the Authenticator's Codex
- **G** — the Twelve Wings gallery · **Arrow keys + Enter** — keyboard reticle · **P** — pause
- **R** — restart painting · **N** — next painting after exposing a forgery

## Scale

- **144 paintings** in **12 wings** (harbour, lantern-festival night, winter, desert, forest, sunset…)
- **9 lies per painting · 1,296 differences · 20 kinds of lie**
- 2-minute auction timer per painting; Tomas swabs a found lie every 18 seconds

## Screenshots

Deterministic states, no randomness: `?shot=1` cover (painting 61, 5 of 9 circled),
`?shot=2` codex, `?shot=3` gallery, `?shot=4` lantern-festival night level with lens.

## Run

Plain static files, no network, no libraries — all art is drawn in code on canvas.

```sh
node serve.ts        # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the make.fun dossier
```

MIT licensed.
