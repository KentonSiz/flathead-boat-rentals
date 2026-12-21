// Core tuning values. See the plan doc for where these numbers came from.

/** Native game resolution; scaled up with crisp pixels. */
export const GAME_WIDTH = 480;
export const GAME_HEIGHT = 270;
export const TILE = 16;

/** One in-game day lasts 5 real minutes. */
export const DAY_LENGTH_MS = 5 * 60 * 1000;
/** In-game clock: the dock is open 8:00 to 20:00. */
export const OPEN_HOUR = 8;
export const CLOSE_HOUR = 20;

export const SEASON_DAYS = 30;
export const STARTING_CASH = 500;

export interface BoatType {
  id: string;
  name: string;
  buyPrice: number;
  ratePerHour: number;
  capacity: number;
  upkeepPerDay: number;
}

export const BOAT_TYPES: Record<string, BoatType> = {
  rowboat: { id: 'rowboat', name: 'Rowboat', buyPrice: 200, ratePerHour: 10, capacity: 2, upkeepPerDay: 2 },
  kayak: { id: 'kayak', name: 'Kayak', buyPrice: 300, ratePerHour: 12, capacity: 1, upkeepPerDay: 1 },
  pedal: { id: 'pedal', name: 'Pedal boat', buyPrice: 600, ratePerHour: 18, capacity: 4, upkeepPerDay: 4 },
  sailboat: { id: 'sailboat', name: 'Sailboat', buyPrice: 2000, ratePerHour: 40, capacity: 4, upkeepPerDay: 10 },
  motorboat: { id: 'motorboat', name: 'Motorboat', buyPrice: 3500, ratePerHour: 60, capacity: 6, upkeepPerDay: 20 },
};

/** Converts elapsed day time (ms) to in-game hours, e.g. 8.5 = 8:30. */
export function gameHour(elapsedMs: number): number {
  return OPEN_HOUR + (elapsedMs / DAY_LENGTH_MS) * (CLOSE_HOUR - OPEN_HOUR);
}

/** Real milliseconds that one in-game hour takes. */
export const MS_PER_GAME_HOUR = DAY_LENGTH_MS / (CLOSE_HOUR - OPEN_HOUR);

export function formatClock(hour: number): string {
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}
