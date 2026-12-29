// Crow & Storm Raven entity with realistic perched-on-pole and perched-on-wire physics:
// States:
// - PERCHED: Sits on a utility pole cross-arm OR directly on a wire (weighing it down!).
//            Idle bobbing, blinking, and smooth head-tracking toward the bug!
// - TELEGRAPH: Crouches, ruffles wings, opens beak, flashes red/amber eye glint + subtle dive arc.
// - SWOOP: Launches with flapping wing lift pulses onto an intercept curve toward the target lane.
//          Sheds tumbling feathers driven by real-time wind velocity.
// - RECOVER: Banks gracefully upward and flies away once dodged (awards CLOSE CALL bonus!).

export class CrowEntity {
  constructor(scene, options) {
    this.scene = scene;
    this.gfx = scene.add.graphics().setDepth(options.kind === 'wire' ? 14 : 18);

    this.kind = options.kind || 'pole'; // 'pole' | 'wire'
    this.isRaven = Boolean(options.isRaven);
    this.pole = options.pole || null;
    this.perchOffsetX = options.perchOffsetX || 0;
    this.wireIndex = options.wireIndex ?? 0;

    this.x = options.x ?? 1380;
    this.y = options.y ?? 200;
    this.vx = 0;
    this.vy = 0;

    this.state = 'PERCHED'; // 'PERCHED' | 'TELEGRAPH' | 'SWOOP' | 'RECOVER' | 'DEAD'
    this.stateTimer = 0;
    this.bobPhase = Math.random() * Math.PI * 2;
    this.wingPhase = 0;
    this.headAngle = 0;
    this.targetX = 270;
    this.targetY = 360;
    this.targetWire = options.wireIndex ?? 1;
    this.triggerDist = this.isRaven ? 640 : 540;
    this.scale = this.isRaven ? 1.18 : 1.0;

    this.passedBug = false;
    this.closestDistToBug = Infinity;
    this.hitBug = false;
    this.closeCallAwarded = false;
    this.beakOpen = 0;
    this.facing = -1; // -1 looking left toward incoming bug
    this.swoopStartX = 0;
    this.swoopStartY = 0;
    this.swoopProgress = 0;
    this.swoopDuration = this.isRaven ? 0.88 : 1.08;
    this.featherTimer = 0;

    this.hitRadius = this.isRaven ? 20 : 17;
  }

  getCenter() {
    return { x: this.x, y: this.y - 12 * this.scale };
  }

