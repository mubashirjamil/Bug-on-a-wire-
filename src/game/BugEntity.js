import { WIRE_COUNT } from './WirePhysics.js';

// Articulated beetle character with:
// - 6-leg procedural alternating tripod gait synced to running speed
// - 2 spring-damped trailing antennae reacting to jumps & wind
// - Glossy iridescent carapace, specular glint, segmented abdomen & mandibles
// - Fluttering translucent wings during wire-switches & hops
// - Exact pitch alignment with catenary wire slope
// - Real weight loading & pluck impulses applied back to WirePhysics
export class BugEntity {
  constructor(scene, wirePhysics, audio) {
    this.scene = scene;
    this.wirePhysics = wirePhysics;
    this.audio = audio;

    this.gfx = scene.add.graphics().setDepth(16);

    this.baseX = 270;
    this.x = 270;
    this.wireIndex = 1;
    this.y = wirePhysics.getY(this.wireIndex, this.x);
    this.vy = 0;
    this.rotation = 0;

    this.airborne = false;
    this.airMode = 'none'; // 'switch' | 'hop'
    this.targetWire = 1;
    this.hopCooldown = 0;

    this.gaitPhase = 0;
    this.wingPhase = 0;
    this.squashX = 1;
    this.squashY = 1;

    // Spring-trailing antennae tip offset
    this.antennaLagX = 0;
    this.antennaLagY = 0;
    this.antennaVelX = 0;
    this.antennaVelY = 0;

    // Combat / status states
    this.invulnTimer = 0;
    this.shieldActive = false;
    this.magnetTimer = 0;
    this.slowmoTimer = 0;
    this.paceOffset = 0; // -1 braking, 0 normal, +1 sprinting

    // Collision radius (fair & generous to the player)
    this.hitRadius = 15;
    this.time = 0;
  }

  reset() {
    this.wireIndex = 1;
    this.targetWire = 1;
    this.x = this.baseX;
    this.y = this.wirePhysics.getY(this.wireIndex, this.x);
    this.vy = 0;
    this.rotation = 0;
    this.airborne = false;
    this.airMode = 'none';
    this.hopCooldown = 0;
    this.squashX = 1;
    this.squashY = 1;
    this.invulnTimer = 0;
    this.shieldActive = false;
    this.magnetTimer = 0;
    this.slowmoTimer = 0;
    this.paceOffset = 0;
  }

  switchWire(delta, isDemo = false) {
    const baseWire = (this.airborne && this.airMode === 'switch') ? this.targetWire : this.wireIndex;
    const next = baseWire + delta;
    if (next < 0 || next >= WIRE_COUNT) {
      // At top edge: do a lively hop instead of ignoring the press!
      if (!this.airborne && delta < 0) {
        this.hop(isDemo);
      }
      return false;
    }

    // Apply recoil impulse to wire we jumped off
    if (!this.airborne) {
      this.wirePhysics.plucked(this.wireIndex, this.x, delta < 0 ? 115 : -85, false);
    }

    this.wireIndex = baseWire;
    this.targetWire = next;
    this.airborne = true;
    this.airMode = 'switch';

    const targetY = this.wirePhysics.getY(next, this.x);
    const dy = targetY - this.y;
    // Snappy ballistic arc
    this.vy = dy < 0 ? Math.min(-480, dy * 6.2 - 140) : Math.max(250, dy * 4.2 + 120);

    this.squashX = 0.84;
    this.squashY = 1.2;
    if (!isDemo && this.audio) this.audio.playJump(false);
    return true;
  }

  hop(isDemo = false) {
    if (this.airborne || this.hopCooldown > 0) return false;
    this.wirePhysics.plucked(this.wireIndex, this.x, 130, false);
    this.airborne = true;
    this.airMode = 'hop';
    this.targetWire = this.wireIndex;
    this.vy = -510;
    this.hopCooldown = 0.22;
    this.squashX = 0.8;
    this.squashY = 1.24;
    if (!isDemo && this.audio) this.audio.playJump(true);
    return true;
  }

