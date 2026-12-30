import Phaser from 'phaser';
import {
  BOAT_TYPES,
  BoatClass,
  BoatType,
  CLOSE_HOUR,
  DAY_LENGTH_MS,
  GAME_HEIGHT,
  GAME_WIDTH,
  LEFT_OUT_DAMAGE_CHANCE,
  MS_PER_GAME_HOUR,
  PATIENCE_HOURS,
  REMINDER_HOUR,
  TILE,
  formatClock,
  gameHour,
} from '../config';
import { OwnedBoat, arrivalGapHours, fitsBeforeClose, pickRequest, rollOvernightDamage } from '../fleet';
import { button, label, setupCamera } from '../ui';
import type { DayResults } from './DayEndScene';

const COLS = GAME_WIDTH / TILE; // 30
const ROWS = Math.ceil(GAME_HEIGHT / TILE); // 17
const SHORE_ROW = 10; // sand row; water above, grass below
const PATH_ROW = 13;
const DOCK_COL = 14;
const DOCK_TOP_ROW = 3;

const DOCK_X = DOCK_COL * TILE + TILE / 2; // 232
const PATH_Y = PATH_ROW * TILE + 6;
const SIGN_X = 150; // customers stop here and say what they want
const QUEUE_Y = SHORE_ROW * TILE + 10;
const QUEUE_SPOTS = 5;
const QUEUE_GAP = 40;

const RACK_X = 288;
const RACK_Y = 188;
const YOU_HOME = { x: 246, y: 206 };

const RAMP_X = 372;
const RAMP_BOAT_Y = 162; // where the trailer sits in the water
const LOT_X = 318; // first trailer slot
const LOT_GAP = 21;
const LOT_Y = 246;
const ROAD_Y = 216;
const HITCH = 22; // distance from truck to trailer
const TRUCK_HOME = { x: 296, y: 240 };

const UP = -Math.PI / 2;
const DOWN = Math.PI / 2;

const SHIRT_COLORS = [0xe74c3c, 0x3498db, 0xf1c40f, 0x9b59b6, 0x1abc9c, 0xe67e22];

interface Point {
  x: number;
  y: number;
}

/**
 * stored -> (queued) moving -> docked -> boarding -> out -> returning -> docked -> (queued) moving -> stored.
 * A queued boat keeps its stored or docked state until the worker gets to it.
 */
type BoatState = 'stored' | 'launching' | 'docked' | 'boarding' | 'out' | 'returning' | 'storing';

interface Boat {
  owned: OwnedBoat;
  type: BoatType;
  sprite: Phaser.GameObjects.Image;
  trailer: Phaser.GameObjects.Image | null;
  mark: Phaser.GameObjects.Text;
  state: BoatState;
  queued: boolean;
  berth: Point;
  home: Point;
  path: Point[];
  dueAt: number;
}

interface Customer {
  sprite: Phaser.GameObjects.Image;
  bubble: Phaser.GameObjects.Text;
  tail: Phaser.GameObjects.Image;
  bar: Phaser.GameObjects.Rectangle;
  want: BoatClass;
  state: 'arriving' | 'asking' | 'toDock' | 'waiting' | 'boarding' | 'leaving';
  path: Point[];
  until: number; // day-elapsed ms when the current pause or wait ends
  boat: Boat | null;
}

/** One step of a job; gets the frame time and returns true once finished. */
type Step = (dt: number) => boolean;

/** Moves a thing along its path and returns true when it has arrived. */
function advance(thing: Point, path: Point[], speed: number, dt: number): boolean {
  let left = (speed * dt) / 1000;
  while (path.length) {
    const dx = path[0].x - thing.x;
    const dy = path[0].y - thing.y;
    const dist = Math.hypot(dx, dy);
    if (dist > left) {
      thing.x += (dx / dist) * left;
      thing.y += (dy / dist) * left;
      return false;
    }
    left -= dist;
    thing.x = path[0].x;
    thing.y = path[0].y;
    path.shift();
  }
  return true;
}

