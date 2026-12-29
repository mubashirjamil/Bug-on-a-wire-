import * as THREE from 'three';
import {
  createBugShellTexture,
  createButterflyWingTexture,
  createMysteryBoxTexture,
  createLetterTexture,
} from './Textures.js';

// Photorealistic procedural 3D PBR models with MeshPhysicalMaterial clearcoat,
// iridescence, normal maps, contact shadows, multi-segment crow wings,
// sculpted hydro jet ski, and corrugated brushed-steel subway trains.

export function createBugModel(textures) {
  const root = new THREE.Group();
  const bodyTilt = new THREE.Group();
  root.add(bodyTilt);

  // Soft ground contact shadow disc right under the beetle
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.1, 2.5),
    new THREE.MeshBasicMaterial({ map: textures.aoTex, transparent: true, opacity: 0.72, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.04;
  root.add(shadow);

  // Iridescent clearcoat beetle elytra carapace (reflects real sky IBL!)
  const shellMat = new THREE.MeshPhysicalMaterial({
    map: textures.shellTex,
    normalMap: textures.shellNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.16,
    metalness: 0.38,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    iridescence: 0.72,
    iridescenceIOR: 1.45,
  });
  const shell = new THREE.Mesh(new THREE.SphereGeometry(0.68, 28, 20), shellMat);
  shell.scale.set(0.94, 0.72, 1.26);
  shell.position.set(0, 0.56, 0.08);
  shell.castShadow = true;
  bodyTilt.add(shell);

  // Glossy obsidian chitin armor plates
  const darkMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f172a,
    roughness: 0.24,
    metalness: 0.6,
    clearcoat: 0.85,
    clearcoatRoughness: 0.15,
  });
  const belly = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 1.28), darkMat);
  belly.position.set(0, 0.34, 0.06);
  belly.castShadow = true;
  bodyTilt.add(belly);

  // Segmented pronotum / golden collar
  const goldMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    roughness: 0.18,
    metalness: 0.92,
    clearcoat: 0.6,
  });
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.09, 12, 24), goldMat);
  collar.position.set(0, 0.48, -0.58);
  collar.rotation.x = Math.PI * 0.12;
  bodyTilt.add(collar);

  // Head dome facing forward (-Z) + tiny fierce mandibles
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.39, 20, 16), darkMat);
  head.position.set(0, 0.5, -0.78);
  head.castShadow = true;
  bodyTilt.add(head);

  for (const s of [-1, 1]) {
    const mandible = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 6), goldMat);
    mandible.rotation.x = -Math.PI * 0.55;
    mandible.rotation.z = s * -0.4;
    mandible.position.set(s * 0.17, 0.38, -1.16);
    bodyTilt.add(mandible);
  }

  // Glossy compound eyes (plus oversized ruby domes toggled for House Fly!)
  const eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const pupilMat = new THREE.MeshBasicMaterial({ color: 0x090d16 });
  const eyeMeshes = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.115, 12, 12), eyeWhiteMat.clone());
    eye.position.set(s * 0.24, 0.59, -1.04);
    bodyTilt.add(eye);
    eyeMeshes.push(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), pupilMat);
    pupil.position.set(s * 0.26, 0.6, -1.13);
    bodyTilt.add(pupil);
  }

  // Mosquito long slender needle proboscis
  const proboscis = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.032, 0.92, 6), darkMat);
  proboscis.rotation.x = Math.PI * 0.52;
  proboscis.position.set(0, 0.42, -1.48);
  proboscis.visible = false;
  bodyTilt.add(proboscis);

  // Oversized Cricket & Grasshopper catapult hind legs
  const hopperLegs = [];
  const hopperMat = new THREE.MeshPhysicalMaterial({ color: 0x16a34a, roughness: 0.28, metalness: 0.25 });
  for (const s of [-1, 1]) {
    const hp = new THREE.Group();
    hp.position.set(s * 0.52, 0.52, 0.28);
    const femur = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.92, 0.24), hopperMat);
    femur.position.set(s * 0.14, 0.36, 0.24);
    femur.rotation.x = -0.58;
    femur.rotation.z = s * -0.18;
    hp.add(femur);
    const tibia = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.98, 0.11), hopperMat);
    tibia.position.set(s * 0.22, 0.16, 0.72);
    tibia.rotation.x = 0.42;
    hp.add(tibia);
    hp.visible = false;
    bodyTilt.add(hp);
    hopperLegs.push({ pivot: hp, side: s });
  }

  // Vivid stained-glass Monarch Butterfly flapping wings
  const bfTex = createButterflyWingTexture();
  const bfMat = new THREE.MeshBasicMaterial({
    map: bfTex,
    transparent: true,
    alphaTest: 0.08,
    side: THREE.DoubleSide,
  });
  const butterflyWings = [];
  for (const s of [-1, 1]) {
    const bp = new THREE.Group();
    bp.position.set(s * 0.24, 0.88, -0.02);
    const fore = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 1.32), bfMat);
    fore.position.set(s * 0.82, 0.12, -0.12);
    fore.rotation.set(-Math.PI * 0.42, s * 0.15, 0);
    bp.add(fore);
    const hind = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.98), bfMat);
    hind.position.set(s * 0.58, 0.06, 0.62);
    hind.rotation.set(-Math.PI * 0.42, s * -0.15, 0);
    bp.add(hind);
    bp.visible = false;
    bodyTilt.add(bp);
    butterflyWings.push({ pivot: bp, side: s });
  }

  // Trailing articulated antennae reacting to speed & wind
  const antennae = [];
  for (const s of [-1, 1]) {
    const antPivot = new THREE.Group();
    antPivot.position.set(s * 0.16, 0.72, -0.88);
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.78, 8), darkMat);
    stalk.position.set(s * 0.12, 0.26, 0.22);
    stalk.rotation.set(0.68, 0, -s * 0.25);
    antPivot.add(stalk);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 10), goldMat);
    tip.position.set(s * 0.23, 0.55, 0.46);
    antPivot.add(tip);
    bodyTilt.add(antPivot);
    antennae.push(antPivot);
  }

  // Bioluminescent amber rear firefly-tail beacon (bloom-friendly from GTA chase cam!)
  const tailGlow = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfde047 }),
  );
  tailGlow.position.set(0, 0.45, 0.89);
  bodyTilt.add(tailGlow);
  const tailSprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: textures.glowTex, color: 0xf59e0b, transparent: true, opacity: 0.72 }),
  );
  tailSprite.scale.set(1.25, 1.25, 1);
  tailSprite.position.set(0, 0.45, 0.96);
  bodyTilt.add(tailSprite);

  // 6 Articulated Legs with hip joint spheres & angled tarsus claws
  const legs = [];
  const legZs = [-0.36, 0.06, 0.48];
  for (let i = 0; i < 3; i++) {
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(s * 0.42, 0.36, legZs[i]);
      const joint = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), goldMat);
      pivot.add(joint);
      const femur = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.38, 7), darkMat);
      femur.rotation.z = s * Math.PI * 0.46;
      femur.position.set(s * 0.19, 0.03, 0);
      pivot.add(femur);
      const tibia = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.04, 0.4, 7), darkMat);
      tibia.position.set(s * 0.36, -0.16, 0);
      tibia.rotation.z = s * 0.24;
      pivot.add(tibia);
      bodyTilt.add(pivot);
      legs.push({ pivot, side: s, phase: (i % 2 === 0 ? 0 : Math.PI) + (s > 0 ? Math.PI : 0) });
    }
  }

  // Translucent iridescent veined beetle wings (fluttering while airborne!)
  const wingMat = new THREE.MeshPhysicalMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.45,
    transparent: true,
    opacity: 0.68,
    roughness: 0.1,
    iridescence: 1.0,
    side: THREE.DoubleSide,
  });
  const wings = [];
  for (const s of [-1, 1]) {
    const wp = new THREE.Group();
    wp.position.set(s * 0.22, 0.86, 0.05);
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(1.22, 0.52), wingMat);
    wm.position.set(s * 0.58, 0.06, 0.26);
    wm.rotation.set(-Math.PI * 0.35, s * 0.26, 0);
    wp.add(wm);
    wp.visible = false;
    bodyTilt.add(wp);
    wings.push({ pivot: wp, side: s });
  }

  // Rocket Jetpack with twin brushed-titanium thrusters & plasma bloom cores
  const jetpack = new THREE.Group();
  const jpMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.16 });
  const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8, roughness: 0.35 });
  const flames = [];
  for (const s of [-1, 1]) {
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.8, 14), jpMat);
    tank.position.set(s * 0.32, 0.88, 0.34);
    tank.rotation.x = Math.PI * 0.16;
    jetpack.add(tank);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.12, 14), goldMat);
    band.position.set(s * 0.32, 0.9, 0.34);
    band.rotation.x = Math.PI * 0.16;
    jetpack.add(band);
    const nozzle = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.26, 12), nozzleMat);
    nozzle.position.set(s * 0.32, 0.49, 0.49);
    jetpack.add(nozzle);
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.18, 1.35, 12),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.92 }),
    );
    flame.rotation.x = Math.PI;
    flame.position.set(s * 0.32, -0.18, 0.64);
    jetpack.add(flame);
    flames.push(flame);
  }
  jetpack.visible = false;
  bodyTilt.add(jetpack);

  // Acorn Shield forcefield dome
  const shield = new THREE.Mesh(
    new THREE.SphereGeometry(1.42, 26, 20),
    new THREE.MeshPhysicalMaterial({
      color: 0xfbbf24,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.35,
      transparent: true,
      opacity: 0.24,
      roughness: 0.05,
      clearcoat: 1,
      side: THREE.DoubleSide,
    }),
  );
  shield.position.set(0, 0.62, 0);
  const shieldWire = new THREE.Mesh(
    new THREE.SphereGeometry(1.44, 16, 12),
    new THREE.MeshBasicMaterial({ color: 0xfef08a, wireframe: true, transparent: true, opacity: 0.38 }),
  );
  shield.add(shieldWire);
  shield.visible = false;
  root.add(shield);

  // Magnet energy torus
  const magnetRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.68, 0.065, 10, 32),
    new THREE.MeshBasicMaterial({ color: 0x34d399, transparent: true, opacity: 0.85 }),
  );
  magnetRing.rotation.x = Math.PI / 2;
  magnetRing.position.y = 0.55;
  magnetRing.visible = false;
  root.add(magnetRing);

  // Prominent Rhino Horn (visible on Rhino Beetle crew member!)
  const rhinoHorn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.72, 8), goldMat);
  rhinoHorn.position.set(0, 0.72, -1.16);
  rhinoHorn.rotation.x = -0.62;
  rhinoHorn.visible = false;
  bodyTilt.add(rhinoHorn);

  // Expressive Pogo Stick strapped underneath during Pogo Boost!
  const pogoStick = new THREE.Group();
  const pogoShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.8, 10), goldMat);
  pogoShaft.position.set(0, -0.65, 0);
  pogoStick.add(pogoShaft);
  const pogoSpring = new THREE.Mesh(
    new THREE.TorusGeometry(0.16, 0.045, 8, 16),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  );
  pogoSpring.rotation.x = Math.PI / 2;
  pogoSpring.position.set(0, -1.15, 0);
  pogoStick.add(pogoSpring);
  const pogoPad = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 10), darkMat);
  pogoPad.position.set(0, -1.52, 0);
  pogoStick.add(pogoPad);
  pogoStick.visible = false;
  bodyTilt.add(pogoStick);

  // Protective Crash Hoverboard aura visual!
  const crashBoard = new THREE.Mesh(
    new THREE.BoxGeometry(1.48, 0.14, 2.75),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9 }),
  );
  crashBoard.position.set(0, -0.02, 0.05);
  crashBoard.visible = false;
  root.add(crashBoard);

  return {
    root,
    bodyTilt,
    shellMat,
    collarMat: goldMat,
    tailGlow,
    tailSprite,
    rhinoHorn,
    proboscis,
    hopperLegs,
    hopperMat,
    butterflyWings,
    eyeMeshes,
    pogoStick,
    crashBoard,
    shadow,
    legs,
    antennae,
    wings,
    jetpack,
    flames,
    shield,
    magnetRing,
    activeTraits: {},
  };
}

