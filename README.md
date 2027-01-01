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

There is a new puzzle every day in three sizes: 5×5, 6×6 and 7×7. You can also play all the days before, and a shared result has a link to the same puzzle.

| Action | Control |
| :-- | :-- |
| Move | Arrow keys, WASD, on-screen buttons or swipe |
| Preview a move | Point at an on-screen arrow |
| Undo | Ctrl+Z |
| Start over | R |
| Hint | H |

If you get stuck, **Hint** gives the next move and **Show solution** plays one of the shortest ways.

## Make your own puzzle

<img src="docs/editor.png" width="320" align="right" alt="The editor: three stones and their rings on a 5×5 board, and a line that says how many moves it takes" />

Press the pencil and drag the stones and rings where you want them. The same solver that checks the daily puzzles tells you at once whether yours can be solved, and in how many moves.

**Copy link** puts the whole puzzle in the address, such as `?puzzle=5-0044-1223`, so a friend can play it without any server. Your last draft stays in your browser.

<br clear="right" />

## What counts

- The streak is the number of days in a row with at least one solved puzzle.
- A win with a hint counts, but sets no record for time or moves. Shown solutions don't count.
- Results stay in your browser. There are no accounts.

## How it works

- **Daily puzzles without a server.** The date and grid size seed a random number generator, so everyone gets the same puzzle on the same day.
- **Every puzzle is checked.** A breadth-first search solves each candidate. This proves that it can be finished and gives the par, the fewest moves possible.
- **Hints use the same solver**, starting from the current position.

| File | What it does |
| :-- | :-- |
| `src/puzzle.ts` | Sliding, solving and making puzzles |
| `src/custom.ts` | Puzzles made by hand, and their links |
| `src/Editor.tsx` | The editor |
| `src/results.ts` | Results, streaks and records |
| `src/useGame.ts` | One game: moves, undo, hints and the shown solution |
| `src/App.tsx` | The page |

## Run it locally

Requires Node.js 20 or later.

```bash
git clone https://github.com/luppole/drift-game.git
cd drift-game
npm install
npm run dev
```

| Command | What it does |
| :-- | :-- |
| `npm test` | Runs the tests |
| `npm run lint` | Checks the code style |
| `npm run build` | Checks the types and builds the site into `dist` |

Built with React, TypeScript and Vite. Every push to `main` deploys to GitHub Pages.

## License

[MIT](LICENSE)
