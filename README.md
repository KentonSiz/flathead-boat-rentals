# Flathead Boat Rentals

A cozy top-down pixel-art tycoon game about running a boat rental dock on Flathead Lake, Montana. Browser game, built for playing with friends.

## Run it

```sh
npm install
npm run dev      # local dev server at http://localhost:5173
npm run build    # production build in dist/
```

## How it plays (so far)

- Each in-game day runs 5 real minutes (8:00 to 20:00 on the in-game clock).
- Customers walk up the trail and wait at the dock. Click one to rent them a free boat.
- Boats come back when the rental ends and pay out. Customers who wait too long leave.
- At the end of the day you see revenue, upkeep and cash, then start the next day.

## Tech

- [Phaser 4](https://phaser.io/) for the game, TypeScript, Vite for builds.
- All sprites are placeholder pixel art drawn in code (`src/scenes/BootScene.ts`) until real sprite sheets replace them.
- Tuning numbers (day length, boat prices and rates) live in `src/config.ts`.

## Known gaps

- Queue spots don't shuffle forward after a customer is served.
- Only one rowboat; buying boats, prices, weather, repairs and reputation come next (see the plan doc).
