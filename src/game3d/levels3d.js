// 5 high-graphics 3D levels with distinct GTA-inspired atmospheres,
// sky shaders, fog, lighting, weather, and dynamic mode rotations
// (Wire Runner -> Jet Ski Canal -> Subway Rush -> Storm Harbor -> Overdrive).

export const LANE_WIDTH = 3.2;
export const LANES = [-LANE_WIDTH, 0, LANE_WIDTH];

export const LEVELS_3D = [
  {
    id: 1,
    name: 'Sunny Coastline',
    subtitle: 'Wire run & perched crows · Dodge early!',
    targetDist: 450,
    baseSpeed: 28,
    maxSpeed: 34,
    modeOrder: ['wire', 'jetski', 'highway', 'subway'],
    crowRate: 0.58,
    obstacleRate: 0.62,
    rainIntensity: 0,
    lightningChance: 0,
    palette: {
      skyTop: 0x1a5fb4,
      skyMid: 0x5ea8e6,
      skyHorizon: 0xffd5a6,
      fogColor: 0xcce0f5,
      fogDensity: 0.0068,
      sunColor: 0xfff4d6,
      sunIntensity: 2.3,
      ambientColor: 0x8fb8e6,
      ambientIntensity: 0.9,
      waterDeep: 0x0b5b7a,
      waterShallow: 0x22b8cf,
      cityColor: 0x3b5878,
      windowGlow: 0xffe4a1,
      groundColor: 0x2e6f40,
      accentNeon: 0xfbbf24,
    },
  },
  {
    id: 2,
    name: 'Metro Subway Rush',
    subtitle: 'Roaring trains & surfable train roofs!',
    targetDist: 1020,
    baseSpeed: 33,
    maxSpeed: 40,
    modeOrder: ['subway', 'highway', 'sky', 'jetski'],
    crowRate: 0.72,
    obstacleRate: 0.78,
    rainIntensity: 0,
    lightningChance: 0,
    palette: {
      skyTop: 0x1453a8,
      skyMid: 0x4ca1e6,
      skyHorizon: 0xdff2ff,
      fogColor: 0xc2def4,
      fogDensity: 0.0072,
      sunColor: 0xffffff,
      sunIntensity: 2.4,
      ambientColor: 0x9ec5f0,
      ambientIntensity: 0.95,
      waterDeep: 0x094d6e,
      waterShallow: 0x15aabf,
      cityColor: 0x2e4157,
      windowGlow: 0xfff3bf,
      groundColor: 0x33663f,
      accentNeon: 0x38bdf8,
    },
  },
  {
    id: 3,
    name: 'Miami Sunset Bay',
    subtitle: 'Golden water waves · Fast crow swoops!',
    targetDist: 1720,
    baseSpeed: 37,
    maxSpeed: 44,
    modeOrder: ['jetski', 'lava', 'sky', 'wire'],
    crowRate: 0.84,
    obstacleRate: 0.88,
    rainIntensity: 0,
    lightningChance: 0,
    palette: {
      skyTop: 0x2a184a,
      skyMid: 0xb83b6e,
      skyHorizon: 0xffa657,
      fogColor: 0xd87a7a,
      fogDensity: 0.0074,
      sunColor: 0xffd199,
      sunIntensity: 2.6,
      ambientColor: 0xa45e8c,
      ambientIntensity: 0.85,
      waterDeep: 0x1e2248,
      waterShallow: 0xd9468f,
      cityColor: 0x231838,
      windowGlow: 0xffcf70,
      groundColor: 0x26293d,
      accentNeon: 0xff6b9d,
    },
  },
  {
    id: 4,
    name: 'Midnight Thunder Harbor',
    subtitle: 'Storm waves, lightning & neon trains!',
    targetDist: 2560,
    baseSpeed: 41,
    maxSpeed: 48,
    modeOrder: ['ice', 'highway', 'lava', 'jetski'],
    crowRate: 0.94,
    obstacleRate: 0.96,
    rainIntensity: 1.0,
    lightningChance: 0.35,
    palette: {
      skyTop: 0x060916,
      skyMid: 0x13203d,
      skyHorizon: 0x2c4268,
      fogColor: 0x16233d,
      fogDensity: 0.0085,
      sunColor: 0xb6d4ff,
      sunIntensity: 1.35,
      ambientColor: 0x3b5885,
      ambientIntensity: 0.72,
      waterDeep: 0x041224,
      waterShallow: 0x0c4a6e,
      cityColor: 0x0f172a,
      windowGlow: 0x38bdf8,
      groundColor: 0x0d1522,
      accentNeon: 0x22d3ee,
    },
  },
  {
    id: 5,
    name: 'Vice Overdrive',
    subtitle: 'Peak speed · All 7 modes unleashed!',
    targetDist: 3600,
    baseSpeed: 45,
    maxSpeed: 56,
    modeOrder: ['wire', 'jetski', 'subway', 'highway', 'sky', 'lava', 'ice'],
    crowRate: 1.05,
    obstacleRate: 1.05,
    rainIntensity: 0.28,
    lightningChance: 0.12,
    palette: {
      skyTop: 0x120b2e,
      skyMid: 0x5f2c82,
      skyHorizon: 0xff8a65,
      fogColor: 0x6b3e6e,
      fogDensity: 0.007,
      sunColor: 0xffe0b2,
      sunIntensity: 2.5,
      ambientColor: 0x9b6fa8,
      ambientIntensity: 0.88,
      waterDeep: 0x13163b,
      waterShallow: 0x06b6d4,
      cityColor: 0x1a1530,
      windowGlow: 0xfef08a,
      groundColor: 0x18172b,
      accentNeon: 0x34d399,
    },
  },
];

export function getLevel3d(levelNumber) {
  if (levelNumber <= LEVELS_3D.length) {
    return LEVELS_3D[Math.max(0, levelNumber - 1)];
  }
  const extra = levelNumber - LEVELS_3D.length;
  const base = LEVELS_3D[LEVELS_3D.length - 1];
  const cycle = [LEVELS_3D[4].palette, LEVELS_3D[2].palette, LEVELS_3D[3].palette, LEVELS_3D[0].palette];
  return {
    ...base,
    id: levelNumber,
    name: `Overdrive ${extra + 1}`,
    subtitle: `Hyper speed +${extra * 10}%`,
    targetDist: base.targetDist + extra * 1000,
    baseSpeed: Math.min(64, base.baseSpeed + extra * 2.5),
    maxSpeed: Math.min(72, base.maxSpeed + extra * 2.8),
    crowRate: Math.min(1.4, base.crowRate + extra * 0.06),
    obstacleRate: Math.min(1.38, base.obstacleRate + extra * 0.05),
    palette: cycle[extra % cycle.length],
  };
}

export function getStartDist3d(levelNumber) {
  if (levelNumber <= 1) return 0;
  return getLevel3d(levelNumber - 1).targetDist;
}

export function getLevelForDist3d(distance) {
  let lvl = 1;
  while (distance >= getLevel3d(lvl).targetDist) lvl++;
  return lvl;
}
