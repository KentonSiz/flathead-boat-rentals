import Phaser from 'phaser';
import { STARTING_CASH, TILE } from '../config';
import { startingFleet } from '../fleet';

type Px = [x: number, y: number, w: number, h: number, color: number];

/**
 * Builds simple placeholder pixel-art textures in code, so the game runs
 * before any real sprite sheets exist. Swap these for PNGs in public/ later.
 */
export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    this.makeTexture('water', TILE, TILE, [
      [0, 0, 16, 16, 0x2f6f9a],
      [2, 3, 4, 1, 0x4a8fbd],
      [9, 9, 5, 1, 0x4a8fbd],
      [5, 13, 3, 1, 0x3e82b0],
    ]);
    this.makeTexture('water-deep', TILE, TILE, [
      [0, 0, 16, 16, 0x255d85],
      [10, 4, 4, 1, 0x2f6f9a],
      [3, 11, 4, 1, 0x2f6f9a],
    ]);
    this.makeTexture('sand', TILE, TILE, [
      [0, 0, 16, 16, 0xd8c08a],
      [3, 4, 1, 1, 0xc2a874],
      [11, 9, 1, 1, 0xc2a874],
      [7, 13, 1, 1, 0xe8d4a2],
    ]);
    this.makeTexture('grass', TILE, TILE, [
      [0, 0, 16, 16, 0x5b8c3a],
      [2, 5, 1, 2, 0x6fa448],
      [10, 2, 1, 2, 0x6fa448],
      [12, 11, 1, 2, 0x4c7a30],
      [5, 12, 1, 2, 0x6fa448],
    ]);
    this.makeTexture('path', TILE, TILE, [
      [0, 0, 16, 16, 0xa88a5c],
      [4, 6, 2, 1, 0x93774c],
      [11, 12, 2, 1, 0xb89a6a],
    ]);
    this.makeTexture('dock', TILE, TILE, [
      [0, 0, 16, 16, 0x8a5a32],
      [0, 3, 16, 1, 0x6b4424],
      [0, 7, 16, 1, 0x6b4424],
      [0, 11, 16, 1, 0x6b4424],
      [0, 15, 16, 1, 0x6b4424],
      [2, 1, 1, 1, 0x4a2f18],
      [13, 9, 1, 1, 0x4a2f18],
    ]);
    // Pine tree, 16x24.
    this.makeTexture('pine', 16, 24, [
      [7, 0, 2, 3, 0x2e5a2a],
      [5, 3, 6, 4, 0x2e5a2a],
      [3, 7, 10, 5, 0x264d23],
      [1, 12, 14, 6, 0x1f421d],
      [6, 3, 2, 2, 0x3c7236],
      [4, 9, 3, 2, 0x3c7236],
      [7, 18, 2, 6, 0x5a3a1e],
    ]);
    // Boats seen from above, bow pointing up.
    this.makeTexture('kayak', 5, 16, [
      [2, 0, 1, 16, 0xd9541e],
      [1, 2, 3, 12, 0xf07c2e],
      [0, 5, 5, 6, 0xf07c2e],
      [1, 6, 3, 4, 0x3a2417],
      [2, 3, 1, 2, 0xffb070],
    ]);
    this.makeTexture('jetski', 7, 13, [
      [3, 0, 1, 1, 0xe8edf2],
      [2, 1, 3, 2, 0xe8edf2],
      [1, 3, 5, 9, 0xe8edf2],
      [0, 5, 7, 6, 0xc22f4a],
      [1, 4, 5, 1, 0x20262e],
      [2, 6, 3, 5, 0x20262e],
      [2, 12, 3, 1, 0x7c8894],
    ]);
    this.makeTexture('skiboat', 11, 22, [
      [5, 0, 1, 1, 0xffffff],
      [4, 1, 3, 2, 0xffffff],
      [2, 3, 7, 3, 0xffffff],
      [1, 6, 9, 14, 0xffffff],
      [0, 8, 1, 11, 0x1d5fa8],
      [10, 8, 1, 11, 0x1d5fa8],
      [3, 4, 5, 3, 0xd6e2ec],
      [2, 8, 7, 1, 0x6fb7dc],
      [2, 9, 7, 9, 0xb98a5e],
      [3, 11, 2, 2, 0x5b3d28],
      [6, 11, 2, 2, 0x5b3d28],
      [3, 15, 5, 2, 0x5b3d28],
      [4, 20, 3, 2, 0x2b2f36],
    ]);
    this.makeTexture('pontoon', 14, 23, [
      [1, 0, 2, 22, 0x9aa7b2],
      [11, 0, 2, 22, 0x9aa7b2],
      [1, 2, 12, 18, 0xe6dfcf],
      [0, 3, 1, 16, 0x7b8791],
      [13, 3, 1, 16, 0x7b8791],
      [2, 9, 10, 9, 0x2a8c82],
      [2, 13, 10, 1, 0x43aea3],
      [2, 3, 3, 4, 0xa9744a],
      [9, 3, 3, 4, 0xa9744a],
      [6, 21, 2, 2, 0x2b2f36],
    ]);
    this.makeTexture('trailer', 14, 24, [
      [6, 0, 2, 7, 0x4b5259],
      [3, 6, 8, 1, 0x4b5259],
      [2, 7, 2, 16, 0x4b5259],
      [10, 7, 2, 16, 0x4b5259],
      [3, 14, 8, 1, 0x4b5259],
      [3, 21, 8, 1, 0x4b5259],
      [0, 14, 2, 5, 0x1c1f23],
      [12, 14, 2, 5, 0x1c1f23],
    ]);
    // Pickup truck seen from above, hood pointing up.
    this.makeTexture('truck', 12, 21, [
      [1, 0, 10, 21, 0x2f7d4f],
      [0, 3, 12, 4, 0x1c1f23],
      [0, 15, 12, 4, 0x1c1f23],
      [1, 1, 10, 19, 0x2f7d4f],
      [1, 0, 2, 1, 0xfff1b0],
      [9, 0, 2, 1, 0xfff1b0],
      [2, 6, 8, 2, 0x9ed0e6],
      [2, 8, 8, 3, 0x3b9560],
      [2, 12, 8, 7, 0x1f5636],
    ]);
    // Person seen from above, 8x10; shirt is white so it can be tinted.
    this.makeTexture('person', 8, 10, [
      [2, 0, 4, 4, 0xf1c9a0],
      [2, 0, 4, 1, 0x4a3020],
      [1, 4, 6, 4, 0xffffff],
      [2, 8, 4, 2, 0x34495e],
    ]);
    // You, in a straw hat.
    this.makeTexture('owner', 8, 10, [
      [0, 1, 8, 2, 0xe6c566],
      [2, 0, 4, 2, 0xf3d98a],
      [2, 3, 4, 1, 0xf1c9a0],
      [1, 4, 6, 4, 0xb23a2e],
      [2, 8, 4, 2, 0x34495e],
    ]);
    // Point of a speech bubble; white so it can be tinted.
    this.makeTexture('bubble-tail', 5, 3, [
      [0, 0, 5, 1, 0xffffff],
      [1, 1, 3, 1, 0xffffff],
      [2, 2, 1, 1, 0xffffff],
    ]);
    // Kayak shed, 32x24.
    this.makeTexture('shed', 32, 24, [
      [0, 0, 32, 10, 0xa33b2b],
      [0, 8, 32, 2, 0x7d2a1e],
      [2, 10, 28, 14, 0xc9a06a],
      [13, 14, 6, 10, 0x6b4424],
      [4, 13, 6, 5, 0x9ed0e6],
      [22, 13, 6, 5, 0x9ed0e6],
    ]);
    // Cherry stand, 16x16 (a Flathead touch).
    this.makeTexture('cherries', 16, 16, [
      [1, 6, 14, 8, 0x8a5a32],
      [0, 2, 16, 4, 0xe9e2d0],
      [3, 7, 2, 2, 0xb3122e],
      [6, 8, 2, 2, 0xb3122e],
      [9, 7, 2, 2, 0xb3122e],
      [12, 8, 2, 2, 0xb3122e],
    ]);

    this.registry.set('day', 1);
    this.registry.set('cash', STARTING_CASH);
    this.registry.set('reputation', 3);
    this.registry.set('fleet', startingFleet());
    this.scene.start('Lake');
  }

  private makeTexture(key: string, w: number, h: number, rects: Px[]) {
    const g = this.add.graphics();
    for (const [x, y, rw, rh, color] of rects) {
      g.fillStyle(color, 1);
      g.fillRect(x, y, rw, rh);
    }
    g.generateTexture(key, w, h);
    g.destroy();
  }
}
