export default class MenuScene extends Phaser.Scene {
  constructor() {
    super('MenuScene');
  }

  create() {
    this.add.rectangle(600, 300, 1200, 600, 0x111111);

    this.add.text(600, 200, 'CAT-A-CUTE', {
      fontFamily: 'Georgia, serif',
      fontSize: '64px',
      color: '#ffffff',
    }).setOrigin(0.5);

    this.add.text(600, 280, 'A Filipino Horror Game', {
      fontFamily: 'monospace',
      fontSize: '18px',
      color: '#aaaaaa',
    }).setOrigin(0.5);

    this.blinkText = this.add.text(600, 400, 'Press ENTER to Start', {
      fontFamily: 'monospace',
      fontSize: '20px',
      color: '#ffffff',
    }).setOrigin(0.5);

    this.tweens.add({
      targets: this.blinkText,
      alpha: 0.2,
      duration: 800,
      yoyo: true,
      repeat: -1,
    });

    if (this.sound.get('rain_thunder')) {
      this.sound.stopByKey('rain_thunder');
    }
    this.rainSound = this.sound.add('rain_thunder', { loop: true, volume: 0.5 });
    this.rainSound.play();

    this.input.keyboard.once('keydown-ENTER', () => {
      this.rainSound.stop();
      this.scene.start('IntroScene');
    });
  }
}
