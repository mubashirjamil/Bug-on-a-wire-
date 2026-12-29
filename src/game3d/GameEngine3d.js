import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

import { LANES, getLevel3d, getStartDist3d, getLevelForDist3d } from './levels3d.js';
import { getCharacterById, getUpgradeDuration } from '../game/progression.js';
import { createProceduralTextures, createSkyEnvironment } from './Textures.js';
import {
  createBugModel,
  applyCharacterToBug,
  createJetSkiModel,
  createSupercarModel,
  createHoverboardModel,
  createGliderWingsModel,
  createSubwayTrainModel,
  createTrafficCarModel,
  createBoostPadModel,
  createSkyRingModel,
  createBalloonModel,
  createLavaSpireModel,
  createIcebergModel,
  createCrowModel,
  createFeatherMesh,
  createBarrierModel,
  createRiverRampModel,
  createBuoyModel,
  createCoinMesh,
  createPowerUpMesh,
  createModePortalMesh,
  createMysteryBoxMesh,
  createLetterTileMesh,
} from './Models3d.js';
import { World3d, WIRE_BASE_HEIGHT } from './World3d.js';

// High-graphics 3D WebGL Engine with:
// - Selective HDR Bloom post-processing (UnrealBloomPass) & ACES filmic tone mapping
// - Procedural Sky-to-Ground IBL environment reflections (PMREMGenerator)
// - 4-point buoyant Jet Ski hull wave physics + rooster-tail carve spray
// - Coupled catenary wire weight loading (bug + perched crows dip the 3D wires!) & slope pitch
// - Wind-driven tumbling 3D feathers + train pass-by aerodynamic camera buffet
// - Selectable Graphics Quality (ULTRA / HIGH / BALANCED)
export class GameEngine3d {
  constructor(container, storage, audio, onEvent) {
    this.container = container;
    this.storage = storage;
    this.audio = audio;
    this.onEvent = onEvent;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;

    this.quality = 'ultra'; // 'ultra' | 'high' | 'balanced'

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.2, 380);

