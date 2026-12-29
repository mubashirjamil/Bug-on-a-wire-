import Phaser from 'phaser';
import { LOGICAL_WIDTH, LOGICAL_HEIGHT, WIRE_COUNT, WIRE_BASE_Y } from './WirePhysics.js';

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function lerpColor(a, b, t) {
  const r = Math.round(a.r + (b.r - a.r) * t);
  const g = Math.round(a.g + (b.g - a.g) * t);
  const bl = Math.round(a.b + (b.b - a.b) * t);
  return (r << 16) | (g << 8) | bl;
}

function lerpRgb(a, b, t) {
  return {
    r: a.r + (b.r - a.r) * t,
    g: a.g + (b.g - a.g) * t,
    b: a.b + (b.b - a.b) * t,
  };
}

function rgbCss(c, alpha = 1) {
  return `rgba(${Math.round(c.r)}, ${Math.round(c.g)}, ${Math.round(c.b)}, ${alpha})`;
}

// Rich atmospheric side-scrolling environment:
// sky gradients, sun/moon glow, drifting clouds, distant mountains, wind turbines,
// rolling hills, swaying trees, wooden utility poles with ceramic insulators,
// realistic catenary power wires, wind leaves, rain streaks & lightning flashes.
export class WorldRenderer {
  constructor(scene, initialPalette) {
    this.scene = scene;
    this.scrollDist = 0;
    this.time = 0;

    // Palette crossfading state
    this.currentPal = this._parsePalette(initialPalette);
    this.targetPal = this._parsePalette(initialPalette);
    this.palLerp = 1;

    // Offscreen sky canvas texture for smooth vertical gradient crossfade
    this.skyKey = 'dynamic-sky-tex';
    if (scene.textures.exists(this.skyKey)) scene.textures.remove(this.skyKey);
    this.skyCanvasTex = scene.textures.createCanvas(this.skyKey, 8, 256);
    this.skyImg = scene.add.image(LOGICAL_WIDTH / 2, LOGICAL_HEIGHT / 2, this.skyKey)
      .setDisplaySize(LOGICAL_WIDTH, LOGICAL_HEIGHT)
      .setDepth(0);

    this.sunGfx = scene.add.graphics().setDepth(1);
    this.cloudGfx = scene.add.graphics().setDepth(2);
    this.farHillsGfx = scene.add.graphics().setDepth(3);
    this.midHillsGfx = scene.add.graphics().setDepth(4);
    this.nearHillsGfx = scene.add.graphics().setDepth(5);
    this.polesBackGfx = scene.add.graphics().setDepth(6);
    this.wiresGfx = scene.add.graphics().setDepth(8);
    this.polesFrontGfx = scene.add.graphics().setDepth(9);
    this.weatherGfx = scene.add.graphics().setDepth(28);
    this.lightningGfx = scene.add.graphics().setDepth(29);

    this.clouds = Array.from({ length: 8 }, (_, i) => ({
      x: i * 210 + Math.random() * 90,
      y: 62 + Math.random() * 145,
      scale: 0.65 + Math.random() * 0.9,
      speed: 10 + Math.random() * 18,
      puffs: 3 + Math.floor(Math.random() * 3),
    }));

    this.distantBirds = Array.from({ length: 7 }, (_, i) => ({
      x: Math.random() * LOGICAL_WIDTH,
      y: 95 + Math.random() * 155,
      phase: Math.random() * Math.PI * 2,
      speed: 22 + Math.random() * 24,
      scale: 0.55 + Math.random() * 0.45,
    }));

    this.turbines = [
      { x: 240, h: 120, phase: 0.4 },
      { x: 760, h: 98, phase: 1.9 },
      { x: 1180, h: 132, phase: 3.1 },
    ];

    this.trees = Array.from({ length: 18 }, (_, i) => ({
      x: i * 95 + Math.random() * 45,
      scale: 0.65 + Math.random() * 0.72,
      kind: i % 3,
      phase: Math.random() * Math.PI * 2,
    }));

    this.leaves = Array.from({ length: 24 }, () => this._spawnLeaf(true));
    this.rain = Array.from({ length: 120 }, () => this._spawnRain(true));
    this.lightningAlpha = 0;
    this.lightningBolt = null;

    this._redrawSky();
  }