  update(dt, scrollSpeed, wirePhysics, bug, audio, spawnFeather, isDemo = false) {
    this.bobPhase += dt * 4.2;
    this.stateTimer += dt;
    const bugCenter = bug.getBoundsCenter();

    // Update position while perched
    if (this.state === 'PERCHED' || this.state === 'TELEGRAPH') {
      if (this.kind === 'pole' && this.pole) {
        this.x = this.pole.x + this.perchOffsetX;
        this.y = 198; // right on top of the wooden cross-arm!
      } else {
        this.x -= scrollSpeed * dt;
        // Real crow weight physically depresses the power wire beneath its claws!
        wirePhysics.addPointLoad(this.wireIndex, this.x, this.isRaven ? 13.5 : 10.5);
        this.y = wirePhysics.getY(this.wireIndex, this.x) - 2;
      }

      // Smooth head-tracking toward the bug
      const dx = bugCenter.x - this.x;
      const dy = bugCenter.y - (this.y - 24 * this.scale);
      this.facing = dx <= 20 ? -1 : 1;
      const desiredHead = Math.atan2(dy, Math.abs(dx) + 40);
      this.headAngle += (Math.max(-0.55, Math.min(0.65, desiredHead)) - this.headAngle) * Math.min(1, dt * 8);

      if (this.state === 'PERCHED') {
        // Pole crows telegraph and swoop when the bug approaches strike zone
        if (this.kind === 'pole' && !isDemo) {
          const distX = this.x - bug.x;
          if (distX > 140 && distX < this.triggerDist) {
            this.state = 'TELEGRAPH';
            this.stateTimer = 0;
            this.targetWire = bug.wireIndex;
            this.targetX = bug.x + 12;
            this.targetY = wirePhysics.getY(this.targetWire, this.targetX) - 10;
            audio.playCrowCaw(this.isRaven);
          }
        } else if (this.kind === 'wire' && !isDemo) {
          // Wire-walker crows ruffle & warn when bug is on same wire approaching
          const distX = this.x - bug.x;
          if (distX > 30 && distX < 360 && bug.wireIndex === this.wireIndex) {
            this.beakOpen = Math.min(1, this.beakOpen + dt * 5);
          } else {
            this.beakOpen = Math.max(0, this.beakOpen - dt * 4);
          }
        }

        if (this.x < -120) this.state = 'DEAD';
      } else if (this.state === 'TELEGRAPH') {
        this.beakOpen = Math.min(1, this.beakOpen + dt * 7);
        this.wingPhase += dt * 16;
        // Track subtle vertical lock-on for first half of telegraph, then commit fairly!
        const telegraphDur = this.isRaven ? 0.44 : 0.56;
        if (this.stateTimer < telegraphDur * 0.55) {
          this.targetWire = bug.wireIndex;
          this.targetY = wirePhysics.getY(this.targetWire, bug.x) - 10;
          this.targetX = bug.x;
        }

        if (this.stateTimer >= telegraphDur) {
          // LAUNCH SWOOP!
          this.state = 'SWOOP';
          this.stateTimer = 0;
          this.swoopStartX = this.x;
          this.swoopStartY = this.y;
          this.swoopProgress = 0;
          audio.playWingWhoosh();
          // Burst of launch feathers
          for (let i = 0; i < 4; i++) {
            spawnFeather(this.x + (Math.random() - 0.5) * 18, this.y - 18, this.isRaven);
          }
        }
      }
    } else if (this.state === 'SWOOP') {
      this.wingPhase += dt * 24;
      this.swoopProgress += dt / this.swoopDuration;
      const t = Math.min(1, this.swoopProgress);

      // Smooth accelerating dive curve dipping gracefully through targetX/targetY
      const easeX = t;
      const easeY = 1 - Math.pow(1 - t, 2.2);
      const diveArc = Math.sin(t * Math.PI) * 28;
      const prevX = this.x;
      const prevY = this.y;

      // Move past the bug cleanly after reaching the target point
      const endX = this.targetX - 180;
      this.x = this.swoopStartX + (endX - this.swoopStartX) * easeX;
      this.y = this.swoopStartY + (this.targetY - this.swoopStartY) * easeY + diveArc;

      this.vx = (this.x - prevX) / Math.max(0.001, dt);
      this.vy = (this.y - prevY) / Math.max(0.001, dt);

      // Trail wind-blown feathers
      this.featherTimer -= dt;
      if (this.featherTimer <= 0) {
        this.featherTimer = 0.09;
        spawnFeather(this.x + 8, this.y - 10, this.isRaven);
      }

      if (t >= 1 || this.x < bug.x - 150) {
        this.state = 'RECOVER';
        this.stateTimer = 0;
        this.vx = -scrollSpeed * 0.45 - 120;
        this.vy = -260;
      }
    } else if (this.state === 'RECOVER') {
      this.wingPhase += dt * 26;
      this.vy -= 140 * dt; // strong upward wingbeats
      this.x += (this.vx + (wirePhysics.effectiveWind || 0) * 35) * dt;
      this.y += this.vy * dt;
      this.beakOpen = Math.max(0, this.beakOpen - dt * 4);

      if (this.y < -120 || this.x < -160 || this.x > 1480) {
        this.state = 'DEAD';
      }
    }

    this.draw(bug);
  }

  scatterAway(impulseX = -220, impulseY = -360) {
    this.state = 'RECOVER';
    this.stateTimer = 0;
    this.vx = impulseX;
    this.vy = impulseY;
    this.hitBug = true;
  }

  draw() {
    const g = this.gfx;
    g.clear();
    if (this.state === 'DEAD') return;

    const s = this.scale;
    const f = this.facing;
    const featherBase = this.isRaven ? 0x161b2e : 0x18181f;
    const featherSheen = this.isRaven ? 0x2e4a62 : 0x302e42;
    const eyeCol = this.isRaven ? 0xfb7185 : 0xfde68a;
    const beakCol = this.isRaven ? 0x475569 : 0xeab308;

    // Subtle telegraph danger arc when preparing to swoop!
    if (this.state === 'TELEGRAPH') {
      const pulse = 0.45 + Math.sin(this.stateTimer * 28) * 0.35;
      g.lineStyle(2.5, this.isRaven ? 0xfb7185 : 0xfbbf24, pulse * 0.72);
      g.beginPath();
      const steps = 14;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const ax = this.x + (this.targetX - this.x) * t;
        const ay = (this.y - 10) + (this.targetY - (this.y - 10)) * (1 - Math.pow(1 - t, 2.2)) + Math.sin(t * Math.PI) * 28;
        if (i % 2 === 0) g.moveTo(ax, ay);
        else g.lineTo(ax, ay);
      }
      g.strokePath();

      // Target reticle ring on the aimed wire
      g.lineStyle(2, this.isRaven ? 0xfb7185 : 0xfbbf24, pulse * 0.85);
      g.strokeCircle(this.targetX, this.targetY, 16 + (1 - this.stateTimer / 0.56) * 14);
    }

    const crouch = this.state === 'TELEGRAPH' ? 6 * s : 0;
    const bob = (this.state === 'PERCHED') ? Math.sin(this.bobPhase) * 1.8 * s : 0;
    const bx = this.x;
    const by = this.y + crouch + bob;