    // Selective HDR Bloom composer pipeline
    this.composer = new EffectComposer(this.renderer);
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.36, 0.55, 0.84);
    this.outputPass = new OutputPass();
    this.composer.addPass(this.renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(this.outputPass);

    this.textures = createProceduralTextures();
    this.levelCfg = getLevel3d(1);
    this._updateEnvironmentIBL(this.levelCfg.palette);
    this.world = new World3d(this.scene, this.textures, this.levelCfg.palette);

    // Hero models for all modes!
    this.bug = createBugModel(this.textures);
    applyCharacterToBug(this.bug, getCharacterById(this.storage.getSelectedCharacter()));
    this.scene.add(this.bug.root);
    this.jetski = createJetSkiModel(this.textures);
    this.jetski.root.visible = false;
    this.scene.add(this.jetski.root);
    this.supercar = createSupercarModel(this.textures);
    this.supercar.root.visible = false;
    this.scene.add(this.supercar.root);
    this.hoverboard = createHoverboardModel(this.textures);
    this.hoverboard.root.visible = false;
    this.scene.add(this.hoverboard.root);
    this.gliderWings = createGliderWingsModel();
    this.gliderWings.root.visible = false;
    this.bug.bodyTilt.add(this.gliderWings.root);
    this.boostTimer = 0;

    // Pools
    this.crows = [];
    this.obstacles = [];
    this.coins = [];
    this.powerups = [];
    this.mysteryBoxes = [];
    this.letterTiles = [];
    this.portals = [];
    this.particles = [];
    this.feathers = [];

    // Game state
    this.state = 'menu';
    this.selectedStartMode = 'auto';
    this.startLevel = 1;
    this.mode = 'wire';
    this.level = 1;

    this.score = 0;
    this.distance = 0;
    this.runCoins = 0;
    this.revivesUsed = 0;
    this.pendingDeathCause = 'crow';
    this.lastMissionDist = 0;
    this.lives = 3;
    this.maxLives = 3;
    this.combo = 1;
    this.comboTimer = 0;
    this.maxCombo = 1;
    this.closeCalls = 0;
    this.initialBest = storage.getBestScore();
    this.newBestAnnounced = false;

    // Player physics
    this.laneIndex = 1;
    this.playerX = 0;
    this.playerY = WIRE_BASE_HEIGHT;
    this.playerVy = 0;
    this.grounded = true;
    this.onTrainRoof = false;
    this.slidingTimer = 0;
    this.invulnTimer = 0;
    this.jetpackTimer = 0;
    this.magnetTimer = 0;
    this.sneakersTimer = 0;
    this.doubleTimer = 0;
    this.pogoTimer = 0;
    this.hoverboardTimer = 0;
    this.shieldActive = false;

    // Buoyancy smoothing
    this.skiPitch = 0;
    this.skiRoll = 0;
    this.bugSlope = 0;

    // Juice
    this.hitstopTimer = 0;
    this.shakeMag = 0;
    this.camPos = new THREE.Vector3(0, 8.8, 12.2);
    this.camLook = new THREE.Vector3(0, 5.2, -14);
    this.camBank = 0;
    this.lightningFlash = 0;

    // Spawners
    this.obstacleTimer = 1.2;
    this.coinTimer = 0.6;
    this.crowTimer = 1.4;
    this.powerupTimer = 9;
    this.mysteryTimer = 15;
    this.letterTimer = 11;
    this.portalTimer = 26;
    this.lightningTimer = 5;
    this.hudTimer = 0;
    this.hintTimer = 0;
    this.time = 0;
    this.modeIndex = 0;

    this._seedShowcaseEntities();
    this._bindInputs();
    this._bindResize();

    this.lastFrame = performance.now();
    this._loop = this._loop.bind(this);
    this.rafId = requestAnimationFrame(this._loop);
  }

  _updateEnvironmentIBL(pal) {
    if (this.envMap) {
      this.envMap.dispose();
    }
    this.envMap = createSkyEnvironment(
      this.renderer,
      pal.skyTop,
      pal.skyMid,
      pal.skyHorizon,
      pal.groundColor,
    );
    this.scene.environment = this.envMap;
  }

  setQuality(q) {
    this.quality = q;
    const dpr = window.devicePixelRatio || 1;
    if (q === 'ultra') {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = true;
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.36;
    } else if (q === 'high') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.5));
      this.renderer.shadowMap.enabled = true;
      this.bloomPass.enabled = true;
      this.bloomPass.strength = 0.24;
    } else {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.bloomPass.enabled = false;
    }
    this._onResize();
  }

  _seedShowcaseEntities() {
    this._clearEntities();
    for (const p of this.world.poles) {
      if (p.position.z < -8 && p.position.z > -120 && Math.random() < 0.78) {
        this._spawnCrowOnPole(p);
      }
    }
    this._spawnWireCrow(0, -34);
    this._spawnWireCrow(2, -62);
  }

  _bindResize() {
    this._onResize = () => {
      const w = this.container.clientWidth || window.innerWidth;
      const h = this.container.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
      this.composer.setSize(w, h);
      this.bloomPass.setSize(w, h);
    };
    window.addEventListener('resize', this._onResize);
  }

  _bindInputs() {
    this._onKeyDown = (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', ' '].includes(e.key)) {
        e.preventDefault();
      }
      if (e.code === 'KeyM') {
        this.onEvent?.('toggleMute');
        return;
      }
      if (e.code === 'KeyP' || e.code === 'Escape') {
        if (this.state === 'playing' || this.state === 'paused') this.togglePause();
        return;
      }
      if (this.state === 'gameover' && (e.code === 'Enter' || e.code === 'Space')) {
        this.startGame(this.startLevel, this.selectedStartMode);
        return;
      }
      if (this.state !== 'playing') return;

      this.audio.unlock();
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.changeLane(-1);
      else if (e.code === 'ArrowRight' || e.code === 'KeyD') this.changeLane(1);
      else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'Space') this.jump();
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') this.slideOrDrop();
      else if (e.code === 'KeyB') this.activateHoverboard();
    };
    window.addEventListener('keydown', this._onKeyDown);

    let sx = 0, sy = 0;
    this.renderer.domElement.addEventListener('pointerdown', (e) => {
      sx = e.clientX;
      sy = e.clientY;
      this.audio.unlock();
    });
    this.renderer.domElement.addEventListener('pointerup', (e) => {
      if (this.state !== 'playing') return;
      const dx = e.clientX - sx;
      const dy = e.clientY - sy;
      if (Math.hypot(dx, dy) < 22) this.jump();
      else if (Math.abs(dx) > Math.abs(dy)) this.changeLane(dx > 0 ? 1 : -1);
      else if (dy < 0) this.jump();
      else this.slideOrDrop();
    });
  }

  setCharacter(charId) {
    applyCharacterToBug(this.bug, getCharacterById(charId));
  }

  activateHoverboard() {
    if (this.state !== 'playing' || this.hoverboardTimer > 0) return false;
    if (!this.storage.consumeHoverboard()) return false;
    this.hoverboardTimer = 22.0;
    this.shieldActive = true;
    this.audio.playPowerUp();
    this._spawnBurst(this.playerX, this.playerY + 0.5, 0, 0x38bdf8, 16, 7.5);
    this._handleMissionEvents(this.storage.recordMissionEvent('hoverboards', 1));
    this.onEvent?.('levelUp', {
      level: this.level,
      name: 'HOVERBOARD ACTIVE!',
      subtitle: 'Crash protection engaged!',
    });
    this._syncHud();
    return true;
  }

  reviveRun() {
    if (this.state !== 'revive') return false;
    const cost = Math.pow(2, this.revivesUsed);
    if (!this.storage.spendKeys(cost)) return false;
    this.revivesUsed += 1;
    this.lives = 2;
    this.invulnTimer = 2.6;
    this.hoverboardTimer = 10;
    this.shieldActive = true;
    // Clear hazards right around player so revive feels awesome & fair!
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      if (this.obstacles[i].z > -32 && this.obstacles[i].z < 12) {
        this.scene.remove(this.obstacles[i].mesh);
        this.obstacles.splice(i, 1);
      }
    }
    for (const c of this.crows) {
      if (c.pos.z > -32) c.state = 'recover';
    }
    this.state = 'playing';
    this.storage.recordMissionEvent('revives', 1);
    this.audio.playLevelUp();
    this._spawnBurst(this.playerX, this.playerY + 1, 0, 0xa78bfa, 24, 9);
    this.onEvent?.('revived');
    this._syncHud();
    return true;
  }

  declineRevive() {
    if (this.state !== 'revive') return;
    this._finalizeGameOver(this.pendingDeathCause);
  }

  _handleMissionEvents(completedList) {
    if (!completedList || completedList.length === 0) return;
    for (const c of completedList) {
      this.audio.playLevelUp();
      this.onEvent?.('missionDone', c);
    }
  }

  setPreferredMode(prefMode) {
    this.selectedStartMode = prefMode;
    if (this.state === 'menu') {
      const next = prefMode === 'auto' ? 'wire' : prefMode;
      if (next !== this.mode) {
        this.mode = next;
        this._syncVehicleVisibility();
        this.world.setModeVisibility(next);
        this.playerY = this._getGroundY(this.laneIndex, 0);
      }
    }
  }

  _syncVehicleVisibility() {
    const jet = this.jetpackTimer > 0;
    this.jetski.root.visible = this.mode === 'jetski' && !jet;
    this.supercar.root.visible = this.mode === 'highway' && !jet;
    this.hoverboard.root.visible = (this.mode === 'lava' || this.mode === 'ice') && !jet;
    this.gliderWings.root.visible = this.mode === 'sky' && !jet;
  }

  startGame(levelNumber = 1, prefMode = this.selectedStartMode) {
    this.audio.unlock();
    this.startLevel = Math.max(1, levelNumber);
    this.selectedStartMode = prefMode;
    this.level = this.startLevel;
    this.levelCfg = getLevel3d(this.level);
    this._updateEnvironmentIBL(this.levelCfg.palette);
    this.modeIndex = 0;
    this.mode = prefMode === 'auto' ? this.levelCfg.modeOrder[0] : prefMode;

    this.distance = getStartDist3d(this.level);
    this.score = 0;
    this.runCoins = 0;
    this.revivesUsed = 0;
    this.lastMissionDist = this.distance;
    this.lives = this.maxLives;
    this.combo = 1;
    this.comboTimer = 0;
    this.maxCombo = 1;
    this.closeCalls = 0;
    this.initialBest = this.storage.getBestScore();
    this.newBestAnnounced = false;

    this.laneIndex = 1;
    this.playerX = LANES[1];
    this.playerY = this._getGroundY(1, 0);
    this.playerVy = 0;
    this.grounded = true;
    this.onTrainRoof = false;
    this.slidingTimer = 0;
    this.invulnTimer = 0;
    this.jetpackTimer = 0;
    this.magnetTimer = 0;
    this.sneakersTimer = 0;
    this.doubleTimer = 0;
    this.pogoTimer = 0;
    this.hoverboardTimer = 0;
    this.shieldActive = false;
    this.hitstopTimer = 0;
    this.shakeMag = 0;

    this.obstacleTimer = 1.05;
    this.coinTimer = 0.45;
    this.crowTimer = 1.35;
    this.powerupTimer = 7.0;
    this.mysteryTimer = 14.0;
    this.letterTimer = 9.5;
    this.portalTimer = prefMode === 'auto' ? 24 : 9999;
    this.hintTimer = 6.5;
    this.lightningTimer = 4.2;

    this._clearEntities();
    this.boostTimer = 0;
    this.world.setModeVisibility(this.mode);
    this._syncVehicleVisibility();
    this.state = 'playing';
    this.storage.recordMissionEvent('runs', 1);

    this.onEvent?.('gameStart', {
      level: this.level,
      levelName: this.levelCfg.name,
      subtitle: this._modeSubtitle(this.mode),
      mode: this.mode,
      best: this.initialBest,
    });
    this._syncHud();
  }

  returnToMenu() {
    this.state = 'menu';
    this.mode = this.selectedStartMode === 'auto' ? 'wire' : this.selectedStartMode;
    this.jetpackTimer = 0;
    this.pogoTimer = 0;
    this.sneakersTimer = 0;
    this.hoverboardTimer = 0;
    this.shieldActive = false;
    this.magnetTimer = 0;
    this.boostTimer = 0;
    this.bug.pogoStick.visible = false;
    this.bug.crashBoard.visible = false;
    this._syncVehicleVisibility();
    this.world.setModeVisibility(this.mode);
    this._updateEnvironmentIBL(getLevel3d(1).palette);
    this._seedShowcaseEntities();
    this.onEvent?.('menu');
  }

  togglePause() {
    if (this.state === 'playing') {
      this.state = 'paused';
      this.onEvent?.('paused', true);
    } else if (this.state === 'paused') {
      this.state = 'playing';
      this.onEvent?.('paused', false);
    }
  }

  changeLane(delta) {
    const next = Math.max(0, Math.min(2, this.laneIndex + delta));
    if (next === this.laneIndex) return;
    this.laneIndex = next;
    this.camBank = -delta * 0.092;
    this.audio.playLaneSwitch(this.mode);
    if (this.mode === 'wire') {
      this.world.pluckWire(next, -3.4, true);
    } else if (this.mode === 'jetski' && this.grounded) {
      // Dramatic rooster-tail carve spray!
      this._spawnBurst(this.playerX - delta * 0.8, this.playerY + 0.3, 0.8, 0xf0f9ff, 10, 6.2);
    }
    this.hintTimer = Math.min(this.hintTimer, 1.5);
  }

  jump() {
    if (this.jetpackTimer > 0) return;
    if (this.grounded || this.onTrainRoof) {
      this.grounded = false;
      this.onTrainRoof = false;
      this.slidingTimer = 0;
      const sneakerBoost = this.sneakersTimer > 0 ? 1.38 : 1.0;
      this.playerVy = (this.mode === 'jetski' ? 14.8 : 15.8) * sneakerBoost;
      this.audio.playJump(this.sneakersTimer > 0);
      if (this.mode === 'wire') {
        this.world.pluckWire(this.laneIndex, -4.2, true);
      }
      this._handleMissionEvents(this.storage.recordMissionEvent('jumps', 1));
      this.hintTimer = Math.min(this.hintTimer, 1.5);
    }
  }

  slideOrDrop() {
    if (this.jetpackTimer > 0) return;
    if (!this.grounded) {
      this.playerVy = Math.min(this.playerVy, -27);
    }
    this.slidingTimer = 0.62;
    this.audio.playSlide();
    this._handleMissionEvents(this.storage.recordMissionEvent('slides', 1));
    this.hintTimer = Math.min(this.hintTimer, 1.5);
  }

  _modeSubtitle(mode) {
    if (mode === 'jetski') return 'Jet Ski Canal · Buoyant waves & ramps!';
    if (mode === 'subway') return 'Subway Tracks · Surf train roofs!';
    if (mode === 'highway') return 'Supercar Drift · Dodge traffic & hit boost pads!';
    if (mode === 'sky') return 'Sky Glider · Soar through golden rings!';
    if (mode === 'lava') return 'Lava Canyon · Hover over molten magma!';
    if (mode === 'ice') return 'Glacier Slide · Slippery ice drift & crystal arches!';
    return 'High-Voltage Wires · Outrun swooping crows!';
  }

  _getGroundY(laneIdx, z) {
    if (this.mode === 'wire') return this.world.getWireY(laneIdx, z);
    if (this.mode === 'jetski') return this.world.getWaterHeight(LANES[laneIdx], z) + 0.08;
    if (this.mode === 'lava') return this.world.getWaterHeight(LANES[laneIdx], z) + 0.55;
    if (this.mode === 'sky') return 13.5 + Math.sin(this.time * 2.2 + laneIdx) * 0.45;
    return 0.02;
  }

  _clearEntities() {
    for (const c of this.crows) this.scene.remove(c.mesh.root);
    for (const o of this.obstacles) this.scene.remove(o.mesh);
    for (const c of this.coins) this.scene.remove(c.mesh);
    for (const p of this.powerups) this.scene.remove(p.mesh);
    for (const m of this.mysteryBoxes) this.scene.remove(m.mesh);
    for (const l of this.letterTiles) this.scene.remove(l.mesh);
    for (const p of this.portals) this.scene.remove(p.mesh);
    for (const p of this.particles) this.scene.remove(p.mesh);
    for (const f of this.feathers) this.scene.remove(f.mesh);
    this.crows.length = 0;
    this.obstacles.length = 0;
    this.coins.length = 0;
    this.powerups.length = 0;
    this.mysteryBoxes.length = 0;
    this.letterTiles.length = 0;
    this.portals.length = 0;
    this.particles.length = 0;
    this.feathers.length = 0;
  }

  _loop(now) {
    this.rafId = requestAnimationFrame(this._loop);
    const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    if (this.state === 'paused' || this.state === 'revive') return;

    this.time += rawDt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= rawDt;
      this._render();
      return;
    }

    const dt = rawDt;
    const isPlaying = this.state === 'playing';
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    const progressFactor = Math.min(1, (this.distance - getStartDist3d(this.level)) / 500);
    const boostMult = this.jetpackTimer > 0 ? 1.4 : (this.boostTimer > 0 ? 1.38 : 1.0);
    const speed = isPlaying
      ? (this.levelCfg.baseSpeed + (this.levelCfg.maxSpeed - this.levelCfg.baseSpeed) * progressFactor) * boostMult
      : 18;

    // Reset per-frame wire weight loads so bug + perched crows depress cables accurately!
    this.world.clearWireLoads();
    if (this.mode === 'wire' && this.grounded && this.jetpackTimer <= 0) {
      this.world.addWireLoad(this.laneIndex, 0, 0.36);
    }
    for (const c of this.crows) {
      if (c.kind === 'wire' && (c.state === 'perched' || c.state === 'telegraph')) {
        this.world.addWireLoad(c.lane, c.z, c.isRaven ? 0.38 : 0.28);
      }
    }

    // 1. World update (sky shader, GLSL water, wind gusts, dynamic catenary wires, traffic)
    this.world.update(dt, speed, this.mode, this.levelCfg.palette, isPlaying ? this.levelCfg.rainIntensity : 0);

    // 2. Player physics (bug slope pitch, 4-point jet ski buoyancy, wings, jetpack)
    this._updatePlayer(dt, speed, isPlaying);

    if (isPlaying) {
      const dDist = speed * dt * 0.42;
      this.distance += dDist;
      if (this.distance - this.lastMissionDist >= 10) {
        const chunk = Math.floor(this.distance - this.lastMissionDist);
        this.lastMissionDist += chunk;
        this._handleMissionEvents(this.storage.recordMissionEvent('distance', chunk));
        this.storage.recordMissionEvent(`mode_${this.mode}`, chunk);
      }
      const baseMult = this.storage.getBaseMultiplier();
      const mult = baseMult * (this.doubleTimer > 0 ? 2 : 1) * (1 + (this.combo - 1) * 0.12);
      this.score += dDist * 3.8 * mult;

      if (this.combo > 1) {
        this.comboTimer -= dt;
        if (this.comboTimer <= 0) this.combo = 1;
      }

      if (!this.newBestAnnounced && this.initialBest > 0 && Math.floor(this.score) > this.initialBest) {
        this.newBestAnnounced = true;
        this.onEvent?.('newBest');
        this.audio.playLevelUp();
      }

      const nextLvl = getLevelForDist3d(this.distance);
      if (nextLvl > this.level) {
        this.level = nextLvl;
        this.levelCfg = getLevel3d(nextLvl);
        this._updateEnvironmentIBL(this.levelCfg.palette);
        this.storage.unlockLevel(nextLvl);
        this.score += 400 * nextLvl;
        this.audio.playLevelUp();
        this.onEvent?.('levelUp', {
          level: this.level,
          name: this.levelCfg.name,
          subtitle: this.levelCfg.subtitle,
        });
      }

      if (this.levelCfg.lightningChance > 0) {
        this.lightningTimer -= dt;
        if (this.lightningTimer <= 0) {
          this.lightningTimer = 4 + Math.random() * 6;
          if (Math.random() < this.levelCfg.lightningChance + 0.4) {
            this.lightningFlash = 1.0;
            this.world.sunLight.intensity = 6.2;
            this.audio.playThunder();
            this.shakeMag = Math.max(this.shakeMag, 0.42);
            for (let l = 0; l < 3; l++) this.world.pluckWire(l, 2.5, false);
          }
        }
      }

      this._updateSpawners(dt);

      if (this.hintTimer > 0) {
        this.hintTimer -= dt;
        if (this.hintTimer <= 0) this.onEvent?.('hideHint');
      }
    }

    this._updateCrows(dt, speed, isPlaying);
    this._updateObstacles(dt, speed, isPlaying);
    this._updateCoins(dt, speed, isPlaying);
    this._updatePowerUps(dt, speed, isPlaying);
    this._updateMysteryBoxes(dt, speed, isPlaying);
    this._updateLetterTiles(dt, speed, isPlaying);
    this._updatePortals(dt, speed, isPlaying);
    this._updateParticles(dt, speed);
    this._updateFeathers(dt, speed);
    this._updateCamera(dt, speed, isPlaying);

    this.audio.updateAmbience(this.mode, speed, this.jetpackTimer > 0, this.levelCfg.rainIntensity, isPlaying);

    if (isPlaying) {
      this.hudTimer -= dt;
      if (this.hudTimer <= 0) {
        this.hudTimer = 0.05;
        this._syncHud();
      }
    }

    this._render();
  }

  _render() {
    if (this.quality === 'balanced') {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }
  }

  _updatePlayer(dt, speed, isPlaying) {
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.slidingTimer > 0) this.slidingTimer = Math.max(0, this.slidingTimer - dt);
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.sneakersTimer > 0) this.sneakersTimer = Math.max(0, this.sneakersTimer - dt);
    if (this.doubleTimer > 0) this.doubleTimer = Math.max(0, this.doubleTimer - dt);
    if (this.hoverboardTimer > 0) {
      this.hoverboardTimer = Math.max(0, this.hoverboardTimer - dt);
      if (this.hoverboardTimer === 0) this.shieldActive = false;
    }

    const prevPogo = this.pogoTimer > 0;
    if (this.pogoTimer > 0) {
      this.pogoTimer = Math.max(0, this.pogoTimer - dt);
      if (this.grounded) {
        this.grounded = false;
        this.playerVy = 21.5;
        this.audio.playJump(true);
        this._spawnBurst(this.playerX, this.playerY + 0.2, 0, 0xfbbf24, 8, 5.5);
      }
      if (prevPogo && this.pogoTimer === 0) {
        this.bug.pogoStick.visible = false;
      }
    }
    this.bug.pogoStick.visible = this.pogoTimer > 0;
    this.bug.crashBoard.visible = this.hoverboardTimer > 0 && this.jetpackTimer <= 0;

    const prevJetpack = this.jetpackTimer > 0;
    if (this.jetpackTimer > 0) {
      this.jetpackTimer = Math.max(0, this.jetpackTimer - dt);
      if (prevJetpack && this.jetpackTimer === 0) {
        this.grounded = false;
        this.playerVy = -2;
      }
    }

    const targetX = LANES[this.laneIndex];
    const dx = targetX - this.playerX;
    // Real slippery momentum drift physics in Glacier Ice mode!
    const laneLerp = this.mode === 'ice' ? 7.2 : (this.mode === 'highway' ? 12.5 : 15);
    this.playerX += dx * Math.min(1, dt * laneLerp);

    const groundY = this._getGroundY(this.laneIndex, 0);

    if (this.jetpackTimer > 0) {
      const skyY = 10.6 + Math.sin(this.time * 4) * 0.35;
      this.playerY += (skyY - this.playerY) * Math.min(1, dt * 6);
      this.grounded = false;
      this.onTrainRoof = false;
    } else if (!this.grounded) {
      this.playerVy -= 38 * dt;
      this.playerY += this.playerVy * dt;

      if (this.playerY <= groundY && !this.onTrainRoof) {
        this.playerY = groundY;
        if (this.playerVy < -6 && isPlaying) {
          if (this.mode === 'wire') {
            this.world.pluckWire(this.laneIndex, 5.4, true);
          } else if (this.mode === 'jetski') {
            this._spawnBurst(this.playerX, this.playerY + 0.2, 0.5, 0xe0f2fe, 14, 6.8);
            this.shakeMag = Math.max(this.shakeMag, 0.25);
          }
        }
        this.playerVy = 0;
        this.grounded = true;
      }
    } else {
      this.playerY += (groundY - this.playerY) * Math.min(1, dt * 18);
    }

    const showJetSki = this.mode === 'jetski' && this.jetpackTimer <= 0;
    const showCar = this.mode === 'highway' && this.jetpackTimer <= 0;
    const showBoard = (this.mode === 'lava' || this.mode === 'ice') && this.jetpackTimer <= 0;
    const showGlider = this.mode === 'sky' && this.jetpackTimer <= 0;
    this._syncVehicleVisibility();

    // Supercar animations & wheel spin!
    if (showCar) {
      this.supercar.root.position.set(this.playerX, this.playerY, 0.15);
      this.supercar.root.rotation.z = -dx * 0.14;
      this.supercar.root.rotation.x = !this.grounded ? Math.max(-0.22, Math.min(0.22, this.playerVy * 0.018)) : 0;
      for (const w of this.supercar.wheels) w.rotation.x -= speed * dt * 0.9;
      const exScale = this.boostTimer > 0 ? 1.85 : 0.8;
      for (const fl of this.supercar.exhausts) fl.scale.set(exScale, exScale, 1);
    }

    // Hoverboard neon tint & float bob!
    if (showBoard) {
      const boardCol = this.mode === 'ice' ? 0x22d3ee : 0xf97316;
      this.hoverboard.neonMat.color.setHex(boardCol);
      this.hoverboard.root.position.set(this.playerX, this.playerY + 0.18 + Math.sin(this.time * 8) * 0.08, 0.08);
      this.hoverboard.root.rotation.z = -dx * 0.24;
      this.hoverboard.root.rotation.x = !this.grounded ? Math.max(-0.28, Math.min(0.28, this.playerVy * 0.02)) : 0.04;
      if (this.grounded && Math.random() < 0.45) {
        this._spawnBurst(this.playerX + (Math.random() - 0.5) * 0.9, this.playerY + 0.12, 1.1, boardCol, 1, 3.2);
      }
    }

    // Exact wire tangent slope pitch when running on sagging power cables!
    const targetSlope = (this.mode === 'wire' && this.grounded) ? this.world.getWireSlopeX(this.laneIndex, 0) : 0;
    this.bugSlope += (targetSlope - this.bugSlope) * Math.min(1, dt * 14);

    // 4-point Buoyant Wave Hull physics for Jet Ski!
    if (showJetSki) {
      const hBow = this.world.getWaterHeight(this.playerX, -1.6);
      const hStern = this.world.getWaterHeight(this.playerX, 1.5);
      const hPort = this.world.getWaterHeight(this.playerX - 0.8, 0);
      const hStbd = this.world.getWaterHeight(this.playerX + 0.8, 0);
      const targetPitch = this.grounded ? Math.atan2(hBow - hStern, 3.1) : Math.max(-0.36, Math.min(0.36, this.playerVy * 0.025));
      const targetRoll = (this.grounded ? Math.atan2(hPort - hStbd, 1.6) * 0.65 : 0) - dx * 0.28;
      this.skiPitch += (targetPitch - this.skiPitch) * Math.min(1, dt * 10);
      this.skiRoll += (targetRoll - this.skiRoll) * Math.min(1, dt * 12);

      this.jetski.root.position.set(this.playerX, this.playerY - 0.06, 0.1);
      this.jetski.root.rotation.x = this.skiPitch;
      this.jetski.root.rotation.z = this.skiRoll;
      const wakeOp = this.grounded ? 0.72 + Math.sin(this.time * 18) * 0.14 : 0.05;
      this.jetski.wakeLeft.material.opacity = wakeOp;
      this.jetski.wakeRight.material.opacity = wakeOp;
      if (this.grounded && Math.random() < 0.65) {
        this._spawnBurst(this.playerX + (Math.random() - 0.5) * 1.4, this.playerY + 0.12, 1.6, 0xe0f2fe, 1, 4.2);
      }
    }

    const bugY = showJetSki ? this.playerY + 0.66 : showCar ? this.playerY + 0.72 : showBoard ? this.playerY + 0.54 : this.playerY;
    this.bug.root.position.set(this.playerX, bugY, 0);
    this.bug.shadow.visible = !showJetSki && !showCar && !showGlider && this.jetpackTimer <= 0;
    this.bug.bodyTilt.rotation.z = showJetSki ? this.skiRoll : (showGlider ? -dx * 0.36 : -dx * 0.24);
    this.bug.bodyTilt.rotation.x = this.jetpackTimer > 0
      ? 0.24
      : showJetSki
        ? this.skiPitch
        : (!this.grounded ? Math.max(-0.35, Math.min(0.35, this.playerVy * 0.02)) : this.bugSlope);

    const slideScaleY = this.slidingTimer > 0 ? 0.54 : 1.0;
    const slideScaleX = this.slidingTimer > 0 ? 1.18 : 1.0;
    this.bug.bodyTilt.scale.set(slideScaleX, slideScaleY, 1.0);
    this.bug.root.visible = this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 16) % 2 === 0;

    // 6-leg alternating tripod gait
    const gait = this.time * (speed * 0.74);
    for (const leg of this.bug.legs) {
      if (!this.grounded && this.jetpackTimer <= 0) leg.pivot.rotation.x = -0.3;
      else if (showJetSki) leg.pivot.rotation.x = 0.25;
      else leg.pivot.rotation.x = Math.sin(gait + leg.phase) * 0.55;
    }

    for (const ant of this.bug.antennae) {
      ant.rotation.x = Math.sin(this.time * 9.5) * 0.15 + (speed * 0.008);
      ant.rotation.z = this.world.windForce * 0.16;
    }

    const traits = this.bug.activeTraits || {};
    const flyingWings = (!this.grounded && !showJetSki && !showCar && this.jetpackTimer <= 0) || Boolean(traits.alwaysWings);
    for (const w of this.bug.wings) {
      w.pivot.visible = flyingWings && !traits.butterflyWings;
      if (w.pivot.visible) w.pivot.rotation.z = w.side * (0.2 + Math.sin(this.time * 54) * 0.48);
    }

    // Monarch butterfly continuous majestic wing flapping!
    if (traits.butterflyWings) {
      for (const bw of this.bug.butterflyWings) {
        bw.pivot.visible = true;
        bw.pivot.rotation.z = bw.side * (0.18 + Math.sin(this.time * (this.grounded ? 10 : 22)) * 0.56);
      }
    }

    // Springy Grasshopper & Cricket hind leg flex on jumps!
    if (traits.hopperLegs) {
      for (const hl of this.bug.hopperLegs) {
        hl.pivot.rotation.x = this.grounded ? Math.sin(gait * 0.5) * 0.22 : -0.68;
      }
    }

    this.bug.jetpack.visible = this.jetpackTimer > 0;
    if (this.jetpackTimer > 0) {
      for (const fl of this.bug.flames) {
        fl.scale.set(0.85 + Math.random() * 0.35, 0.8 + Math.random() * 0.6, 0.85 + Math.random() * 0.35);
      }
      if (Math.random() < 0.75) {
        this._spawnBurst(this.playerX + (Math.random() - 0.5) * 0.7, this.playerY + 0.1, 0.6, 0x7dd3fc, 1, 2.8);
      }
    }

    this.bug.shield.visible = this.shieldActive;
    if (this.shieldActive) this.bug.shield.rotation.y += dt * 1.8;
    this.bug.magnetRing.visible = this.magnetTimer > 0;
    if (this.magnetTimer > 0) this.bug.magnetRing.rotation.z += dt * 4.5;
  }

  _updateSpawners(dt) {
    this.obstacleTimer -= dt;
    if (this.obstacleTimer <= 0) {
      const rate = this.levelCfg.obstacleRate;
      if (this.mode === 'subway') {
        this.obstacleTimer = (1.15 + Math.random() * 0.75) / rate;
        this._spawnSubwayObstacle();
      } else if (this.mode === 'jetski') {
        this.obstacleTimer = (0.95 + Math.random() * 0.65) / rate;
        this._spawnJetSkiObstacle();
      } else if (this.mode === 'highway') {
        this.obstacleTimer = (0.9 + Math.random() * 0.55) / rate;
        this._spawnHighwayObstacle();
      } else if (this.mode === 'sky') {
        this.obstacleTimer = (1.05 + Math.random() * 0.65) / rate;
        this._spawnSkyObstacle();
      } else if (this.mode === 'lava') {
        this.obstacleTimer = (0.98 + Math.random() * 0.62) / rate;
        this._spawnLavaObstacle();
      } else if (this.mode === 'ice') {
        this.obstacleTimer = (1.0 + Math.random() * 0.62) / rate;
        this._spawnIceObstacle();
      } else {
        this.obstacleTimer = (1.25 + Math.random() * 0.75) / rate;
        this._spawnWireObstacle();
      }
    }

    this.coinTimer -= dt;
    if (this.coinTimer <= 0) {
      this.coinTimer = 1.2 + Math.random() * 0.85;
      this._spawnCoinTrail();
    }

    this.crowTimer -= dt;
    if (this.crowTimer <= 0) {
      this.crowTimer = (1.85 + Math.random() * 1.2) / this.levelCfg.crowRate;
      if (this.mode === 'sky') {
        // High-altitude aerial Storm Ravens diving between golden sky rings!
        const lane = Math.floor(Math.random() * 3);
        this._spawnWireCrow(lane, -98);
        const c = this.crows[this.crows.length - 1];
        if (c) {
          c.state = 'swoop';
          c.pos.y = 15.2;
          c.targetLane = lane;
        }
      } else if (Math.random() < 0.48) {
        const lane = Math.floor(Math.random() * 3);
        this._spawnWireCrow(lane, -98);
      } else {
        const pole = this.world.poles.find((p) => !p.userData.hasCrow && p.position.z < -60 && p.position.z > -125);
        if (pole) this._spawnCrowOnPole(pole);
      }
    }

    this.powerupTimer -= dt;
    if (this.powerupTimer <= 0) {
      this.powerupTimer = 8.5 + Math.random() * 5.5;
      const types = ['jetpack', 'magnet', 'sneakers', 'double', 'pogo'];
      const type = types[Math.floor(Math.random() * types.length)];
      const lane = Math.floor(Math.random() * 3);
      const mesh = createPowerUpMesh(type, this.textures);
      const z = -108;
      mesh.position.set(LANES[lane], this._getGroundY(lane, z) + 1.2, z);
      this.scene.add(mesh);
      this.powerups.push({ type, lane, z, mesh, phase: Math.random() * 6 });
    }

    // Mystery Boxes spawning along the track!
    this.mysteryTimer -= dt;
    if (this.mysteryTimer <= 0) {
      this.mysteryTimer = 18 + Math.random() * 10;
      const lane = Math.floor(Math.random() * 3);
      const mesh = createMysteryBoxMesh(this.textures);
      const z = -112;
      mesh.position.set(LANES[lane], this._getGroundY(lane, z) + 1.15, z);
      this.scene.add(mesh);
      this.mysteryBoxes.push({ lane, z, mesh, phase: Math.random() * 6 });
    }

    // Daily Word Hunt letter tiles spawning along the track!
    const missing = this.storage.getNextMissingLetter();
    if (missing) {
      this.letterTimer -= dt;
      if (this.letterTimer <= 0) {
        this.letterTimer = 11 + Math.random() * 7;
        const lane = Math.floor(Math.random() * 3);
        const mesh = createLetterTileMesh(missing.char, this.textures);
        const z = -110;
        mesh.position.set(LANES[lane], this._getGroundY(lane, z) + 1.25, z);
        this.scene.add(mesh);
        this.letterTiles.push({ index: missing.index, char: missing.char, lane, z, mesh, phase: Math.random() * 6 });
      }
    }

    if (this.selectedStartMode === 'auto') {
      this.portalTimer -= dt;
      if (this.portalTimer <= 0) {
        this.portalTimer = 26;
        this.modeIndex = (this.modeIndex + 1) % this.levelCfg.modeOrder.length;
        let nextMode = this.levelCfg.modeOrder[this.modeIndex];
        if (nextMode === this.mode) nextMode = nextMode === 'wire' ? 'jetski' : 'subway';
        const mesh = createModePortalMesh(nextMode, this.textures);
        const z = -118;
        mesh.position.set(0, nextMode === 'wire' ? 0.5 : 0, z);
        this.scene.add(mesh);
        this.portals.push({ targetMode: nextMode, z, mesh, triggered: false });
      }
    }
  }

  _spawnSubwayObstacle() {
    const lane = Math.floor(Math.random() * 3);
    const z = -118;
    const roll = Math.random();
    if (roll < 0.52) {
      const hasRamp = Math.random() < 0.45;
      const train = createSubwayTrainModel(this.textures, hasRamp, Math.floor(Math.random() * 4));
      train.root.position.set(LANES[lane], 0, z);
      this.scene.add(train.root);
      const movingSpeed = hasRamp ? 0 : (14 + Math.random() * 14);
      if (!hasRamp && Math.random() < 0.55) this.audio.playTrainHorn();
      this.obstacles.push({
        type: 'train',
        lane,
        z,
        halfLen: train.halfLen,
        roofY: train.roofY,
        hasRamp,
        extraSpeed: movingSpeed,
        mesh: train.root,
        hit: false,
      });
    } else {
      const kind = roll < 0.78 ? 'low' : 'high';
      const mesh = createBarrierModel(kind);
      mesh.position.set(LANES[lane], 0, z);
      this.scene.add(mesh);
      this.obstacles.push({ type: kind === 'low' ? 'barrierLow' : 'barrierHigh', lane, z, mesh, hit: false });
    }
  }

  _spawnJetSkiObstacle() {
    const lane = Math.floor(Math.random() * 3);
    const z = -112;
    if (Math.random() < 0.36) {
      const mesh = createRiverRampModel();
      mesh.position.set(LANES[lane], -0.1, z);
      this.scene.add(mesh);
      this.obstacles.push({ type: 'ramp', lane, z, mesh, hit: false });
    } else {
      const mesh = createBuoyModel();
      mesh.position.set(LANES[lane], -0.1, z);
      this.scene.add(mesh);
      this.obstacles.push({ type: 'buoy', lane, z, mesh, hit: false, phase: Math.random() * 6 });
    }
  }

  _spawnWireObstacle() {
    const lane = Math.floor(Math.random() * 3);
    const z = -108;
    const g = new THREE.Group();
    const core = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.7, 0),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    g.add(core);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.textures.glowTex, color: 0x38bdf8, transparent: true, opacity: 1.0 }),
    );
    halo.scale.set(3.8, 3.8, 1);
    g.add(halo);
    g.position.set(LANES[lane], this.world.getWireY(lane, z), z);
    this.scene.add(g);
    this.obstacles.push({ type: 'spark', lane, z, extraSpeed: 10, mesh: g, hit: false, phase: 0 });
  }

  _spawnHighwayObstacle() {
    const lane = Math.floor(Math.random() * 3);
    const z = -118;
    if (Math.random() < 0.25) {
      const mesh = createBoostPadModel();
      mesh.position.set(LANES[lane], 0, z);
      this.scene.add(mesh);
      this.obstacles.push({ type: 'boostPad', lane, z, mesh, hit: false });
    } else {
      const car = createTrafficCarModel(this.textures, Math.floor(Math.random() * 4));
      car.root.position.set(LANES[lane], 0, z);
      this.scene.add(car.root);
      this.obstacles.push({
        type: 'trafficCar',
        lane,
        z,
        halfLen: car.halfLen,
        extraSpeed: 10 + Math.random() * 14,
        mesh: car.root,
        hit: false,
      });
    }
  }

  _spawnSkyObstacle() {
    const lane = Math.floor(Math.random() * 3);
    const z = -114;
    if (Math.random() < 0.45) {
      const mesh = createSkyRingModel(this.textures);
      mesh.position.set(LANES[lane], 13.8, z);
      this.scene.add(mesh);
      this.obstacles.push({ type: 'skyRing', lane, z, mesh, hit: false, phase: Math.random() * 6 });
    } else {
      const mesh = createBalloonModel();
      mesh.position.set(LANES[lane], 12.2, z);
      this.scene.add(mesh);
      this.obstacles.push({ type: 'balloon', lane, z, mesh, hit: false, phase: Math.random() * 6 });
    }
  }

  _spawnLavaObstacle() {
    const lane = Math.floor(Math.random() * 3);
    const z = -112;
    if (Math.random() < 0.28) {
      const mesh = createRiverRampModel();
      mesh.position.set(LANES[lane], 0.25, z);
      this.scene.add(mesh);
      this.obstacles.push({ type: 'ramp', lane, z, mesh, hit: false });
    } else {
      const mesh = createLavaSpireModel();
      mesh.position.set(LANES[lane], -0.25, z);
      this.scene.add(mesh);
      this.obstacles.push({ type: 'lavaSpire', lane, z, mesh, hit: false });
    }
  }

  _spawnIceObstacle() {
    const lane = Math.floor(Math.random() * 3);
    const z = -112;
    const roll = Math.random();
    if (roll < 0.24) {
      const mesh = createBoostPadModel();
      mesh.position.set(LANES[lane], 0, z);
      this.scene.add(mesh);
      this.obstacles.push({ type: 'boostPad', lane, z, mesh, hit: false });
    } else if (roll < 0.62) {
      const mesh = createIcebergModel(false);
      mesh.position.set(LANES[lane], 0, z);
      this.scene.add(mesh);
      this.obstacles.push({ type: 'iceberg', lane, z, mesh, hit: false });
    } else {
      const mesh = createIcebergModel(true);
      mesh.position.set(LANES[lane], 0, z);
      this.scene.add(mesh);
      this.obstacles.push({ type: 'iceArch', lane, z, mesh, hit: false });
    }
  }

  _spawnCrowOnPole(pole) {
    pole.userData.hasCrow = true;
    const isRaven = Math.random() < Math.min(0.65, (this.level - 1) * 0.2);
    const crowMesh = createCrowModel(isRaven);
    const lane = Math.floor(Math.random() * 3);
    crowMesh.root.position.set(LANES[lane], WIRE_BASE_HEIGHT + 0.35, pole.position.z);
    this.scene.add(crowMesh.root);
    this.crows.push({
      kind: 'pole',
      pole,
      lane,
      isRaven,
      state: 'perched',
      timer: 0,
      mesh: crowMesh,
      pos: crowMesh.root.position,
      targetLane: lane,
      hit: false,
      dodged: false,
      featherCd: 0,
    });
  }

  _spawnWireCrow(lane, z) {
    const isRaven = Math.random() < Math.min(0.6, (this.level - 1) * 0.18);
    const crowMesh = createCrowModel(isRaven);
    crowMesh.root.position.set(LANES[lane], this.world.getWireY(lane, z) + 0.08, z);
    this.scene.add(crowMesh.root);
    this.crows.push({
      kind: 'wire',
      pole: null,
      lane,
      z,
      isRaven,
      state: 'perched',
      timer: 0,
      mesh: crowMesh,
      pos: crowMesh.root.position,
      targetLane: lane,
      hit: false,
      dodged: false,
      featherCd: 0,
    });
  }

  _spawnCoinTrail() {
    const lane = Math.floor(Math.random() * 3);
    const count = 5;
    const highArc = this.jetpackTimer > 0;
    for (let i = 0; i < count; i++) {
      const z = -96 - i * 4.2;
      const y = highArc ? 10.6 : this._getGroundY(lane, z) + 1.05 + (this.mode === 'jetski' ? 0.3 : 0);
      const mesh = createCoinMesh();
      mesh.position.set(LANES[lane], y, z);
      this.scene.add(mesh);
      this.coins.push({ lane, z, baseY: y, mesh });
    }
  }

  _spawnFeather(x, y, z, isRaven) {
    const mesh = createFeatherMesh(isRaven);
    mesh.position.set(x, y, z);
    this.scene.add(mesh);
    this.feathers.push({
      mesh,
      vx: (Math.random() - 0.5) * 3.5,
      vy: 1.5 + Math.random() * 2.5,
      vz: (Math.random() - 0.5) * 2.5,
      spinX: (Math.random() - 0.5) * 6,
      spinZ: (Math.random() - 0.5) * 5,
      life: 2.2,
    });
  }

  _updateFeathers(dt, speed) {
    for (let i = this.feathers.length - 1; i >= 0; i--) {
      const f = this.feathers[i];
      f.life -= dt;
      if (f.life <= 0) {
        this.scene.remove(f.mesh);
        this.feathers.splice(i, 1);
        continue;
      }
      f.vy -= 3.8 * dt;
      f.vx += (this.world.windForce * 5.2 - f.vx * 1.4) * dt;
      f.mesh.position.x += f.vx * dt + Math.sin(this.time * 6 + i) * 0.04;
      f.mesh.position.y += f.vy * dt;
      f.mesh.position.z += (f.vz + speed * 0.35) * dt;
      f.mesh.rotation.x += f.spinX * dt;
      f.mesh.rotation.z += f.spinZ * dt;
    }
  }

  _updateCrows(dt, speed, isPlaying) {
    for (let i = this.crows.length - 1; i >= 0; i--) {
      const c = this.crows[i];
      c.timer += dt;

      if (c.state === 'perched' || c.state === 'telegraph') {
        if (c.kind === 'pole' && c.pole) {
          c.pos.z = c.pole.position.z;
          c.pos.y = WIRE_BASE_HEIGHT + 0.36;
        } else {
          c.z += speed * dt;
          c.pos.z = c.z;
          c.pos.y = this.world.getWireY(c.lane, c.z) + 0.05;
        }

        c.mesh.headPivot.rotation.y = Math.atan2(this.playerX - c.pos.x, Math.max(4, -c.pos.z)) * 0.65;

        for (const w of c.mesh.wings) {
          w.pivot.rotation.z = c.state === 'telegraph' ? w.side * (0.2 + Math.sin(this.time * 30) * 0.44) : w.side * -0.58;
        }

        if (isPlaying && c.state === 'perched' && c.pos.z > -54 && c.pos.z < -18) {
          c.state = 'telegraph';
          c.timer = 0;
          c.targetLane = this.laneIndex;
          this.audio.playCrowCaw(c.isRaven);
          for (const eye of c.mesh.eyes) eye.scale.setScalar(1.7);
        } else if (c.state === 'telegraph' && c.timer > 0.36) {
          c.state = 'swoop';
          c.timer = 0;
          for (let f = 0; f < 4; f++) this._spawnFeather(c.pos.x, c.pos.y + 0.5, c.pos.z, c.isRaven);
        }
      } else if (c.state === 'swoop') {
        c.pos.z += (speed + (c.isRaven ? 14 : 9)) * dt;
        const targetX = LANES[c.targetLane];
        const targetY = this._getGroundY(c.targetLane, c.pos.z) + (this.mode === 'jetski' ? 1.45 : 1.05);
        c.pos.x += (targetX - c.pos.x) * Math.min(1, dt * 3.8);
        c.pos.y += (targetY - c.pos.y) * Math.min(1, dt * 3.2);

        for (const w of c.mesh.wings) w.pivot.rotation.z = w.side * Math.sin(this.time * 28) * 0.74;

        c.featherCd -= dt;
        if (c.featherCd <= 0) {
          c.featherCd = 0.08;
          this._spawnFeather(c.pos.x, c.pos.y + 0.3, c.pos.z, c.isRaven);
        }

        if (isPlaying && !c.hit && this.jetpackTimer <= 0) {
          const dist = Math.hypot(c.pos.x - this.playerX, c.pos.y - (this.playerY + 0.75), c.pos.z);
          if (dist < 1.65) {
            c.hit = true;
            this._handleDamage('crow', c.pos.x, c.pos.y, c.pos.z);
            c.state = 'recover';
          }
        }

        if (c.pos.z > 2 && !c.dodged && !c.hit && isPlaying) {
          c.dodged = true;
          if (Math.abs(c.pos.x - this.playerX) < 3.8) {
            this.closeCalls++;
            this._bumpCombo();
            this.score += 180 * this.combo;
            this._handleMissionEvents(this.storage.recordMissionEvent('dodges', 1));
            this.audio.playCloseCall();
          }
        }
        if (c.pos.z > 8) c.state = 'recover';
      } else if (c.state === 'recover') {
        c.pos.y += 14 * dt;
        c.pos.z += speed * 0.4 * dt;
        for (const w of c.mesh.wings) w.pivot.rotation.z = w.side * Math.sin(this.time * 28) * 0.85;
        if (c.pos.y > 26 || c.pos.z > 26) c.state = 'dead';
      }

      if (c.pos.z > 20 || c.state === 'dead') {
        this.scene.remove(c.mesh.root);
        this.crows.splice(i, 1);
      }
    }
  }

  _updateObstacles(dt, speed, isPlaying) {
    let landedOnRoof = false;
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const o = this.obstacles[i];
      o.z += (speed + (o.extraSpeed || 0)) * dt;
      o.mesh.position.z = o.z;

      if (o.type === 'spark') {
        o.phase += dt * 18;
        o.mesh.position.y = this.world.getWireY(o.lane, o.z) + 0.15;
        o.mesh.rotation.y = o.phase;
        o.mesh.rotation.z = o.phase * 0.7;
      } else if (o.type === 'buoy') {
        o.phase += dt * 3.5;
        o.mesh.position.y = this.world.getWaterHeight(LANES[o.lane], o.z) - 0.1;
        o.mesh.rotation.z = Math.sin(o.phase) * 0.16;
      } else if (o.type === 'skyRing') {
        o.phase += dt * 2.5;
        o.mesh.rotation.z = o.phase;
      } else if (o.type === 'balloon') {
        o.phase += dt * 2.0;
        o.mesh.position.y = 12.2 + Math.sin(o.phase) * 0.65;
      } else if (o.type === 'train' && isPlaying && Math.abs(o.z) < 9 && Math.abs(LANES[o.lane] - this.playerX) < 4.5 && Math.abs(LANES[o.lane] - this.playerX) > 1.4) {
        // Real aerodynamic wind-buffet camera shake when a speeding subway train whips past next to you!
        this.shakeMag = Math.max(this.shakeMag, 0.12);
      }

      if (isPlaying && this.jetpackTimer <= 0 && Math.abs(LANES[o.lane] - this.playerX) < 1.38) {
        if (o.type === 'train') {
          const frontZ = o.z + o.halfLen;
          const backZ = o.z - o.halfLen;
          const inZ = frontZ > -1.0 && backZ < 1.0;

          if (o.hasRamp && frontZ >= -4.5 && frontZ < 1.4 && this.playerY < o.roofY) {
            const rampProgress = Math.max(0, Math.min(1, (frontZ + 4.5) / 4.5));
            this.playerY = Math.max(this.playerY, rampProgress * o.roofY + 0.12);
            this.playerVy = Math.max(this.playerVy, 7.5);
            this.onTrainRoof = true;
            this.grounded = true;
            landedOnRoof = true;
          } else if (inZ) {
            if (this.playerY >= o.roofY - 0.75) {
              this.playerY = o.roofY;
              this.playerVy = 0;
              this.grounded = true;
              this.onTrainRoof = true;
              landedOnRoof = true;
            } else if (!o.hit) {
              o.hit = true;
              this._handleDamage('train', this.playerX, this.playerY + 0.8, 0);
            }
          }
        } else if (o.type === 'ramp') {
          if (Math.abs(o.z) < 2.2 && !o.hit) {
            o.hit = true;
            this.grounded = false;
            this.playerVy = 20.5;
            this.score += 120 * this.combo;
            this.audio.playJump(true);
            this._spawnBurst(this.playerX, this.playerY + 0.4, 0, 0xe0f2fe, 16, 8.2);
          }
        } else if (o.type === 'boostPad') {
          if (Math.abs(o.z) < 2.2 && !o.hit) {
            o.hit = true;
            this.boostTimer = 2.6;
            this._bumpCombo();
            this.score += 180 * this.combo;
            this._handleMissionEvents(this.storage.recordMissionEvent('boosts', 1));
            this.audio.playBoost();
            this._spawnBurst(this.playerX, this.playerY + 0.5, 0, 0x38bdf8, 16, 8.5);
          }
        } else if (o.type === 'skyRing') {
          if (Math.abs(o.z) < 2.0 && !o.hit) {
            o.hit = true;
            this.boostTimer = 1.8;
            this._bumpCombo();
            this.score += 220 * this.combo;
            this._handleMissionEvents(this.storage.recordMissionEvent('boosts', 1));
            this.audio.playBoost();
            this._spawnBurst(this.playerX, this.playerY + 0.8, 0, 0xfbbf24, 18, 9);
          }
        } else if (o.type === 'trafficCar') {
          if (Math.abs(o.z) < (o.halfLen + 1.1) && this.playerY < 1.8 && !o.hit) {
            o.hit = true;
            this._handleDamage('traffic', this.playerX, this.playerY + 0.8, 0);
          }
        } else if (Math.abs(o.z) < 1.25 && !o.hit) {
          if (o.type === 'barrierLow' && this.playerY < 1.1) {
            o.hit = true;
            this._handleDamage('barrier', this.playerX, this.playerY + 0.6, 0);
          } else if (o.type === 'barrierHigh' && this.slidingTimer <= 0 && this.playerY < 2.4 && this.playerY > 0.35) {
            o.hit = true;
            this._handleDamage('barrier', this.playerX, this.playerY + 1.1, 0);
          } else if (o.type === 'buoy' && this.playerY < 1.45) {
            o.hit = true;
            this._handleDamage('buoy', this.playerX, this.playerY + 0.6, 0);
          } else if (o.type === 'spark' && this.playerY < this.world.getWireY(o.lane, 0) + 1.25) {
            o.hit = true;
            this._handleDamage('spark', this.playerX, this.playerY + 0.6, 0);
          } else if (o.type === 'balloon' && Math.abs(this.playerY - 13.5) < 2.4) {
            o.hit = true;
            this._handleDamage('balloon', this.playerX, this.playerY + 0.6, 0);
          } else if (o.type === 'lavaSpire' && this.playerY < 2.8) {
            o.hit = true;
            this._handleDamage('lava', this.playerX, this.playerY + 0.6, 0);
          } else if (o.type === 'iceberg' && this.playerY < 2.4) {
            o.hit = true;
            this._handleDamage('ice', this.playerX, this.playerY + 0.6, 0);
          } else if (o.type === 'iceArch' && this.slidingTimer <= 0 && this.playerY < 2.5) {
            o.hit = true;
            this._handleDamage('ice', this.playerX, this.playerY + 1.1, 0);
          }
        }
      }

      if (o.z > 24) {
        this.scene.remove(o.mesh);
        this.obstacles.splice(i, 1);
      }
    }

    if (!landedOnRoof && this.onTrainRoof) {
      this.onTrainRoof = false;
      this.grounded = false;
    }
  }

  _updateCoins(dt, speed, isPlaying) {
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.z += speed * dt;
      c.mesh.position.z = c.z;
      c.mesh.rotation.z += dt * 4.5;

      if (this.mode === 'wire' && c.baseY < 8) {
        c.mesh.position.y = this.world.getWireY(c.lane, c.z) + 1.0;
      }

      if (isPlaying && this.magnetTimer > 0 && c.z > -16 && c.z < 3) {
        c.mesh.position.x += (this.playerX - c.mesh.position.x) * Math.min(1, dt * 11);
        c.mesh.position.y += (this.playerY + 0.8 - c.mesh.position.y) * Math.min(1, dt * 11);
      }

      if (isPlaying) {
        const d = Math.hypot(c.mesh.position.x - this.playerX, c.mesh.position.y - (this.playerY + 0.75), c.z);
        if (d < 1.9) {
          this._bumpCombo();
          const baseMult = this.storage.getBaseMultiplier();
          const mult = (this.doubleTimer > 0 ? 2 : 1) * baseMult;
          this.score += 18 * mult;
          this.runCoins += 1;
          this.storage.addCoins(1);
          this._handleMissionEvents(this.storage.recordMissionEvent('coins', 1));
          this.audio.playCoin(this.combo);
          this._spawnBurst(c.mesh.position.x, c.mesh.position.y, c.z, 0xfbbf24, 5, 4.5);
          this.scene.remove(c.mesh);
          this.coins.splice(i, 1);
          continue;
        }
      }

      if (c.z > 18) {
        this.scene.remove(c.mesh);
        this.coins.splice(i, 1);
      }
    }
  }

  _updatePowerUps(dt, speed, isPlaying) {
    for (let i = this.powerups.length - 1; i >= 0; i--) {
      const p = this.powerups[i];
      p.phase += dt * 3.8;
      p.z += speed * dt;
      p.mesh.position.z = p.z;
      p.mesh.position.y = this._getGroundY(p.lane, p.z) + 1.25 + Math.sin(p.phase) * 0.28;
      p.mesh.rotation.y += dt * 2.4;

      if (isPlaying && Math.hypot(p.mesh.position.x - this.playerX, p.mesh.position.y - (this.playerY + 0.8), p.z) < 2.2) {
        const lvl = this.storage.getUpgradeLevel(p.type);
        const dur = getUpgradeDuration(p.type, lvl);
        let title = 'POWER-UP!';
        let sub = `Level ${lvl} boost active!`;
        if (p.type === 'jetpack') {
          this.jetpackTimer = dur;
          title = 'ROCKET JETPACK!';
          sub = `Soar above trains & crows (${dur.toFixed(0)}s)`;
        } else if (p.type === 'magnet') {
          this.magnetTimer = dur;
          title = 'COIN MAGNET!';
          sub = `Pulling coins from all 3 lanes (${dur.toFixed(0)}s)`;
        } else if (p.type === 'sneakers') {
          this.sneakersTimer = dur;
          title = 'SUPER SNEAKERS!';
          sub = `Super high jump boost (${dur.toFixed(0)}s)`;
        } else if (p.type === 'double') {
          this.doubleTimer = dur;
          title = '2X MULTIPLIER!';
          sub = `Double points (${dur.toFixed(0)}s)`;
        } else if (p.type === 'pogo') {
          this.pogoTimer = dur;
          this.grounded = false;
          this.playerVy = 22.0;
          title = 'POGO STICK!';
          sub = `Sky-bounce coin rush (${dur.toFixed(0)}s)`;
        }

        this._handleMissionEvents(this.storage.recordMissionEvent('powerups', 1));
        this.storage.recordMissionEvent(p.type, 1);
        this.audio.playPowerUp();
        this._spawnBurst(p.mesh.position.x, p.mesh.position.y, p.z, 0x38bdf8, 16, 7.5);
        this.onEvent?.('levelUp', { level: this.level, name: title, subtitle: sub });
        this.scene.remove(p.mesh);
        this.powerups.splice(i, 1);
        continue;
      }

      if (p.z > 18) {
        this.scene.remove(p.mesh);
        this.powerups.splice(i, 1);
      }
    }
  }

  _updateMysteryBoxes(dt, speed, isPlaying) {
    for (let i = this.mysteryBoxes.length - 1; i >= 0; i--) {
      const m = this.mysteryBoxes[i];
      m.phase += dt * 3.5;
      m.z += speed * dt;
      m.mesh.position.z = m.z;
      m.mesh.position.y = this._getGroundY(m.lane, m.z) + 1.15 + Math.sin(m.phase) * 0.25;
      m.mesh.rotation.y += dt * 2.2;

      if (isPlaying && Math.hypot(m.mesh.position.x - this.playerX, m.mesh.position.y - (this.playerY + 0.8), m.z) < 2.3) {
        const reward = this.storage.openMysteryBox();
        this.audio.playLevelUp();
        this._spawnBurst(m.mesh.position.x, m.mesh.position.y, m.z, 0xfbbf24, 18, 8);
        this.onEvent?.('mysteryOpened', reward);
        this.scene.remove(m.mesh);
        this.mysteryBoxes.splice(i, 1);
        continue;
      }
      if (m.z > 18) {
        this.scene.remove(m.mesh);
        this.mysteryBoxes.splice(i, 1);
      }
    }
  }

  _updateLetterTiles(dt, speed, isPlaying) {
    for (let i = this.letterTiles.length - 1; i >= 0; i--) {
      const l = this.letterTiles[i];
      l.phase += dt * 3.2;
      l.z += speed * dt;
      l.mesh.position.z = l.z;
      l.mesh.position.y = this._getGroundY(l.lane, l.z) + 1.25 + Math.sin(l.phase) * 0.24;
      l.mesh.rotation.y = Math.sin(l.phase * 0.8) * 0.45;

      if (isPlaying && Math.hypot(l.mesh.position.x - this.playerX, l.mesh.position.y - (this.playerY + 0.8), l.z) < 2.3) {
        const res = this.storage.collectDailyLetter(l.index);
        this.storage.recordMissionEvent('letters', 1);
        this.audio.playPowerUp();
        this._spawnBurst(l.mesh.position.x, l.mesh.position.y, l.z, 0x38bdf8, 16, 7.5);
        this.onEvent?.('dailyLetter', { char: l.char, ...res });
        this.scene.remove(l.mesh);
        this.letterTiles.splice(i, 1);
        continue;
      }
      if (l.z > 18) {
        this.scene.remove(l.mesh);
        this.letterTiles.splice(i, 1);
      }
    }
  }

  _updatePortals(dt, speed, isPlaying) {
    for (let i = this.portals.length - 1; i >= 0; i--) {
      const pt = this.portals[i];
      pt.z += speed * dt;
      pt.mesh.position.z = pt.z;

      if (isPlaying && !pt.triggered && pt.z >= -0.8) {
        pt.triggered = true;
        this.mode = pt.targetMode;
        this.grounded = false;
        this.onTrainRoof = false;
        this.playerVy = 8;
        this.audio.playPortalSwitch();
        this.world.setModeVisibility(this.mode);
        for (const o of this.obstacles) this.scene.remove(o.mesh);
        this.obstacles.length = 0;
        const modeTitles = {
          wire: 'WIRE RUNNER!',
          jetski: 'JET SKI RUSH!',
          subway: 'SUBWAY SURFER!',
          highway: 'HIGHWAY DRIFT!',
          sky: 'SKY GLIDER!',
          lava: 'LAVA CANYON!',
          ice: 'GLACIER SLIDE!',
        };
        this.onEvent?.('levelUp', {
          level: this.level,
          name: modeTitles[this.mode] || 'NEXT MODE!',
          subtitle: this._modeSubtitle(this.mode),
        });
        this._spawnBurst(this.playerX, this.playerY + 1, 0, 0x38bdf8, 22, 9);
      }

      if (pt.z > 22) {
        this.scene.remove(pt.mesh);
        this.portals.splice(i, 1);
      }
    }
  }

  _handleDamage(cause, x, y, z) {
    if (this.invulnTimer > 0) return;

    if (this.shieldActive) {
      this.shieldActive = false;
      this.invulnTimer = 1.4;
      this.hitstopTimer = 0.06;
      this.shakeMag = 0.6;
      this.audio.playHit(true);
      this._spawnBurst(x, y, z, 0xfde68a, 20, 8.5);
      return;
    }

    this.lives = Math.max(0, this.lives - 1);
    this.combo = 1;
    this.invulnTimer = 1.8;
    this.hitstopTimer = 0.085;
    this.shakeMag = 0.95;
    this.audio.playHit(false);
    this._spawnBurst(x, y, z, cause === 'spark' ? 0x38bdf8 : 0xfb7185, 20, 9);
    this._syncHud();

    if (this.lives <= 0) {
      const keyCost = Math.pow(2, this.revivesUsed);
      this.pendingDeathCause = cause;
      if (this.storage.getKeys() >= keyCost) {
        this.state = 'revive';
        this.onEvent?.('revivePrompt', { keyCost, keysAvailable: this.storage.getKeys() });
      } else {
        this._finalizeGameOver(cause);
      }
    }
  }

  _finalizeGameOver(cause) {
    this.state = 'gameover';
    this.storage.recordMissionEvent('score', Math.floor(this.score));
    const result = this.storage.recordRun({
      score: Math.floor(this.score),
      level: this.level,
      distance: Math.floor(this.distance),
      closeCalls: this.closeCalls,
    });
    this.onEvent?.('gameOver', {
      cause,
      score: Math.floor(this.score),
      runCoins: this.runCoins,
      level: this.level,
      distance: Math.floor(this.distance),
      closeCalls: this.closeCalls,
      maxCombo: this.maxCombo,
      isNewBest: result.isNewBest,
      entryId: result.entryId,
      leaderboard: result.leaderboard,
    });
  }

  _spawnBurst(x, y, z, color, count, speed) {
    const geo = new THREE.BoxGeometry(0.16, 0.16, 0.16);
    const mat = new THREE.MeshBasicMaterial({ color });
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      this.scene.add(m);
      this.particles.push({
        mesh: m,
        vx: (Math.random() - 0.5) * speed * 2,
        vy: Math.random() * speed * 1.4,
        vz: (Math.random() - 0.5) * speed * 2,
        life: 0.55 + Math.random() * 0.35,
      });
    }
  }

  _updateParticles(dt, scrollSpeed) {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 14 * dt;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += (p.vz + scrollSpeed * 0.25) * dt;
      p.mesh.scale.setScalar(Math.max(0.05, p.life));
    }
  }

  _updateCamera(dt, speed, isPlaying) {
    if (!isPlaying) {
      const orbitX = Math.sin(this.time * 0.32) * 5.4;
      const baseH = this.mode === 'wire' ? 8.2 : (this.mode === 'sky' ? 16.5 : 3.4);
      this.camera.position.set(orbitX, baseH + Math.sin(this.time * 0.48) * 0.8, 10.6);
      this.camera.lookAt(0, baseH - 2.6, -24);
      this.camera.rotation.z = Math.sin(this.time * 0.32) * -0.025;
      return;
    }

    const followY = this.playerY + (this.jetpackTimer > 0 ? 3.8 : (this.mode === 'jetski' ? 3.05 : (this.mode === 'highway' ? 2.95 : 3.55)));
    const followZ = this.jetpackTimer > 0 ? 11.4 : (this.mode === 'jetski' ? 9.2 : (this.mode === 'highway' ? 8.9 : 9.6));
    const targetCamX = this.playerX * 0.68;

    this.camPos.x += (targetCamX - this.camPos.x) * Math.min(1, dt * 8.5);
    this.camPos.y += (followY - this.camPos.y) * Math.min(1, dt * 7.5);
    this.camPos.z += (followZ - this.camPos.z) * Math.min(1, dt * 6.5);

    this.camLook.x += (this.playerX * 0.45 - this.camLook.x) * Math.min(1, dt * 10);
    this.camLook.y += ((this.playerY + 0.85) - this.camLook.y) * Math.min(1, dt * 9);
    this.camLook.z = -18;

    const targetFov = (this.jetpackTimer > 0 || this.boostTimer > 0) ? 76 : (this.mode === 'jetski' || this.mode === 'highway' ? 67 : 62 + Math.max(0, (speed - 32) * 0.25));
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 5);
      this.camera.updateProjectionMatrix();
    }

    // Subtle high-speed micro road vibration for visceral GTA speed feel!
    const roadBuzz = (this.grounded && speed > 30) ? Math.sin(this.time * 42) * 0.015 : 0;
    let sx = 0, sy = roadBuzz;
    if (this.shakeMag > 0.02) {
      sx += (Math.random() - 0.5) * this.shakeMag;
      sy += (Math.random() - 0.5) * this.shakeMag;
      this.shakeMag *= Math.exp(-dt * 11);
    }

    this.camBank *= Math.exp(-dt * 7);
    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);
    this.camera.lookAt(this.camLook);
    this.camera.rotation.z += this.camBank;
  }

  _bumpCombo() {
    this.combo = Math.min(8, this.combo + 1);
    this.comboTimer = 3.5;
    if (this.combo > this.maxCombo) this.maxCombo = this.combo;
  }

  _syncHud() {
    const startDist = getStartDist3d(this.level);
    const progress = Math.max(0, Math.min(1, (this.distance - startDist) / Math.max(1, this.levelCfg.targetDist - startDist)));
    this.onEvent?.('hud', {
      score: Math.floor(this.score),
      best: Math.max(this.initialBest, Math.floor(this.score)),
      combo: this.combo,
      baseMultiplier: this.storage.getBaseMultiplier(),
      coins: this.storage.getCoins(),
      keys: this.storage.getKeys(),
      hoverboards: this.storage.getHoverboards(),
      hoverboardTimer: this.hoverboardTimer,
      level: this.level,
      levelName: this.levelCfg.name,
      mode: this.mode,
      distance: Math.floor(this.distance),
      progress,
      lives: this.lives,
      maxLives: this.maxLives,
      shield: this.shieldActive,
      magnetTimer: this.magnetTimer,
      sneakersTimer: this.sneakersTimer,
      jetpackTimer: this.jetpackTimer,
      pogoTimer: this.pogoTimer,
      doubleTimer: this.doubleTimer,
      leaderboard: this.storage.getLeaderboard(),
      dailyWord: this.storage.getDailyWord(),
    });
  }

  destroy() {
    cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    if (this.envMap) this.envMap.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}