  _parsePalette(p) {
    return {
      skyTop: hexToRgb(p.skyTop),
      skyMid: hexToRgb(p.skyMid),
      skyBottom: hexToRgb(p.skyBottom),
      sunColor: hexToRgb(p.sunColor),
      sunGlow: hexToRgb(p.sunGlow),
      sunX: p.sunX,
      sunY: p.sunY,
      cloudColor: hexToRgb(p.cloudColor),
      cloudShade: hexToRgb(p.cloudShade),
      hillFar: hexToRgb(p.hillFar),
      hillMid: hexToRgb(p.hillMid),
      hillNear: hexToRgb(p.hillNear),
      ground: hexToRgb(p.ground),
      poleTint: hexToRgb(p.poleTint),
      wireTint: hexToRgb(p.wireTint),
      wireSpec: p.wireSpec,
    };
  }

  _spawnLeaf(randomX = false) {
    const colors = [0xfbbf24, 0xf97316, 0x84cc16, 0xfcd34d, 0xfb923c];
    return {
      x: randomX ? Math.random() * LOGICAL_WIDTH : LOGICAL_WIDTH + 30 + Math.random() * 140,
      y: 80 + Math.random() * 520,
      size: 4 + Math.random() * 4.5,
      phase: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 6,
      fallSpeed: 22 + Math.random() * 28,
      color: colors[Math.floor(Math.random() * colors.length)],
    };
  }

  _spawnRain(randomY = false) {
    return {
      x: Math.random() * (LOGICAL_WIDTH + 220),
      y: randomY ? Math.random() * LOGICAL_HEIGHT : -30 - Math.random() * 160,
      len: 14 + Math.random() * 18,
      speed: 620 + Math.random() * 260,
      alpha: 0.18 + Math.random() * 0.25,
    };
  }

  transitionTo(palette) {
    this.currentPal = this._blendCurrentPalette();
    this.targetPal = this._parsePalette(palette);
    this.palLerp = 0;
  }

  _blendCurrentPalette() {
    const t = Math.min(1, this.palLerp);
    const a = this.currentPal;
    const b = this.targetPal;
    return {
      skyTop: lerpRgb(a.skyTop, b.skyTop, t),
      skyMid: lerpRgb(a.skyMid, b.skyMid, t),
      skyBottom: lerpRgb(a.skyBottom, b.skyBottom, t),
      sunColor: lerpRgb(a.sunColor, b.sunColor, t),
      sunGlow: lerpRgb(a.sunGlow, b.sunGlow, t),
      sunX: a.sunX + (b.sunX - a.sunX) * t,
      sunY: a.sunY + (b.sunY - a.sunY) * t,
      cloudColor: lerpRgb(a.cloudColor, b.cloudColor, t),
      cloudShade: lerpRgb(a.cloudShade, b.cloudShade, t),
      hillFar: lerpRgb(a.hillFar, b.hillFar, t),
      hillMid: lerpRgb(a.hillMid, b.hillMid, t),
      hillNear: lerpRgb(a.hillNear, b.hillNear, t),
      ground: lerpRgb(a.ground, b.ground, t),
      poleTint: lerpRgb(a.poleTint, b.poleTint, t),
      wireTint: lerpRgb(a.wireTint, b.wireTint, t),
      wireSpec: b.wireSpec,
    };
  }