  update(dt, speed, paceInput, isDemo = false) {
    this.time += dt;
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.hopCooldown > 0) this.hopCooldown = Math.max(0, this.hopCooldown - dt);
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.slowmoTimer > 0) this.slowmoTimer = Math.max(0, this.slowmoTimer - dt);

    // Smooth horizontal drift for brake/surge feel
    this.paceOffset += (paceInput - this.paceOffset) * Math.min(1, dt * 8);
    const targetX = this.baseX + this.paceOffset * 88 + Math.sin(this.time * 2.1) * (isDemo ? 16 : 2);
    this.x += (targetX - this.x) * Math.min(1, dt * 9);

    // Advance gait synced to world speed
    this.gaitPhase += dt * (speed * 0.068 + (this.airborne ? 6 : 0));
    if (this.airborne) {
      this.wingPhase += dt * 48;
    }

    // Smooth squash & stretch recovery
    this.squashX += (1 - this.squashX) * Math.min(1, dt * 13);
    this.squashY += (1 - this.squashY) * Math.min(1, dt * 13);

    let landedInfo = null;

    if (this.airborne) {
      const gravity = this.airMode === 'hop' ? 1580 : 1950;
      this.vy += gravity * dt;
      this.y += this.vy * dt;

      const wireTargetY = this.wirePhysics.getY(this.targetWire, this.x);
      const wireFeetOffset = -11;
      const destY = wireTargetY + wireFeetOffset;

      // Crossed target wire downwards OR moving down onto lower wire
      const crossedDown = this.vy >= 0 && this.y >= destY;
      const snappedUpSwitch = this.airMode === 'switch' && this.targetWire > this.wireIndex && this.y >= destY;

      if (crossedDown || snappedUpSwitch) {
        const impactSpeed = Math.abs(this.vy);
        this.wireIndex = this.targetWire;
        this.y = destY;
        this.vy = 0;
        this.airborne = false;
        this.airMode = 'none';
        this.squashX = 1.28;
        this.squashY = 0.74;

        // REAL WIRE TWANG PHYSICS on landing!
        const impulse = Math.min(280, 125 + impactSpeed * 0.24);
        this.wirePhysics.plucked(this.wireIndex, this.x, impulse, true);
        if (!isDemo) {
          this.audio.playWireTwang(this.wireIndex, Math.min(1, impulse / 260));
        }
        landedInfo = { x: this.x, y: wireTargetY, wireIndex: this.wireIndex, strength: impulse / 260 };
      }

      // Tilt follows vertical velocity during jump
      const targetRot = Math.max(-0.55, Math.min(0.55, this.vy * 0.00075));
      this.rotation += (targetRot - this.rotation) * Math.min(1, dt * 14);
    } else {
      // Continuously press the bug's weight onto the wire!
      this.wirePhysics.addPointLoad(this.wireIndex, this.x, 7.2);
      const wy = this.wirePhysics.getY(this.wireIndex, this.x);
      const bob = Math.abs(Math.sin(this.gaitPhase)) * 1.9;
      this.y = wy - 11 - bob;
      const slope = this.wirePhysics.getSlopeAngle(this.wireIndex, this.x);
      this.rotation += (slope - this.rotation) * Math.min(1, dt * 16);
    }

    // Spring-damper trailing antennae reacting to bug velocity & wind
    const antTargetX = -(speed * 0.012 + (this.wirePhysics.effectiveWind || 0) * 6);
    const antTargetY = Math.max(-10, Math.min(10, -this.vy * 0.014));
    this.antennaVelX += (120 * (antTargetX - this.antennaLagX) - 10 * this.antennaVelX) * dt;
    this.antennaVelY += (120 * (antTargetY - this.antennaLagY) - 10 * this.antennaVelY) * dt;
    this.antennaLagX += this.antennaVelX * dt;
    this.antennaLagY += this.antennaVelY * dt;

    this.draw();
    return landedInfo;
  }

  getBoundsCenter() {
    return { x: this.x, y: this.y - 3 };
  }

  draw() {
    const g = this.gfx;
    g.clear();

    // Blink gently during invulnerability frames
    if (this.invulnTimer > 0 && Math.floor(this.invulnTimer * 14) % 2 === 0) {
      g.setAlpha(0.45);
    } else {
      g.setAlpha(1);
    }

    const cx = this.x;
    const cy = this.y;
    const cos = Math.cos(this.rotation);
    const sin = Math.sin(this.rotation);

    const tx = (lx, ly) => cx + (lx * this.squashX * cos - ly * this.squashY * sin);
    const ty = (lx, ly) => cy + (lx * this.squashX * sin + ly * this.squashY * cos);

    // Subtle ground shadow directly on the wire below when airborne
    if (this.airborne) {
      const wy = this.wirePhysics.getY(this.targetWire, this.x);
      const dist = Math.max(0, wy - cy);
      const shScale = Math.max(0.28, 1 - dist / 200);
      g.fillStyle(0x000000, 0.25 * shScale);
      g.fillEllipse(this.x, wy + 1, 34 * shScale, 6 * shScale);
    }

    // Active Honey Magnet aura ring
    if (this.magnetTimer > 0) {
      const pulse = 1 + Math.sin(this.time * 9) * 0.08;
      g.lineStyle(2.5, 0x34d399, 0.42);
      g.strokeCircle(cx, cy - 3, 42 * pulse);
      g.lineStyle(1.5, 0xa7f3d0, 0.26);
      g.strokeCircle(cx, cy - 3, 56 * pulse);
    }

    // Fluttering translucent beetle wings when airborne
    if (this.airborne) {
      const flap = Math.sin(this.wingPhase) * 14;
      g.fillStyle(0xfef3c7, 0.56);
      g.lineStyle(1, 0xf59e0b, 0.55);
      g.fillEllipse(tx(-8, -14 - flap * 0.45), ty(-8, -14 - flap * 0.45), 26, 10 + Math.abs(flap) * 0.35);
      g.fillEllipse(tx(-2, -16 + flap * 0.3), ty(-2, -16 + flap * 0.3), 24, 9);
    }

    // 6 Articulated Legs (back set darker, front set brighter, alternating tripod gait)
    const legSpecs = [
      { bx: -11, by: 4, phase: 0, col: 0x1e293b },
      { bx: -1, by: 5, phase: Math.PI, col: 0x1e293b },
      { bx: 9, by: 4, phase: 0, col: 0x1e293b },
      { bx: -9, by: 5, phase: Math.PI, col: 0x0f172a },
      { bx: 1, by: 6, phase: 0, col: 0x0f172a },
      { bx: 11, by: 5, phase: Math.PI, col: 0x0f172a },
    ];

    for (let i = 0; i < legSpecs.length; i++) {
      const ls = legSpecs[i];
      const swing = this.airborne ? -5 : Math.sin(this.gaitPhase + ls.phase) * 7;
      const lift = this.airborne ? 2 : Math.max(0, Math.cos(this.gaitPhase + ls.phase)) * 4.5;
      const kneeX = ls.bx + swing * 0.45 + 2;
      const kneeY = ls.by + 4 - lift * 0.45;
      const footX = ls.bx + swing + (this.airborne ? -3 : 0);
      const footY = 12 - lift;

      g.lineStyle(i < 3 ? 2.1 : 2.6, ls.col, 1);
      g.beginPath();
      g.moveTo(tx(ls.bx, ls.by), ty(ls.bx, ls.by));
      g.lineTo(tx(kneeX, kneeY), ty(kneeX, kneeY));
      g.lineTo(tx(footX, footY), ty(footX, footY));
      g.strokePath();
    }

    // Spring-physics trailing antennae
    const antBaseX = tx(21, -5);
    const antBaseY = ty(21, -5);
    const tip1X = tx(34 + this.antennaLagX * 0.8, -16 + this.antennaLagY * 0.8);
    const tip1Y = ty(34 + this.antennaLagX * 0.8, -16 + this.antennaLagY * 0.8);
    const tip2X = tx(36 + this.antennaLagX, -9 + this.antennaLagY);
    const tip2Y = ty(36 + this.antennaLagX, -9 + this.antennaLagY);

    g.lineStyle(2, 0x0f172a, 0.95);
    g.lineBetween(antBaseX, antBaseY, tip1X, tip1Y);
    g.lineBetween(antBaseX, antBaseY + 2, tip2X, tip2Y);
    g.fillStyle(0xfbbf24, 1);
    g.fillCircle(tip1X, tip1Y, 2.2);
    g.fillCircle(tip2X, tip2Y, 2.0);

    // Lower dark thorax / underbelly
    g.fillStyle(0x1e293b, 1);
    g.fillEllipse(tx(0, 3), ty(0, 3), 38 * this.squashX, 14 * this.squashY);

    // Segmented rear tail glow tip
    g.fillStyle(0xf59e0b, 0.9);
    g.fillCircle(tx(-19, -1), ty(-19, -1), 4.5);

    // Glossy iridescent armored shell (vibrant crimson-amber lady-beetle / jewel scarab look)
    g.fillStyle(0xdc2626, 1);
    g.fillEllipse(tx(-4, -5), ty(-4, -5), 34 * this.squashX, 20 * this.squashY);

    // Darker warm rim along lower wing case
    g.fillStyle(0x991b1b, 0.9);
    g.fillEllipse(tx(-4, -1), ty(-4, -1), 32 * this.squashX, 10 * this.squashY);

    // Iconic wing spots for unmistakable silhouette readability
    g.fillStyle(0x111827, 0.92);
    g.fillCircle(tx(-12, -7), ty(-12, -7), 3.3);
    g.fillCircle(tx(-3, -10), ty(-3, -10), 3.0);
    g.fillCircle(tx(-2, -3), ty(-2, -3), 2.5);
    g.fillCircle(tx(-11, -1), ty(-11, -1), 2.3);

    // Crisp sun specular reflection streak across carapace
    g.fillStyle(0xfff1f2, 0.65);
    g.fillEllipse(tx(-4, -11.5), ty(-4, -11.5), 16 * this.squashX, 4 * this.squashY);

    // Golden neck collar
    g.fillStyle(0xfbbf24, 1);
    g.fillEllipse(tx(10, -4), ty(10, -4), 8 * this.squashX, 14 * this.squashY);

    // Head dome
    g.fillStyle(0x0f172a, 1);
    g.fillCircle(tx(17, -4), ty(17, -4), 9.5);

    // Determined bright eye with crisp specular dot
    g.fillStyle(0xffffff, 1);
    g.fillCircle(tx(20, -6.5), ty(20, -6.5), 4.0);
    g.fillStyle(0x0f172a, 1);
    g.fillCircle(tx(21.4, -6.5), ty(21.4, -6.5), 2.1);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(tx(22.1, -7.3), ty(22.1, -7.3), 0.9);

    // Cute tiny mandibles
    g.fillStyle(0xf59e0b, 1);
    g.fillTriangle(
      tx(25, -2), ty(25, -2),
      tx(29, -4), ty(29, -4),
      tx(25, 0.5), ty(25, 0.5),
    );

    // Acorn Shield bubble overlay
    if (this.shieldActive) {
      const sp = 1 + Math.sin(this.time * 6.5) * 0.05;
      g.fillStyle(0xfbbf24, 0.14);
      g.fillCircle(cx + 1, cy - 4, 30 * sp);
      g.lineStyle(3, 0xfde68a, 0.85);
      g.strokeCircle(cx + 1, cy - 4, 30 * sp);
      g.lineStyle(2, 0xffffff, 0.72);
      g.beginPath();
      g.arc(cx + 1, cy - 4, 24 * sp, -Math.PI * 0.82, -Math.PI * 0.35);
      g.strokePath();
    }
  }

  destroy() {
    this.gfx.destroy();
  }
}
