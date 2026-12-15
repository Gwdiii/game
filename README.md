# Big Al's Burger Run

An HTML5 Canvas 3-lane coast-to-coast endless runner starring Big Al on his iconic rolling red ball.

## Quick Start

Serve the repository with any static HTTP server (ES modules require HTTP rather than `file://`):

```bash
python3 -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000).

## Gameplay & Features

- **Coast-to-Coast Biomes:** Roll smoothly through **Route 66**, **Sunset Canyon**, **Neon Highway**, and **Pacific Dawn** as your miles climb.
- **Fair Pattern Spawner:** Weave around traffic cones, blinking highway barricades, and high-speed rolling tires, or leap into mid-air burger arcs.
- **Burger Combos & Golden Double-Deckers:** Chain burgers for up to a **5x streak multiplier**. Grab rare Golden Double-Deckers for a 1-hit **Belly Shield** (or a **Burger Magnet** if you already have a shield).
- **Tight Controls:** Includes jump buffering and mid-air fast-fall slams, plus synthesized Web Audio sound effects with a mute toggle.

## Controls

| Action | Keyboard | Touch / Mouse |
| --- | --- | --- |
| Change lanes | `←` / `→` or `A` / `D` | Swipe left / right |
| Jump | `↑`, `W`, or `Space` | Tap or swipe up |
| Fast-fall slam | `↓` or `S` | Swipe down |
| Pause / Resume | `P` or `Esc` | Pause button / tap overlay |
| Mute / Unmute | `M` | Speaker button |
| Start / Roll Again | `Space` or `Enter` | Click button |

## Running Tests

Requires Node.js 22+ (no external packages needed):

```bash
node --test
```

## Other Files in This Repo

This repository also contains a standalone Python/Pygame falling-block game in `main.py` (with `block_0.bmp`–`block_3.bmp`).
