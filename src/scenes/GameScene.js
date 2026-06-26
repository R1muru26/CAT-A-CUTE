import { ROOMS } from '../data/roomData.js';
import { HORROR_EVENTS } from '../data/horrorEvents.js';
import { MISSIONS } from '../data/missionData.js';
import PlayerSystem from '../systems/PlayerSystem.js';
import CatSystem from '../systems/CatSystem.js';
import LightSystem from '../systems/LightSystem.js';
import HorrorEventSystem from '../systems/HorrorEventSystem.js';
import PuzzleSystem from '../systems/PuzzleSystem.js';
import DialogueSystem from '../systems/DialogueSystem.js';
import MissionSystem from '../systems/MissionSystem.js';

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
    this.currentRoomId = 'living_room';
    this.currentRoom = null;
    this.isTransitioning = false;
    this.ambientMusic = null;
    this.messageText = null;
    this.roomLightOn = false;
    this.fuseBoxSolved = false;
  }

  init(data) {
    this.currentRoomId = data?.roomId ?? 'living_room';
    this.isTransitioning = false;
    this.fuseBoxSolved = data?.fuseBoxSolved ?? false;

    if (data?.inventory) this.savedInventory = data.inventory;
    if (data?.puzzleStates) this.savedPuzzleStates = data.puzzleStates;
    this.savedStartX = data?.playerStartX ?? null;
  }

  create() {
    const roomId = this.currentRoomId;
    const roomData = ROOMS[roomId];
    if (!roomData) {
      this.currentRoomId = 'living_room';
      return this.scene.restart({ roomId: 'living_room' });
    }

    this.currentRoomId = roomId;
    this.currentRoom = roomData;
    this.roomData = roomData;
    this.roomFloorY = roomData.floorY;

    this.add.image(0, 0, roomData.background)
      .setDisplaySize(1200, 600)
      .setOrigin(0, 0)
      .setPosition(0, 0)
      .setDepth(0);

    this.physics.world.setBounds(0, 0, 1200, 600);
    this.physics.world.gravity.y = 0;
    this.cameras.main.setBounds(0, 0, 1200, 600);

    this.initSounds();

    this.lightSystem = new LightSystem();
    this.dialogueSystem = new DialogueSystem();
    this.puzzleSystem = new PuzzleSystem();
    this.missionSystem = new MissionSystem(this);

    const startX = this.savedStartX ?? roomData.playerStartX;
    this.savedStartX = null;

    this.playerSystem = new PlayerSystem();
    this.playerSystem.create(this, startX, roomData.floorY);
    this.playerSystem.sprite.setCollideWorldBounds(true);
    this.playerSystem.sprite.body.allowGravity = false;

    this.catSystem = new CatSystem();
    this.catSystem.create(this, roomData.catStartX, roomData.floorY);

    this.lightSystem.create(this);

    this.puzzleSystem.create(this);
    this.puzzleSystem.loadRoom(roomId, roomData.interactables);

    if (this.savedInventory) {
      this.puzzleSystem.inventory = [...this.savedInventory];
    }
    if (this.savedPuzzleStates) {
      this.puzzleSystem.puzzleStates = { ...this.savedPuzzleStates };
      if (this.puzzleSystem.puzzleStates.fuse_box) {
        this.fuseBoxSolved = true;
      }
    }

    this.dialogueSystem.create(this, this.playerSystem);

    this.horrorEventSystem = new HorrorEventSystem();
    this.horrorEventSystem.create(
      this,
      this.lightSystem,
      this.catSystem,
      this.puzzleSystem,
      this.dialogueSystem,
      this.playerSystem,
    );
    this.horrorEventSystem.loadRoomEvents(roomId, HORROR_EVENTS[roomId]);

    this.catSystem.setState(roomData.catInitialState);
    if (roomData.catRunTargetX) {
      this.catSystem.runTo(roomData.catRunTargetX);
    }

    this.roomLightOn = roomData.roomLightDefault ?? false;
    this.lightSystem.setRoomLight(this.roomLightOn);

    this.sanityBar = this.add.graphics();
    this.sanityBar.setScrollFactor(0);
    this.sanityBar.setDepth(100);

    this.sanityLabel = this.add.text(16, 570, 'SANITY', {
      fontSize: '11px',
      color: '#cc88ff',
      fontFamily: 'monospace',
    });
    this.sanityLabel.setScrollFactor(0);
    this.sanityLabel.setDepth(100);

    const missionConfig = MISSIONS[roomId];
    if (missionConfig) {
      const mission = { ...missionConfig };
      if (roomId === 'kitchen') {
        mission.onComplete = () => this.onFuseBoxSolved();
      }
      this.missionSystem.setMission(mission);
    }

    this.cameras.main.startFollow(this.playerSystem.sprite, true, 0.08, 0.08);
    this.cameras.main.setZoom(1.0);

    this.cursors = this.input.keyboard.createCursorKeys();
    this.eKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
    this.spaceKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    if (roomData.forcedarknessOnEnter) {
      this.lightSystem.forceOff();
      this.roomLightOn = false;
      this.lightSystem.setRoomLight(false);
    }

    if (roomData.isFinalRoom) {
      this.lightSystem.battery = 100;
      this.lightSystem.isOn = true;
      this.roomLightOn = true;
      this.lightSystem.setRoomLight(true);

      this.time.delayedCall(30000, () => {
        if (!this.scene.isActive()) return;
        this.missionSystem.completeStep('dawn_breaks');
        this.time.delayedCall(2000, () => {
          if (this.scene.isActive()) {
            this.scene.start('WinScene');
          }
        });
      });
    }

    this.playAmbient(roomData.ambientTrack);
    this.cameras.main.fadeIn(500);
  }

  toggleRoomLight(switchObj) {
    if (this.currentRoom.canTurnOnLight === false && !this.fuseBoxSolved) {
      this.showMessage('The wiring is broken. Restore power first.', 2000);
      return false;
    }

    this.roomLightOn = !this.roomLightOn;
    this.lightSystem.setRoomLight(this.roomLightOn);
    return true;
  }

  onFuseBoxSolved() {
    this.fuseBoxSolved = true;
    this.roomLightOn = true;
    this.lightSystem.setRoomLight(true);
    this.showMessage('Power restored. The room lights up.', 2000);
  }

  drawSanityBar() {
    this.sanityBar.clear();
    this.sanityBar.fillStyle(0x222222);
    this.sanityBar.fillRect(16, 582, 130, 10);

    const pct = this.playerSystem.sanity / 100;
    const color = pct > 0.5 ? 0xcc88ff : pct > 0.25 ? 0xff6666 : 0xff0000;
    this.sanityBar.fillStyle(color);
    this.sanityBar.fillRect(16, 582, 130 * pct, 10);
  }

  initSounds() {
    const keys = [
      'footstep', 'light_click', 'cat_hiss', 'ghost_whisper',
      'jumpscare_sound', 'stage_stinger', 'reveal_stinger',
      'door_creak', 'switch_click', 'ambient_loop', 'win_jingle',
    ];

    this.sounds = {};
    for (const key of keys) {
      if (!this.sound.get(key)) {
        this.sounds[key] = this.sound.add(key, { loop: false });
      } else {
        this.sounds[key] = this.sound.get(key);
      }
    }
  }

  playAmbient(trackKey) {
    if (this.ambientMusic) {
      this.ambientMusic.stop();
      this.ambientMusic = null;
    }

    if (trackKey === 'win_jingle') return;

    this.ambientMusic = this.sound.add(trackKey, { loop: true, volume: 0.4 });
    this.ambientMusic.play();
  }

  update(time, delta) {
    if (this.isTransitioning) return;

    if (this.dialogueSystem && this.dialogueSystem.isOpen) {
      if (Phaser.Input.Keyboard.JustDown(this.eKey)) {
        this.dialogueSystem.advance();
      }
      return;
    }

    if (this.playerSystem.isDead) return;

    this.playerSystem.update(this.cursors, delta);

    const px = this.playerSystem.sprite.x;
    const py = this.playerSystem.sprite.y;

    this.playerSystem.sprite.y = this.roomFloorY;
    this.catSystem.update(px, this.roomFloorY, delta);
    this.catSystem.sprite.y = this.roomFloorY;

    this.lightSystem.update(delta, px, py);
    this.puzzleSystem.update(px);

    if (this.horrorEventSystem) {
      this.horrorEventSystem.update(px, py);
      this.updateCatWarning(px);
    }

    this.drawSanityBar();

    if (Phaser.Input.Keyboard.JustDown(this.spaceKey)) {
      this.lightSystem.toggle();
    }

    if (Phaser.Input.Keyboard.JustDown(this.eKey)) {
      this.puzzleSystem.interact(px);
    }

    this.checkRoomEdgeExit(px);
  }

  checkRoomEdgeExit(playerX) {
    if (!this.roomData.exits || this.roomData.exits.length === 0) return;

    for (const exit of this.roomData.exits) {
      if (Math.abs(playerX - exit.x) < 60) {
        if (exit.requiresItem && !this.puzzleSystem.hasItem(exit.requiresItem)) {
          this.showMessage('Need an item to open this', 2000);
          return;
        }
        if (exit.requiresPuzzle && !this.puzzleSystem.isPuzzleSolved(exit.requiresPuzzle)) {
          this.showMessage('Something is blocking the way...', 2000);
          return;
        }

        if (exit.leadsTo === 'living_room_dawn' && this.missionSystem) {
          this.missionSystem.completeStep('reach_exit');
        }

        const entryX = exit.direction === 'right' ? 120 : 1100;
        this.transitionToRoom(exit.leadsTo, entryX);
        return;
      }
    }
  }

  updateCatWarning(playerX) {
    if (this.catSystem.isStateOverride()) return;
    if (this.catSystem.getState() === 'running') return;

    const roomOverride = this.roomData.catInitialState;
    if (roomOverride === 'calm') return;

    if (roomOverride === 'hissing' && this.currentRoomId === 'kitchen') {
      const nearest = this.horrorEventSystem.getNearestUnfiredTrigger(playerX);
      if (nearest && nearest.distance < 200) {
        this.catSystem.setState('hissing');
      }
      return;
    }

    if (roomOverride === 'defending' && this.currentRoomId === 'bedroom') {
      const nearest = this.horrorEventSystem.getNearestUnfiredTrigger(playerX);
      if (nearest) {
        this.catSystem.setGhostX(nearest.trigger.event?.x ?? nearest.trigger.x + 100);
        if (nearest.distance < 200) {
          this.catSystem.setState('defending');
        }
      }
      return;
    }

    const nearest = this.horrorEventSystem.getNearestUnfiredTrigger(playerX);
    if (!nearest) {
      if (this.catSystem.getState() !== 'walking' && this.catSystem.getState() !== 'idle') {
        this.catSystem.setState('walking');
      }
      return;
    }

    if (nearest.distance < 80) {
      this.catSystem.setState('defending');
      if (nearest.trigger.event?.x) {
        this.catSystem.setGhostX(nearest.trigger.event.x);
      }
    } else if (nearest.distance < 200) {
      this.catSystem.setState('hissing');
    } else if (this.catSystem.getState() !== 'walking') {
      this.catSystem.setState('walking');
    }
  }

  showMessage(text, duration = 2000) {
    if (this.messageText) this.messageText.destroy();
    this.messageText = this.add.text(600, 460, text, {
      fontSize: '16px',
      color: '#ffffff',
      fontFamily: 'monospace',
      backgroundColor: '#000000cc',
      padding: { x: 10, y: 6 },
    });
    this.messageText.setOrigin(0.5, 0.5);
    this.messageText.setScrollFactor(0);
    this.messageText.setDepth(97);

    this.time.delayedCall(duration, () => {
      if (this.messageText) {
        this.messageText.destroy();
        this.messageText = null;
      }
    });
  }

  transitionToRoom(roomId, playerStartX = null) {
    if (this.isTransitioning || !roomId) return;
    this.isTransitioning = true;

    this.playerSystem.lock();
    this.horrorEventSystem.stopAmbient();

    this.cameras.main.fadeOut(500, 0, 0, 0);

    this.cameras.main.once('camerafadeoutcomplete', () => {
      if (this.ambientMusic) {
        this.ambientMusic.stop();
      }

      const targetRoom = ROOMS[roomId];
      const startX = playerStartX ?? targetRoom?.playerStartX ?? 200;

      this.scene.restart({
        roomId,
        inventory: [...this.puzzleSystem.inventory],
        puzzleStates: { ...this.puzzleSystem.puzzleStates },
        playerStartX: startX,
        fuseBoxSolved: this.fuseBoxSolved,
      });
    });
  }
}
