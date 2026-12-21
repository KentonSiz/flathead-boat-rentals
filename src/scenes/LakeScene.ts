import Phaser from 'phaser';
import {
  BOAT_TYPES,
  BoatType,
  DAY_LENGTH_MS,
  GAME_HEIGHT,
  GAME_WIDTH,
  MS_PER_GAME_HOUR,
  TILE,
  formatClock,
  gameHour,
} from '../config';

const COLS = GAME_WIDTH / TILE; // 30
const ROWS = Math.ceil(GAME_HEIGHT / TILE); // 17
const SHORE_ROW = 10; // sand row; water above, grass below
const PATH_ROW = 13;
const DOCK_COL = 14;
const DOCK_TOP_ROW = 5;

const SHIRT_COLORS = [0xe74c3c, 0x3498db, 0xf1c40f, 0x9b59b6, 0x1abc9c, 0xe67e22];

interface Boat {
  type: BoatType;
  sprite: Phaser.GameObjects.Image;
  berth: Phaser.Math.Vector2;
  rentedUntil: number | null; // day-elapsed ms when the rental ends
  pendingFare: number;
}

interface Customer {
  sprite: Phaser.GameObjects.Image;
  hours: number; // how long they want the boat
  leaveAt: number; // day-elapsed ms when they give up waiting
  state: 'walking' | 'waiting' | 'leaving';
}

/**
 * The main play scene: one 5-minute real-time day at the dock.
 * Click a waiting customer to rent them a free boat.
 */
export class LakeScene extends Phaser.Scene {
  private elapsed = 0;
  private boats: Boat[] = [];
  private customers: Customer[] = [];
  private nextSpawnAt = 0;
  private hud!: Phaser.GameObjects.Text;
  private toast!: Phaser.GameObjects.Text;
  private stats = { revenue: 0, served: 0, lost: 0 };

  constructor() {
    super('Lake');
  }