// Live-swap the 3D insect hero appearance when the player selects any Core Crew bug!
export function applyCharacterToBug(bugObj, charDef) {
  const newTex = createBugShellTexture(charDef);
  if (bugObj.shellMat._customMap && bugObj.shellMat.map) {
    bugObj.shellMat.map.dispose();
  }
  bugObj.shellMat.map = newTex;
  bugObj.shellMat._customMap = true;
  bugObj.shellMat.iridescence = charDef.iridescence ?? 0.72;
  bugObj.shellMat.needsUpdate = true;

  const traits = charDef.traits || {};
  bugObj.activeTraits = traits;

  bugObj.collarMat.color.set(charDef.accent);
  bugObj.tailGlow.material.color.setHex(charDef.tailGlow);
  bugObj.tailSprite.material.color.setHex(charDef.tailGlow);
  bugObj.rhinoHorn.visible = Boolean(traits.horn);
  bugObj.proboscis.visible = Boolean(traits.proboscis);

  // Oversized springy hind legs for Crickets & Grasshoppers
  bugObj.hopperMat.color.set(charDef.color);
  for (const hl of bugObj.hopperLegs) hl.pivot.visible = Boolean(traits.hopperLegs);

  // Monarch butterfly stained-glass wings
  for (const bw of bugObj.butterflyWings) bw.pivot.visible = Boolean(traits.butterflyWings);

  // Big ruby compound eyes for House Fly
  const eyeScale = traits.bigFlyEyes ? 1.85 : 1.0;
  for (const eye of bugObj.eyeMeshes) {
    eye.scale.setScalar(eyeScale);
    eye.material.color.set(charDef.eyeColor || '#fef9c3');
  }

  // Sweeping extra-long antennae for Ant, Cockroach, Cricket & Mosquito
  const antScale = traits.longAntennae ? 1.85 : 1.0;
  for (const ant of bugObj.antennae) {
    ant.scale.set(1, antScale, antScale);
  }
}