    // Perching claws gripping cross-arm or wire
    if (this.state === 'PERCHED' || this.state === 'TELEGRAPH') {
      g.lineStyle(2.6 * s, 0x334155, 1);
      g.lineBetween(bx - 5 * s, by - 12 * s, bx - 6 * s, this.y + 1);
      g.lineBetween(bx + 5 * s, by - 12 * s, bx + 6 * s, this.y + 1);
      g.lineStyle(2.2 * s, 0x1e293b, 1);
      g.lineBetween(bx - 10 * s, this.y + 1, bx - 2 * s, this.y + 2);
      g.lineBetween(bx + 2 * s, this.y + 1, bx + 10 * s, this.y + 2);
    }

    const isFlying = this.state === 'SWOOP' || this.state === 'RECOVER';
    const flap = isFlying ? Math.sin(this.wingPhase) * 28 * s : (this.state === 'TELEGRAPH' ? Math.sin(this.wingPhase) * 7 * s : 0);

    // Back wing during flight
    if (isFlying) {
      g.fillStyle(featherBase, 0.96);
      g.fillTriangle(
        bx - f * 4 * s, by - 16 * s,
        bx - f * 30 * s, by - 22 * s - flap * 0.9,
        bx + f * 6 * s, by - 12 * s - flap * 0.35,
      );
    }

    // Tail feathers
    const tailAng = isFlying ? 0.1 : -0.35;
    const tx = bx - f * 22 * s;
    const ty = by - (14 + tailAng * 12) * s;
    g.fillStyle(featherBase, 1);
    g.fillTriangle(
      bx - f * 6 * s, by - 15 * s,
      tx - f * 12 * s, ty + 6 * s,
      tx - f * 10 * s, ty - 4 * s,
    );

    // Body torso (sleek tear-drop bird silhouette)
    g.fillStyle(featherBase, 1);
    g.fillEllipse(bx, by - 18 * s, 38 * s, 23 * s);
    // Iridescent shoulder sheen
    g.fillStyle(featherSheen, 0.72);
    g.fillEllipse(bx + f * 3 * s, by - 22 * s, 24 * s, 12 * s);

    // Front articulated wing
    if (isFlying) {
      g.fillStyle(featherBase, 1);
      g.fillTriangle(
        bx + f * 4 * s, by - 17 * s,
        bx - f * 18 * s, by - 24 * s + flap,
        bx - f * 34 * s, by - 12 * s + flap * 0.85,
      );
      g.fillStyle(featherSheen, 0.6);
      g.fillTriangle(
        bx + f * 2 * s, by - 17 * s,
        bx - f * 12 * s, by - 22 * s + flap * 0.85,
        bx - f * 22 * s, by - 16 * s + flap * 0.75,
      );
    } else if (this.state === 'TELEGRAPH') {
      // Spread menacing wings during crouch telegraph
      g.fillStyle(featherBase, 1);
      g.fillTriangle(
        bx - f * 2 * s, by - 22 * s,
        bx - f * 32 * s, by - 36 * s + flap,
        bx - f * 24 * s, by - 14 * s,
      );
    } else {
      // Folded resting wing
      g.fillStyle(featherBase, 1);
      g.fillEllipse(bx - f * 6 * s, by - 17 * s, 28 * s, 14 * s);
      g.lineStyle(1.4, featherSheen, 0.7);
      g.lineBetween(bx - f * 14 * s, by - 18 * s, bx + f * 4 * s, by - 20 * s);
    }

    // Head tracking the bug!
    const hx = bx + f * 14 * s;
    const hy = by - 28 * s + (this.state === 'TELEGRAPH' ? 3 * s : 0);
    g.fillStyle(featherBase, 1);
    g.fillCircle(hx, hy, 12.5 * s);
    g.fillStyle(featherSheen, 0.48);
    g.fillCircle(hx + f * 2 * s, hy - 3 * s, 6.5 * s);

    // Expressive sharp beak (opens during caw!)
    const beakOpenPx = this.beakOpen * 5.5 * s;
    const tipX = hx + f * 22 * s;
    const tipY = hy + Math.sin(this.headAngle) * 8 * s;
    g.fillStyle(beakCol, 1);
    g.fillTriangle(
      hx + f * 9 * s, hy - 4 * s,
      tipX, tipY - beakOpenPx * 0.6,
      hx + f * 9 * s, hy + 1.5 * s,
    );
    g.fillTriangle(
      hx + f * 9 * s, hy + 1 * s,
      tipX - f * 2 * s, tipY + 2 * s + beakOpenPx,
      hx + f * 8 * s, hy + 5 * s,
    );

    // Fierce glowing eye (flares brighter during telegraph!)
    const eyeX = hx + f * 5.5 * s;
    const eyeY = hy - 2.5 * s;
    if (this.state === 'TELEGRAPH') {
      g.fillStyle(this.isRaven ? 0xfb7185 : 0xfbbf24, 0.48);
      g.fillCircle(eyeX, eyeY, 6.8 * s);
    }
    g.fillStyle(eyeCol, 1);
    g.fillCircle(eyeX, eyeY, 3.2 * s);
    g.fillStyle(0x09090b, 1);
    g.fillCircle(eyeX + f * 0.8 * s, eyeY, 1.5 * s);
  }

  destroy() {
    this.gfx.destroy();
  }
}
