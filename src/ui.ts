import Phaser from 'phaser';
import { GAME_HEIGHT, GAME_WIDTH, ZOOM } from './config';

/** Points the scene's camera at the 480x270 world, drawn at ZOOM canvas pixels each. */
export function setupCamera(scene: Phaser.Scene) {
  scene.cameras.main.setZoom(ZOOM).centerOn(GAME_WIDTH / 2, GAME_HEIGHT / 2);
}

export function label(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  style: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.GameObjects.Text {
  return scene.add.text(x, y, text, { fontFamily: 'monospace', fontSize: '9px', color: '#ffffff', ...style }).setResolution(ZOOM);
}

export function button(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  enabled: boolean,
  onClick: () => void,
): Phaser.GameObjects.Text {
  const b = label(scene, x, y, text, {
    color: enabled ? '#1b2f45' : '#8a97a5',
    backgroundColor: enabled ? '#f1c40f' : '#2c435c',
    padding: { x: 4, y: 3 },
  });
  if (enabled) {
    b.setInteractive({ useHandCursor: true })
      .on('pointerover', () => b.setBackgroundColor('#ffe066'))
      .on('pointerout', () => b.setBackgroundColor('#f1c40f'))
      .on('pointerdown', onClick);
  }
  return b;
}