export function createJetSkiModel(textures) {
  const g = new THREE.Group();

  // Clearcoat fiberglass racing hull reflecting the real sky!
  const hullMat = new THREE.MeshPhysicalMaterial({
    color: 0x06b6d4,
    roughness: 0.12,
    metalness: 0.42,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const trimMat = new THREE.MeshPhysicalMaterial({
    color: 0xfacc15,
    roughness: 0.18,
    metalness: 0.38,
    clearcoat: 0.9,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.36,
    metalness: 0.42,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    roughness: 0.05,
    metalness: 0.85,
    clearcoat: 1,
    transparent: true,
    opacity: 0.78,
  });

  // Main sleek hydro hull + side sponsons
  const hull = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.44, 3.2), hullMat);
  hull.position.set(0, 0.24, 0.1);
  hull.castShadow = true;
  g.add(hull);
  for (const s of [-1, 1]) {
    const sponson = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.26, 2.7), darkMat);
    sponson.position.set(s * 0.78, 0.16, 0.22);
    g.add(sponson);
  }

  // Sculpted hydrodynamic sharp bow
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.0, 1.6, 4), hullMat);
  bow.rotation.set(-Math.PI / 2, Math.PI / 4, 0);
  bow.scale.set(1.06, 0.42, 1.0);
  bow.position.set(0, 0.28, -2.14);
  bow.castShadow = true;
  g.add(bow);

  // Yellow racing fairing + tinted curved windscreen
  const deck = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.3, 2.35), trimMat);
  deck.position.set(0, 0.56, 0.12);
  deck.castShadow = true;
  g.add(deck);

  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.38, 0.1), glassMat);
  screen.position.set(0, 0.96, -0.82);
  screen.rotation.x = -0.68;
  g.add(screen);

  // Padded racing seat + twin rear handles
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.24, 1.32), darkMat);
  seat.position.set(0, 0.75, 0.42);
  g.add(seat);

  // Handlebar console + grips
  const stem = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.58, 0.42), darkMat);
  stem.position.set(0, 0.88, -0.58);
  stem.rotation.x = 0.25;
  g.add(stem);

  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.12, 10), darkMat);
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, 1.16, -0.56);
  g.add(bar);

  // Twin side mirrors
  for (const s of [-1, 1]) {
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.08), trimMat);
    mirror.position.set(s * 0.52, 1.0, -0.78);
    g.add(mirror);
  }

  // Rear turbo jet nozzle + spray glow
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.42, 12), darkMat);
  nozzle.rotation.x = Math.PI / 2;
  nozzle.position.set(0, 0.18, 1.78);
  g.add(nozzle);

  const thrusterGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: textures.glowTex, color: 0xe0f2fe, transparent: true, opacity: 0.9 }),
  );
  thrusterGlow.scale.set(2.3, 1.1, 1);
  thrusterGlow.position.set(0, 0.22, 2.05);
  g.add(thrusterGlow);

  // Wide foamy V-wake ribbons slicing through the GLSL water
  const wakeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });
  const wakeLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 6.8), wakeMat);
  wakeLeft.rotation.set(-Math.PI / 2, 0, 0.36);
  wakeLeft.position.set(-1.35, 0.08, 4.4);
  g.add(wakeLeft);

  const wakeRight = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 6.8), wakeMat);
  wakeRight.rotation.set(-Math.PI / 2, 0, -0.36);
  wakeRight.position.set(1.35, 0.08, 4.4);
  g.add(wakeRight);

  return { root: g, wakeLeft, wakeRight, thrusterGlow };
}

