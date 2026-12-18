# Gilded Penguins — Duel of the Ice Court

[![best-card-game](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/qiebei/gilded-penguins-card-duel/rank.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/qiebei/gilded-penguins-card-duel/reward.svg)](https://make.fun/c/best-card-game-20261218-0000)

A turn-based card battle for the frozen throne, played against an AI rival in a black-and-gold
luxury ice court. Marshal four penguin houses — **Emperor**, **Gentoo**, **Chinstrap** and
**Little Blue** — spend your energy crystals on minions and spells, and break the enemy hero from
30 HP to 0 before your own crest shatters.

Everything is a single page of static files under `game/`: no build step, no network, no CDN, no
external fonts/images/sounds. Card art is inline SVG, every sound is synthesized with the WebAudio
API, and `?seed=N` makes any duel fully reproducible.

## What the game is

A one-versus-one duel. Each turn your energy grows by one (to a maximum of ten) and refills, you
draw a card, and you spend energy to summon minions or cast spells. Minions trade blows on the
board or strike the enemy hero; spells burn, freeze, heal, buff or draw. The 20-card set spans
common units up to legendary bombs like **Empress Aurelia** and the board-clearing **Avalanche
Matriarch**.

**Keywords**
- **Rush** — can attack the turn it is played (others have summoning sickness).
- **Guard** — enemies must deal with it before they can strike anything else.
- **Shield** — ignores the first instance of damage it takes.
- **Frost** — a frozen minion cannot attack on its next turn.

**Difficulty**
- **Easy** — *Squire Pip* blunders often, 30 HP.
- **Normal** — *Baron Frost* plays a sensible curve and favourable trades, 30 HP.
- **Hard** — *Archon Glacius* is ruthless, finds lethal, and starts with 36 HP.

## How to play

1. Pick a difficulty on the title screen and press **Enter the Ice Court**.
2. **Click a hand card** to play it. Targeted spells (and some battlecries) enter targeting mode and
   highlight the valid targets — click one to resolve, or press **Esc** / right-click to cancel.
3. **Click one of your ready minions**, then a highlighted enemy minion or the enemy hero, to attack.
   Remember **Guard**: you must clear guards first.
4. Press **End Turn** when you are done. Reduce the enemy hero to 0 to win.

Illegal plays shake the card and explain the reason in the log. When a deck runs out, fatigue
damage begins.

## Controls

| Input | Action |
|-------|--------|
| Mouse click | Select / play a hand card, pick targets, attack, press buttons |
| `1`–`7` | Select or play the hand card in that slot |
| `E` | End turn |
| `Esc` / right-click | Cancel targeting |
| `M` | Mute / unmute |
| `R` | Restart on the win/loss screen |

## Running locally

```
node serve.ts        # serves game/ on http://localhost:8080
```

Screenshot / staging URLs render the real game UI: `?shot=title`, `?shot=play`, `?shot=win`,
`?shot=lose`, and `?seed=N` for a deterministic duel.

## Project layout

```
game/
  index.html         # entry page
  style.css          # the whole black-and-gold look
  src/
    main.js          # title screen, difficulty, screenshot staging, bootstrap
    engine.js        # rules, state transitions, and the AI opponent
    cards.js         # the 20-card Ice Court set (pure data)
    ui.js            # DOM rendering, input, and juice (lunges, floating damage, confetti)
    art.js           # inline-SVG court crest and penguin portraits
    audio.js         # synthesized WebAudio sound effects
    rng.js           # seeded deterministic RNG
```

Make.fun competition: https://make.fun/c/best-card-game-20261218-0000
