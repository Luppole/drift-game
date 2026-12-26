# Drift

A daily puzzle where every stone slides at once.

**[▶ Play it in your browser](https://luppole.github.io/drift-game/)**

<p align="center">
  <img src="docs/demo.gif" width="420" alt="Drift solving a 6×6 puzzle: four stones slide together until each locks onto its target" />
</p>

## How to play

- Pick a direction and all the loose stones slide that way together.
- A stone stops at a wall, at another stone, or on its own target.
- A stone that reaches its target locks in place and becomes an obstacle for the others.
- Lock every stone, in as few moves as you can. Each puzzle has a par to beat.

There is a new puzzle every day in three sizes: 5×5, 6×6 and 7×7.

| Action | Control |
| :-- | :-- |
| Move | Arrow keys, WASD, on-screen buttons or swipe |
| Preview a move | Hover over an on-screen arrow |
| Undo | Ctrl+Z |
| Reset | R |

If you get stuck, **Hint** shows the next move and **Solve** plays out a solution.

## How it works

- **Daily puzzles without a server.** The date and grid size seed a random number generator, so everyone gets the same puzzle on the same day.
- **Every generated puzzle is checked.** A breadth-first search solves each candidate, which guarantees it can be finished and sets the par to the fewest moves possible.
- **Hints use the same solver**, starting from the current position.
- Stats, streaks and the theme are saved in the browser's local storage.

## Run it locally

Requires Node.js 20 or later.

```bash
git clone https://github.com/luppole/drift-game.git
cd drift-game
npm install
npm run dev
```

Built with React, TypeScript and Vite. Every push to `main` deploys to GitHub Pages.