export function createSubwayTrainModel(textures, hasRamp = false, colorVariant = 0) {
  const g = new THREE.Group();
  const length = 16.0;
  const width = 2.72;
  const height = 3.32;

  const roofColors = [0x94a3b8, 0xf97316, 0x0ea5e9, 0xe11d48];
  const roofMat = new THREE.MeshPhysicalMaterial({
    color: roofColors[colorVariant % roofColors.length],
    roughness: 0.26,
    metalness: 0.72,
    clearcoat: 0.55,
  });
  const sideMat = new THREE.MeshStandardMaterial({
    map: textures.trainSideTex,
    normalMap: textures.trainSideNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.24,
    metalness: 0.58,
  });
  const frontMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.72,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.42,
    metalness: 0.48,
  });

  // Main corrugated aluminum carriage body
  const materials = [sideMat, sideMat, roofMat, darkMat, frontMat, frontMat];
  const car = new THREE.Mesh(new THREE.BoxGeometry(width, height, length), materials);
  car.position.set(0, height / 2 + 0.34, 0);
  car.castShadow = true;
  car.receiveShadow = true;
  g.add(car);

  // Curved metallic roof cap + rooftop HVAC AC units (extra silhouette depth when surfing!)
  const roofCap = new THREE.Mesh(new THREE.BoxGeometry(width - 0.16, 0.28, length - 0.16), roofMat);
  roofCap.position.set(0, height + 0.44, 0);
  roofCap.receiveShadow = true;
  g.add(roofCap);
  for (const rz of [-4.2, 3.8]) {
    const ac = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.24, 2.2), frontMat);
    ac.position.set(0, height + 0.64, rz);
    g.add(ac);
  }

  // Front windshield + destination LED bar + blooming twin headlights
  const windshield = new THREE.Mesh(
    new THREE.BoxGeometry(width - 0.36, 1.08, 0.16),
    new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.9, clearcoat: 1 }),
  );
  windshield.position.set(0, 2.42, length / 2 + 0.04);
  g.add(windshield);

  const ledBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.24, 0.1),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
  );
  ledBar.position.set(0, 3.22, length / 2 + 0.06);
  g.add(ledBar);

  for (const s of [-1, 1]) {
    const bulb = new THREE.Mesh(
      new THREE.CircleGeometry(0.26, 16),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    bulb.position.set(s * 0.84, 1.15, length / 2 + 0.07);
    g.add(bulb);

    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: textures.glowTex, color: 0xfff3bf, transparent: true, opacity: 0.9 }),
    );
    halo.scale.set(3.2, 3.2, 1);
    halo.position.set(s * 0.84, 1.15, length / 2 + 0.26);
    g.add(halo);
  }

  // Heavy steel undercarriage & wheels
  const base = new THREE.Mesh(new THREE.BoxGeometry(width - 0.3, 0.4, length - 0.5), darkMat);
  base.position.set(0, 0.2, 0);
  g.add(base);

  // Soft grounded shadow under train
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 1.6, length + 2.5),
    new THREE.MeshBasicMaterial({ map: textures.aoTex, transparent: true, opacity: 0.65, depthWrite: false }),
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.03;
  g.add(sh);

  // Optional surfable yellow-striped boarding ramp on the front
  if (hasRamp) {
    const rampMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.32,
      metalness: 0.35,
    });
    const ramp = new THREE.Mesh(new THREE.BoxGeometry(width - 0.1, 0.26, 5.5), rampMat);
    ramp.position.set(0, 1.9, length / 2 + 2.15);
    ramp.rotation.x = 0.68;
    ramp.receiveShadow = true;
    ramp.castShadow = true;
    g.add(ramp);
  }

  return {
    root: g,
    halfLen: length / 2,
    roofY: height + 0.58,
    hasRamp,
  };
}

