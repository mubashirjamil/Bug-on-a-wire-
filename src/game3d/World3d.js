import * as THREE from 'three';
import { LANES, LANE_WIDTH } from './levels3d.js';

export const WIRE_BASE_HEIGHT = 5.4;
export const POLE_SPACING = 34;

export class World3d {
  constructor(scene, textures, initialPalette) {
    this.scene = scene;
    this.textures = textures;
    this.time = 0;
    this.windForce = 0.28;
    this.windTarget = 0.35;
    this.gustTimer = 3.2;
    this.wireSag = 0.74;

    // Spring-damper harmonic oscillator per wire + per-frame localized point loads (bug & perched crows!)
    this.wireOsc = [0, 0, 0];
    this.wireVel = [0, 0, 0];
    this.wireLoads = [[], [], []];

    this._buildSkyDome(initialPalette);
    this._buildLights(initialPalette);
    this._buildTracksAndRealisticWater(initialPalette);
    this._buildHighwayAndIceDecks();
    this._buildPolesAndWires();
    this._buildOverheadGantries();
    this._buildCityAndFoliage(initialPalette);
    this._buildTrafficCars();
    this._buildRainAndClouds();

    this.applyPalette(initialPalette, 1);
  }

  _buildSkyDome(pal) {
    const skyGeo = new THREE.SphereGeometry(280, 32, 24);
    this.skyUniforms = {
      topColor: { value: new THREE.Color(pal.skyTop) },
      midColor: { value: new THREE.Color(pal.skyMid) },
      horizonColor: { value: new THREE.Color(pal.skyHorizon) },
      sunDir: { value: new THREE.Vector3(0.28, 0.3, -0.91).normalize() },
      sunColor: { value: new THREE.Color(pal.sunColor) },
      nightMix: { value: 0.0 },
      uTime: { value: 0.0 },
    };
    const skyMat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vDir = normalize(wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 midColor;
        uniform vec3 horizonColor;
        uniform vec3 sunDir;
        uniform vec3 sunColor;
        uniform float nightMix;
        uniform float uTime;
        varying vec3 vDir;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        void main() {
          vec3 dir = normalize(vDir);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, midColor, smoothstep(0.0, 0.25, h));
          col = mix(col, topColor, smoothstep(0.22, 0.86, h));

          // Mie atmospheric horizon glow + crisp solar disc
          float sunDot = max(dot(dir, sunDir), 0.0);
          col += sunColor * pow(sunDot, 16.0) * 0.55;
          col += sunColor * pow(sunDot, 280.0) * 1.85;

          // Subtle twinkling starfield in twilight & storm nights
          if (nightMix > 0.02 && h > 0.14) {
            vec2 starUv = floor(dir.xz / (h + 0.18) * 180.0);
            float n = hash(starUv);
            if (n > 0.9965) {
              float twinkle = 0.6 + 0.4 * sin(uTime * 3.2 + n * 100.0);
              col += vec3(0.9, 0.95, 1.0) * nightMix * twinkle * smoothstep(0.14, 0.45, h);
            }
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(this.skyDome);

    this.scene.fog = new THREE.FogExp2(pal.fogColor, pal.fogDensity);
  }

  _buildLights(pal) {
    this.hemiLight = new THREE.HemisphereLight(pal.ambientColor, pal.groundColor, pal.ambientIntensity);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(pal.sunColor, pal.sunIntensity);
    this.sunLight.position.set(26, 40, -34);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 145;
    const d = 30;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0004;
    this.scene.add(this.sunLight);

    // Cool sky rim backlight so beetle, trains & crows have crisp silhouettes!
    this.rimLight = new THREE.DirectionalLight(0x7dd3fc, 0.72);
    this.rimLight.position.set(-22, 16, 26);
    this.scene.add(this.rimLight);
  }

  _buildTracksAndRealisticWater(pal) {
    // 1. High-detail normal & roughness mapped Subway Track Bed
    this.trackGroup = new THREE.Group();
    const trackGeo = new THREE.PlaneGeometry(LANE_WIDTH * 3 + 2.8, 280);
    this.trackMat = new THREE.MeshStandardMaterial({
      map: this.textures.trackTex,
      normalMap: this.textures.trackNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: this.textures.trackRough,
      roughness: 0.9,
      metalness: 0.36,
    });
    const trackMesh = new THREE.Mesh(trackGeo, this.trackMat);
    trackMesh.rotation.x = -Math.PI / 2;
    trackMesh.position.set(0, 0, -90);
    trackMesh.receiveShadow = true;
    this.trackGroup.add(trackMesh);

    const curbMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.78 });
    for (const s of [-1, 1]) {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.65, 280), curbMat);
      curb.position.set(s * (LANE_WIDTH * 1.5 + 1.85), 0.32, -90);
      curb.receiveShadow = true;
      this.trackGroup.add(curb);
    }
    this.scene.add(this.trackGroup);

    // 2. Custom GLSL Realistic Water Shader (Fresnel sky reflection + shimmering sun path + whitecaps!)
    this.waterGeo = new THREE.PlaneGeometry(180, 280, 64, 72);
    this.waterGeo.rotateX(-Math.PI / 2);
    this.waterBaseY = -0.15;

    this.waterUniforms = {
      uTime: { value: 0 },
      uScroll: { value: 0 },
      uDeepColor: { value: new THREE.Color(pal.waterDeep) },
      uShallowColor: { value: new THREE.Color(pal.waterShallow) },
      uSkyColor: { value: new THREE.Color(pal.skyHorizon) },
      uSunColor: { value: new THREE.Color(pal.sunColor) },
      uSunDir: { value: new THREE.Vector3(0.28, 0.3, -0.91).normalize() },
      uFogColor: { value: new THREE.Color(pal.fogColor) },
      uFogDensity: { value: pal.fogDensity },
      uChoppiness: { value: 1.0 },
    };

    const waterMat = new THREE.ShaderMaterial({
      uniforms: this.waterUniforms,
      vertexShader: `
        uniform float uTime;
        uniform float uScroll;
        uniform float uChoppiness;
        varying vec3 vWorldPos;
        varying float vWaveH;
        void main() {
          vec3 pos = position;
          float wz = pos.z - uScroll;
          float w1 = sin(pos.x * 0.24 + uTime * 2.8) * 0.16;
          float w2 = cos(wz * 0.28 + uTime * 3.1) * 0.19;
          float w3 = sin((pos.x * 0.55 + wz * 0.42) + uTime * 4.5) * 0.08;
          float h = (w1 + w2 + w3) * uChoppiness;
          pos.y += h;
          vWaveH = h;
          vec4 wp = modelMatrix * vec4(pos, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uScroll;
        uniform vec3 uDeepColor;
        uniform vec3 uShallowColor;
        uniform vec3 uSkyColor;
        uniform vec3 uSunColor;
        uniform vec3 uSunDir;
        uniform vec3 uFogColor;
        uniform float uFogDensity;
        uniform float uChoppiness;
        varying vec3 vWorldPos;
        varying float vWaveH;

        void main() {
          float wx = vWorldPos.x;
          float wz = vWorldPos.z - uScroll;

          // Multi-octave procedural micro-wave normal perturbation
          float nx = cos(wx * 0.72 + uTime * 3.4) * 0.22 + sin(wz * 1.15 - uTime * 2.6) * 0.14;
          float nz = sin(wz * 0.85 + uTime * 3.9) * 0.24 + cos(wx * 1.32 + uTime * 2.9) * 0.12;
          vec3 N = normalize(vec3(nx * uChoppiness, 1.0, nz * uChoppiness));
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 H = normalize(uSunDir + V);

          // Schlick Fresnel sky reflection
          float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.2);
          float depthT = smoothstep(-0.35, 0.35, vWaveH);
          vec3 waterCol = mix(uDeepColor, uShallowColor, depthT * 0.72 + 0.14);
          vec3 col = mix(waterCol, uSkyColor, clamp(fresnel * 0.82, 0.08, 0.82));

          // Crisp GTA sunlight specular shimmer road toward horizon
          float specSharp = pow(max(dot(N, H), 0.0), 160.0);
          float specWide = pow(max(dot(N, H), 0.0), 22.0);
          col += uSunColor * (specSharp * 2.2 + specWide * 0.34);

          // Subtle wave crest whitecaps & shoreline foam near corridor edges
          float crest = smoothstep(0.26 * uChoppiness, 0.42 * uChoppiness, vWaveH);
          float edgeFoam = smoothstep(5.8, 7.6, abs(wx)) * (1.0 - smoothstep(7.6, 10.2, abs(wx)));
          col = mix(col, vec3(0.92, 0.97, 1.0), clamp(crest * 0.45 + edgeFoam * 0.35, 0.0, 0.65));

          // Exponential atmospheric fog matching scene fog
          float dist = length(cameraPosition - vWorldPos);
          float fogAmt = 1.0 - exp(-pow(dist * uFogDensity, 2.0));
          col = mix(col, uFogColor, clamp(fogAmt, 0.0, 1.0));

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    this.waterMesh = new THREE.Mesh(this.waterGeo, waterMat);
    this.waterMesh.position.set(0, this.waterBaseY, -90);
    this.scene.add(this.waterMesh);

    // Side grassy embankments + normal-mapped GTA highway
    this.bankGroup = new THREE.Group();
    const bankMat = new THREE.MeshStandardMaterial({ color: pal.groundColor, roughness: 0.94 });
    const roadMat = new THREE.MeshStandardMaterial({
      map: this.textures.roadTex,
      normalMap: this.textures.roadNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.72,
      metalness: 0.12,
    });
    for (const s of [-1, 1]) {
      const bank = new THREE.Mesh(new THREE.BoxGeometry(65, 1.1, 280), bankMat);
      bank.position.set(s * 43, -0.12, -90);
      bank.receiveShadow = true;
      this.bankGroup.add(bank);

      if (s === -1) {
        const hwy = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 280), roadMat);
        hwy.rotation.x = -Math.PI / 2;
        hwy.position.set(-15.5, 0.48, -90);
        hwy.receiveShadow = true;
        this.bankGroup.add(hwy);
      }
    }
    this.scene.add(this.bankGroup);
    this.bankMat = bankMat;
  }

  _buildHighwayAndIceDecks() {
    // 1. Dedicated 3-lane GTA Highway Freeway deck (used in 'highway' mode!)
    this.highwayGroup = new THREE.Group();
    const hwyMat = new THREE.MeshStandardMaterial({
      map: this.textures.roadTex,
      normalMap: this.textures.roadNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.62,
      metalness: 0.16,
    });
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(LANE_WIDTH * 3 + 3.0, 280), hwyMat);
    deck.rotation.x = -Math.PI / 2;
    deck.position.set(0, 0.02, -90);
    deck.receiveShadow = true;
    this.highwayGroup.add(deck);

    // Metallic side guardrails + glowing reflectors
    const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.3 });
    for (const s of [-1, 1]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.85, 280), railMat);
      rail.position.set(s * (LANE_WIDTH * 1.5 + 1.55), 0.42, -90);
      this.highwayGroup.add(rail);
    }
    this.highwayGroup.visible = false;
    this.scene.add(this.highwayGroup);

    // 2. Reflective crystal glacier ice deck (used in 'ice' mode!)
    this.iceGroup = new THREE.Group();
    const iceMat = new THREE.MeshPhysicalMaterial({
      color: 0xa5f3fc,
      emissive: 0x0369a1,
      emissiveIntensity: 0.25,
      roughness: 0.06,
      metalness: 0.28,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.92,
    });
    const iceSheet = new THREE.Mesh(new THREE.PlaneGeometry(LANE_WIDTH * 3 + 3.6, 280), iceMat);
    iceSheet.rotation.x = -Math.PI / 2;
    iceSheet.position.set(0, 0.02, -90);
    iceSheet.receiveShadow = true;
    this.iceGroup.add(iceSheet);

    // Glowing snow banks flanking glacier slide
    const snowMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.8 });
    for (const s of [-1, 1]) {
      const bank = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.05, 280), snowMat);
      bank.position.set(s * (LANE_WIDTH * 1.5 + 2.4), 0.52, -90);
      this.iceGroup.add(bank);
    }
    this.iceGroup.visible = false;
    this.scene.add(this.iceGroup);
  }

  _buildPolesAndWires() {
    this.poles = [];
    this.poleGroup = new THREE.Group();
    this.scene.add(this.poleGroup);

    const poleMat = new THREE.MeshStandardMaterial({
      map: this.textures.woodTex,
      normalMap: this.textures.woodNormal,
      normalScale: new THREE.Vector2(1.4, 1.4),
      roughness: 0.88,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x64748b,
      metalness: 0.78,
      roughness: 0.32,
    });
    const insMat = new THREE.MeshPhysicalMaterial({
      color: 0x38bdf8,
      roughness: 0.12,
      metalness: 0.2,
      clearcoat: 1,
      emissive: 0x0284c7,
      emissiveIntensity: 0.3,
    });

    const poleCount = 8;
    for (let i = 0; i < poleCount; i++) {
      const p = new THREE.Group();
      const z = 14 - i * POLE_SPACING;

      for (const s of [-1, 1]) {
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.4, 10.2, 12), poleMat);
        mast.position.set(s * 6.4, 5.1, 0);
        mast.castShadow = true;
        p.add(mast);

        // Diagonal steel cross-brace
        const brace = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.12, 0.12), steelMat);
        brace.position.set(s * 5.65, WIRE_BASE_HEIGHT - 0.65, 0);
        brace.rotation.z = s * 0.62;
        p.add(brace);

        // Streetlamp arm + glowing sodium lamp
        const arm = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.12, 0.12), steelMat);
        arm.position.set(s * 5.65, 8.9, 0);
        p.add(arm);
        const lamp = new THREE.Mesh(
          new THREE.BoxGeometry(0.58, 0.14, 0.3),
          new THREE.MeshBasicMaterial({ color: 0xfef08a }),
        );
        lamp.position.set(s * 5.05, 8.82, 0);
        p.add(lamp);

        // Pole-mounted cylindrical transformer barrel on alternating poles!
        if (i % 2 === 0 && s === 1) {
          const xf = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.35, 12), steelMat);
          xf.position.set(s * 5.85, 7.1, 0);
          xf.castShadow = true;
          p.add(xf);
        }
      }

      // Main heavy overhead wooden cross-arm beam
      const beam = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.44, 0.5), poleMat);
      beam.position.set(0, WIRE_BASE_HEIGHT + 0.08, 0);
      beam.castShadow = true;
      p.add(beam);

      // Ceramic glass insulators at all 3 lane wire anchors
      for (const lx of LANES) {
        const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 0.5, 12), insMat);
        ins.position.set(lx, WIRE_BASE_HEIGHT + 0.42, 0);
        p.add(ins);
      }

      p.position.z = z;
      p.userData = { hasCrow: false };
      this.poleGroup.add(p);
      this.poles.push(p);
    }

    // 3 Dynamic sagging 3D high-voltage cable ribbons
    this.wireLines = [];
    this.wireSegs = 56;
    for (let l = 0; l < 3; l++) {
      const geo = new THREE.BufferGeometry();
      const verts = new Float32Array((this.wireSegs + 1) * 2 * 3);
      const indices = [];
      for (let i = 0; i < this.wireSegs; i++) {
        const a = i * 2;
        const b = a + 1;
        const c = a + 2;
        const d = a + 3;
        indices.push(a, b, c, b, d, c);
      }
      geo.setIndex(indices);
      geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x0f141c, side: THREE.DoubleSide }));
      this.scene.add(mesh);

      const glintGeo = new THREE.BufferGeometry();
      glintGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((this.wireSegs + 1) * 3), 3));
      const glint = new THREE.Line(glintGeo, new THREE.LineBasicMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.42 }));
      this.scene.add(glint);

      this.wireLines.push({ mesh, geo, glint, glintGeo, laneIndex: l });
    }
  }

  _buildOverheadGantries() {
    // Periodic dramatic steel overhead bridges / highway signs for immense sense of speed!
    this.gantries = [];
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.8, roughness: 0.35 });
    const signMat = new THREE.MeshStandardMaterial({ color: 0x065f46, emissive: 0x064e3b, emissiveIntensity: 0.3, roughness: 0.4 });
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const truss = new THREE.Mesh(new THREE.BoxGeometry(20, 0.72, 0.9), steelMat);
      truss.position.y = 11.4;
      g.add(truss);
      const sign = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.9, 0.25), signMat);
      sign.position.set(0, 11.4, 0.55);
      g.add(sign);
      for (const s of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.65, 12, 0.65), steelMat);
        leg.position.set(s * 9.8, 5.7, 0);
        g.add(leg);
      }
      g.position.z = -55 - i * 86;
      this.scene.add(g);
      this.gantries.push(g);
    }
  }

  _buildCityAndFoliage(pal) {
    this.cityGroup = new THREE.Group();
    this.cityBuildings = [];
    this.cityMat = new THREE.MeshStandardMaterial({
      map: this.textures.cityTex,
      emissiveMap: this.textures.cityEmissive,
      emissive: pal.windowGlow,
      emissiveIntensity: 0.75,
      color: pal.cityColor,
      roughness: 0.32,
      metalness: 0.55,
    });

    for (let i = 0; i < 40; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const h = 16 + Math.random() * 52;
      const w = 6 + Math.random() * 9;
      const d = 6 + Math.random() * 9;
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), this.cityMat);
      b.position.set(side * (25 + Math.random() * 34), h / 2 - 0.5, -i * 6.8 + 15);
      // Glowing rooftop aviation beacon on tallest skyscrapers!
      if (h > 46) {
        const beacon = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xfb7185 }),
        );
        beacon.position.y = h / 2 + 0.6;
        b.add(beacon);
      }
      this.cityGroup.add(b);
      this.cityBuildings.push(b);
    }
    this.scene.add(this.cityGroup);

    // Swaying coastal palm trees bending with live wind!
    this.palms = [];
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.68 });
    for (let i = 0; i < 22; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const palm = new THREE.Group();
      const h = 6.8 + Math.random() * 3.8;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.36, h, 8), trunkMat);
      trunk.position.y = h / 2;
      trunk.rotation.z = side * -0.14;
      trunk.castShadow = true;
      palm.add(trunk);

      const top = new THREE.Group();
      top.position.set(side * 0.55, h, 0);
      for (let f = 0; f < 7; f++) {
        const frond = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 3.4), leafMat);
        const ang = (f * Math.PI * 2) / 7;
        frond.rotation.y = ang;
        frond.rotation.x = 0.44;
        frond.position.set(Math.sin(ang) * 1.45, -0.26, Math.cos(ang) * 1.45);
        top.add(frond);
      }
      palm.add(top);
      palm.position.set(side * (9.2 + Math.random() * 3.4), 0.3, 10 - i * 12);
      palm.userData = { phase: Math.random() * Math.PI * 2, top };
      this.scene.add(palm);
      this.palms.push(palm);
    }
  }

  _buildTrafficCars() {
    this.cars = [];
    const carColors = [0xef4444, 0xf8fafc, 0x3b82f6, 0xfbbf24, 0x10b981, 0xa855f7];
    for (let i = 0; i < 9; i++) {
      const car = new THREE.Group();
      const mat = new THREE.MeshPhysicalMaterial({
        color: carColors[i % carColors.length],
        roughness: 0.16,
        metalness: 0.72,
        clearcoat: 1,
      });
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.7, 4.2), mat);
      body.position.y = 0.52;
      car.add(body);
      const cabin = new THREE.Mesh(
        new THREE.BoxGeometry(1.66, 0.58, 2.1),
        new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.08, clearcoat: 1 }),
      );
      cabin.position.set(0, 1.04, 0.14);
      car.add(cabin);

      const goingAway = i % 2 === 0;
      const lightCol = goingAway ? 0xfb7185 : 0xfef9c3;
      for (const s of [-0.66, 0.66]) {
        const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.12), new THREE.MeshBasicMaterial({ color: lightCol }));
        bulb.position.set(s, 0.56, goingAway ? 2.12 : -2.12);
        car.add(bulb);
      }

      car.position.set(goingAway ? -13.4 : -17.6, 0.48, 20 - i * 28);
      car.userData = { speed: goingAway ? 14 : -24, goingAway };
      this.scene.add(car);
      this.cars.push(car);
    }
  }

  _buildRainAndClouds() {
    this.clouds = [];
    this.cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.72 });
    for (let i = 0; i < 12; i++) {
      const cl = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const m = new THREE.Mesh(new THREE.SphereGeometry(2.8 + Math.random() * 1.9, 10, 8), this.cloudMat);
        m.position.set(p * 3.2 - 3, Math.random() * 1.1, Math.random() * 1.5);
        m.scale.set(1.35, 0.62, 1.0);
        cl.add(m);
      }
      cl.position.set((Math.random() - 0.5) * 145, 28 + Math.random() * 18, -30 - Math.random() * 170);
      this.scene.add(cl);
      this.clouds.push(cl);
    }

    const rainCount = 520;
    const rainPos = new Float32Array(rainCount * 6);
    for (let i = 0; i < rainCount; i++) {
      const x = (Math.random() - 0.5) * 46;
      const y = Math.random() * 24;
      const z = 12 - Math.random() * 90;
      rainPos[i * 6] = x;
      rainPos[i * 6 + 1] = y;
      rainPos[i * 6 + 2] = z;
      rainPos[i * 6 + 3] = x - 0.25;
      rainPos[i * 6 + 4] = y - 1.6;
      rainPos[i * 6 + 5] = z;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    this.rainLines = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xcbe4ff, transparent: true, opacity: 0 }),
    );
    this.scene.add(this.rainLines);
  }

  clearWireLoads() {
    this.wireLoads[0].length = 0;
    this.wireLoads[1].length = 0;
    this.wireLoads[2].length = 0;
  }

  addWireLoad(laneIndex, z, weight) {
    if (laneIndex < 0 || laneIndex > 2) return;
    this.wireLoads[laneIndex].push({ z, weight });
  }

  pluckWire(laneIndex, impulse, sympathetic = true) {
    if (laneIndex < 0 || laneIndex > 2) return;
    this.wireVel[laneIndex] += impulse;
    if (sympathetic) {
      if (laneIndex > 0) this.wireVel[laneIndex - 1] += impulse * 0.18;
      if (laneIndex < 2) this.wireVel[laneIndex + 1] += impulse * 0.18;
    }
  }

  getWireY(laneIndex, z) {
    let bestLeft = -Infinity;
    let bestRight = Infinity;
    for (let i = 0; i < this.poles.length; i++) {
      const pz = this.poles[i].position.z;
      if (pz <= z && pz > bestLeft) bestLeft = pz;
      if (pz >= z && pz < bestRight) bestRight = pz;
    }
    if (bestLeft === -Infinity) bestLeft = bestRight - POLE_SPACING;
    if (bestRight === Infinity) bestRight = bestLeft + POLE_SPACING;
    const span = Math.max(8, bestRight - bestLeft);
    const u = Math.max(0, Math.min(1, (z - bestLeft) / span));
    const sagFactor = 4 * u * (1 - u);
    const sway = Math.sin(this.time * 2.1 + laneIndex * 1.4) * (0.09 + Math.abs(this.windForce) * 0.16);

    // Real localized weight dip directly beneath the bug & perched crows!
    let loadDip = 0;
    const loads = this.wireLoads[laneIndex];
    for (let i = 0; i < loads.length; i++) {
      const dz = z - loads[i].z;
      if (Math.abs(dz) < 12) {
        loadDip += loads[i].weight * Math.exp(-(dz * dz) / 14.0);
      }
    }

    return WIRE_BASE_HEIGHT - (this.wireSag + sway) * sagFactor + this.wireOsc[laneIndex] * sagFactor - loadDip * (0.25 + 0.75 * sagFactor);
  }

  // Exact tangent slope along the catenary wire so the beetle tilts uphill/downhill realistically!
  getWireSlopeX(laneIndex, z) {
    const dz = 0.65;
    const yFront = this.getWireY(laneIndex, z - dz);
    const yBack = this.getWireY(laneIndex, z + dz);
    return Math.atan2(yFront - yBack, dz * 2);
  }

  getWaterHeight(x, z) {
    const wz = z - this.waterUniforms.uScroll.value;
    const chop = this.waterUniforms.uChoppiness.value;
    const t = this.time;
    return this.waterBaseY + (
      Math.sin(x * 0.24 + t * 2.8) * 0.16 +
      Math.cos(wz * 0.28 + t * 3.1) * 0.19 +
      Math.sin((x * 0.55 + wz * 0.42) + t * 4.5) * 0.08
    ) * chop;
  }

  applyPalette(pal, lerpAmt = 0.05) {
    this.skyUniforms.topColor.value.lerp(new THREE.Color(pal.skyTop), lerpAmt);
    this.skyUniforms.midColor.value.lerp(new THREE.Color(pal.skyMid), lerpAmt);
    this.skyUniforms.horizonColor.value.lerp(new THREE.Color(pal.skyHorizon), lerpAmt);
    this.skyUniforms.sunColor.value.lerp(new THREE.Color(pal.sunColor), lerpAmt);

    this.scene.fog.color.lerp(new THREE.Color(pal.fogColor), lerpAmt);
    this.scene.fog.density += (pal.fogDensity - this.scene.fog.density) * lerpAmt;

    this.sunLight.color.lerp(new THREE.Color(pal.sunColor), lerpAmt);
    this.sunLight.intensity += (pal.sunIntensity - this.sunLight.intensity) * lerpAmt;
    this.hemiLight.color.lerp(new THREE.Color(pal.ambientColor), lerpAmt);
    this.hemiLight.intensity += (pal.ambientIntensity - this.hemiLight.intensity) * lerpAmt;

    if (this._currentMode === 'lava') {
      // Glowing molten magma canyon override!
      this.waterUniforms.uDeepColor.value.lerp(new THREE.Color(0x3a0802), lerpAmt * 1.8);
      this.waterUniforms.uShallowColor.value.lerp(new THREE.Color(0xff5e13), lerpAmt * 1.8);
      this.waterUniforms.uSkyColor.value.lerp(new THREE.Color(0xfbbf24), lerpAmt * 1.4);
      this.waterUniforms.uSunColor.value.lerp(new THREE.Color(0xfde047), lerpAmt * 1.4);
    } else {
      this.waterUniforms.uDeepColor.value.lerp(new THREE.Color(pal.waterDeep), lerpAmt);
      this.waterUniforms.uShallowColor.value.lerp(new THREE.Color(pal.waterShallow), lerpAmt);
      this.waterUniforms.uSkyColor.value.lerp(new THREE.Color(pal.skyHorizon), lerpAmt);
      this.waterUniforms.uSunColor.value.lerp(new THREE.Color(pal.sunColor), lerpAmt);
    }
    this.waterUniforms.uFogColor.value.lerp(new THREE.Color(pal.fogColor), lerpAmt);
    this.waterUniforms.uFogDensity.value = this.scene.fog.density;

    this.cityMat.color.lerp(new THREE.Color(pal.cityColor), lerpAmt);
    this.cityMat.emissive.lerp(new THREE.Color(pal.windowGlow), lerpAmt);
    this.bankMat.color.lerp(new THREE.Color(pal.groundColor), lerpAmt);
    this.cloudMat.color.lerp(new THREE.Color(pal.skyHorizon), lerpAmt * 0.5);

    // Subtle twilight starfield brightness
    const lum = new THREE.Color(pal.skyTop).r * 0.3 + new THREE.Color(pal.skyTop).g * 0.59 + new THREE.Color(pal.skyTop).b * 0.11;
    const nightTarget = lum < 0.16 ? 1.0 : 0.0;
    this.skyUniforms.nightMix.value += (nightTarget - this.skyUniforms.nightMix.value) * lerpAmt;
  }

  setModeVisibility(mode) {
    this._currentMode = mode;
    this.trackGroup.visible = mode === 'wire' || mode === 'subway' || mode === 'sky';
    this.highwayGroup.visible = mode === 'highway';
    this.iceGroup.visible = mode === 'ice';
    this.poleGroup.visible = mode !== 'sky';
    for (const wl of this.wireLines) {
      wl.mesh.visible = mode !== 'sky';
      wl.glint.visible = mode !== 'sky';
    }
  }

  update(dt, speed, mode, palette, rainIntensity) {
    this.time += dt;
    this.skyUniforms.uTime.value = this.time;
    this.waterUniforms.uTime.value = this.time;
    this.waterUniforms.uScroll.value += speed * dt * 0.72;
    this.waterUniforms.uChoppiness.value = 1.0 + rainIntensity * 0.65;

    // Gusting wind force
    this.gustTimer -= dt;
    if (this.gustTimer <= 0) {
      this.gustTimer = 2.4 + Math.random() * 3.5;
      this.windTarget = (Math.random() < 0.65 ? 1 : -1) * (0.25 + Math.random() * 0.65 + rainIntensity * 0.6);
    }
    this.windForce += (this.windTarget - this.windForce) * Math.min(1, dt * 1.4);

    this.applyPalette(palette, Math.min(1, dt * 1.4));
    this.setModeVisibility(mode);

    this.textures.trackTex.offset.y -= speed * dt * 0.068;
    this.textures.trackNormal.offset.y = this.textures.trackTex.offset.y;
    this.textures.trackRough.offset.y = this.textures.trackTex.offset.y;
    this.textures.roadTex.offset.y -= speed * dt * 0.055;
    this.textures.roadNormal.offset.y = this.textures.roadTex.offset.y;

    for (const p of this.poles) {
      p.position.z += speed * dt;
      if (p.position.z > 24) {
        let minZ = Infinity;
        for (const other of this.poles) if (other.position.z < minZ) minZ = other.position.z;
        p.position.z = minZ - POLE_SPACING;
        p.userData.hasCrow = false;
      }
    }

    for (const g of this.gantries) {
      g.position.z += speed * dt;
      if (g.position.z > 26) g.position.z -= 86 * 3;
    }

    // Damped spring wire oscillations
    for (let l = 0; l < 3; l++) {
      const accel = -148 * this.wireOsc[l] - 6.6 * this.wireVel[l];
      this.wireVel[l] += accel * dt;
      this.wireOsc[l] += this.wireVel[l] * dt;
      this.wireOsc[l] = Math.max(-1.05, Math.min(1.05, this.wireOsc[l]));
    }

    // Rebuild sagging 3D wire ribbons with live catenary + load dips
    const zStart = 18;
    const zEnd = -175;
    for (const wl of this.wireLines) {
      const x = LANES[wl.laneIndex];
      const pos = wl.geo.attributes.position.array;
      const gPos = wl.glintGeo.attributes.position.array;
      const halfW = 0.095;
      for (let i = 0; i <= this.wireSegs; i++) {
        const t = i / this.wireSegs;
        const z = zStart + (zEnd - zStart) * t;
        const y = this.getWireY(wl.laneIndex, z);
        const idx = i * 6;
        pos[idx] = x - halfW;
        pos[idx + 1] = y;
        pos[idx + 2] = z;
        pos[idx + 3] = x + halfW;
        pos[idx + 4] = y;
        pos[idx + 5] = z;
        gPos[i * 3] = x;
        gPos[i * 3 + 1] = y + 0.065;
        gPos[i * 3 + 2] = z;
      }
      wl.geo.attributes.position.needsUpdate = true;
      wl.glintGeo.attributes.position.needsUpdate = true;
    }

    for (const b of this.cityBuildings) {
      b.position.z += speed * 0.34 * dt;
      if (b.position.z > 30) b.position.z = -240 - Math.random() * 25;
    }

    for (const palm of this.palms) {
      palm.position.z += speed * dt;
      if (palm.position.z > 24) palm.position.z = -230 - Math.random() * 20;
      palm.userData.top.rotation.z = this.windForce * 0.14 + Math.sin(this.time * 2.5 + palm.userData.phase) * 0.08;
    }

    for (const c of this.cars) {
      c.position.z += (speed - c.userData.speed) * dt * 0.85;
      if (c.position.z > 35) c.position.z = -215 - Math.random() * 40;
      if (c.position.z < -230) c.position.z = 26;
    }

    for (const cl of this.clouds) {
      cl.position.z += speed * 0.06 * dt;
      if (cl.position.z > 35) cl.position.z = -195;
    }

    this.rainLines.material.opacity = rainIntensity * 0.62;
    if (rainIntensity > 0.01) {
      const rp = this.rainLines.geometry.attributes.position.array;
      const windDx = this.windForce * 1.4;
      for (let i = 0; i < rp.length; i += 6) {
        rp[i] += windDx * dt * 4;
        rp[i + 3] += windDx * dt * 4;
        rp[i + 1] -= 36 * dt;
        rp[i + 4] -= 36 * dt;
        rp[i + 2] += speed * 0.65 * dt;
        rp[i + 5] += speed * 0.65 * dt;
        if (rp[i + 1] < 0 || rp[i + 2] > 18) {
          const nx = (Math.random() - 0.5) * 46;
          const ny = 20 + Math.random() * 8;
          const nz = 4 - Math.random() * 85;
          rp[i] = nx;
          rp[i + 1] = ny;
          rp[i + 2] = nz;
          rp[i + 3] = nx - windDx * 0.4;
          rp[i + 4] = ny - 1.7;
          rp[i + 5] = nz;
        }
      }
      this.rainLines.geometry.attributes.position.needsUpdate = true;
    }
  }
}