  _redrawSky() {
    const p = this._blendCurrentPalette();
    const ctx = this.skyCanvasTex.getContext();
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, rgbCss(p.skyTop));
    grad.addColorStop(0.55, rgbCss(p.skyMid));
    grad.addColorStop(1, rgbCss(p.skyBottom));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 8, 256);
    this.skyCanvasTex.refresh();
  }

  triggerLightning() {
    this.lightningAlpha = 0.85;
    const startX = 180 + Math.random() * 920;
    const pts = [{ x: startX, y: 0 }];
    let cx = startX;
    let cy = 0;
    while (cy < 420) {
      cx += (Math.random() - 0.5) * 68;
      cy += 36 + Math.random() * 44;
      pts.push({ x: cx, y: cy });
    }
    this.lightningBolt = pts;
  }

  update(dt, scrollSpeed, wirePhysics, poles, rainIntensity, leafCount) {
    this.time += dt;
    this.scrollDist += scrollSpeed * dt;
    const wind = wirePhysics.effectiveWind || 0;

    if (this.palLerp < 1) {
      this.palLerp = Math.min(1, this.palLerp + dt * 0.36);
      this._redrawSky();
    }

    const p = this._blendCurrentPalette();

    // Sun / moon glow
    this._drawSun(p);
    // Clouds + distant bird silhouettes
    this._drawClouds(dt, scrollSpeed, wind, p);
    // Parallax mountains, wind turbines, rolling hills, swaying trees
    this._drawParallaxLandscape(dt, scrollSpeed, wind, p);
    // Utility poles (back crossarm / trunk behind wires, insulators/cap in front)
    this._drawPoles(poles, p);
    // Physics-driven catenary power wires
    this._drawWires(wirePhysics, p);
    // Weather (leaves, rain, lightning)
    this._drawWeather(dt, scrollSpeed, wind, rainIntensity, leafCount);
  }

  _drawSun(p) {
    const g = this.sunGfx;
    g.clear();
    const sx = p.sunX * LOGICAL_WIDTH;
    const sy = p.sunY * LOGICAL_HEIGHT;
    const glowColor = lerpColor(p.sunGlow, p.sunGlow, 0);
    const coreColor = lerpColor(p.sunColor, p.sunColor, 0);

    for (let i = 4; i >= 1; i--) {
      g.fillStyle(glowColor, 0.065 * (5 - i) * 0.65);
      g.fillCircle(sx, sy, 36 + i * 38);
    }
    g.fillStyle(coreColor, 0.95);
    g.fillCircle(sx, sy, 34);
  }

  _drawClouds(dt, scrollSpeed, wind, p) {
    const g = this.cloudGfx;
    g.clear();
    const cMain = lerpColor(p.cloudColor, p.cloudColor, 0);
    const cShade = lerpColor(p.cloudShade, p.cloudShade, 0);

    for (const cl of this.clouds) {
      cl.x -= (cl.speed + scrollSpeed * 0.04 + wind * 28) * dt;
      if (cl.x < -220) {
        cl.x = LOGICAL_WIDTH + 140 + Math.random() * 140;
        cl.y = 54 + Math.random() * 150;
      }

      const s = cl.scale;
      // soft shaded underside
      g.fillStyle(cShade, 0.42);
      for (let i = 0; i < cl.puffs; i++) {
        g.fillEllipse(cl.x + i * 32 * s, cl.y + 8 * s, 68 * s, 28 * s);
      }
      // sunlit cloud tops
      g.fillStyle(cMain, 0.78);
      for (let i = 0; i < cl.puffs; i++) {
        const lift = i === 1 ? -11 * s : i === 2 ? -6 * s : 0;
        const r = i === 1 ? 66 * s : 52 * s;
        g.fillEllipse(cl.x + i * 30 * s, cl.y + lift, r, r * 0.56);
      }
    }

    // Distant ambient birds flying in the sky
    const birdCol = lerpColor(p.hillFar, p.poleTint, 0.5);
    g.lineStyle(2, birdCol, 0.45);
    for (const b of this.distantBirds) {
      b.x -= (b.speed + scrollSpeed * 0.06) * dt;
      b.phase += dt * 7;
      if (b.x < -40) {
        b.x = LOGICAL_WIDTH + 40 + Math.random() * 180;
        b.y = 85 + Math.random() * 165;
      }
      const flap = Math.sin(b.phase) * 5 * b.scale;
      const w = 9 * b.scale;
      g.beginPath();
      g.moveTo(b.x - w, b.y + flap);
      g.lineTo(b.x, b.y);
      g.lineTo(b.x + w, b.y + flap);
      g.strokePath();
    }
  }

  _drawParallaxLandscape(dt, scrollSpeed, wind, p) {
    // 1. Far misty hills
    const f = this.farHillsGfx;
    f.clear();
    f.fillStyle(lerpColor(p.hillFar, p.hillFar, 0), 0.9);
    f.beginPath();
    f.moveTo(0, LOGICAL_HEIGHT);
    const farOff = this.scrollDist * 0.08;
    for (let x = 0; x <= LOGICAL_WIDTH + 40; x += 40) {
      const y = 478 + Math.sin((x + farOff) * 0.0042) * 56 + Math.sin((x + farOff) * 0.0095) * 24;
      f.lineTo(x, y);
    }
    f.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    f.closePath();
    f.fillPath();

    // Distant spinning wind turbines on far ridge
    const turbineCol = lerpColor(p.cloudColor, p.hillFar, 0.42);
    for (const tb of this.turbines) {
      tb.x -= scrollSpeed * 0.1 * dt;
      if (tb.x < -80) tb.x = LOGICAL_WIDTH + 120 + Math.random() * 200;
      const baseY = 472 + Math.sin((tb.x + farOff) * 0.0042) * 56 + Math.sin((tb.x + farOff) * 0.0095) * 24;
      tb.phase += dt * (1.2 + Math.abs(wind) * 3.4);

      f.lineStyle(3, turbineCol, 0.52);
      f.lineBetween(tb.x, baseY + 6, tb.x, baseY - tb.h);
      const hubX = tb.x;
      const hubY = baseY - tb.h;
      f.fillStyle(turbineCol, 0.72);
      f.fillCircle(hubX, hubY, 4);
      f.lineStyle(2.5, turbineCol, 0.65);
      for (let b = 0; b < 3; b++) {
        const ang = tb.phase + b * ((Math.PI * 2) / 3);
        f.lineBetween(hubX, hubY, hubX + Math.cos(ang) * 34, hubY + Math.sin(ang) * 34);
      }
    }

    // 2. Mid rolling hills
    const m = this.midHillsGfx;
    m.clear();
    m.fillStyle(lerpColor(p.hillMid, p.hillMid, 0), 1);
    m.beginPath();
    m.moveTo(0, LOGICAL_HEIGHT);
    const midOff = this.scrollDist * 0.22;
    for (let x = 0; x <= LOGICAL_WIDTH + 40; x += 36) {
      const y = 555 + Math.sin((x + midOff) * 0.0056 + 1.2) * 42 + Math.cos((x + midOff) * 0.013) * 16;
      m.lineTo(x, y);
    }
    m.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    m.closePath();
    m.fillPath();

    // 3. Near ridge + swaying trees bending with wind
    const n = this.nearHillsGfx;
    n.clear();
    const nearColor = lerpColor(p.hillNear, p.hillNear, 0);
    const groundColor = lerpColor(p.ground, p.ground, 0);
    const nearOff = this.scrollDist * 0.45;

    n.fillStyle(nearColor, 1);
    n.beginPath();
    n.moveTo(0, LOGICAL_HEIGHT);
    for (let x = 0; x <= LOGICAL_WIDTH + 32; x += 32) {
      const y = 626 + Math.sin((x + nearOff) * 0.0072 + 2.4) * 24 + Math.sin((x + nearOff) * 0.019) * 8;
      n.lineTo(x, y);
    }
    n.lineTo(LOGICAL_WIDTH, LOGICAL_HEIGHT);
    n.closePath();
    n.fillPath();

    // Swaying silhouetted trees
    for (const tr of this.trees) {
      tr.x -= scrollSpeed * 0.45 * dt;
      if (tr.x < -120) tr.x = LOGICAL_WIDTH + 90 + Math.random() * 140;
      const groundY = 630 + Math.sin((tr.x + nearOff) * 0.0072 + 2.4) * 24 + Math.sin((tr.x + nearOff) * 0.019) * 8;
      const bend = (wind * 18 + Math.sin(this.time * 2.4 + tr.phase) * (3 + Math.abs(wind) * 8)) * tr.scale;
      const s = tr.scale;

      n.lineStyle(5 * s, groundColor, 0.95);
      n.lineBetween(tr.x, groundY + 6, tr.x + bend * 0.45, groundY - 38 * s);

      n.fillStyle(nearColor, 0.95);
      if (tr.kind === 0) {
        // pine silhouette
        n.fillTriangle(
          tr.x + bend, groundY - 94 * s,
          tr.x - 24 * s + bend * 0.35, groundY - 24 * s,
          tr.x + 24 * s + bend * 0.35, groundY - 24 * s,
        );
      } else {
        // broadleaf canopy
        n.fillStyle(groundColor, 0.85);
        n.fillCircle(tr.x + bend * 0.8, groundY - 56 * s, 26 * s);
        n.fillCircle(tr.x + bend * 0.65 - 15 * s, groundY - 46 * s, 19 * s);
        n.fillCircle(tr.x + bend * 0.65 + 16 * s, groundY - 48 * s, 18 * s);
      }
    }

    // Foreground dark ground strip + wind-swept grass blades
    n.fillStyle(groundColor, 1);
    n.fillRect(0, 668, LOGICAL_WIDTH, LOGICAL_HEIGHT - 668);

    const grassStep = 26;
    const grassScroll = (this.scrollDist * 0.9) % grassStep;
    n.lineStyle(2.5, nearColor, 0.85);
    for (let x = -grassStep; x <= LOGICAL_WIDTH + grassStep; x += grassStep) {
      const gx = x - grassScroll;
      const sway = Math.sin(this.time * 4.5 + x * 0.1) * 4 + wind * 14;
      n.lineBetween(gx, 676, gx + sway, 654);
    }
  }

  _drawPoles(poles, p) {
    const back = this.polesBackGfx;
    const front = this.polesFrontGfx;
    back.clear();
    front.clear();

    const poleCol = lerpColor(p.poleTint, p.poleTint, 0);
    const poleLight = lerpColor(p.poleTint, { r: 215, g: 185, b: 155 }, 0.25);
    const steelCol = 0x5c6670;

    for (const pole of poles) {
      const x = pole.x;
      const topY = 186;
      const widthTop = 18;
      const widthBot = 28;

      // Wooden pole main shaft (behind wires)
      back.fillStyle(poleCol, 1);
      back.beginPath();
      back.moveTo(x - widthTop / 2, topY);
      back.lineTo(x + widthTop / 2, topY);
      back.lineTo(x + widthBot / 2, LOGICAL_HEIGHT);
      back.lineTo(x - widthBot / 2, LOGICAL_HEIGHT);
      back.closePath();
      back.fillPath();

      // Sunlit wood rim highlight on right edge
      back.fillStyle(poleLight, 0.35);
      back.fillRect(x + widthTop / 2 - 4, topY, 4, LOGICAL_HEIGHT - topY);

      // Subtle pole horizontal weather bands / wood grain
      back.lineStyle(1, 0x000000, 0.2);
      back.lineBetween(x - 4, topY + 20, x - 6, LOGICAL_HEIGHT);
      back.lineBetween(x + 2, topY + 8, x + 3, LOGICAL_HEIGHT);

      // Top heavy perch cross-arm (where crows sit!)
      back.fillStyle(poleCol, 1);
      back.fillRoundedRect(x - 52, topY + 12, 104, 14, 3);
      back.fillStyle(poleLight, 0.28);
      back.fillRect(x - 50, topY + 13, 100, 3);

      // Diagonal steel braces supporting top cross-arm
      back.lineStyle(3, steelCol, 0.9);
      back.lineBetween(x - 28, topY + 24, x - 4, topY + 58);
      back.lineBetween(x + 28, topY + 24, x + 4, topY + 58);

      // Pole number metal plate
      back.fillStyle(0x94a3b8, 0.65);
      back.fillRect(x - 6, 588, 12, 20);
      back.fillStyle(0x1e293b, 0.85);
      back.fillCircle(x, 594, 1.5);
      back.fillCircle(x, 602, 1.5);

      // Foreground cross brackets & ceramic glass insulators at every wire anchor
      for (let w = 0; w < WIRE_COUNT; w++) {
        const wy = WIRE_BASE_Y[w];
        // Iron bracket clamp
        front.fillStyle(steelCol, 0.95);
        front.fillRect(x - 13, wy - 4, 26, 8);
        // Teal/glass ceramic insulator bell
        front.fillStyle(0x38bdf8, 0.72);
        front.fillEllipse(x, wy - 2, 14, 9);
        front.fillStyle(0x0ea5e9, 0.92);
        front.fillEllipse(x, wy + 2, 16, 7);
        front.fillStyle(0xe0f2fe, 0.75);
        front.fillCircle(x - 3, wy - 3, 2.2);
      }
    }
  }

  _drawWires(wirePhysics, p) {
    const g = this.wiresGfx;
    g.clear();
    const wireCol = lerpColor(p.wireTint, p.wireTint, 0);
    const step = 28;

    for (let w = 0; w < WIRE_COUNT; w++) {
      const thickness = 3.2 + w * 0.45;

      // Subtle shadow line slightly below for thickness/depth
      g.lineStyle(thickness + 2.2, 0x000000, 0.22);
      g.beginPath();
      for (let x = 0; x <= LOGICAL_WIDTH + step; x += step) {
        const y = wirePhysics.getY(w, x) + 2;
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokePath();

      // Core braided high-voltage cable
      g.lineStyle(thickness, wireCol, 1);
      g.beginPath();
      for (let x = 0; x <= LOGICAL_WIDTH + step; x += step) {
        const y = wirePhysics.getY(w, x);
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokePath();

      // Metallic rim glint along top edge of wire
      g.lineStyle(1.1, 0xffffff, 0.22 + (w === 0 ? 0.08 : 0));
      g.beginPath();
      for (let x = 0; x <= LOGICAL_WIDTH + step; x += step) {
        const y = wirePhysics.getY(w, x) - thickness * 0.34;
        if (x === 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.strokePath();
    }
  }

  _drawWeather(dt, scrollSpeed, wind, rainIntensity, leafCount) {
    const g = this.weatherGfx;
    g.clear();

    // Fluttering wind leaves obeying real-time wind velocity
    const activeLeaves = Math.min(this.leaves.length, leafCount);
    for (let i = 0; i < activeLeaves; i++) {
      const lf = this.leaves[i];
      lf.phase += dt * 4.2;
      lf.x -= (scrollSpeed * 0.52 + 85 + wind * 140) * dt;
      lf.y += (lf.fallSpeed + Math.sin(lf.phase) * 32) * dt;
      if (lf.x < -30 || lf.y > LOGICAL_HEIGHT + 20) {
        Object.assign(lf, this._spawnLeaf(false));
      }

      g.fillStyle(lf.color, 0.78);
      g.fillEllipse(lf.x, lf.y, lf.size * 1.9, lf.size * 0.9);
    }

    // Diagonal wind-driven rain in Storm levels
    if (rainIntensity > 0.01) {
      const dropCount = Math.floor(this.rain.length * Math.min(1, rainIntensity));
      const windDx = -(120 + Math.abs(wind) * 280 + scrollSpeed * 0.28);
      g.lineStyle(1.6, 0xcbe4ff, 0.34 * rainIntensity);
      for (let i = 0; i < dropCount; i++) {
        const r = this.rain[i];
        r.x += windDx * dt;
        r.y += r.speed * dt;
        if (r.y > LOGICAL_HEIGHT + 20 || r.x < -60) {
          Object.assign(r, this._spawnRain(false));
        }
        const dx = windDx * (r.len / r.speed);
        g.lineBetween(r.x, r.y, r.x + dx, r.y + r.len);
      }
    }

    // Lightning flash overlay
    const lg = this.lightningGfx;
    lg.clear();
    if (this.lightningAlpha > 0.01) {
      lg.fillStyle(0xeef6ff, this.lightningAlpha * 0.28);
      lg.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      if (this.lightningBolt && this.lightningAlpha > 0.3) {
        lg.lineStyle(6, 0x93c5fd, this.lightningAlpha * 0.45);
        lg.beginPath();
        this.lightningBolt.forEach((pt, idx) => {
          if (idx === 0) lg.moveTo(pt.x, pt.y);
          else lg.lineTo(pt.x, pt.y);
        });
        lg.strokePath();

        lg.lineStyle(2.5, 0xffffff, this.lightningAlpha * 0.95);
        lg.beginPath();
        this.lightningBolt.forEach((pt, idx) => {
          if (idx === 0) lg.moveTo(pt.x, pt.y);
          else lg.lineTo(pt.x, pt.y);
        });
        lg.strokePath();
      }
      this.lightningAlpha = Math.max(0, this.lightningAlpha - dt * 2.8);
    }
  }

  destroy() {
    if (this.scene.textures.exists(this.skyKey)) {
      this.scene.textures.remove(this.skyKey);
    }
  }
}
