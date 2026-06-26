export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super('GameOverScene');
  }

  create() {
    this.add.rectangle(600, 300, 1200, 600, 0x000000);

    const ghost = this.add.image(600, 300, 'ghost_stage3');
    ghost.setDisplaySize(800, 600);
    ghost.setAlpha(0.3);

    this.add.text(600, 250, 'YOU WERE TAKEN', {
      fontFamily: 'Georgia, serif',
      fontSize: '48px',
      color: '#ff0000',
    }).setOrigin(0.5);

    const restartText = this.add.text(600, 400, 'Press R to Restart', {
      fontFamily: 'monospace',
      fontSize: '18px',
      color: '#ffffff',
    }).setOrigin(0.5);

    this.tweens.add({
      targets: restartText,
      alpha: 0.3,
      duration: 600,
      yoyo: true,
      repeat: -1,
    });

    if (this.sound.get('jumpscare_sound')) {
      this.sound.play('jumpscare_sound', { volume: 0.8 });
    }

    this.input.keyboard.once('keydown-R', () => {
      this.registry.set('introPlayed', false);
      this.scene.start('GameScene', { roomId: 'living_room' });
    });
  }
}
