# Flathead Boat Rentals

A cozy top-down pixel-art tycoon game about running a boat rental dock on Flathead Lake, Montana. Browser game, built for playing with friends.

## Run it

```sh
npm install
npm run dev      # local dev server at http://localhost:5173
npm run build    # production build in dist/
```

## How it plays (so far)

- You start with 2 kayaks, a truck and the shed. Each in-game day runs 5 real minutes (8:00 to 20:00).
- **Morning:** click boats to launch them. You carry kayaks from the shed. The truck tows motorized boats to the ramp on their trailers, one at a time.
- **Daytime:** customers walk up and say which boat they want, then wait at the dock. Click one to check them out. Their bubble turns green when a matching boat is ready.
- **Evening:** click boats at the dock to put them away, then close for the night. Any boat left out has a 35% chance of damage and can't be rented until it is repaired.
- **After closing:** see the day's results, repair or sell boats, and buy more (up to 8).

| Boat | Price | Rental | Fare | Stored |
| --- | --- | --- | --- | --- |
| Kayak | $300 | 2 hours | $30 | Shed |
| Jet ski | $900 | 1 hour | $60 | Trailer |
| Pontoon | $3,200 | 3 hours | $165 | Trailer |
| Ski boat | $4,000 | 2 hours | $170 | Trailer |

## Tech

- [Phaser 4](https://phaser.io/) for the game, TypeScript, Vite for builds.
- All sprites are placeholder pixel art drawn in code (`src/scenes/BootScene.ts`) until real sprite sheets replace them.
- Tuning numbers (day length, boat prices, damage chance) live in `src/config.ts`. Fleet and money rules live in `src/fleet.ts`.

## Known gaps

- Progress isn't saved, so reloading the page starts a new season.
- Player-set prices, weather, reputation and the end of the season come next (see the plan doc).
