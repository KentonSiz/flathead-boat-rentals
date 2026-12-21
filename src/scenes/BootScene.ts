import Phaser from 'phaser';
import { STARTING_CASH, TILE } from '../config';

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
    // Rowboat seen from above, pointing up, 10x16.
    this.makeTexture('rowboat', 10, 16, [
      [3, 0, 4, 2, 0x7a4a26],
      [1, 2, 8, 12, 0x7a4a26],
      [3, 14, 4, 2, 0x7a4a26],
      [2, 3, 6, 10, 0xc98a52],
      [2, 6, 6, 1, 0x7a4a26],
      [2, 10, 6, 1, 0x7a4a26],
    ]);
    // Person seen from above, 8x10; shirt is white so it can be tinted.
    this.makeTexture('person', 8, 10, [
      [2, 0, 4, 4, 0xf1c9a0],
      [2, 0, 4, 1, 0x4a3020],
      [1, 4, 6, 4, 0xffffff],
      [2, 8, 4, 2, 0x34495e],
    ]);
    // Rental shack, 32x24.
    this.makeTexture('shack', 32, 24, [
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