export function createCrowModel(isRaven = false) {
  const g = new THREE.Group();
  const s = isRaven ? 1.26 : 1.02;

  // Glossy iridescent raven plumage reflecting sky & sun!
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: isRaven ? 0x162238 : 0x15151c,
    roughness: 0.32,
    metalness: 0.58,
    iridescence: 0.9,
    iridescenceIOR: 1.55,
    clearcoat: 0.45,
  });
  const beakMat = new THREE.MeshStandardMaterial({
    color: isRaven ? 0x64748b : 0xf59e0b,
    roughness: 0.32,
    metalness: 0.25,
  });
  const talonMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
  const eyeMat = new THREE.MeshBasicMaterial({
    color: isRaven ? 0xfb7185 : 0xfde047,
  });

  // Legs & talons gripping wire/crossarm
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035 * s, 0.045 * s, 0.32 * s, 6), talonMat);
    leg.position.set(side * 0.16 * s, 0.14 * s, 0.05 * s);
    g.add(leg);
  }

  // Sculpted torso facing player (+Z)
  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.46 * s, 16, 12), bodyMat);
  torso.scale.set(0.86, 0.8, 1.52);
  torso.position.set(0, 0.46 * s, 0);
  torso.castShadow = true;
  g.add(torso);

  // Layered fanned tail feathers
  for (let t = -1; t <= 1; t++) {
    const tf = new THREE.Mesh(new THREE.BoxGeometry(0.24 * s, 0.06 * s, 0.82 * s), bodyMat);
    tf.position.set(t * 0.18 * s, 0.38 * s, -0.82 * s);
    tf.rotation.set(0.18, t * 0.18, 0);
    g.add(tf);
  }

  // Head pivot tracking player
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.72 * s, 0.46 * s);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.29 * s, 14, 12), bodyMat);
  head.castShadow = true;
  headPivot.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.11 * s, 0.48 * s, 7), beakMat);
  beak.rotation.x = Math.PI / 2 + 0.12;
  beak.position.set(0, -0.02 * s, 0.4 * s);
  headPivot.add(beak);

  const eyes = [];
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.072 * s, 8, 8), eyeMat);
    eye.position.set(side * 0.17 * s, 0.06 * s, 0.2 * s);
    headPivot.add(eye);
    eyes.push(eye);
  }
  g.add(headPivot);

  // Multi-panel articulated wings (inner covert + outer fanned primary feathers!)
  const wings = [];
  for (const side of [-1, 1]) {
    const wp = new THREE.Group();
    wp.position.set(side * 0.32 * s, 0.58 * s, 0.04 * s);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.82 * s, 0.08 * s, 0.6 * s), bodyMat);
    inner.position.set(side * 0.4 * s, 0, -0.04 * s);
    inner.castShadow = true;
    wp.add(inner);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(0.66 * s, 0.06 * s, 0.44 * s), bodyMat);
    tip.position.set(side * 1.06 * s, 0.04 * s, -0.14 * s);
    tip.rotation.y = side * -0.22;
    tip.castShadow = true;
    wp.add(tip);
    g.add(wp);
    wings.push({ pivot: wp, side });
  }

  return { root: g, headPivot, wings, eyes };
}

export function createFeatherMesh(isRaven = false) {
  const mat = new THREE.MeshBasicMaterial({
    color: isRaven ? 0x1e3a5f : 0x18181f,
    side: THREE.DoubleSide,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.1), mat);
  return m;
}

