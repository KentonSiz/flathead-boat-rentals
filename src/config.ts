// Core tuning values. See the plan doc for where these numbers came from.

/** Native game resolution; scaled up with crisp pixels. */
export const GAME_WIDTH = 480;
export const GAME_HEIGHT = 270;
/** Canvas pixels per game pixel. Art stays chunky while text stays readable. */
export const ZOOM = 3;
export const TILE = 16;

/** One in-game day lasts 5 real minutes. */
export const DAY_LENGTH_MS = 5 * 60 * 1000;
/** In-game clock: the dock is open 8:00 to 20:00. */
export const OPEN_HOUR = 8;
export const CLOSE_HOUR = 20;

export const SEASON_DAYS = 30;
export const STARTING_CASH = 500;

export type BoatClass = 'kayak' | 'jetski' | 'skiboat' | 'pontoon';

export interface BoatType {
  id: BoatClass;
  name: string;
  buyPrice: number;
  /** Every rental of this class lasts this many in-game hours. */
  rentalHours: number;
  ratePerHour: number;
  upkeepPerDay: number;
  /** Motorized boats live on a trailer and need the truck. Others live by the shed. */
  motorized: boolean;
  /** Cruising speed on the lake, in game pixels per second. */
  speed: number;
}

export const BOAT_TYPES: Record<BoatClass, BoatType> = {
  kayak: { id: 'kayak', name: 'Kayak', buyPrice: 300, rentalHours: 2, ratePerHour: 15, upkeepPerDay: 1, motorized: false, speed: 14 },
  jetski: { id: 'jetski', name: 'Jet ski', buyPrice: 900, rentalHours: 1, ratePerHour: 60, upkeepPerDay: 8, motorized: true, speed: 55 },
  skiboat: { id: 'skiboat', name: 'Ski boat', buyPrice: 4000, rentalHours: 2, ratePerHour: 85, upkeepPerDay: 20, motorized: true, speed: 42 },
  pontoon: { id: 'pontoon', name: 'Pontoon', buyPrice: 3200, rentalHours: 3, ratePerHour: 55, upkeepPerDay: 15, motorized: true, speed: 20 },
};
export const BOAT_CLASSES = Object.keys(BOAT_TYPES) as BoatClass[];

export const STARTING_FLEET: BoatClass[] = ['kayak', 'kayak'];
/** Berths on the dock, and so the most boats you can own. */
export const MAX_FLEET = 8;

/** Chance that a boat left out overnight gets damaged. */
export const LEFT_OUT_DAMAGE_CHANCE = 0.35;
/** Repair bills land between these shares of the boat's purchase price. */
export const REPAIR_COST_MIN = 0.15;
export const REPAIR_COST_MAX = 0.3;
/** Share of the purchase price you get back when selling. */
export const RESALE_SHARE = 0.5;

/** In-game hours a customer waits at the dock before giving up. */
export const PATIENCE_HOURS = 2;
/** Rentals must be due back by this hour, which leaves time to put boats away. */
export const LAST_RETURN_HOUR = 19.25;
/** When the game starts reminding you to put boats away. */
export const REMINDER_HOUR = 17;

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