  create() {
    this.elapsed = 0;
    this.boats = [];
    this.customers = [];
    this.stats = { revenue: 0, served: 0, lost: 0 };
    this.nextSpawnAt = 3000;

    this.drawWorld();
    this.addBoat(BOAT_TYPES.rowboat);

    this.hud = this.add
      .text(4, 3, '', { fontFamily: 'monospace', fontSize: '10px', color: '#ffffff', backgroundColor: '#00000088', padding: { x: 3, y: 2 } })
      .setDepth(100);
    this.toast = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT - 14, 'Click a waiting customer to rent them a boat', {
        fontFamily: 'monospace',
        fontSize: '9px',
        color: '#ffffff',
        backgroundColor: '#00000088',
        padding: { x: 3, y: 2 },
      })
      .setOrigin(0.5)
      .setDepth(100);
  }

  update(_time: number, delta: number) {
    this.elapsed += delta;

    if (this.elapsed >= this.nextSpawnAt && this.elapsed < DAY_LENGTH_MS * 0.9) {
      this.spawnCustomer();
      // Roughly one customer every 0.3 to 0.8 in-game hours.
      this.nextSpawnAt = this.elapsed + Phaser.Math.Between(0.3 * MS_PER_GAME_HOUR, 0.8 * MS_PER_GAME_HOUR);
    }

    for (const c of this.customers) {
      if (c.state === 'waiting' && this.elapsed >= c.leaveAt) this.customerLeaves(c, true);
    }

    for (const b of this.boats) {
      if (b.rentedUntil !== null && this.elapsed >= b.rentedUntil) this.returnBoat(b);
    }

    this.updateHud();

    if (this.elapsed >= DAY_LENGTH_MS) this.endDay();
  }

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
    const island = this.add.graphics();
    island.fillStyle(0xd8c08a).fillEllipse(400, 30, 90, 30);
    island.fillStyle(0x3c6e2e).fillEllipse(400, 28, 78, 22);
    for (let i = 0; i < 6; i++) this.add.image(370 + i * 11, 16 + (i % 2) * 5, 'pine').setOrigin(0.5, 0).setScale(0.6);

    // Dock reaching into the lake.
    for (let r = DOCK_TOP_ROW; r <= SHORE_ROW; r++) this.add.image(DOCK_COL * TILE, r * TILE, 'dock').setOrigin(0);

    this.add.image(DOCK_COL * TILE + 24, (SHORE_ROW + 1) * TILE - 2, 'shack').setOrigin(0);
    this.add.image(4 * TILE, (PATH_ROW - 1) * TILE, 'cherries').setOrigin(0);

    // Pines along the bottom edge.
    for (let c = 0; c < COLS; c += 2) {
      if (Math.abs(c - DOCK_COL) < 4) continue;
      this.add.image(c * TILE + Phaser.Math.Between(-3, 3), (ROWS - 2) * TILE + Phaser.Math.Between(-4, 2), 'pine').setOrigin(0);
    }
  }

  private addBoat(type: BoatType) {
    const i = this.boats.length;
    const side = i % 2 === 0 ? 1 : -1; // alternate right/left of the dock
    const slot = Math.floor(i / 2);
    const berth = new Phaser.Math.Vector2(
      DOCK_COL * TILE + TILE / 2 + side * 14,
      (DOCK_TOP_ROW + 1 + slot * 1.2) * TILE,
    );
    const sprite = this.add.image(berth.x, berth.y, type.id).setDepth(5);
    this.boats.push({ type, sprite, berth, rentedUntil: null, pendingFare: 0 });
  }

  private spawnCustomer() {
    const startX = -10;
    const y = PATH_ROW * TILE + 6;
    const sprite = this.add
      .image(startX, y, 'person')
      .setTint(Phaser.Utils.Array.GetRandom(SHIRT_COLORS))
      .setDepth(10)
      .setInteractive({ useHandCursor: true });
    const customer: Customer = {
      sprite,
      hours: Phaser.Math.Between(1, 3),
      leaveAt: Infinity,
      state: 'walking',
    };
    this.customers.push(customer);

    // Queue spot near the base of the dock.
    const queueIndex = this.customers.filter((c) => c.state !== 'leaving').length - 1;
    const qx = DOCK_COL * TILE + TILE / 2 - 10 - queueIndex * 10;
    const qy = (SHORE_ROW + 1) * TILE + 8;

    this.tweens.chain({
      targets: sprite,
      tweens: [
        { x: qx, duration: (qx - startX) * 25 },
        { y: qy, duration: (y - qy) * 25 },
      ],
      onComplete: () => {
        if (customer.state !== 'walking') return;
        customer.state = 'waiting';
        customer.leaveAt = this.elapsed + 1.5 * MS_PER_GAME_HOUR;
      },
    });

    sprite.on('pointerdown', () => this.tryRent(customer));
  }

  private tryRent(c: Customer) {
    if (c.state !== 'waiting') return;
    const boat = this.boats.find((b) => b.rentedUntil === null);
    if (!boat) {
      this.say('No free boats right now');
      return;
    }
    c.state = 'leaving';
    c.sprite.destroy();
    this.customers = this.customers.filter((x) => x !== c);

    boat.rentedUntil = this.elapsed + c.hours * MS_PER_GAME_HOUR;
    boat.pendingFare = c.hours * boat.type.ratePerHour;
    this.stats.served++;
    this.say(`${boat.type.name} rented for ${c.hours}h ($${boat.pendingFare})`);
    this.sailAround(boat);
  }

  /** Wander the boat between random points on the lake until it is due back. */
  private sailAround(boat: Boat) {
    if (boat.rentedUntil === null) return;
    const tx = Phaser.Math.Between(TILE, GAME_WIDTH - TILE);
    const ty = Phaser.Math.Between(TILE * 4, TILE * (SHORE_ROW - 2));
    const dist = Phaser.Math.Distance.Between(boat.sprite.x, boat.sprite.y, tx, ty);
    boat.sprite.setRotation(Phaser.Math.Angle.Between(boat.sprite.x, boat.sprite.y, tx, ty) + Math.PI / 2);
    this.tweens.add({
      targets: boat.sprite,
      x: tx,
      y: ty,
      duration: dist * 60,
      ease: 'Sine.easeInOut',
      onComplete: () => this.sailAround(boat),
    });
  }

  private returnBoat(boat: Boat) {
    this.tweens.killTweensOf(boat.sprite);
    boat.rentedUntil = null;
    const fare = boat.pendingFare;
    boat.pendingFare = 0;
    this.addCash(fare);
    this.stats.revenue += fare;
    this.say(`${boat.type.name} returned: +$${fare}`);

    const dist = Phaser.Math.Distance.Between(boat.sprite.x, boat.sprite.y, boat.berth.x, boat.berth.y);
    boat.sprite.setRotation(Phaser.Math.Angle.Between(boat.sprite.x, boat.sprite.y, boat.berth.x, boat.berth.y) + Math.PI / 2);
    this.tweens.add({
      targets: boat.sprite,
      x: boat.berth.x,
      y: boat.berth.y,
      duration: dist * 40,
      onComplete: () => boat.sprite.setRotation(0),
    });
  }

  private customerLeaves(c: Customer, unhappy: boolean) {
    c.state = 'leaving';
    if (unhappy) {
      this.stats.lost++;
      this.say('A customer got tired of waiting');
    }
    c.sprite.disableInteractive().setAlpha(0.6);
    this.tweens.add({
      targets: c.sprite,
      x: -10,
      duration: 3000,
      onComplete: () => {
        c.sprite.destroy();
        this.customers = this.customers.filter((x) => x !== c);
      },
    });
  }

  private endDay() {
    // Boats still out come back and pay before close.
    for (const b of this.boats) if (b.rentedUntil !== null) {
      this.addCash(b.pendingFare);
      this.stats.revenue += b.pendingFare;
      b.rentedUntil = null;
    }
    const upkeep = this.boats.reduce((sum, b) => sum + b.type.upkeepPerDay, 0);
    this.addCash(-upkeep);
    this.scene.start('DayEnd', { ...this.stats, upkeep, lost: this.stats.lost + this.customers.filter((c) => c.state !== 'leaving').length });
  }

  private addCash(amount: number) {
    this.registry.set('cash', (this.registry.get('cash') as number) + amount);
  }

  private say(msg: string) {
    this.toast.setText(msg);
  }

  private updateHud() {
    const day = this.registry.get('day') as number;
    const cash = this.registry.get('cash') as number;
    const free = this.boats.filter((b) => b.rentedUntil === null).length;
    this.hud.setText(
      `Day ${day}  ${formatClock(gameHour(this.elapsed))}   $${cash}   Boats free ${free}/${this.boats.length}`,
    );
  }
}
