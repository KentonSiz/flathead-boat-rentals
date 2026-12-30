import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, ZOOM } from './config';
import { BootScene } from './scenes/BootScene';
import { LakeScene } from './scenes/LakeScene';
import { DayEndScene } from './scenes/DayEndScene';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH * ZOOM,
  height: GAME_HEIGHT * ZOOM,
  pixelArt: true,
  backgroundColor: '#10202b',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, LakeScene, DayEndScene],
});

// Lets playtest scripts reach the game on the dev server; stripped from builds.
if (import.meta.env.DEV) Object.assign(window, { game });
