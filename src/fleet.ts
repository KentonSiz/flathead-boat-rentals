// Fleet and money rules, kept free of Phaser so they are easy to follow and tune.
import {
  BOAT_CLASSES,
  BOAT_TYPES,
  BoatClass,
  LAST_RETURN_HOUR,
  LEFT_OUT_DAMAGE_CHANCE,
  MAX_FLEET,
  REPAIR_COST_MAX,
  REPAIR_COST_MIN,
  RESALE_SHARE,
  STARTING_FLEET,
} from './config';

export interface OwnedBoat {
  id: number;
  type: BoatClass;
  name: string;
  /** Repair bill in dollars. Above 0 means damaged, and it can't be rented until paid. */
  repairCost: number;
}

export function startingFleet(): OwnedBoat[] {
  return STARTING_FLEET.reduce<OwnedBoat[]>((fleet, type) => withBoat(fleet, type), []);
}

/** Returns the fleet with one more boat, named with the lowest free number in its class. */
export function withBoat(fleet: OwnedBoat[], type: BoatClass): OwnedBoat[] {
  const names = new Set(fleet.map((b) => b.name));
  let n = 1;
  while (names.has(`${BOAT_TYPES[type].name} ${n}`)) n++;
  const id = Math.max(0, ...fleet.map((b) => b.id)) + 1;
  return [...fleet, { id, type, name: `${BOAT_TYPES[type].name} ${n}`, repairCost: 0 }];
}

export function canBuy(fleet: OwnedBoat[], cash: number, type: BoatClass): boolean {
  return fleet.length < MAX_FLEET && cash >= BOAT_TYPES[type].buyPrice;
}

/** Your last boat can't be sold. A damaged boat sells for less, by the cost of its repair. */
export function canSell(fleet: OwnedBoat[]): boolean {
  return fleet.length > 1;
}

export function resaleValue(boat: OwnedBoat): number {
  return Math.max(0, Math.round(BOAT_TYPES[boat.type].buyPrice * RESALE_SHARE) - boat.repairCost);
}

/** With no working boat you can repair on credit, so a bad night can never end the game. */
export function canRepair(fleet: OwnedBoat[], cash: number, boat: OwnedBoat): boolean {
  return cash >= boat.repairCost || fleet.every((b) => b.repairCost > 0);
}

/** Rolls for damage on each boat left out. Changes the boats, and returns the damaged ones. */
export function rollOvernightDamage(leftOut: OwnedBoat[], random: () => number = Math.random): OwnedBoat[] {
  return leftOut.filter((boat) => {
    if (random() >= LEFT_OUT_DAMAGE_CHANCE) return false;
    const share = REPAIR_COST_MIN + random() * (REPAIR_COST_MAX - REPAIR_COST_MIN);
    boat.repairCost = Math.max(5, Math.round((BOAT_TYPES[boat.type].buyPrice * share) / 5) * 5);
    return true;
  });
}

/** Whether a rental starting at this hour is due back in time to be put away. */
export function fitsBeforeClose(type: BoatClass, hour: number): boolean {
  return hour + BOAT_TYPES[type].rentalHours <= LAST_RETURN_HOUR;
}

/**
 * What the next customer wants, or null when it is too late in the day to rent it.
 * Mostly classes you can rent out, plus the odd request that hints at what to buy next.
 */
export function pickRequest(fleet: OwnedBoat[], hour: number, random: () => number = Math.random): BoatClass | null {
  const options = BOAT_CLASSES.map((type) => {
    const working = fleet.filter((b) => b.type === type && b.repairCost === 0).length;
    return { type, weight: working > 0 ? 1 + working : 0.25 };
  });
  let roll = random() * options.reduce((sum, o) => sum + o.weight, 0);
  for (const o of options) if ((roll -= o.weight) < 0) return fitsBeforeClose(o.type, hour) ? o.type : null;
  return null;
}

/** Average in-game hours between customers. A bigger fleet draws a bigger crowd. */
export function arrivalGapHours(fleet: OwnedBoat[]): number {
  return 0.75 / (1 + 0.2 * Math.max(0, fleet.length - 2));
}
