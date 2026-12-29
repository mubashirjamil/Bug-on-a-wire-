import Phaser from 'phaser';
import { getLevelConfig, getStartDistanceForLevel, getLevelForDistance } from './levels.js';
import { WirePhysics, WIRE_COUNT, LOGICAL_WIDTH, LOGICAL_HEIGHT } from './WirePhysics.js';
import { WorldRenderer } from './WorldRenderer.js';
import { BugEntity } from './BugEntity.js';
import { CrowEntity } from './CrowEntity.js';

// Core Phaser 3 scene driving BOTH the live animated title screen world
// and full high-score arcade gameplay with realistic wire/crow/weather physics.
export class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
    this.mode = 'menu'; // 'menu' | 'playing' | 'paused' | 'gameover'
    this.startLevel = 1;
    this.onEvent = null; // bound by main.js to UIController
    this.audio = null;
    this.storage = null;
  }

  init(data) {
    this.audio = (data && data.audio) || this.registry.get('audio') || null;
    this.storage = (data && data.storage) || this.registry.get('storage') || null;
    this.onEvent = (data && data.onEvent) || this.registry.get('onEvent') || null;
  }

  create() {
    const startCfg = getLevelConfig(1);
    this.wirePhysics = new WirePhysics();
    this.world = new WorldRenderer(this, startCfg.palette);
    this.bug = new BugEntity(this, this.wirePhysics, this.audio);

    this.fxGfx = this.add.graphics().setDepth(22);
    this.itemGfx = this.add.graphics().setDepth(13);
    this.sparkGfx = this.add.graphics().setDepth(15);

    // World entities
    this.poles = [];
    this.crows = [];
    this.items = []; // berries, fireflies, powerups
    this.sparks = []; // electric wire surges
    this.particles = []; // feathers, dust rings, sparkles, sparks
    this.floaters = []; // floating score texts

    // Gameplay stats & timers
    this.score = 0;
    this.distance = 0;
    this.level = 1;
    this.levelCfg = getLevelConfig(1);
    this.lives = 3;
    this.maxLives = 3;
    this.combo = 1;
    this.comboTimer = 0;
    this.maxCombo = 1;
    this.closeCalls = 0;
    this.crowsDodged = 0;
    this.newBestAnnounced = false;
    this.initialBest = this.storage ? this.storage.getBestScore() : 0;

    this.hitstopTimer = 0;
    this.shakeMag = 0;
    this.crowSpawnCooldown = 1.6;
    this.itemSpawnCooldown = 0.8;
    this.sparkSpawnCooldown = 3.5;
    this.powerupCooldown = 9.5;
    this.lightningTimer = 4.5;
    this.demoSwitchTimer = 1.8;
    this.hudSyncTimer = 0;
    this.controlHintTimer = 0;
    this.hintDismissed = false;

    this._seedInitialPoles(startCfg.poleSpacing);
    this.wirePhysics.setPoles(this.poles, startCfg.poleSpacing);

    // Spawn a couple perched crows immediately on the menu screen for instant storytelling
    this._seedDemoCrows();

    this._setupInput();
    this._emit('ready', { level: 1, mode: 'menu' });
  }

  _seedInitialPoles(spacing) {
    this.poles.length = 0;
    for (let x = 140; x <= LOGICAL_WIDTH + spacing * 2; x += spacing) {
      this.poles.push({ x, hasCrow: false });
    }
  }

  _seedDemoCrows() {
    this._clearCrows();
    for (const pole of this.poles) {
      if (pole.x > 520 && pole.x < 1260 && Math.random() < 0.72) {
        const c = new CrowEntity(this, {
          kind: 'pole',
          pole,
          perchOffsetX: (Math.random() - 0.5) * 44,
          isRaven: Math.random() < 0.25,
        });
        pole.hasCrow = true;
        this.crows.push(c);
      }
    }
  }

  _setupInput() {
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys({
      W: Phaser.Input.Keyboard.KeyCodes.W,
      S: Phaser.Input.Keyboard.KeyCodes.S,
      A: Phaser.Input.Keyboard.KeyCodes.A,
      D: Phaser.Input.Keyboard.KeyCodes.D,
      SPACE: Phaser.Input.Keyboard.KeyCodes.SPACE,
      P: Phaser.Input.Keyboard.KeyCodes.P,
      ESC: Phaser.Input.Keyboard.KeyCodes.ESC,
      M: Phaser.Input.Keyboard.KeyCodes.M,
      ENTER: Phaser.Input.Keyboard.KeyCodes.ENTER,
    });

    const handleUp = () => {
      if (this.mode !== 'playing') return;
      this.audio.unlock();
      this.bug.switchWire(-1);
      this._dismissHintSoon();
    };
    const handleDown = () => {
      if (this.mode !== 'playing') return;
      this.audio.unlock();
      this.bug.switchWire(1);
      this._dismissHintSoon();
    };
    const handleHop = () => {
      if (this.mode === 'playing') {
        this.audio.unlock();
        this.bug.hop();
        this._dismissHintSoon();
      } else if (this.mode === 'gameover') {
        this.startGame(this.startLevel);
      }
    };

    this.keys.W.on('down', handleUp);
    this.cursors.up.on('down', handleUp);
    this.keys.S.on('down', handleDown);
    this.cursors.down.on('down', handleDown);
    this.keys.SPACE.on('down', handleHop);

    this.keys.P.on('down', () => this.togglePause());
    this.keys.ESC.on('down', () => this.togglePause());
    this.keys.M.on('down', () => this._emit('toggleMute'));
    this.keys.ENTER.on('down', () => {
      if (this.mode === 'gameover') this.startGame(this.startLevel);
    });

    // Touch / pointer swipe & tap support
    let downY = null;
    let downX = null;
    let downTime = 0;

    this.input.on('pointerdown', (pointer) => {
      if (this.mode !== 'playing') return;
      this.audio.unlock();
      downX = pointer.x;
      downY = pointer.y;
      downTime = this.time.now;
    });

    this.input.on('pointerup', (pointer) => {
      if (this.mode !== 'playing' || downY === null) return;
      const dy = pointer.y - downY;
      const dx = pointer.x - downX;
      const elapsed = this.time.now - downTime;
      downY = null;
      downX = null;

      if (Math.abs(dy) > 36 && Math.abs(dy) > Math.abs(dx)) {
        this.bug.switchWire(dy < 0 ? -1 : 1);
      } else if (elapsed < 360) {
        // Tap above bug -> go up, below bug -> go down, near bug -> hop!
        const deltaY = pointer.y - this.bug.y;
        if (Math.abs(deltaY) < 42) {
          this.bug.hop();
        } else {
          this.bug.switchWire(deltaY < 0 ? -1 : 1);
        }
      }
      this._dismissHintSoon();
    });
  }

  _dismissHintSoon() {
    if (!this.hintDismissed && this.controlHintTimer > 1.2) {
      this.controlHintTimer = 1.2;
      this.hintDismissed = true;
    }
  }

  // Called by UIController
  startGame(levelNumber = 1) {
    this.audio.unlock();
    this.startLevel = Math.max(1, levelNumber);
    this.level = this.startLevel;
    this.levelCfg = getLevelConfig(this.level);
    this.distance = getStartDistanceForLevel(this.level);
    this.score = 0;
    this.lives = this.maxLives;
    this.combo = 1;
    this.comboTimer = 0;
    this.maxCombo = 1;
    this.closeCalls = 0;
    this.crowsDodged = 0;
    this.initialBest = this.storage.getBestScore();
    this.newBestAnnounced = false;
    this.hitstopTimer = 0;
    this.shakeMag = 0;

    this._clearCrows();
    this._clearItems();
    this._clearSparks();
    this.particles.length = 0;
    this._clearFloaters();

    this._seedInitialPoles(this.levelCfg.poleSpacing);
    this.wirePhysics.setPoles(this.poles, this.levelCfg.poleSpacing);
    this.wirePhysics.setTargetSag(this.levelCfg.wireSag);
    this.world.transitionTo(this.levelCfg.palette);

    this.bug.reset();
    // Give player a tiny safe welcome run
    this.crowSpawnCooldown = 1.35;
    this.itemSpawnCooldown = 0.45;
    this.sparkSpawnCooldown = 4.2;
    this.powerupCooldown = 8.5;
    this.lightningTimer = 3.5;

    this.mode = 'playing';
    this.controlHintTimer = 6.5;
    this.hintDismissed = false;

    this._emit('gameStart', {
      level: this.level,
      levelName: this.levelCfg.name,
      subtitle: this.levelCfg.subtitle,
      best: this.initialBest,
    });
    this._syncHud();
  }

  returnToMenu() {
    this.mode = 'menu';
    this._clearCrows();
    this._clearItems();
    this._clearSparks();
    this._clearFloaters();
    this.bug.reset();
    this.level = 1;
    this.levelCfg = getLevelConfig(1);
    this.world.transitionTo(this.levelCfg.palette);
    this.wirePhysics.setTargetSag(this.levelCfg.wireSag);
    this._seedDemoCrows();
    this._emit('menu');
  }

  togglePause() {
    if (this.mode === 'playing') {
      this.mode = 'paused';
      this._emit('paused', true);
    } else if (this.mode === 'paused') {
      this.mode = 'playing';
      this._emit('paused', false);
    }
  }

  _clearCrows() {
    for (const c of this.crows) c.destroy();
    this.crows.length = 0;
  }

  _clearItems() {
    this.items.length = 0;
  }

  _clearSparks() {
    this.sparks.length = 0;
  }

  _clearFloaters() {
    for (const f of this.floaters) f.txt.destroy();
    this.floaters.length = 0;
  }

  update(_time, deltaMs) {
    if (this.mode === 'paused') return;

    const rawDt = Math.min(0.05, Math.max(0.001, deltaMs / 1000));

    // Brief hitstop freeze for juicy impacts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer = Math.max(0, this.hitstopTimer - rawDt);
      this._applyCameraShake(rawDt);
      return;
    }

    const timeScale = (this.mode === 'playing' && this.bug.slowmoTimer > 0) ? 0.58 : 1.0;
    const dt = rawDt * timeScale;
    const isDemo = this.mode !== 'playing';

    // Read pace input (brake / sprint)
    let paceInput = 0;
    if (this.mode === 'playing') {
      if (this.cursors.right.isDown || this.keys.D.isDown) paceInput = 1;
      else if (this.cursors.left.isDown || this.keys.A.isDown) paceInput = -1;
    }

    const speedMult = paceInput > 0 ? 1.24 : paceInput < 0 ? 0.78 : 1.0;
    const scrollSpeed = isDemo ? 210 : this.levelCfg.baseSpeed * speedMult;

    // 1. Update wind & wire physics (clear last frame's point loads first!)
    this.wirePhysics.clearLoads();
    this.wirePhysics.update(dt, this.levelCfg.windBase, this.levelCfg.windGust);

    // 2. Scroll utility poles & spawn pole-perched crows
    this._updatePoles(dt, scrollSpeed, isDemo);

    // 3. Update bug kinematics (re-applies bug weight load to wire!)
    if (isDemo) {
      this.demoSwitchTimer -= dt;
      if (this.demoSwitchTimer <= 0) {
        this.demoSwitchTimer = 1.6 + Math.random() * 2.1;
        const delta = Math.random() < 0.5 ? -1 : 1;
        this.bug.switchWire(delta, true);
      }
    }
    const landedInfo = this.bug.update(dt, scrollSpeed, paceInput, isDemo);
    if (landedInfo) {
      this._spawnWireImpactParticles(landedInfo.x, landedInfo.y, landedInfo.strength);
    }

    // 4. Update active gameplay systems
    if (this.mode === 'playing') {
      // Distance & passive score rate
      const prevDist = this.distance;
      this.distance += (scrollSpeed * dt) / 14;
      const distPoints = (this.distance - prevDist) * (paceInput > 0 ? 4.5 : 3.2) * Math.min(5, 1 + (this.combo - 1) * 0.25);
      this.score += distPoints;

      // Combo decay
      if (this.combo > 1) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) {
          this.combo = 1;
          this.comboTimer = 0;
        }
      }

      // Check new high score banner mid-run
      if (!this.newBestAnnounced && this.initialBest > 0 && Math.floor(this.score) > this.initialBest) {
        this.newBestAnnounced = true;
        this._emit('newBest');
        this._spawnFloater(this.bug.x, this.bug.y - 46, 'NEW BEST!', '#fbbf24', 22);
        this.audio.playLevelUp();
      }

      // Check level progression!
      const newLevel = getLevelForDistance(this.distance);
      if (newLevel > this.level) {
        this._advanceLevel(newLevel);
      }

      // Spawners
      this._updateSpawners(dt);

      // Hint countdown
      if (this.controlHintTimer > 0) {
        this.controlHintTimer -= rawDt;
        if (this.controlHintTimer <= 0) {
          this._emit('hideHint');
        }
      }

      // Storm lightning
      if (this.levelCfg.lightningChance > 0) {
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.lightningTimer = 4.2 + Math.random() * 6.5;
          if (Math.random() < this.levelCfg.lightningChance + 0.5) {
            this.world.triggerLightning();
            this.audio.playThunder();
            // Shake wires gently on thunderclap!
            for (let w = 0; w < WIRE_COUNT; w++) {
              this.wirePhysics.plucked(w, 400 + Math.random() * 480, 48 + Math.random() * 40, false);
            }
            this.shakeMag = Math.max(this.shakeMag, 4.5);
          }
        }
      }
    }

    // 5. Update crows (applies perched crow weight to wires!)
    this._updateCrows(dt, scrollSpeed, isDemo);

    // 6. Update collectibles & power-ups
    this._updateItems(dt, scrollSpeed);

    // 7. Update crackling electric sparks
    this._updateSparks(dt, scrollSpeed);

    // 8. Render full parallax world & dynamic wires (reflects all loads from this frame!)
    this.world.update(
      dt,
      scrollSpeed,
      this.wirePhysics,
      this.poles,
      this.levelCfg.rainIntensity,
      this.levelCfg.leafCount,
    );

    // 9. Update particles, floaters, ambience & camera shake
    this._updateParticles(dt, scrollSpeed);
    this._updateFloaters(dt);
    this._applyCameraShake(rawDt);
    this.audio.updateAmbience(this.wirePhysics.effectiveWind || 0, this.levelCfg.rainIntensity, this.mode === 'playing');

    // 10. Throttled HUD update (~20 Hz for silky smooth React/DOM performance)
    if (this.mode === 'playing') {
      this.hudSyncTimer -= rawDt;
      if (this.hudSyncTimer <= 0) {
        this.hudSyncTimer = 0.05;
        this._syncHud();
      }
    }
  }

  _advanceLevel(newLevel) {
    this.level = newLevel;
    this.levelCfg = getLevelConfig(newLevel);
    this.wirePhysics.setTargetSag(this.levelCfg.wireSag);
    this.world.transitionTo(this.levelCfg.palette);
    this.storage.unlockLevel(newLevel);
    this.audio.playLevelUp();

    // Bonus points for reaching a new level!
    const bonus = 300 * newLevel;
    this.score += bonus;
    this._spawnFloater(LOGICAL_WIDTH / 2 - 40, 220, `+${bonus} LEVEL BONUS`, '#fde68a', 24);
    this._emit('levelUp', {
      level: this.level,
      name: this.levelCfg.name,
      subtitle: this.levelCfg.subtitle,
    });
  }

  _updatePoles(dt, scrollSpeed, isDemo) {
    for (let i = this.poles.length - 1; i >= 0; i--) {
      this.poles[i].x -= scrollSpeed * dt;
      if (this.poles[i].x < -140) {
        this.poles.splice(i, 1);
      }
    }

    const spacing = this.levelCfg.poleSpacing;
    let rightmostX = -Infinity;
    for (const p of this.poles) {
      if (p.x > rightmostX) rightmostX = p.x;
    }

    while (rightmostX < LOGICAL_WIDTH + spacing) {
      rightmostX += spacing;
      const pole = { x: rightmostX, hasCrow: false };
      this.poles.push(pole);

      if (isDemo && Math.random() < 0.65) {
        const c = new CrowEntity(this, {
          kind: 'pole',
          pole,
          perchOffsetX: (Math.random() - 0.5) * 44,
          isRaven: Math.random() < 0.25,
        });
        pole.hasCrow = true;
        this.crows.push(c);
      }
    }
  }

  _updateSpawners(dt) {
    // 1. Crows (pole-perched swoopers + wire-walkers!)
    this.crowSpawnCooldown -= dt;
    if (this.crowSpawnCooldown <= 0) {
      const [minI, maxI] = this.levelCfg.crowInterval;
      this.crowSpawnCooldown = minI + Math.random() * (maxI - minI);

      const roll = Math.random();
      if (roll < this.levelCfg.wireCrowChance) {
        this._spawnWireCrow();
      } else {
        const spawned = this._spawnPoleCrow();
        if (spawned && Math.random() < this.levelCfg.doubleCrowChance) {
          this._spawnWireCrow(true); // avoid bug's exact wire initially for fair challenge
        }
      }
    }

    // 2. Amber Berry arcs & rare Golden Fireflies
    this.itemSpawnCooldown -= dt;
    if (this.itemSpawnCooldown <= 0) {
      this.itemSpawnCooldown = 1.05 + Math.random() * 0.85;
      this._spawnBerryPattern();
    }

    // 3. Electric Wire Sparks (Level 2+)
    if (this.levelCfg.sparkChance > 0) {
      this.sparkSpawnCooldown -= dt;
      if (this.sparkSpawnCooldown <= 0) {
        this.sparkSpawnCooldown = (3.8 - Math.min(1.6, this.level * 0.28)) + Math.random() * 2.2;
        if (Math.random() < this.levelCfg.sparkChance + 0.25) {
          this._spawnElectricSpark();
        }
      }
    }

    // 4. Power-ups
    this.powerupCooldown -= dt;
    if (this.powerupCooldown <= 0) {
      this.powerupCooldown = 10.5 + Math.random() * 6.5;
      this._spawnPowerUp();
    }
  }

  _spawnPoleCrow() {
    // Pick an upcoming pole entering from the right side
    const candidate = this.poles.find((p) => !p.hasCrow && p.x > LOGICAL_WIDTH - 40 && p.x < LOGICAL_WIDTH + 480);
    if (!candidate) return false;
    candidate.hasCrow = true;
    const isRaven = Math.random() < this.levelCfg.ravenChance;
    const crow = new CrowEntity(this, {
      kind: 'pole',
      pole: candidate,
      perchOffsetX: (Math.random() - 0.5) * 44,
      isRaven,
    });
    this.crows.push(crow);
    return true;
  }

  _spawnWireCrow(preferDifferentLane = false) {
    let wireIdx = Math.floor(Math.random() * WIRE_COUNT);
    if (preferDifferentLane && wireIdx === this.bug.wireIndex) {
      wireIdx = (wireIdx + 1 + Math.floor(Math.random() * 3)) % WIRE_COUNT;
    }
    const x = LOGICAL_WIDTH + 90 + Math.random() * 140;
    const isRaven = Math.random() < this.levelCfg.ravenChance * 0.55;
    // Keep safe horizontal spacing from existing wire crows on same wire
    const tooClose = this.crows.some((c) => c.kind === 'wire' && c.wireIndex === wireIdx && Math.abs(c.x - x) < 260);
    if (tooClose) return false;

    const crow = new CrowEntity(this, {
      kind: 'wire',
      wireIndex: wireIdx,
      x,
      isRaven,
    });
    this.crows.push(crow);
    return true;
  }

  _spawnBerryPattern() {
    const wireIdx = Math.floor(Math.random() * WIRE_COUNT);
    const isFirefly = Math.random() < 0.16;
    if (isFirefly) {
      this.items.push({
        type: 'firefly',
        wireIndex: wireIdx,
        x: LOGICAL_WIDTH + 60,
        y: this.wirePhysics.getY(wireIdx, LOGICAL_WIDTH + 60) - 24,
        phase: Math.random() * Math.PI * 2,
        collected: false,
      });
      return;
    }

    const count = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      this.items.push({
        type: 'berry',
        wireIndex: wireIdx,
        x: LOGICAL_WIDTH + 60 + i * 54,
        y: 0,
        phase: i * 0.45,
        collected: false,
      });
    }
  }

  _spawnPowerUp() {
    const types = ['shield', 'magnet', 'slowmo'];
    const type = this.bug.shieldActive
      ? types[1 + Math.floor(Math.random() * 2)]
      : types[Math.floor(Math.random() * types.length)];
    const wireIdx = Math.floor(Math.random() * WIRE_COUNT);
    this.items.push({
      type,
      wireIndex: wireIdx,
      x: LOGICAL_WIDTH + 80,
      y: 0,
      phase: Math.random() * Math.PI * 2,
      collected: false,
    });
  }

  _spawnElectricSpark() {
    const wireIdx = Math.floor(Math.random() * WIRE_COUNT);
    this.sparks.push({
      wireIndex: wireIdx,
      x: LOGICAL_WIDTH + 70,
      extraSpeed: 105 + Math.random() * 85,
      phase: Math.random() * Math.PI * 2,
      active: true,
      hitBug: false,
      crackleTimer: 0.4,
    });
  }

  _updateCrows(dt, scrollSpeed, isDemo) {
    const bugCenter = this.bug.getBoundsCenter();

    for (let i = this.crows.length - 1; i >= 0; i--) {
      const c = this.crows[i];
      c.update(
        dt,
        scrollSpeed,
        this.wirePhysics,
        this.bug,
        this.audio,
        (x, y, isRaven) => this._spawnFeather(x, y, isRaven),
        isDemo,
      );

      if (!isDemo && c.state !== 'DEAD') {
        const cc = c.getCenter();
        const dist = Math.hypot(cc.x - bugCenter.x, cc.y - bugCenter.y);
        if (dist < c.closestDistToBug) c.closestDistToBug = dist;

        // Collision check (only while dangerous: perched wire crow, or actively swooping)
        const dangerous = !c.hitBug && (c.state === 'SWOOP' || (c.kind === 'wire' && c.state === 'PERCHED'));
        if (dangerous && dist < this.bug.hitRadius + c.hitRadius) {
          c.hitBug = true;
          this._handleBugDamage('crow', cc.x, cc.y, c);
        }

        // Close-call & dodge tracking!
        if (!c.passedBug && c.x < this.bug.x - 42 && !c.hitBug && (c.state === 'SWOOP' || c.state === 'RECOVER' || c.kind === 'wire')) {
          c.passedBug = true;
          this.crowsDodged++;
          if (c.closestDistToBug < 92 && !c.closeCallAwarded) {
            c.closeCallAwarded = true;
            this.closeCalls++;
            this._bumpCombo();
            const pts = 200 * this.combo;
            this.score += pts;
            this.audio.playCloseCall();
            this._spawnFloater(this.bug.x + 12, this.bug.y - 44, `CLOSE CALL +${pts}`, '#38bdf8', 18);
          } else {
            this.score += 50;
          }
        }
      }

      if (c.state === 'DEAD') {
        c.destroy();
        this.crows.splice(i, 1);
      }
    }
  }

  _updateItems(dt, scrollSpeed) {
    const g = this.itemGfx;
    g.clear();
    if (this.mode !== 'playing') return;

    const bugCenter = this.bug.getBoundsCenter();
    const magnetOn = this.bug.magnetTimer > 0;

    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.phase += dt * 4.5;
      it.x -= scrollSpeed * dt;

      if (it.type === 'firefly') {
        it.y = this.wirePhysics.getY(it.wireIndex, it.x) - 26 + Math.sin(it.phase * 1.4) * 28;
      } else {
        it.y = this.wirePhysics.getY(it.wireIndex, it.x) - 18 + Math.sin(it.phase) * 3.5;
      }

      // Magnet pulls berries & fireflies smoothly toward the bug!
      if (magnetOn && (it.type === 'berry' || it.type === 'firefly')) {
        const dx = bugCenter.x - it.x;
        const dy = bugCenter.y - it.y;
        const d = Math.hypot(dx, dy);
        if (d < 260 && d > 1) {
          it.x += (dx / d) * 460 * dt;
          it.y += (dy / d) * 460 * dt;
        }
      }

      // Collect check
      const dist = Math.hypot(it.x - bugCenter.x, it.y - bugCenter.y);
      if (dist < 32) {
        this._collectItem(it);
        this.items.splice(i, 1);
        continue;
      }

      if (it.x < -60) {
        this.items.splice(i, 1);
        continue;
      }

      // Draw item
      if (it.type === 'berry') {
        g.fillStyle(0xfbbf24, 0.25);
        g.fillCircle(it.x, it.y, 14);
        g.fillStyle(0xf59e0b, 1);
        g.fillCircle(it.x, it.y, 8.5);
        g.fillStyle(0xfef3c7, 0.85);
        g.fillCircle(it.x - 2.5, it.y - 2.8, 3);
      } else if (it.type === 'firefly') {
        const pulse = 1 + Math.sin(it.phase * 2.2) * 0.25;
        g.fillStyle(0x86efac, 0.24);
        g.fillCircle(it.x, it.y, 20 * pulse);
        g.fillStyle(0xfef08a, 0.95);
        g.fillCircle(it.x, it.y, 8.5);
        g.fillStyle(0xffffff, 1);
        g.fillCircle(it.x, it.y, 4);
      } else {
        // Power-up orb
        const colors = {
          shield: { halo: 0xfbbf24, core: 0xf59e0b, glyph: 'S' },
          magnet: { halo: 0x34d399, core: 0x10b981, glyph: 'M' },
          slowmo: { halo: 0x38bdf8, core: 0x0ea5e9, glyph: 'T' },
        };
        const col = colors[it.type];
        const pulse = 1 + Math.sin(it.phase * 1.8) * 0.14;
        g.fillStyle(col.halo, 0.24);
        g.fillCircle(it.x, it.y, 24 * pulse);
        g.fillStyle(col.core, 0.95);
        g.fillCircle(it.x, it.y, 14);
        g.lineStyle(2.5, 0xffffff, 0.9);
        g.strokeCircle(it.x, it.y, 14);

        // crisp minimal icon inside orb
        if (it.type === 'shield') {
          g.fillStyle(0xffffff, 0.95);
          g.fillTriangle(it.x, it.y - 6, it.x - 6, it.y + 1, it.x + 6, it.y + 1);
          g.fillTriangle(it.x - 5, it.y + 1, it.x + 5, it.y + 1, it.x, it.y + 7);
        } else if (it.type === 'magnet') {
          g.lineStyle(3, 0xffffff, 0.95);
          g.beginPath();
          g.arc(it.x, it.y - 1, 5.5, 0, Math.PI, false);
          g.strokePath();
          g.lineBetween(it.x - 5.5, it.y - 6, it.x - 5.5, it.y - 1);
          g.lineBetween(it.x + 5.5, it.y - 6, it.x + 5.5, it.y - 1);
        } else {
          g.lineStyle(2.5, 0xffffff, 0.95);
          g.strokeCircle(it.x, it.y, 6);
          g.lineBetween(it.x, it.y, it.x, it.y - 3.5);
          g.lineBetween(it.x, it.y, it.x + 3, it.y + 1);
        }
      }
    }
  }

  _collectItem(it) {
    if (it.type === 'berry') {
      this._bumpCombo();
      const pts = 25 * this.combo;
      this.score += pts;
      this.audio.playBerry(this.combo, false);
      this._spawnSparkleBurst(it.x, it.y, 0xfbbf24, 6);
    } else if (it.type === 'firefly') {
      this._bumpCombo();
      this._bumpCombo();
      const pts = 180 * this.combo;
      this.score += pts;
      this.audio.playBerry(this.combo, true);
      this._spawnSparkleBurst(it.x, it.y, 0x86efac, 12);
      this._spawnFloater(it.x, it.y - 18, `+${pts}`, '#bef264', 18);
    } else if (it.type === 'shield') {
      this.bug.shieldActive = true;
      this.audio.playPowerUp();
      this._spawnSparkleBurst(it.x, it.y, 0xfde68a, 14);
      this._spawnFloater(it.x, it.y - 24, 'SHIELD!', '#fde68a', 19);
    } else if (it.type === 'magnet') {
      this.bug.magnetTimer = 7.5;
      this.audio.playPowerUp();
      this._spawnSparkleBurst(it.x, it.y, 0x34d399, 14);
      this._spawnFloater(it.x, it.y - 24, 'MAGNET!', '#6ee7b7', 19);
    } else if (it.type === 'slowmo') {
      this.bug.slowmoTimer = 5.5;
      this.audio.playPowerUp();
      this._spawnSparkleBurst(it.x, it.y, 0x38bdf8, 14);
      this._spawnFloater(it.x, it.y - 24, 'SLOW TIME!', '#7dd3fc', 19);
    }
  }

  _updateSparks(dt, scrollSpeed) {
    const g = this.sparkGfx;
    g.clear();
    if (this.mode !== 'playing') return;

    const bugCenter = this.bug.getBoundsCenter();

    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const sp = this.sparks[i];
      sp.phase += dt * 36;
      sp.x -= (scrollSpeed + sp.extraSpeed) * dt;
      const y = this.wirePhysics.getY(sp.wireIndex, sp.x);

      // Periodic audible crackle when near screen
      sp.crackleTimer -= dt;
      if (sp.crackleTimer <= 0 && sp.x > 60 && sp.x < LOGICAL_WIDTH - 40) {
        sp.crackleTimer = 0.25 + Math.random() * 0.25;
        this.audio.playSparkCrackle();
      }

      // Collision with bug
      if (!sp.hitBug && Math.hypot(sp.x - bugCenter.x, y - bugCenter.y) < this.bug.hitRadius + 16) {
        sp.hitBug = true;
        this._handleBugDamage('spark', sp.x, y, null);
      }

      if (sp.x < -80) {
        this.sparks.splice(i, 1);
        continue;
      }

      // Crackling electric plasma halo + jagged bolts
      const pulse = 1 + Math.sin(sp.phase) * 0.25;
      g.fillStyle(0x38bdf8, 0.28);
      g.fillCircle(sp.x, y, 26 * pulse);
      g.fillStyle(0xe0f2fe, 0.85);
      g.fillCircle(sp.x, y, 10 * pulse);

      g.lineStyle(2.5, 0x7dd3fc, 0.95);
      for (let b = 0; b < 4; b++) {
        const ang = (b * Math.PI) / 2 + sp.phase * 0.5 + Math.sin(sp.phase * 1.7 + b) * 0.6;
        const midX = sp.x + Math.cos(ang) * 14;
        const midY = y + Math.sin(ang) * 14;
        const endX = sp.x + Math.cos(ang + 0.35) * 26;
        const endY = y + Math.sin(ang - 0.35) * 24;
        g.beginPath();
        g.moveTo(sp.x, y);
        g.lineTo(midX, midY);
        g.lineTo(endX, endY);
        g.strokePath();
      }
      g.fillStyle(0xffffff, 1);
      g.fillCircle(sp.x, y, 4.5);
    }
  }

  _handleBugDamage(source, hitX, hitY, crowRef) {
    if (this.bug.invulnTimer > 0) return;

    if (this.bug.shieldActive) {
      // Shield absorbs hit heroically!
      this.bug.shieldActive = false;
      this.bug.invulnTimer = 1.25;
      this.hitstopTimer = 0.065;
      this.shakeMag = 10;
      this.audio.playHit(true);
      this._spawnSparkleBurst(hitX, hitY, 0xfde68a, 18);
      this._spawnFloater(this.bug.x, this.bug.y - 42, 'SHIELD SAVED!', '#fde68a', 20);
      if (crowRef) {
        crowRef.scatterAway(220, -420);
        for (let i = 0; i < 8; i++) this._spawnFeather(hitX, hitY, crowRef.isRaven);
      }
      return;
    }

    // Lose 1 life
    this.lives = Math.max(0, this.lives - 1);
    this.combo = 1;
    this.comboTimer = 0;
    this.bug.invulnTimer = 1.85;
    this.hitstopTimer = 0.085;
    this.shakeMag = 13;
    this.audio.playHit(false);
    this.wirePhysics.plucked(this.bug.wireIndex, this.bug.x, 260, true);

    if (crowRef) {
      crowRef.scatterAway(180, -380);
      for (let i = 0; i < 10; i++) this._spawnFeather(hitX, hitY, crowRef.isRaven);
    } else {
      this._spawnSparkleBurst(hitX, hitY, 0x38bdf8, 18);
    }

    this._spawnFloater(
      this.bug.x,
      this.bug.y - 40,
      source === 'spark' ? 'ZAPPED!' : 'CAUGHT!',
      '#fb7185',
      22,
    );
    this._syncHud();

    if (this.lives <= 0) {
      this._triggerGameOver(source);
    }
  }

  _triggerGameOver(cause) {
    this.mode = 'gameover';
    const result = this.storage.recordRun({
      score: Math.floor(this.score),
      level: this.level,
      distance: Math.floor(this.distance),
      closeCalls: this.closeCalls,
    });

    this._emit('gameOver', {
      cause,
      score: Math.floor(this.score),
      level: this.level,
      levelName: this.levelCfg.name,
      distance: Math.floor(this.distance),
      closeCalls: this.closeCalls,
      crowsDodged: this.crowsDodged,
      maxCombo: this.maxCombo,
      isNewBest: result.isNewBest,
      entryId: result.entryId,
      leaderboard: result.leaderboard,
    });
  }

  _bumpCombo() {
    this.combo = Math.min(8, this.combo + 1);
    this.comboTimer = 3.4;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
  }

  _spawnFeather(x, y, isRaven) {
    this.particles.push({
      kind: 'feather',
      x,
      y,
      vx: -40 + Math.random() * 110,
      vy: -90 - Math.random() * 90,
      rot: Math.random() * Math.PI * 2,
      rotVel: (Math.random() - 0.5) * 6,
      life: 1.5 + Math.random() * 0.9,
      maxLife: 2.2,
      color: isRaven ? 0x1e3a5f : 0x18181f,
      size: 6 + Math.random() * 4,
    });
  }

  _spawnWireImpactParticles(x, y, strength) {
    this.particles.push({
      kind: 'ring',
      x,
      y,
      r: 8,
      maxR: 32 + strength * 22,
      life: 0.34,
      maxLife: 0.34,
      color: 0xfef3c7,
    });
    const count = Math.floor(4 + strength * 5);
    for (let i = 0; i < count; i++) {
      const ang = -Math.PI + Math.random() * Math.PI;
      const spd = 45 + Math.random() * 95;
      this.particles.push({
        kind: 'dot',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 35,
        life: 0.35 + Math.random() * 0.25,
        maxLife: 0.6,
        color: 0xfde68a,
        size: 2.5 + Math.random() * 2,
      });
    }
  }

  _spawnSparkleBurst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 65 + Math.random() * 155;
      this.particles.push({
        kind: 'dot',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.38 + Math.random() * 0.24,
        maxLife: 0.62,
        color,
        size: 3 + Math.random() * 2.5,
      });
    }
  }

  _updateParticles(dt, scrollSpeed) {
    const g = this.fxGfx;
    g.clear();
    const wind = this.wirePhysics.effectiveWind || 0;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      const alpha = Math.max(0, p.life / p.maxLife);

      if (p.kind === 'feather') {
        p.vy += 120 * dt;
        p.vx += (-wind * 90 - p.vx * 0.9) * dt;
        p.x += (p.vx - scrollSpeed * 0.16) * dt + Math.sin(p.rot * 2) * 18 * dt;
        p.y += p.vy * dt;
        p.rot += p.rotVel * dt;
        g.fillStyle(p.color, alpha * 0.95);
        g.fillEllipse(p.x, p.y, p.size * 2.1, p.size * 0.7);
      } else if (p.kind === 'ring') {
        const progress = 1 - p.life / p.maxLife;
        const r = p.r + (p.maxR - p.r) * progress;
        g.lineStyle(2.5, p.color, alpha * 0.65);
        g.strokeEllipse(p.x, p.y, r * 2.2, r * 0.65);
      } else {
        p.vy += 260 * dt;
        p.x += (p.vx - scrollSpeed * 0.1) * dt;
        p.y += p.vy * dt;
        g.fillStyle(p.color, alpha);
        g.fillCircle(p.x, p.y, p.size * (0.5 + 0.5 * alpha));
      }
    }
  }

  _spawnFloater(x, y, text, color = '#ffffff', size = 18) {
    const txt = this.add.text(x, y, text, {
      fontFamily: 'Outfit, system-ui, sans-serif',
      fontSize: `${size}px`,
      fontStyle: 'bold',
      color,
      stroke: '#0f172a',
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(35);

    this.floaters.push({ txt, vy: -64, life: 0.95, maxLife: 0.95 });
  }

  _updateFloaters(dt) {
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const f = this.floaters[i];
      f.life -= dt;
      if (f.life <= 0) {
        f.txt.destroy();
        this.floaters.splice(i, 1);
        continue;
      }
      f.txt.y += f.vy * dt;
      f.vy *= 0.94;
      f.txt.setAlpha(Math.min(1, (f.life / f.maxLife) * 1.6));
    }
  }

  _applyCameraShake(dt) {
    if (this.shakeMag > 0.2) {
      const ox = (Math.random() - 0.5) * this.shakeMag * 2;
      const oy = (Math.random() - 0.5) * this.shakeMag * 2;
      this.cameras.main.setScroll(ox, oy);
      this.shakeMag *= Math.exp(-dt * 12);
    } else {
      this.shakeMag = 0;
      this.cameras.main.setScroll(0, 0);
    }
  }

  _syncHud() {
    const startDist = getStartDistanceForLevel(this.level);
    const targetDist = this.levelCfg.targetDist;
    const progress = Math.max(0, Math.min(1, (this.distance - startDist) / Math.max(1, targetDist - startDist)));

    this._emit('hud', {
      score: Math.floor(this.score),
      best: Math.max(this.initialBest, Math.floor(this.score)),
      combo: this.combo,
      level: this.level,
      levelName: this.levelCfg.name,
      distance: Math.floor(this.distance),
      progress,
      lives: this.lives,
      maxLives: this.maxLives,
      shield: this.bug.shieldActive,
      magnetTimer: this.bug.magnetTimer,
      slowmoTimer: this.bug.slowmoTimer,
    });
  }

  _emit(type, payload) {
    if (this.onEvent) this.onEvent(type, payload);
  }
}
