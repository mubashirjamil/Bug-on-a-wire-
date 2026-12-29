import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function finalizeTexture(canvas, repeatX = 1, repeatY = 1, isColor = true) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

// Convert a grayscale height canvas into a true tangent-space normal map!
function heightToNormalCanvas(heightCanvas, strength = 2.4) {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d');
  const src = srcCtx.getImageData(0, 0, w, h).data;
  const out = makeCanvas(w, h);
  const dstImg = out.ctx.createImageData(w, h);
  const dst = dstImg.data;

  const sample = (x, y) => {
    const cx = ((x % w) + w) % w;
    const cy = ((y % h) + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (sample(x - 1, y) - sample(x + 1, y)) * strength;
      const dy = (sample(x, y - 1) - sample(x, y + 1)) * strength;
      const dz = 1.0;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      const idx = (y * w + x) * 4;
      dst[idx] = Math.round(((dx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round(((dy / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round(((dz / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  out.ctx.putImageData(dstImg, 0, 0);
  return out.c;
}

export function createProceduralTextures() {
  // 1. Weathered wooden utility pole (color + normal map)
  const wood = makeCanvas(256, 512);
  const woodH = makeCanvas(256, 512);
  wood.ctx.fillStyle = '#5c3f2e';
  wood.ctx.fillRect(0, 0, 256, 512);
  woodH.ctx.fillStyle = '#808080';
  woodH.ctx.fillRect(0, 0, 256, 512);

  for (let i = 0; i < 140; i++) {
    const x = Math.random() * 256;
    const w = 1.5 + Math.random() * 6;
    const dark = i % 2 === 0;
    wood.ctx.fillStyle = dark ? 'rgba(28,15,8,0.34)' : 'rgba(138,98,68,0.22)';
    wood.ctx.fillRect(x, 0, w, 512);
    woodH.ctx.fillStyle = dark ? 'rgba(40,40,40,0.45)' : 'rgba(215,215,215,0.35)';
    woodH.ctx.fillRect(x, 0, w, 512);
  }
  // Subtle horizontal weathered checks & knots
  for (let i = 0; i < 8; i++) {
    const ky = Math.random() * 512;
    const kx = Math.random() * 256;
    wood.ctx.fillStyle = 'rgba(25,12,6,0.45)';
    wood.ctx.beginPath();
    wood.ctx.ellipse(kx, ky, 10, 18, 0, 0, Math.PI * 2);
    wood.ctx.fill();
    woodH.ctx.fillStyle = 'rgba(20,20,20,0.7)';
    woodH.ctx.beginPath();
    woodH.ctx.ellipse(kx, ky, 10, 18, 0, 0, Math.PI * 2);
    woodH.ctx.fill();
  }
  const woodTex = finalizeTexture(wood.c, 1, 2.5, true);
  const woodNormal = finalizeTexture(heightToNormalCanvas(woodH.c, 2.8), 1, 2.5, false);

  // 2. High-detail Subway Track Bed (gravel ballast + concrete sleepers + steel rail glint + normal + roughness)
  const track = makeCanvas(512, 512);
  const trackH = makeCanvas(512, 512);
  const trackR = makeCanvas(512, 512);
  track.ctx.fillStyle = '#262b33';
  track.ctx.fillRect(0, 0, 512, 512);
  trackH.ctx.fillStyle = '#555555';
  trackH.ctx.fillRect(0, 0, 512, 512);
  trackR.ctx.fillStyle = '#d8d8d8';
  trackR.ctx.fillRect(0, 0, 512, 512);

  // Sharp multi-tone ballast stones
  for (let i = 0; i < 6500; i++) {
    const bx = Math.random() * 512;
    const by = Math.random() * 512;
    const sz = 2 + Math.random() * 4.5;
    const tone = 30 + Math.floor(Math.random() * 68);
    track.ctx.fillStyle = `rgb(${tone},${tone + 2},${tone + 6})`;
    track.ctx.fillRect(bx, by, sz, sz);
    const hv = 60 + Math.floor(Math.random() * 165);
    trackH.ctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    trackH.ctx.fillRect(bx, by, sz, sz);
  }
  // Subtle oil stain along lane centers
  const laneCenters = [86, 256, 426];
  for (const cx of laneCenters) {
    const og = track.ctx.createLinearGradient(cx - 28, 0, cx + 28, 0);
    og.addColorStop(0, 'rgba(0,0,0,0)');
    og.addColorStop(0.5, 'rgba(10,12,18,0.42)');
    og.addColorStop(1, 'rgba(0,0,0,0)');
    track.ctx.fillStyle = og;
    track.ctx.fillRect(cx - 28, 0, 56, 512);
    trackR.ctx.fillStyle = 'rgba(120,120,120,0.45)';
    trackR.ctx.fillRect(cx - 20, 0, 40, 512);
  }
  // Heavy concrete/timber sleepers
  for (let y = 0; y < 512; y += 36) {
    track.ctx.fillStyle = '#40342d';
    track.ctx.fillRect(14, y, 484, 14);
    track.ctx.fillStyle = '#605046';
    track.ctx.fillRect(14, y, 484, 3);
    track.ctx.fillStyle = '#1b1613';
    track.ctx.fillRect(14, y + 12, 484, 2);

    trackH.ctx.fillStyle = '#b8b8b8';
    trackH.ctx.fillRect(14, y, 484, 13);
    // Steel tie plates
    for (const cx of laneCenters) {
      for (const dx of [-42, 42]) {
        track.ctx.fillStyle = '#1e242e';
        track.ctx.fillRect(cx + dx - 10, y - 1, 20, 16);
        track.ctx.fillStyle = '#94a3b8';
        track.ctx.fillRect(cx + dx - 8, y + 4, 3, 4);
        track.ctx.fillRect(cx + dx + 5, y + 4, 3, 4);
      }
    }
  }
  // Gleaming polished steel running rails (low roughness!)
  for (const cx of laneCenters) {
    for (const dx of [-42, 42]) {
      track.ctx.fillStyle = '#171c24';
      track.ctx.fillRect(cx + dx - 7, 0, 14, 512);
      track.ctx.fillStyle = '#8b97a8';
      track.ctx.fillRect(cx + dx - 4, 0, 8, 512);
      track.ctx.fillStyle = '#f8fafc';
      track.ctx.fillRect(cx + dx - 1.5, 0, 3, 512);
      trackH.ctx.fillStyle = '#ffffff';
      trackH.ctx.fillRect(cx + dx - 4, 0, 8, 512);
      trackR.ctx.fillStyle = '#242424';
      trackR.ctx.fillRect(cx + dx - 4, 0, 8, 512);
    }
  }
  const trackTex = finalizeTexture(track.c, 1, 18, true);
  const trackNormal = finalizeTexture(heightToNormalCanvas(trackH.c, 3.0), 1, 18, false);
  const trackRough = finalizeTexture(trackR.c, 1, 18, false);

  // 3. GTA Asphalt Highway (grain + worn tire tracks + double yellow + reflective studs)
  const road = makeCanvas(256, 256);
  const roadH = makeCanvas(256, 256);
  road.ctx.fillStyle = '#1d222a';
  road.ctx.fillRect(0, 0, 256, 256);
  roadH.ctx.fillStyle = '#7c7c7c';
  roadH.ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3600; i++) {
    const s = 22 + Math.floor(Math.random() * 34);
    const rx = Math.random() * 256;
    const ry = Math.random() * 256;
    road.ctx.fillStyle = `rgb(${s},${s + 2},${s + 5})`;
    road.ctx.fillRect(rx, ry, 2.5, 2.5);
    const hv = 90 + Math.floor(Math.random() * 90);
    roadH.ctx.fillStyle = `rgb(${hv},${hv},${hv})`;
    roadH.ctx.fillRect(rx, ry, 2.5, 2.5);
  }
  // Dashed yellow centerline & crisp edge lines
  road.ctx.fillStyle = '#facc15';
  road.ctx.fillRect(120, 0, 5, 132);
  road.ctx.fillRect(131, 0, 5, 132);
  road.ctx.fillStyle = 'rgba(255,255,255,0.78)';
  road.ctx.fillRect(10, 0, 6, 256);
  road.ctx.fillRect(240, 0, 6, 256);
  const roadTex = finalizeTexture(road.c, 1, 16, true);
  const roadNormal = finalizeTexture(heightToNormalCanvas(roadH.c, 1.8), 1, 16, false);

  // 4. Glossy Iridescent Beetle Carapace (rich crimson-ruby + spots + normal wing seam)
  const shell = makeCanvas(512, 512);
  const shellH = makeCanvas(512, 512);
  const sg = shell.ctx.createRadialGradient(256, 200, 30, 256, 256, 290);
  sg.addColorStop(0, '#ff4d4d');
  sg.addColorStop(0.5, '#dc2626');
  sg.addColorStop(0.85, '#991b1b');
  sg.addColorStop(1, '#450a0a');
  shell.ctx.fillStyle = sg;
  shell.ctx.fillRect(0, 0, 512, 512);
  shellH.ctx.fillStyle = '#dcdcdc';
  shellH.ctx.fillRect(0, 0, 512, 512);

  // Center recessed elytra seam
  shell.ctx.fillStyle = '#0f172a';
  shell.ctx.fillRect(250, 0, 12, 512);
  shellH.ctx.fillStyle = '#202020';
  shellH.ctx.fillRect(246, 0, 20, 512);

  // Subtle chitin micro-dimples for realistic close-up shine
  for (let i = 0; i < 420; i++) {
    const dx = Math.random() * 512;
    const dy = Math.random() * 512;
    shellH.ctx.fillStyle = 'rgba(170,170,170,0.45)';
    shellH.ctx.beginPath();
    shellH.ctx.arc(dx, dy, 2, 0, Math.PI * 2);
    shellH.ctx.fill();
  }
  const spots = [
    [136, 132, 48], [376, 132, 48],
    [104, 292, 42], [408, 292, 42],
    [176, 404, 34], [336, 404, 34],
  ];
  for (const [x, y, r] of spots) {
    shell.ctx.beginPath();
    shell.ctx.arc(x, y, r, 0, Math.PI * 2);
    shell.ctx.fillStyle = '#090d16';
    shell.ctx.fill();
    shell.ctx.strokeStyle = 'rgba(255,180,180,0.18)';
    shell.ctx.lineWidth = 4;
    shell.ctx.stroke();
  }
  const shellTex = finalizeTexture(shell.c, 1, 1, true);
  const shellNormal = finalizeTexture(heightToNormalCanvas(shellH.c, 2.2), 1, 1, false);

  // 5. Brushed Aluminum Subway Train Side Panel (color + corrugated steel normal!)
  const trainSide = makeCanvas(512, 192);
  const trainH = makeCanvas(512, 192);
  trainSide.ctx.fillStyle = '#d3dae6';
  trainSide.ctx.fillRect(0, 0, 512, 192);
  trainH.ctx.fillStyle = '#909090';
  trainH.ctx.fillRect(0, 0, 512, 192);

  // Corrugated stainless steel horizontal ribs
  for (let y = 114; y < 176; y += 8) {
    trainSide.ctx.fillStyle = 'rgba(15,23,42,0.18)';
    trainSide.ctx.fillRect(0, y, 512, 3);
    trainH.ctx.fillStyle = '#555555';
    trainH.ctx.fillRect(0, y, 512, 3);
    trainH.ctx.fillStyle = '#dedede';
    trainH.ctx.fillRect(0, y + 3, 512, 3);
  }
  // Bold transit livery stripes
  trainSide.ctx.fillStyle = '#0284c7';
  trainSide.ctx.fillRect(0, 0, 512, 22);
  trainSide.ctx.fillStyle = '#f59e0b';
  trainSide.ctx.fillRect(0, 108, 512, 18);
  trainSide.ctx.fillStyle = '#ef4444';
  trainSide.ctx.fillRect(0, 126, 512, 7);
  trainSide.ctx.fillStyle = '#1e293b';
  trainSide.ctx.fillRect(0, 162, 512, 30);

  // Illuminated passenger windows with subtle interior poles & silhouettes
  for (let x = 18; x < 490; x += 80) {
    if (x === 178 || x === 338) {
      trainSide.ctx.fillStyle = '#475569';
      trainSide.ctx.fillRect(x, 32, 56, 146);
      trainSide.ctx.fillStyle = '#1e293b';
      trainSide.ctx.fillRect(x + 27, 32, 2, 146);
      trainSide.ctx.fillStyle = '#fde68a';
      trainSide.ctx.fillRect(x + 6, 44, 16, 42);
      trainSide.ctx.fillRect(x + 34, 44, 16, 42);
      trainH.ctx.fillStyle = '#505050';
      trainH.ctx.fillRect(x, 32, 56, 146);
    } else {
      trainSide.ctx.fillStyle = '#0f172a';
      trainSide.ctx.fillRect(x - 3, 34, 62, 62);
      const wg = trainSide.ctx.createLinearGradient(0, 38, 0, 92);
      wg.addColorStop(0, '#fff7cc');
      wg.addColorStop(0.55, '#fde047');
      wg.addColorStop(1, '#ea580c');
      trainSide.ctx.fillStyle = wg;
      trainSide.ctx.fillRect(x, 37, 56, 56);
      // Subtle glossy window diagonal reflection
      trainSide.ctx.fillStyle = 'rgba(255,255,255,0.28)';
      trainSide.ctx.beginPath();
      trainSide.ctx.moveTo(x + 8, 37);
      trainSide.ctx.lineTo(x + 28, 37);
      trainSide.ctx.lineTo(x + 12, 93);
      trainSide.ctx.lineTo(x, 93);
      trainSide.ctx.closePath();
      trainSide.ctx.fill();
      trainH.ctx.fillStyle = '#404040';
      trainH.ctx.fillRect(x, 37, 56, 56);
    }
  }
  const trainSideTex = finalizeTexture(trainSide.c, 1, 1, true);
  const trainSideNormal = finalizeTexture(heightToNormalCanvas(trainH.c, 2.5), 1, 1, false);

  // 6. Glass Skyscraper Facade (lit & unlit rooms + emissive map)
  const city = makeCanvas(128, 256);
  const cityEm = makeCanvas(128, 256);
  city.ctx.fillStyle = '#182235';
  city.ctx.fillRect(0, 0, 128, 256);
  cityEm.ctx.fillStyle = '#000000';
  cityEm.ctx.fillRect(0, 0, 128, 256);

  for (let y = 10; y < 246; y += 16) {
    for (let x = 6; x < 120; x += 14) {
      const lit = Math.random();
      if (lit < 0.44) {
        const warm = Math.random() < 0.72;
        const col = warm ? (Math.random() < 0.5 ? '#fde68a' : '#fdba74') : '#7dd3fc';
        city.ctx.fillStyle = col;
        city.ctx.fillRect(x, y, 9, 10);
        cityEm.ctx.fillStyle = col;
        cityEm.ctx.fillRect(x, y, 9, 10);
      } else {
        city.ctx.fillStyle = 'rgba(110,145,190,0.22)';
        city.ctx.fillRect(x, y, 9, 10);
      }
    }
  }
  const cityTex = finalizeTexture(city.c, 1, 1, true);
  const cityEmissive = finalizeTexture(cityEm.c, 1, 1, true);

  // 7. Soft radial glow sprite
  const glow = makeCanvas(128, 128);
  const gg = glow.ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  gg.addColorStop(0, 'rgba(255,255,255,1)');
  gg.addColorStop(0.24, 'rgba(255,255,255,0.75)');
  gg.addColorStop(0.58, 'rgba(255,255,255,0.2)');
  gg.addColorStop(1, 'rgba(255,255,255,0)');
  glow.ctx.fillStyle = gg;
  glow.ctx.fillRect(0, 0, 128, 128);
  const glowTex = finalizeTexture(glow.c, 1, 1, true);

  // 8. Soft Ground Contact Shadow (AO disc underneath entities!)
  const ao = makeCanvas(128, 128);
  const ag = ao.ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  ag.addColorStop(0, 'rgba(0,0,0,0.72)');
  ag.addColorStop(0.55, 'rgba(0,0,0,0.3)');
  ag.addColorStop(1, 'rgba(0,0,0,0)');
  ao.ctx.fillStyle = ag;
  ao.ctx.fillRect(0, 0, 128, 128);
  const aoTex = finalizeTexture(ao.c, 1, 1, true);

  return {
    woodTex,
    woodNormal,
    trackTex,
    trackNormal,
    trackRough,
    roadTex,
    roadNormal,
    shellTex,
    shellNormal,
    trainSideTex,
    trainSideNormal,
    cityTex,
    cityEmissive,
    glowTex,
    aoTex,
  };
}

// Compile a real procedural Sky-to-Horizon-to-Ground IBL environment cubemap via PMREM
// so metallic beetle carapace, steel rails, train windows, jet ski & coins reflect the actual sky!
export function createSkyEnvironment(renderer, topHex, midHex, horizonHex, groundHex) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envCanvas = makeCanvas(256, 128);
  const g = envCanvas.ctx.createLinearGradient(0, 0, 0, 128);
  const cTop = new THREE.Color(topHex).getStyle();
  const cMid = new THREE.Color(midHex).getStyle();
  const cHor = new THREE.Color(horizonHex).getStyle();
  const cGnd = new THREE.Color(groundHex).getStyle();
  g.addColorStop(0.0, cTop);
  g.addColorStop(0.32, cMid);
  g.addColorStop(0.52, cHor);
  g.addColorStop(0.58, cGnd);
  g.addColorStop(1.0, '#0a0f1a');
  envCanvas.ctx.fillStyle = g;
  envCanvas.ctx.fillRect(0, 0, 256, 128);

  // Add bright sunlit highlight spot in the upper sky for gorgeous car/beetle speculars!
  const sunG = envCanvas.ctx.createRadialGradient(178, 38, 2, 178, 38, 34);
  sunG.addColorStop(0, 'rgba(255,252,235,1)');
  sunG.addColorStop(0.35, 'rgba(255,230,170,0.65)');
  sunG.addColorStop(1, 'rgba(255,230,170,0)');
  envCanvas.ctx.fillStyle = sunG;
  envCanvas.ctx.fillRect(130, 0, 96, 84);

  const equirect = new THREE.CanvasTexture(envCanvas.c);
  equirect.mapping = THREE.EquirectangularReflectionMapping;
  equirect.colorSpace = THREE.SRGBColorSpace;
  const rt = pmrem.fromEquirectangular(equirect);
  equirect.dispose();
  pmrem.dispose();
  return rt.texture;
}

// Generate custom carapace shell textures for each Core Crew bug!
export function createBugShellTexture(charDef) {
  const { c, ctx } = makeCanvas(512, 512);
  ctx.fillStyle = charDef.color;
  ctx.fillRect(0, 0, 512, 512);

  // Wing split seam
  ctx.fillStyle = '#090d16';
  ctx.fillRect(250, 0, 12, 512);

  if (charDef.pattern === 'spots') {
    const spots = [[136, 132, 48], [376, 132, 48], [104, 292, 42], [408, 292, 42], [176, 404, 34], [336, 404, 34]];
    for (const [x, y, r] of spots) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = '#090d16';
      ctx.fill();
    }
  } else if (charDef.pattern === 'stripes') {
    ctx.fillStyle = '#111827';
    for (let y = 40; y < 500; y += 92) {
      ctx.fillRect(0, y, 512, 44);
    }
  } else if (charDef.pattern === 'chevron') {
    ctx.strokeStyle = charDef.accent;
    ctx.lineWidth = 24;
    for (let y = 60; y < 480; y += 110) {
      ctx.beginPath();
      ctx.moveTo(40, y + 60);
      ctx.lineTo(256, y);
      ctx.lineTo(472, y + 60);
      ctx.stroke();
    }
  } else if (charDef.pattern === 'neon') {
    ctx.strokeStyle = charDef.accent;
    ctx.lineWidth = 14;
    ctx.shadowColor = charDef.accent;
    ctx.shadowBlur = 18;
    ctx.strokeRect(48, 48, 180, 416);
    ctx.strokeRect(284, 48, 180, 416);
    ctx.beginPath();
    ctx.arc(138, 256, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(374, 256, 52, 0, Math.PI * 2);
    ctx.stroke();
  } else if (charDef.pattern === 'ant') {
    // Segmented glossy thorax bands for Fire Ant
    ctx.fillStyle = '#7f1d1d';
    ctx.fillRect(0, 150, 512, 46);
    ctx.fillRect(0, 310, 512, 54);
    ctx.fillStyle = 'rgba(255,190,140,0.22)';
    ctx.fillRect(0, 80, 512, 24);
  } else if (charDef.pattern === 'fly') {
    // Iridescent metallic teal-green thorax stripes
    ctx.fillStyle = charDef.accent;
    ctx.globalAlpha = 0.48;
    for (let x = 50; x < 480; x += 92) {
      ctx.fillRect(x, 0, 32, 512);
    }
    ctx.globalAlpha = 1;
  } else if (charDef.pattern === 'mosquito') {
    // Slender silver-striped mosquito abdomen
    ctx.fillStyle = '#e2e8f0';
    for (let y = 40; y < 500; y += 72) {
      ctx.fillRect(0, y, 512, 20);
    }
  } else if (charDef.pattern === 'cockroach') {
    // Translucent layered bronze-amber armored wing panels
    const rg = ctx.createLinearGradient(0, 0, 0, 512);
    rg.addColorStop(0, '#92400e');
    rg.addColorStop(0.55, '#b45309');
    rg.addColorStop(1, '#451a03');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = 'rgba(253,230,138,0.28)';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(256, 0);
    ctx.lineTo(256, 512);
    ctx.stroke();
  } else if (charDef.pattern === 'cricket' || charDef.pattern === 'grasshopper') {
    // Crisp ribbed jumping armor plates
    ctx.strokeStyle = charDef.accent;
    ctx.lineWidth = 10;
    ctx.globalAlpha = 0.55;
    for (let y = 70; y < 480; y += 84) {
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.quadraticCurveTo(256, y - 36, 492, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (charDef.pattern === 'butterfly') {
    // Rich monarch abdomen bands
    ctx.fillStyle = '#111827';
    for (let y = 30; y < 500; y += 64) {
      ctx.fillRect(0, y, 512, 26);
    }
  }

  return finalizeTexture(c, 1, 1, true);
}

// Vivid stained-glass Monarch Butterfly wing texture!
export function createButterflyWingTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  ctx.clearRect(0, 0, 256, 256);
  // Black border outer wing silhouette
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.ellipse(128, 128, 118, 96, -0.18, 0, Math.PI * 2);
  ctx.fill();

  // Warm orange monarch panels
  const g = ctx.createRadialGradient(90, 120, 12, 128, 128, 108);
  g.addColorStop(0, '#fde047');
  g.addColorStop(0.35, '#fb923c');
  g.addColorStop(0.88, '#ea580c');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(120, 128, 94, 72, -0.18, 0, Math.PI * 2);
  ctx.fill();

  // Bold dark wing veins
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 8;
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(22, 132);
    ctx.lineTo(226, 128 + i * 28);
    ctx.stroke();
  }
  // Iconic white dots along outer black margin
  ctx.fillStyle = '#ffffff';
  for (let a = -0.9; a <= 0.9; a += 0.36) {
    ctx.beginPath();
    ctx.arc(128 + Math.cos(a) * 106, 128 + Math.sin(a) * 82, 6.5, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(c, 1, 1, true);
}

// Golden-violet glowing Mystery Box crate texture
export function createMysteryBoxTexture() {
  const { c, ctx } = makeCanvas(256, 256);
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, '#7c3aed');
  g.addColorStop(1, '#4c1d95');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, 234, 234);

  ctx.fillStyle = '#fde047';
  ctx.font = '900 156px Outfit, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 128, 136);
  return finalizeTexture(c, 1, 1, true);
}

// Crisp glowing Daily Word Hunt letter tile texture
export function createLetterTexture(char) {
  const { c, ctx } = makeCanvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 12, 64, 64, 64);
  g.addColorStop(0, '#0ea5e9');
  g.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 118, 118);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 84px Outfit, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(char.toUpperCase(), 64, 70);
  return finalizeTexture(c, 1, 1, true);
}
