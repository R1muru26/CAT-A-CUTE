export default class CatSystem {
  constructor() {
    this.sprite = null;
    this.scene = null;
    this.state = 'walking';
    this.followDistance = 120;
    this.followSpeed = 130;
    this.floorY = 530;
    this.runTargetX = null;
    this.stateOverride = false;
  }

  create(scene, x, y) {
    this.scene = scene;
    this.floorY = y;
    this.followDistance = 120;
    this.followSpeed = 130;
    this.state = 'walking';

    this.sprite = scene.physics.add.sprite(x, y, 'cat_idle');
    this.sprite.setDisplaySize(80, 60);
    this.sprite.setOrigin(0.5, 1.0);
    this.sprite.setDepth(15);
    this.sprite.body.allowGravity = false;
    this.sprite.setCollideWorldBounds(true);
    this.sprite.setGravityY(0);
    this.sprite.y = this.floorY;

    this.registerAnims(scene);
    this.setState('walking');
    return this.sprite;
  }

  registerAnims(scene) {
    const anims = [
      { key: 'cat_idle', frames: ['cat_idle'], frameRate: 1, repeat: -1 },
      { key: 'cat_walk', frames: ['cat_walking1', 'cat_walking2'], frameRate: 8, repeat: -1 },
      { key: 'cat_hiss', frames: ['cat_hissing'], frameRate: 1, repeat: -1 },
      { key: 'cat_defend', frames: ['cat_defending'], frameRate: 2, repeat: -1 },
      { key: 'cat_calm', frames: ['cat_calm'], frameRate: 1, repeat: -1 },
    ];

    anims.forEach((a) => {
      if (!scene.anims.exists(a.key)) {
        scene.anims.create({
          key: a.key,
          frames: a.frames.map((f) => ({ key: f })),
          frameRate: a.frameRate,
          repeat: a.repeat,
        });
      }
    });
  }

  setState(newState) {
    if (this.state === newState) return;

    this.state = newState;

    const animMap = {
      idle: 'cat_idle',
      walking: 'cat_walk',
      hissing: 'cat_hiss',
      defending: 'cat_defend',
      running: 'cat_walk',
      calm: 'cat_calm',
    };

    const anim = animMap[newState] || 'cat_idle';
    if (this.sprite.anims.currentAnim?.key !== anim) {
      this.sprite.play(anim);
    }

    if (newState === 'hissing' && this.scene.sounds?.cat_hiss) {
      this.scene.sounds.cat_hiss.play({ volume: 0.5 });
    }

    if (newState === 'calm') {
      this.stateOverride = true;
    } else if (newState !== 'calm') {
      this.stateOverride = false;
    }

    if (
      newState === 'defending'
      && this.scene.currentRoomId === 'living_room_dawn'
      && this.scene.missionSystem
    ) {
      this.scene.missionSystem.completeStep('cat_defends');
    }
  }

  runTo(x) {
    this.runTargetX = x;
    this.setState('running');
  }

  setGhostX(x) {
    this.ghostX = x;
  }

  update(playerX, playerY, delta) {
    if (!this.sprite) return;

    const targetX = playerX - this.followDistance;
    const dist = targetX - this.sprite.x;

    if (this.state === 'walking' || this.state === 'idle') {
      if (Math.abs(dist) > 12) {
        const dir = dist > 0 ? 1 : -1;
        this.sprite.x += dir * this.followSpeed * (delta / 1000);
        this.sprite.flipX = dir < 0;
        if (this.state !== 'walking') this.setState('walking');
      } else if (this.state !== 'idle') {
        this.setState('idle');
      }
    }

    if (this.state === 'defending' && this.ghostX != null) {
      const defendX = (playerX + this.ghostX) / 2;
      const defendDist = defendX - this.sprite.x;
      if (Math.abs(defendDist) > 5) {
        const dir = defendDist > 0 ? 1 : -1;
        this.sprite.x += dir * this.followSpeed * 0.8 * (delta / 1000);
        this.sprite.flipX = this.ghostX < playerX;
      }
    }

    if (this.state === 'running') {
      const runTarget = this.runTargetX ?? playerX + 100;
      const runDist = runTarget - this.sprite.x;
      if (Math.abs(runDist) > 10) {
        this.sprite.x += (runDist > 0 ? 1 : -1) * 200 * (delta / 1000);
        this.sprite.flipX = runDist < 0;
      }
    }

    this.sprite.y = this.floorY;
    this.sprite.setVelocityY(0);
  }

  getState() {
    return this.state;
  }

  isStateOverride() {
    return this.stateOverride;
  }
}