export function createBarrierModel(kind = 'low') {
  const g = new THREE.Group();
  const stripeMat = new THREE.MeshStandardMaterial({
    color: kind === 'high' ? 0xf97316 : 0xef4444,
    emissive: kind === 'high' ? 0x9a3412 : 0x7f1d1d,
    emissiveIntensity: 0.25,
    roughness: 0.32,
    metalness: 0.28,
  });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.78, roughness: 0.32 });

  if (kind === 'high') {
    for (const s of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.58, 0.2), poleMat);
      post.position.set(s * 1.18, 1.29, 0);
      post.castShadow = true;
      g.add(post);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.74, 0.26), stripeMat);
    bar.position.set(0, 1.98, 0);
    bar.castShadow = true;
    g.add(bar);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.2, 0.3), whiteMat);
    trim.position.set(0, 1.98, 0);
    g.add(trim);
  } else {
    for (const s of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.08, 0.18), poleMat);
      leg.position.set(s * 1.12, 0.54, 0);
      leg.castShadow = true;
      g.add(leg);
    }
    const board = new THREE.Mesh(new THREE.BoxGeometry(2.62, 0.64, 0.24), stripeMat);
    board.position.set(0, 0.86, 0);
    board.castShadow = true;
    g.add(board);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.18, 0.28), whiteMat);
    trim.position.set(0, 0.86, 0);
    g.add(trim);
  }
  return g;
}

export function createRiverRampModel() {
  const g = new THREE.Group();
  const rampMat = new THREE.MeshPhysicalMaterial({
    color: 0xf59e0b,
    emissive: 0xb45309,
    emissiveIntensity: 0.32,
    roughness: 0.26,
    clearcoat: 0.6,
  });
  const deck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 5.0), rampMat);
  deck.position.set(0, 0.78, 0);
  deck.rotation.x = 0.36;
  deck.castShadow = true;
  deck.receiveShadow = true;
  g.add(deck);

  const floatMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.38 });
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 4.6, 12), floatMat);
    f.rotation.x = Math.PI / 2;
    f.position.set(s * 1.28, 0.14, 0.15);
    g.add(f);
  }
  return g;
}

export function createBuoyModel() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.78, 0.92, 0.48, 16),
    new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.32 }),
  );
  base.position.y = 0.2;
  base.castShadow = true;
  g.add(base);
  const tower = new THREE.Mesh(
    new THREE.ConeGeometry(0.56, 1.62, 12),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }),
  );
  tower.position.y = 1.08;
  tower.castShadow = true;
  g.add(tower);
  const beacon = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfde047 }),
  );
  beacon.position.y = 1.96;
  g.add(beacon);
  return g;
}

export function createCoinMesh() {
  const mat = new THREE.MeshPhysicalMaterial({
    color: 0xfbbf24,
    emissive: 0xd97706,
    emissiveIntensity: 0.65,
    metalness: 0.95,
    roughness: 0.14,
    clearcoat: 0.8,
  });
  const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.15, 20), mat);
  coin.rotation.x = Math.PI / 2;
  return coin;
}

export function createPowerUpMesh(type, textures) {
  const colors = {
    jetpack: 0x38bdf8,
    magnet: 0x34d399,
    sneakers: 0xa855f7,
    double: 0xf472b6,
    pogo: 0xfbbf24,
    shield: 0xfde047,
  };
  const col = colors[type] || 0xfbbf24;
  const g = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.64, 0),
    new THREE.MeshStandardMaterial({
      color: col,
      emissive: col,
      emissiveIntensity: 0.85,
      metalness: 0.72,
      roughness: 0.16,
    }),
  );
  g.add(core);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.9, 0.07, 10, 28),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 }),
  );
  g.add(ring);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: textures.glowTex, color: col, transparent: true, opacity: 0.82 }),
  );
  glow.scale.set(3.2, 3.2, 1);
  g.add(glow);
  return g;
}

export function createModePortalMesh(targetMode, textures) {
  const colors = {
    wire: 0xfbbf24,
    jetski: 0x06b6d4,
    subway: 0xf43f5e,
    highway: 0xa855f7,
    sky: 0x38bdf8,
    lava: 0xf97316,
    ice: 0x67e8f9,
  };
  const col = colors[targetMode] || 0x38bdf8;
  const g = new THREE.Group();
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(5.6, 0.36, 14, 42, Math.PI),
    new THREE.MeshBasicMaterial({ color: col }),
  );
  arch.position.y = 0.2;
  g.add(arch);

  const glow = new THREE.Mesh(
    new THREE.TorusGeometry(5.6, 0.76, 8, 36, Math.PI),
    new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.32 }),
  );
  glow.position.y = 0.2;
  g.add(glow);

  const beacon = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: textures.glowTex, color: col, transparent: true, opacity: 0.95 }),
  );
  beacon.scale.set(6, 6, 1);
  beacon.position.y = 5.8;
  g.add(beacon);

  return g;
}

// ==================== NEW MODE VEHICLES & OBSTACLES ====================

