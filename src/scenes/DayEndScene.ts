import Phaser from 'phaser';
import { BOAT_CLASSES, BOAT_TYPES, BoatClass, GAME_HEIGHT, GAME_WIDTH, LEFT_OUT_DAMAGE_CHANCE, MAX_FLEET, SEASON_DAYS } from '../config';
import { OwnedBoat, canBuy, canRepair, canSell, resaleValue, withBoat } from '../fleet';
import { button, label, setupCamera } from '../ui';

export interface DayResults {
  revenue: number;
  served: number;
  lost: number;
  upkeep: number;
  /** Requests for classes with no working boat, by class. */
  missed: Partial<Record<BoatClass, number>>;
  /** Names of boats left out overnight, and which of them were damaged. */
  leftOut: string[];
  damaged: string[];
}

const REPORT_X = 12;
const FLEET_X = 150;
const SHOP_X = 344;
const TOP_Y = 34;

/** Evening screen: the day's results, your fleet, and boats for sale. */
export class DayEndScene extends Phaser.Scene {
  private results!: DayResults;
  private sellAsk: number | null = null; // boat id waiting for a second click on Sell
  private view: Phaser.GameObjects.GameObject[] = [];

  constructor() {
    super('DayEnd');
  }

  create(results: DayResults) {
    this.results = results;
    this.sellAsk = null;
    this.view = [];
    setupCamera(this);
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x1b2f45).setOrigin(0);
    this.add.rectangle(FLEET_X - 8, TOP_Y - 4, 1, 200, 0x3d5a78).setOrigin(0);
    this.add.rectangle(SHOP_X - 8, TOP_Y - 4, 1, 200, 0x3d5a78).setOrigin(0);
    this.draw();
  }

  private get day() {
    return this.registry.get('day') as number;
  }
  private get cash() {
    return this.registry.get('cash') as number;
  }
  private get fleet() {
    return this.registry.get('fleet') as OwnedBoat[];
  }

  /** Rebuilds everything that depends on cash or the fleet. */
  private draw() {
    for (const o of this.view) o.destroy();
    this.view = [
      label(this, 12, 9, `Day ${this.day} of ${SEASON_DAYS} is over`, { fontSize: '13px' }),
      label(this, GAME_WIDTH - 12, 9, `Cash $${this.cash}`, { fontSize: '13px', color: '#f1c40f' }).setOrigin(1, 0),
    ];
    this.drawReport();
    this.drawFleet();
    this.drawShop();
    this.view.push(
      button(this, GAME_WIDTH / 2, 252, `Start day ${this.day + 1}`, true, () => {
        this.registry.set('day', this.day + 1);
        this.scene.start('Lake');
      }).setOrigin(0.5),
    );
  }

  private drawReport() {
    const r = this.results;
    const wrap = { fontSize: '8px', wordWrap: { width: FLEET_X - REPORT_X - 14 }, lineSpacing: 2 };
    const lines = [`Rentals: ${r.served}`, `Gave up waiting: ${r.lost}`, `Revenue: $${r.revenue}`, `Upkeep: -$${r.upkeep}`];
    const missed = BOAT_CLASSES.filter((t) => r.missed[t]).map((t) => `${r.missed[t]} ${BOAT_TYPES[t].name.toLowerCase()}`);
    if (missed.length) lines.push('', `Asked for but not available: ${missed.join(', ')}`);

    const report = label(this, REPORT_X, TOP_Y + 16, lines.join('\n'), wrap);
    let night = 'Every boat was put away. No damage overnight.';
    let color = '#8fd694';
    if (r.damaged.length) {
      night = `Damaged overnight: ${r.damaged.join(', ')}. Repair before renting again.`;
      color = '#ff9a8a';
    } else if (r.leftOut.length) {
      night = `Left out but lucky: ${r.leftOut.join(', ')}. Each had a ${Math.round(LEFT_OUT_DAMAGE_CHANCE * 100)}% chance of damage.`;
      color = '#f1c40f';
    }
    this.view.push(
      label(this, REPORT_X, TOP_Y, 'Results', { fontSize: '10px', color: '#9ed0e6' }),
      report,
      label(this, REPORT_X, report.y + report.height + 8, night, { ...wrap, color }),
    );
  }

  private drawFleet() {
    const fleet = this.fleet;
    this.view.push(label(this, FLEET_X, TOP_Y, `Your fleet ${fleet.length}/${MAX_FLEET}`, { fontSize: '10px', color: '#9ed0e6' }));
    fleet.forEach((boat, i) => {
      const y = TOP_Y + 16 + i * 23;
      const broken = boat.repairCost > 0;
      this.view.push(
        this.add.image(FLEET_X + 9, y + 9, boat.type).setAngle(90).setScale(0.8),
        label(this, FLEET_X + 22, y, boat.name, { fontSize: '8px' }),
        label(this, FLEET_X + 22, y + 9, broken ? 'Damaged' : 'Ready', { fontSize: '7px', color: broken ? '#ff9a8a' : '#8fd694' }),
      );
      if (broken) {
        this.view.push(
          button(this, FLEET_X + 70, y + 2, `Fix $${boat.repairCost}`, canRepair(fleet, this.cash, boat), () => {
            this.registry.set('cash', this.cash - boat.repairCost);
            boat.repairCost = 0;
            this.change();
          }).setFontSize('8px'),
        );
      }
      const asking = this.sellAsk === boat.id;
      this.view.push(
        button(this, SHOP_X - 14, y + 2, asking ? 'Sure?' : `Sell $${resaleValue(boat)}`, canSell(fleet), () => {
          if (!asking) return this.change(boat.id);
          this.registry.set('cash', this.cash + resaleValue(boat));
          this.registry.set('fleet', fleet.filter((b) => b !== boat));
          this.change();
        })
          .setFontSize('8px')
          .setOrigin(1, 0),
      );
    });
  }

  private drawShop() {
    this.view.push(label(this, SHOP_X, TOP_Y, 'Buy boats', { fontSize: '10px', color: '#9ed0e6' }));
    BOAT_CLASSES.forEach((id, i) => {
      const t = BOAT_TYPES[id];
      const y = TOP_Y + 16 + i * 44;
      this.view.push(
        this.add.image(SHOP_X + 7, y + 13, id),
        label(this, SHOP_X + 20, y, t.name),
        label(this, SHOP_X + 20, y + 11, `Earns $${t.ratePerHour * t.rentalHours} per ${t.rentalHours}h`, { fontSize: '7px', color: '#c5d3e0' }),
        button(this, SHOP_X + 20, y + 21, `Buy $${t.buyPrice}`, canBuy(this.fleet, this.cash, id), () => {
          this.registry.set('cash', this.cash - t.buyPrice);
          this.registry.set('fleet', withBoat(this.fleet, id));
          this.change();
        }).setFontSize('8px'),
      );
    });
    if (this.fleet.length >= MAX_FLEET) {
      this.view.push(label(this, SHOP_X, TOP_Y + 192, 'The dock is full', { fontSize: '8px', color: '#f1c40f' }));
    }
  }

  private change(sellAsk: number | null = null) {
    this.sellAsk = sellAsk;
    // Redraw after this click is handled, since it destroys the button being clicked.
    this.time.delayedCall(0, () => this.draw());
  }
}
