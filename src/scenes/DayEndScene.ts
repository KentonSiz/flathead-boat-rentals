import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, SEASON_DAYS } from '../config';

interface DayResults {
  revenue: number;
  served: number;
  lost: number;
  upkeep: number;
}

/** Evening results screen shown between days. */
export class DayEndScene extends Phaser.Scene {
  constructor() {
    super('DayEnd');
  }

  create(results: DayResults) {
    const day = this.registry.get('day') as number;
    const cash = this.registry.get('cash') as number;
    const style = { fontFamily: 'monospace', fontSize: '10px', color: '#ffffff', align: 'center' };

    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x1b2f45).setOrigin(0);
    this.add.text(GAME_WIDTH / 2, 50, `Day ${day} of ${SEASON_DAYS} is over`, { ...style, fontSize: '14px' }).setOrigin(0.5);
    this.add
      .text(
        GAME_WIDTH / 2,
        120,
        [
          `Rentals: ${results.served}`,
          `Customers who left: ${results.lost}`,
          `Revenue: $${results.revenue}`,
          `Boat upkeep: -$${results.upkeep}`,
          '',
          `Cash on hand: $${cash}`,
        ].join('\n'),
        style,
      )
      .setOrigin(0.5);
    this.add.text(GAME_WIDTH / 2, 210, 'Click to start the next day', { ...style, color: '#f1c40f' }).setOrigin(0.5);

    this.input.once('pointerdown', () => {
      this.registry.set('day', day + 1);
      this.scene.start('Lake');
    });
  }
}