export function createSupercarModel(textures) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xe11d48,
    roughness: 0.14,
    metalness: 0.65,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.32,
    metalness: 0.6,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x090d16,
    roughness: 0.05,
    metalness: 0.9,
    clearcoat: 1,
  });

  // Low-slung wedge chassis
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.56, 4.15), bodyMat);
  body.position.set(0, 0.48, 0);
  body.castShadow = true;
  g.add(body);

  // Sloped hood nose
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.32, 1.35), bodyMat);
  hood.position.set(0, 0.56, -1.65);
  hood.rotation.x = 0.18;
  g.add(hood);

  // Glass cockpit canopy
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.48, 1.85), glassMat);
  cabin.position.set(0, 0.92, 0.18);
  g.add(cabin);

  // Tall GTA racing rear wing
  for (const s of [-0.68, 0.68]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.42, 0.24), carbonMat);
    strut.position.set(s, 0.92, 1.84);
    g.add(strut);
  }
  const wing = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.09, 0.48), carbonMat);
  wing.position.set(0, 1.14, 1.88);
  g.add(wing);

  // Neon purple underglow sprite!
  const underglow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.5, 4.8),
    new THREE.MeshBasicMaterial({ map: textures.glowTex, color: 0xa855f7, transparent: true, opacity: 0.65, depthWrite: false }),
  );
  underglow.rotation.x = -Math.PI / 2;
  underglow.position.y = 0.06;
  g.add(underglow);

  // 4 glossy racing wheels
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.18 });
  const wheels = [];
  for (const [wx, wz] of [[-0.98, -1.25], [0.98, -1.25], [-0.98, 1.25], [0.98, 1.25]]) {
    const w = new THREE.Mesh(wheelGeo, carbonMat);
    w.position.set(wx, 0.34, wz);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.28, 10).rotateZ(Math.PI / 2), rimMat);
    w.add(rim);
    g.add(w);
    wheels.push(w);
  }

  // Glowing full-width rear cyberpunk taillight bar + twin exhaust flame sprites
  const tailBar = new THREE.Mesh(
    new THREE.BoxGeometry(1.76, 0.14, 0.08),
    new THREE.MeshBasicMaterial({ color: 0xff2d55 }),
  );
  tailBar.position.set(0, 0.56, 2.09);
  g.add(tailBar);

  const exhausts = [];
  for (const s of [-0.46, 0.46]) {
    const fl = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: textures.glowTex, color: 0x38bdf8, transparent: true, opacity: 0.85 }),
    );
    fl.scale.set(0.8, 0.8, 1);
    fl.position.set(s, 0.34, 2.25);
    g.add(fl);
    exhausts.push(fl);
  }

  return { root: g, wheels, exhausts };
}

export function createHoverboardModel(textures) {
  const g = new THREE.Group();
  const deckMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e293b,
    roughness: 0.22,
    metalness: 0.78,
    clearcoat: 1,
  });
  const neonMat = new THREE.MeshBasicMaterial({ color: 0xf97316 });

  const board = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.18, 2.85), deckMat);
  board.position.set(0, 0.36, 0);
  board.castShadow = true;
  g.add(board);

  // Glowing side rails
  for (const s of [-0.7, 0.7]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 2.65), neonMat);
    rail.position.set(s, 0.36, 0);
    g.add(rail);
  }

  // Twin glowing anti-grav repulsor pads
  for (const rz of [-0.85, 0.85]) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.1, 16), neonMat);
    pad.position.set(0, 0.26, rz);
    g.add(pad);
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: textures.glowTex, color: 0xfb923c, transparent: true, opacity: 0.85 }),
    );
    glow.scale.set(2.2, 1.2, 1);
    glow.position.set(0, 0.1, rz);
    g.add(glow);
  }

  return { root: g, neonMat };
}

export function createGliderWingsModel() {
  const g = new THREE.Group();
  const wingMat = new THREE.MeshPhysicalMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.55,
    transparent: true,
    opacity: 0.84,
    roughness: 0.15,
    iridescence: 1,
    side: THREE.DoubleSide,
  });
  const sparMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.85, roughness: 0.2 });

  const spar = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.12, 0.22), sparMat);
  spar.position.set(0, 0.88, -0.05);
  g.add(spar);

  for (const s of [-1, 1]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 1.35), wingMat);
    panel.rotation.x = -Math.PI / 2;
    panel.rotation.z = s * -0.18;
    panel.position.set(s * 1.48, 0.86, 0.26);
    g.add(panel);
  }
  return { root: g };
}