/**
 * The main play scene: one 5-minute real-time day at the dock.
 * Launch boats, check customers out, and put everything away before closing.
 */
export class LakeScene extends Phaser.Scene {
  private elapsed = 0;
  private over = false;
  private boats: Boat[] = [];
  private customers: Customer[] = [];
  private nextSpawnAt = 0;
  private stats = { revenue: 0, served: 0, lost: 0 };
  private missed: Partial<Record<BoatClass, number>> = {};

  /** You carry kayaks between the shed and the dock, one at a time. */
  private you!: Phaser.GameObjects.Image;
  private yourJobs: Boat[] = [];
  private yourSteps: Step[] = [];
  /** The truck tows motorized boats between the trailer lot and the ramp, one at a time. */
  private truck!: Phaser.GameObjects.Image;
  private truckAngle = UP;
  private truckJobs: Boat[] = [];
  private truckSteps: Step[] = [];
  private hitched: Boat | null = null;
  private onTrailer = false; // whether the hitched trailer has its boat aboard

  private hud!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private dusk!: Phaser.GameObjects.Rectangle;
  private confirmCloseUntil = 0;
  private reminded = false;

  constructor() {
    super('Lake');
  }

  create() {
    this.elapsed = 0;
    this.over = false;
    this.boats = [];
    this.customers = [];
    this.stats = { revenue: 0, served: 0, lost: 0 };
    this.missed = {};
    this.nextSpawnAt = 6000;
    this.yourJobs = [];
    this.yourSteps = [];
    this.truckJobs = [];
    this.truckSteps = [];
    this.truckAngle = UP;
    this.hitched = null;
    this.onTrailer = false;
    this.confirmCloseUntil = 0;
    this.reminded = false;

    setupCamera(this);
    this.drawWorld();
    this.addFleet(this.registry.get('fleet') as OwnedBoat[]);
    this.you = this.add.image(YOU_HOME.x, YOU_HOME.y, 'owner').setDepth(12);
    this.truck = this.add.image(TRUCK_HOME.x, TRUCK_HOME.y, 'truck').setDepth(9);

    this.dusk = this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x0b1538).setOrigin(0).setDepth(50).setAlpha(0);
    const plate = { backgroundColor: '#0b1a26cc', padding: { x: 4, y: 3 } };
    this.hud = label(this, 4, 4, '', plate).setDepth(100);
    this.toast = label(this, GAME_WIDTH / 2, 30, '', { ...plate, fontSize: '8px' }).setOrigin(0.5).setDepth(100);
    button(this, GAME_WIDTH - 4, 4, 'Close for the night', true, () => this.tryClose()).setOrigin(1, 0).setDepth(100);
    this.say('Click your boats to get them on the water');
  }

  update(_time: number, delta: number) {
    this.step(Math.min(delta, 100));
  }

  /** Advances the whole day by dt ms. Everything that moves is driven from here. */
  private step(dt: number) {
    if (this.over) return;
    this.elapsed += dt;

    this.updateArrivals();
    // Copy, because customers can leave the list as they update.
    for (const c of [...this.customers]) this.updateCustomer(c, dt);
    this.updateYou(dt);
    this.updateTruck(dt);
    for (const b of this.boats) this.updateBoat(b, dt);
    this.updateHud();

    if (this.elapsed >= DAY_LENGTH_MS) this.endDay();
  }

  private get hour() {
    return gameHour(this.elapsed);
  }

  // ---------- World ----------

  private drawWorld() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        let key = 'grass';
        if (r < 4) key = 'water-deep';
        else if (r < SHORE_ROW) key = 'water';
        else if (r === SHORE_ROW) key = 'sand';
        else if (r === PATH_ROW) key = 'path';
        this.add.image(c * TILE, r * TILE, key).setOrigin(0);
      }
    }
    // Path from the main trail up to the dock.
    for (let r = SHORE_ROW + 1; r < PATH_ROW; r++) this.add.image(DOCK_COL * TILE, r * TILE, 'path').setOrigin(0);

    // Wild Horse Island on the horizon.
    const g = this.add.graphics();
    g.fillStyle(0xd8c08a).fillEllipse(400, 40, 90, 30);
    g.fillStyle(0x3c6e2e).fillEllipse(400, 38, 78, 22);
    for (let i = 0; i < 6; i++) this.add.image(370 + i * 11, 26 + (i % 2) * 5, 'pine').setOrigin(0.5, 0).setScale(0.6);

    // Boat ramp, and the gravel lot where trailers are kept.
    g.fillStyle(0x9aa0a3).fillRect(RAMP_X - 11, 150, 22, PATH_ROW * TILE - 150);
    g.fillStyle(0x6f8e9e).fillRect(RAMP_X - 11, 150, 22, 10);
    g.fillStyle(0x858b8e);
    for (let y = 164; y < PATH_ROW * TILE; y += 6) g.fillRect(RAMP_X - 11, y, 22, 1);
    g.fillStyle(0x8f8a7e).fillRect(284, (PATH_ROW + 1) * TILE, GAME_WIDTH - 284, GAME_HEIGHT);
    g.fillStyle(0xa8a296);
    for (let i = 0; i <= 8; i++) g.fillRect(LOT_X + (i - 0.5) * LOT_GAP - 0.5, LOT_Y - 13, 1, 28);

    // Dock reaching into the lake.
    for (let r = DOCK_TOP_ROW; r <= SHORE_ROW; r++) this.add.image(DOCK_COL * TILE, r * TILE, 'dock').setOrigin(0);

    // Shed with the kayak rack beside it. Clicking the shed fetches the next kayak.
    g.fillStyle(0x6b4424).fillRect(RACK_X - 6, RACK_Y - 6, 68, 2).fillRect(RACK_X - 6, RACK_Y + 5, 68, 2);
    this.add
      .image(250, 174, 'shed')
      .setOrigin(0)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => {
        const next = this.boats.find((b) => !b.type.motorized && b.state === 'stored' && !b.queued && !b.owned.repairCost);
        if (next) this.clickBoat(next);
        else this.say('No more kayaks to bring out');
      });
    this.add.image(4 * TILE, (PATH_ROW - 1) * TILE, 'cherries').setOrigin(0);
    label(this, SIGN_X, PATH_Y + 14, 'BOAT RENTALS', { fontSize: '7px', color: '#5a3a1e', backgroundColor: '#e8d4a2', padding: { x: 3, y: 1 } }).setOrigin(0.5, 0);

    // Pines along the bottom edge.
    for (let c = 0; c < 17; c += 2) {
      if (c > 5 && c < 12) continue;
      this.add.image(c * TILE + Phaser.Math.Between(-3, 3), (ROWS - 2) * TILE + Phaser.Math.Between(-4, 2), 'pine').setOrigin(0);
    }
  }

  private addFleet(fleet: OwnedBoat[]) {
    let racked = 0;
    let parked = 0;
    fleet.forEach((owned, i) => {
      const type = BOAT_TYPES[owned.type];
      const home = type.motorized
        ? { x: LOT_X + parked++ * LOT_GAP, y: LOT_Y }
        : { x: RACK_X + racked++ * 8, y: RACK_Y };
      // Fill berths from the shore outward, alternating sides of the dock.
      const berth = { x: DOCK_X + (i % 2 ? -1 : 1) * 17, y: 136 - Math.floor(i / 2) * 24 };
      const trailer = type.motorized ? this.add.image(home.x, home.y, 'trailer').setDepth(6) : null;
      const sprite = this.add.image(home.x, home.y, owned.type).setDepth(7);
      // Small boats get a bigger click area than their art.
      const padX = type.motorized ? Math.max(2, (18 - sprite.width) / 2) : 1.5;
      sprite.setInteractive({
        hitArea: new Phaser.Geom.Rectangle(-padX, -3, sprite.width + padX * 2, sprite.height + 6),
        hitAreaCallback: Phaser.Geom.Rectangle.Contains,
        useHandCursor: true,
      });
      const mark = label(this, 0, 0, '', { fontSize: '7px', padding: { x: 2, y: 1 } }).setOrigin(0.5).setDepth(20).setVisible(false);
      const boat: Boat = { owned, type, sprite, trailer, mark, state: 'stored', queued: false, berth, home, path: [], dueAt: 0 };
      sprite.on('pointerdown', () => this.clickBoat(boat));
      this.boats.push(boat);
    });
  }

  // ---------- Boats ----------

  /** Queues a boat to be launched or put away, or cancels it if it is still queued. */
  private clickBoat(b: Boat) {
    const jobs = b.type.motorized ? this.truckJobs : this.yourJobs;
    if (b.queued) {
      b.queued = false;
      jobs.splice(jobs.indexOf(b), 1);
      this.say(`${b.owned.name}: cancelled`);
    } else if (b.state === 'stored' && b.owned.repairCost) {
      this.say(`${b.owned.name} is damaged. Repair it on the evening screen`);
    } else if (b.state === 'stored' || b.state === 'docked') {
      b.queued = true;
      jobs.push(b);
      const verb = b.state === 'stored' ? 'Launching' : 'Putting away';
      this.say(`${verb} ${b.owned.name}`);
    } else if (b.state === 'out' || b.state === 'returning') {
      this.say(b.state === 'out' ? `${b.owned.name} is due back at ${formatClock(gameHour(b.dueAt))}` : `${b.owned.name} is on its way back`);
    }
  }

  private updateBoat(b: Boat, dt: number) {
    const inWater = b.state !== 'stored' && !(this.hitched === b && this.onTrailer) && b.path.length > 0;
    if (inWater) {
      const speed = b.state === 'out' ? b.type.speed : 65;
      const from = { x: b.sprite.x, y: b.sprite.y };
      const arrived = advance(b.sprite, b.path, speed, dt);
      const dx = b.sprite.x - from.x;
      const dy = b.sprite.y - from.y;
      if (Math.hypot(dx, dy) > 0.01) b.sprite.setRotation(Math.atan2(dy, dx) - UP);
      if (arrived) this.boatArrived(b);
    }
    if (b.state === 'out' && this.elapsed >= b.dueAt) {
      b.state = 'returning';
      b.path = [{ x: this.clearX(b), y: b.berth.y }, { ...b.berth }];
    }

    let mark = '';
    if (b.owned.repairCost) mark = '✕';
    else if (b.queued) mark = '…';
    b.mark
      .setVisible(mark !== '')
      .setText(mark)
      .setBackgroundColor(b.owned.repairCost ? '#b3322a' : '#8a6a00')
      .setPosition(b.sprite.x, b.sprite.y - b.sprite.height / 2 - 4);
  }

  private boatArrived(b: Boat) {
    if (b.state === 'out') {
      b.path = [this.wanderPoint(b)];
    } else if (b.state === 'launching') {
      this.moor(b);
    } else if (b.state === 'returning') {
      this.moor(b);
      this.collectFare(b);
      this.say(`${b.owned.name} is back: +$${this.fare(b)}`);
      this.addCustomer({ x: DOCK_X, y: b.berth.y }, b.owned.type, 'leaving', 'Thanks!');
    }
  }

  private moor(b: Boat) {
    b.state = 'docked';
    b.path = [];
    b.sprite.setPosition(b.berth.x, b.berth.y).setRotation(0);
  }

  private fare(b: Boat) {
    return b.type.ratePerHour * b.type.rentalHours;
  }

  private collectFare(b: Boat) {
    this.addCash(this.fare(b));
    this.stats.revenue += this.fare(b);
  }

  /** Open water beside the boat's berth. */
  private clearX(b: Boat) {
    return b.berth.x < DOCK_X ? 188 : 276;
  }

  /** A random spot on the boat's own side of the dock, clear of the island and ramp. */
  private wanderPoint(b: Boat): Point {
    const left = b.berth.x < DOCK_X;
    return {
      x: left ? Phaser.Math.Between(14, 188) : Phaser.Math.Between(280, 466),
      y: left ? Phaser.Math.Between(46, 146) : Phaser.Math.Between(66, 138),
    };
  }

  /** The way by water between a boat's berth and the ramp, going round the dock's end. */
  private rampRoute(b: Boat): Point[] {
    const x = this.clearX(b);
    const around = b.berth.x < DOCK_X ? [{ x, y: 36 }, { x: 276, y: 36 }] : [];
    return [{ ...b.berth }, { x, y: b.berth.y }, ...around, { x: RAMP_X, y: 136 }, { x: RAMP_X, y: RAMP_BOAT_Y }];
  }

  // ---------- Carrying kayaks ----------

  private updateYou(dt: number) {
    this.runSteps(this.yourSteps, dt);
    if (this.yourSteps.length) return;
    const b = this.yourJobs.shift();
    if (b) this.yourSteps = this.carrySteps(b);
    else advance(this.you, [{ ...YOU_HOME }], 70, dt);
  }

  private carrySteps(b: Boat): Step[] {
    const toRack = [{ x: DOCK_X, y: 204 }, { x: b.home.x, y: 204 }];
    const toBerth = [{ x: DOCK_X, y: 204 }, { x: DOCK_X, y: b.berth.y }];
    const launching = b.state === 'stored';
    const walk = (path: Point[], carrying: boolean): Step => (dt) => {
      const done = advance(this.you, path, 75, dt);
      if (carrying) b.sprite.setPosition(this.you.x, this.you.y - 6).setRotation(Math.PI / 2);
      return done;
    };
    const pickUp = this.once(() => {
      b.queued = false;
      b.state = launching ? 'launching' : 'storing';
    });
    const putDown = this.once(() => {
      if (launching) this.moor(b);
      else this.stow(b);
    });
    // Coming off the dock, walk down it first; from the grass, go straight across.
    const first = launching ? [{ x: b.home.x, y: 204 }] : toBerth;
    if (launching && this.you.y < 200) first.unshift({ x: DOCK_X, y: 204 });
    return [walk(first, false), pickUp, walk(launching ? toBerth : toRack, true), putDown];
  }

  private stow(b: Boat) {
    b.state = 'stored';
    b.path = [];
    b.sprite.setPosition(b.home.x, b.home.y).setRotation(0);
    b.trailer?.setPosition(b.home.x, b.home.y).setRotation(0);
  }

  // ---------- Towing with the truck ----------

  private updateTruck(dt: number) {
    this.runSteps(this.truckSteps, dt);
    if (!this.truckSteps.length) {
      const b = this.truckJobs.shift();
      if (b) this.truckSteps = this.towSteps(b);
      else if (this.truck.y !== TRUCK_HOME.y) this.truckSteps = [this.drive([{ x: TRUCK_HOME.x, y: ROAD_Y }]), this.turn(DOWN), this.drive([{ ...TRUCK_HOME }])];
    }
    this.truck.setRotation(this.truckAngle - UP);
    const b = this.hitched;
    if (!b?.trailer) return;
    b.trailer
      .setPosition(this.truck.x - Math.cos(this.truckAngle) * HITCH, this.truck.y - Math.sin(this.truckAngle) * HITCH)
      .setRotation(this.truckAngle - UP);
    if (this.onTrailer) b.sprite.setPosition(b.trailer.x, b.trailer.y).setRotation(b.trailer.rotation);
  }

  private towSteps(b: Boat): Step[] {
    const launching = b.state === 'stored';
    const slot = { x: b.home.x, y: b.home.y - HITCH };
    const hitch = this.once(() => {
      b.queued = false;
      b.state = launching ? 'launching' : 'storing';
      this.hitched = b;
      this.onTrailer = launching;
      if (!launching) b.path = this.rampRoute(b);
    });
    const atRamp: Step[] = launching
      ? [
          this.once(() => {
            this.onTrailer = false;
            b.path = this.rampRoute(b).reverse();
          }),
        ]
      : [() => b.path.length === 0, this.once(() => (this.onTrailer = true))];
    const unhitch = this.once(() => {
      this.hitched = null;
      this.onTrailer = false;
      if (launching) b.trailer?.setPosition(b.home.x, b.home.y).setRotation(0);
      else this.stow(b);
    });
    return [
      this.drive([{ x: this.truck.x, y: ROAD_Y }, { x: slot.x, y: ROAD_Y }]),
      this.turn(UP),
      this.drive([slot], true),
      hitch,
      this.drive([{ x: slot.x, y: ROAD_Y }, { x: RAMP_X, y: ROAD_Y }]),
      this.turn(DOWN),
      this.drive([{ x: RAMP_X, y: RAMP_BOAT_Y + HITCH }], true),
      ...atRamp,
      this.drive([{ x: RAMP_X, y: ROAD_Y }, { x: slot.x, y: ROAD_Y }]),
      this.turn(UP),
      this.drive([slot], true),
      unhitch,
    ];
  }

  /** Drives along a path. In reverse, the truck keeps facing the way it already does. */
  private drive(path: Point[], reverse = false): Step {
    return (dt) => {
      const from = { x: this.truck.x, y: this.truck.y };
      const done = advance(this.truck, path, reverse ? 45 : 95, dt);
      const dx = this.truck.x - from.x;
      const dy = this.truck.y - from.y;
      if (!reverse && Math.hypot(dx, dy) > 0.01) this.steer(Math.atan2(dy, dx), dt);
      return done;
    };
  }

  private turn(angle: number): Step {
    return (dt) => this.steer(angle, dt);
  }

  private steer(angle: number, dt: number): boolean {
    this.truckAngle = Phaser.Math.Angle.RotateTo(this.truckAngle, angle, dt * 0.006);
    return Math.abs(Phaser.Math.Angle.Wrap(this.truckAngle - angle)) < 0.001;
  }

  private once(run: () => void): Step {
    return () => {
      run();
      return true;
    };
  }

  private runSteps(steps: Step[], dt: number) {
    if (steps.length && steps[0](dt)) steps.shift();
  }

  // ---------- Customers ----------

  private updateArrivals() {
    if (this.elapsed < this.nextSpawnAt) return;
    const fleet = this.boats.map((b) => b.owned);
    this.nextSpawnAt = this.elapsed + arrivalGapHours(fleet) * Phaser.Math.FloatBetween(0.6, 1.4) * MS_PER_GAME_HOUR;
    const queueing = this.customers.filter((c) => c.state !== 'leaving' && c.state !== 'boarding').length;
    const want = pickRequest(fleet, this.hour);
    if (want && queueing < QUEUE_SPOTS) this.addCustomer({ x: -10, y: PATH_Y }, want, 'arriving', '');
  }

  private addCustomer(at: Point, want: BoatClass, state: 'arriving' | 'leaving', says: string) {
    const c: Customer = {
      sprite: this.add.image(at.x, at.y, 'person').setTint(Phaser.Utils.Array.GetRandom(SHIRT_COLORS)).setDepth(11),
      bubble: label(this, 0, 0, '', { fontSize: '7px', color: '#1b2f45', backgroundColor: '#ffffff', padding: { x: 3, y: 2 } }).setOrigin(0.5, 1).setDepth(31),
      tail: this.add.image(0, 0, 'bubble-tail').setOrigin(0.5, 0).setDepth(31),
      bar: this.add.rectangle(0, 0, 20, 2, 0x5fbf6a).setOrigin(0, 0.5).setDepth(31).setVisible(false),
      want,
      state,
      path: state === 'arriving' ? [{ x: SIGN_X, y: PATH_Y }] : [],
      until: Infinity,
      boat: null,
    };
    this.customers.push(c);
    for (const target of [c.sprite, c.bubble]) {
      target.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.checkOut(c));
    }
    if (state === 'leaving') this.sendAway(c, says);
  }

  private updateCustomer(c: Customer, dt: number) {
    const type = BOAT_TYPES[c.want];
    if (c.state === 'toDock' || c.state === 'waiting') {
      // Keep closing up the line as people ahead are served.
      const place = this.customers.filter((x) => x.state === 'toDock' || x.state === 'waiting').indexOf(c);
      const spot = { x: DOCK_X - 14 - place * QUEUE_GAP, y: QUEUE_Y };
      // Along the trail first, then up to the dock.
      const onTrail = c.sprite.y === PATH_Y && c.sprite.x !== spot.x;
      c.path = onTrail ? [{ x: spot.x, y: PATH_Y }, spot] : [spot];
    }
    const arrived = advance(c.sprite, c.path, 42, dt);

    if (c.state === 'arriving' && arrived) {
      c.state = 'asking';
      c.until = this.elapsed + 2200;
      const an = `a ${type.name.toLowerCase()}`;
      const hours = `${type.rentalHours} hour${type.rentalHours > 1 ? 's' : ''}`;
      this.speak(c, Phaser.Utils.Array.GetRandom([`Can I rent ${an} for ${hours}?`, `I'd like ${an}, please!`, `Got ${an} free?`]));
    } else if (c.state === 'asking' && this.elapsed >= c.until) {
      if (this.boats.some((b) => b.owned.type === c.want && !b.owned.repairCost)) {
        c.state = 'toDock';
        c.until = Infinity;
        this.speak(c, type.name);
      } else {
        this.missed[c.want] = (this.missed[c.want] ?? 0) + 1;
        this.sendAway(c, `No ${type.name.toLowerCase()}s? Next time!`);
      }
    } else if (c.state === 'toDock' && arrived) {
      c.state = 'waiting';
      c.until = this.elapsed + PATIENCE_HOURS * MS_PER_GAME_HOUR;
    } else if (c.state === 'waiting' && this.elapsed >= c.until) {
      this.stats.lost++;
      this.say(`A customer got tired of waiting for a ${type.name.toLowerCase()}`);
      this.sendAway(c, 'Too slow!');
    } else if (c.state === 'waiting' && !fitsBeforeClose(c.want, this.hour)) {
      this.stats.lost++;
      this.sendAway(c, 'Too late now!');
    } else if (c.state === 'boarding' && arrived && c.boat) {
      const b = c.boat;
      b.state = 'out';
      b.dueAt = this.elapsed + type.rentalHours * MS_PER_GAME_HOUR;
      b.path = [{ x: this.clearX(b), y: b.berth.y }];
      this.removeCustomer(c);
      return;
    } else if (c.state === 'leaving' && arrived) {
      this.removeCustomer(c);
      return;
    }

    this.placeBubble(c);
  }

  private speak(c: Customer, text: string) {
    c.bubble.setText(text);
  }

  private placeBubble(c: Customer) {
    const { x, y } = c.sprite;
    const shown = c.bubble.text !== '';
    const ready = c.state === 'waiting' && this.freeBoat(c.want) !== undefined;
    c.bubble
      .setVisible(shown)
      .setPosition(Math.max(x, c.bubble.width / 2 + 2), y - 10)
      .setBackgroundColor(ready ? '#b6f0b0' : '#ffffff');
    c.tail.setVisible(shown).setPosition(x, y - 10).setTint(ready ? 0xb6f0b0 : 0xffffff);
    c.bar.setVisible(c.state === 'waiting');
    if (c.state === 'waiting') {
      const left = (c.until - this.elapsed) / (PATIENCE_HOURS * MS_PER_GAME_HOUR);
      c.bar.setPosition(x - 10, y + 8).setSize(20 * left, 2).setFillStyle(left > 0.35 ? 0x5fbf6a : 0xd8432f);
    }
  }

  private freeBoat(want: BoatClass) {
    return this.boats.find((b) => b.owned.type === want && b.state === 'docked' && !b.queued);
  }

  /** Hands the customer a boat of the class they asked for, if one is at the dock. */
  private checkOut(c: Customer) {
    if (c.state !== 'waiting') return;
    const type = BOAT_TYPES[c.want];
    const boat = this.freeBoat(c.want);
    if (!boat) {
      const inStorage = this.boats.some((b) => b.owned.type === c.want && b.state === 'stored' && !b.owned.repairCost);
      this.say(inStorage ? `Launch a ${type.name.toLowerCase()} first` : `No ${type.name.toLowerCase()} at the dock right now`);
      return;
    }
    boat.state = 'boarding';
    c.boat = boat;
    c.state = 'boarding';
    c.path = [{ x: DOCK_X, y: QUEUE_Y }, { x: DOCK_X, y: boat.berth.y }];
    this.speak(c, '');
    this.stats.served++;
    this.say(`${boat.owned.name} rented for ${type.rentalHours}h ($${this.fare(boat)})`);
  }

  private sendAway(c: Customer, says: string) {
    c.state = 'leaving';
    const { y } = c.sprite;
    const viaDock = y < QUEUE_Y ? [{ x: DOCK_X, y: PATH_Y }] : [];
    c.path = [...viaDock, { x: viaDock.length ? DOCK_X : c.sprite.x, y: PATH_Y }, { x: -20, y: PATH_Y }];
    this.speak(c, says);
  }

  private removeCustomer(c: Customer) {
    for (const o of [c.sprite, c.bubble, c.tail, c.bar]) o.destroy();
    this.customers = this.customers.filter((x) => x !== c);
  }

  // ---------- End of the day ----------

  /** Boats that would spend the night outside if the day ended now. */
  private notAway() {
    return this.boats.filter((b) => b.state !== 'stored' && b.state !== 'storing');
  }

  private tryClose() {
    const onWater = this.boats.filter((b) => b.state === 'out' || b.state === 'returning' || b.state === 'boarding').length;
    if (onWater) {
      this.say(`Can't close yet: ${onWater} ${onWater > 1 ? 'boats are' : 'boat is'} still rented out`);
      return;
    }
    const out = this.notAway().length;
    const early = this.hour < REMINDER_HOUR;
    if ((out || early) && this.elapsed >= this.confirmCloseUntil) {
      this.confirmCloseUntil = this.elapsed + 5000;
      const risk = `${out} not put away, each with a ${Math.round(LEFT_OUT_DAMAGE_CHANCE * 100)}% chance of damage`;
      this.say(out ? `${risk}. Click again to close anyway` : 'It is still early. Click again to end the day');
      return;
    }
    this.endDay();
  }

  private endDay() {
    if (this.over) return;
    this.over = true;
    const leftOut = this.notAway();
    // Boats still on the lake limp in after dark: they pay, but nobody puts them away.
    for (const b of leftOut) if (b.state === 'out' || b.state === 'returning' || b.state === 'boarding') this.collectFare(b);
    const upkeep = this.boats.reduce((sum, b) => sum + b.type.upkeepPerDay, 0);
    this.addCash(-upkeep);
    const damaged = rollOvernightDamage(leftOut.map((b) => b.owned));
    const waiting = this.customers.filter((c) => c.state === 'toDock' || c.state === 'waiting').length;
    const results: DayResults = {
      ...this.stats,
      lost: this.stats.lost + waiting,
      upkeep,
      missed: this.missed,
      leftOut: leftOut.map((b) => b.owned.name),
      damaged: damaged.map((b) => b.name),
    };
    this.scene.start('DayEnd', results);
  }

  private addCash(amount: number) {
    this.registry.set('cash', (this.registry.get('cash') as number) + amount);
  }

  // ---------- HUD ----------

  private say(msg: string) {
    this.toast.setText(msg);
  }

  private updateHud() {
    const day = this.registry.get('day') as number;
    const cash = this.registry.get('cash') as number;
    const away = this.boats.length - this.notAway().length;
    this.hud.setText(`Day ${day}  ${formatClock(this.hour)}  $${cash}  Put away ${away}/${this.boats.length}`);
    this.dusk.setAlpha(Phaser.Math.Clamp((this.hour - 17.5) / (CLOSE_HOUR - 17.5), 0, 1) * 0.45);
    if (!this.reminded && this.hour >= REMINDER_HOUR) {
      this.reminded = true;
      this.say(`Closing at ${formatClock(CLOSE_HOUR)}. Click boats at the dock to put them away`);
    }
  }
}
