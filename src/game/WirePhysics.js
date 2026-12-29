// Real-time catenary + damped harmonic oscillator wire physics system.
// Each wire spans smoothly across passing utility poles, sags naturally
// between ceramic insulators, sways in the wind, and physically bends
// downward under the bug's landings and perched crows.

export const WIRE_COUNT = 4;
export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;

export const WIRE_BASE_Y = [278, 366, 454, 542];

export class WirePhysics {
  constructor() {
    this.time = 0;
    this.windForce = 0.2;
    this.windTarget = 0.2;
    this.gustTimer = 3;
    this.baseSag = 34;

    // Each wire has its own damped harmonic oscillator state + active point loads
    this.wires = Array.from({ length: WIRE_COUNT }, (_, i) => ({
      index: i,
      baseY: WIRE_BASE_Y[i],
      oscDeflect: 0,
      oscVel: 0,
      impactX: 280,
      rippleAmp: 0,
      ripplePhase: 0,
      rippleOrigin: 280,
      tension: 195 + i * 18, // spring stiffness (bottom wires thicker/heavier)
      damping: 7.4 + i * 0.45,
      loads: [], // temporary per-frame point loads { x, weight }
    }));

    this.poles = []; // shared reference to active poles [{ x, ... }]
    this.poleSpacing = 460;
  }

  setPoles(poles, poleSpacing) {
    this.poles = poles;
    this.poleSpacing = poleSpacing;
  }

  setTargetSag(sag) {
    this.baseSag = sag;
  }

  clearLoads() {
    for (let i = 0; i < this.wires.length; i++) {
      this.wires[i].loads.length = 0;
    }
  }

  addPointLoad(wireIndex, screenX, weightPx) {
    const w = this.wires[wireIndex];
    if (!w) return;
    w.loads.push({ x: screenX, weight: weightPx });
  }

  // Inject vertical velocity impulse when bug lands, jumps off, or spark bursts
  plucked(wireIndex, screenX, impulse, sympathetic = true) {
    const w = this.wires[wireIndex];
    if (!w) return;
    w.oscVel += impulse;
    w.impactX = screenX;
    w.rippleAmp = Math.min(10, Math.abs(impulse) * 0.032);
    w.rippleOrigin = screenX;
    w.ripplePhase = 0;

    if (sympathetic) {
      const neighbors = [wireIndex - 1, wireIndex + 1];
      for (const n of neighbors) {
        if (n >= 0 && n < this.wires.length) {
          this.wires[n].oscVel += impulse * 0.16;
          this.wires[n].impactX = screenX;
        }
      }
    }
  }

  update(dt, windBase, windGust) {
    this.time += dt;

    // Gusting wind envelope
    this.gustTimer -= dt;
    if (this.gustTimer <= 0) {
      this.gustTimer = 2.2 + Math.random() * 3.8;
      const dir = Math.random() < 0.72 ? 1 : -1;
      this.windTarget = dir * (windBase + Math.random() * windGust);
    }
    const windLerp = Math.min(1, dt * 1.4);
    this.windForce += (this.windTarget - this.windForce) * windLerp;
    // subtle micro turbulence
    const flutterWind = Math.sin(this.time * 2.1) * 0.06 + Math.sin(this.time * 4.7) * 0.03;
    this.effectiveWind = this.windForce + flutterWind * (0.5 + windGust);

    for (let i = 0; i < this.wires.length; i++) {
      const w = this.wires[i];
      // Damped spring integration (F = -k*x - c*v)
      const accel = -w.tension * w.oscDeflect - w.damping * w.oscVel;
      w.oscVel += accel * dt;
      w.oscDeflect += w.oscVel * dt;

      // Clamp extremes so wires stay realistic
      if (w.oscDeflect > 34) {
        w.oscDeflect = 34;
        w.oscVel *= -0.35;
      } else if (w.oscDeflect < -26) {
        w.oscDeflect = -26;
        w.oscVel *= -0.35;
      }

      // Travelling wave vibration
      w.ripplePhase += dt * 38;
      w.rippleAmp *= Math.exp(-dt * 4.8);
    }
  }

  // Normalized span position u in [0, 1] between nearest surrounding poles
  getSpanFactor(screenX) {
    const poles = this.poles;
    if (!poles || poles.length === 0) {
      // fallback periodic span
      const period = this.poleSpacing || 460;
      const mod = ((screenX + this.time * 200) % period + period) % period;
      const u = mod / period;
      return 4 * u * (1 - u);
    }

    let leftX = -Infinity;
    let rightX = Infinity;
    for (let i = 0; i < poles.length; i++) {
      const px = poles[i].x;
      if (px <= screenX && px > leftX) leftX = px;
      if (px >= screenX && px < rightX) rightX = px;
    }

    if (leftX === -Infinity) leftX = rightX - this.poleSpacing;
    if (rightX === Infinity) rightX = leftX + this.poleSpacing;
    const span = Math.max(80, rightX - leftX);
    const u = Math.max(0, Math.min(1, (screenX - leftX) / span));
    return 4 * u * (1 - u); // 0 exactly at ceramic insulators, 1 at mid-span
  }

  getY(wireIndex, screenX) {
    const w = this.wires[wireIndex];
    if (!w) return WIRE_BASE_Y[0];

    const span = this.getSpanFactor(screenX);
    // Natural parabolic catenary sag between poles + wind breathing sway
    const sway = Math.sin(this.time * (1.8 + wireIndex * 0.25) + wireIndex * 1.1) * (4 + Math.abs(this.effectiveWind) * 11);
    const catenaryY = (this.baseSag + sway + wireIndex * 1.8) * span;

    // Localized spring-twang deflection centered around impactX
    const distImpact = Math.abs(screenX - w.impactX);
    const impactEnv = Math.exp(-(distImpact * distImpact) / (2 * 220 * 220));
    const oscY = w.oscDeflect * impactEnv * (0.25 + 0.75 * span);

    // Subtle high-frequency wave ripple after pluck
    let rippleY = 0;
    if (w.rippleAmp > 0.08) {
      const d = Math.abs(screenX - w.rippleOrigin);
      rippleY = Math.sin(d * 0.055 - w.ripplePhase) * w.rippleAmp * Math.exp(-d / 280) * span;
    }

    // Real-time point loads from bug running on wire & crows perched on wire
    let loadY = 0;
    for (let i = 0; i < w.loads.length; i++) {
      const load = w.loads[i];
      const d = Math.abs(screenX - load.x);
      if (d < 360) {
        loadY += load.weight * Math.exp(-(d * d) / (2 * 118 * 118)) * (0.2 + 0.8 * span);
      }
    }

    return w.baseY + catenaryY + oscY + rippleY + loadY;
  }

  // Slope angle in radians so the bug tilts authentically while climbing/descending wire sag
  getSlopeAngle(wireIndex, screenX) {
    const eps = 10;
    const y1 = this.getY(wireIndex, screenX - eps);
    const y2 = this.getY(wireIndex, screenX + eps);
    return Math.atan2(y2 - y1, eps * 2);
  }
}