export function createTrafficCarModel(textures, variant = 0) {
  const g = new THREE.Group();
  const isTruck = variant === 2;
  const colors = [0x3b82f6, 0xfacc15, 0xf8fafc, 0x10b981];
  const mat = new THREE.MeshPhysicalMaterial({
    color: colors[variant % colors.length],
    roughness: 0.22,
    metalness: 0.65,
    clearcoat: 0.85,
  });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });

  if (isTruck) {
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.35, 2.35, 5.4), mat);
    cargo.position.set(0, 1.55, -0.8);
    cargo.castShadow = true;
    g.add(cargo);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 2.1), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35 }));
    cab.position.set(0, 1.18, 2.65);
    cab.castShadow = true;
    g.add(cab);
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.78, 4.35), mat);
    body.position.y = 0.62;
    body.castShadow = true;
    g.add(body);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.64, 2.2), darkMat);
    cabin.position.set(0, 1.24, 0.15);
    cabin.castShadow = true;
    g.add(cabin);
  }

  // Glowing oncoming headlights facing player (+Z)
  const frontZ = isTruck ? 3.72 : 2.2;
  for (const s of [-0.68, 0.68]) {
    const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.22, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    bulb.position.set(s, 0.74, frontZ);
    g.add(bulb);
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: textures.glowTex, color: 0xfef3c7, transparent: true, opacity: 0.8 }),
    );
    halo.scale.set(2.4, 2.4, 1);
    halo.position.set(s, 0.74, frontZ + 0.16);
    g.add(halo);
  }

  return { root: g, halfLen: isTruck ? 3.7 : 2.25 };
}

export function createBoostPadModel() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(2.3, 0.08, 3.8),
    new THREE.MeshBasicMaterial({ color: 0x06b6d4, transparent: true, opacity: 0.65 }),
  );
  base.position.y = 0.08;
  g.add(base);
  for (let i = -1; i <= 1; i++) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 0.1, 0.42),
      new THREE.MeshBasicMaterial({ color: 0xfef08a }),
    );
    bar.position.set(0, 0.11, i * 1.1);
    g.add(bar);
  }
  return g;
}

export function createSkyRingModel(textures) {
  const g = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(2.15, 0.24, 12, 32),
    new THREE.MeshBasicMaterial({ color: 0xfbbf24 }),
  );
  g.add(ring);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: textures.glowTex, color: 0xfde047, transparent: true, opacity: 0.45 }),
  );
  glow.scale.set(5.4, 5.4, 1);
  g.add(glow);
  return g;
}

export function createBalloonModel() {
  const g = new THREE.Group();
  const colors = [0xef4444, 0xf97316, 0x8b5cf6, 0x10b981];
  const col = colors[Math.floor(Math.random() * colors.length)];
  const env = new THREE.Mesh(
    new THREE.SphereGeometry(1.45, 16, 14),
    new THREE.MeshStandardMaterial({ color: col, roughness: 0.45 }),
  );
  env.scale.set(1, 1.18, 1);
  env.position.y = 1.65;
  env.castShadow = true;
  g.add(env);

  const basket = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 0.72, 0.95),
    new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 }),
  );
  basket.position.y = -0.35;
  g.add(basket);
  return g;
}

export function createLavaSpireModel() {
  const g = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({
    color: 0x1c1917,
    emissive: 0x9a3412,
    emissiveIntensity: 0.32,
    roughness: 0.92,
  });
  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.18, 4.2, 6), rockMat);
  spire.position.y = 1.9;
  spire.castShadow = true;
  g.add(spire);
  const magma = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.14, 8, 16),
    new THREE.MeshBasicMaterial({ color: 0xf97316 }),
  );
  magma.rotation.x = Math.PI / 2;
  magma.position.y = 0.28;
  g.add(magma);
  return g;
}

export function createIcebergModel(isArch = false) {
  const g = new THREE.Group();
  const iceMat = new THREE.MeshPhysicalMaterial({
    color: 0xbae6fd,
    emissive: 0x0284c7,
    emissiveIntensity: 0.28,
    roughness: 0.08,
    metalness: 0.22,
    clearcoat: 1,
    transparent: true,
    opacity: 0.88,
  });
  if (isArch) {
    // High ice crystal gate — SLIDE under it!
    for (const s of [-1.2, 1.2]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 3.1, 6), iceMat);
      col.position.set(s, 1.55, 0);
      g.add(col);
    }
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.86, 0.6), iceMat);
    bar.position.set(0, 2.2, 0);
    g.add(bar);
  } else {
    const spike = new THREE.Mesh(new THREE.ConeGeometry(1.22, 3.4, 5), iceMat);
    spike.position.y = 1.6;
    spike.castShadow = true;
    g.add(spike);
  }
  return g;
}

export function createMysteryBoxMesh(textures) {
  const tex = createMysteryBoxTexture();
  const g = new THREE.Group();
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(1.28, 1.28, 1.28),
    new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0x6d28d9,
      emissiveIntensity: 0.45,
      roughness: 0.24,
      metalness: 0.35,
    }),
  );
  box.castShadow = true;
  g.add(box);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: textures.glowTex, color: 0xfbbf24, transparent: true, opacity: 0.75 }),
  );
  glow.scale.set(3.2, 3.2, 1);
  g.add(glow);
  return g;
}

export function createLetterTileMesh(char, textures) {
  const tex = createLetterTexture(char);
  const g = new THREE.Group();
  const tile = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 1.18, 0.28),
    new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.45,
      roughness: 0.2,
      metalness: 0.3,
    }),
  );
  g.add(tile);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: textures.glowTex, color: 0x38bdf8, transparent: true, opacity: 0.65 }),
  );
  glow.scale.set(2.8, 2.8, 1);
  g.add(glow);
  return g;
}
