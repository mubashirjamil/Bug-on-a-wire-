// Core Crew characters (Beetles, Ants, Bees, Butterflies, Flies & Mosquitoes,
// Cockroaches, Crickets & Grasshoppers), Power-Up Upgrade definitions, Mission pool,
// Daily Word Hunt generator, and Mystery Box reward table.

export const CREW_CATEGORIES = [
  { id: 'all', label: 'All Bugs' },
  { id: 'beetles', label: 'Beetles' },
  { id: 'ants_bees', label: 'Ants & Bees' },
  { id: 'butterflies', label: 'Butterflies' },
  { id: 'flies', label: 'Flies & Mosquitoes' },
  { id: 'hoppers', label: 'Roaches, Crickets & Hoppers' },
];

export const CREW_CHARACTERS = [
  // --- Beetles ---
  {
    id: 'ladybug',
    group: 'beetles',
    name: 'Crimson',
    species: 'Ladybug',
    desc: 'Classic swift runner across every wire.',
    color: '#dc2626',
    accent: '#fbbf24',
    eyeColor: '#fef9c3',
    pattern: 'spots',
    traits: { horn: false },
    iridescence: 0.72,
    tailGlow: 0xfde047,
    coinCost: 0,
    tokensNeeded: 0,
  },
  {
    id: 'rhino',
    group: 'beetles',
    name: 'Titan',
    species: 'Rhino Beetle',
    desc: 'Armored royal beetle with a golden horn.',
    color: '#2563eb',
    accent: '#facc15',
    eyeColor: '#bfdbfe',
    pattern: 'solid',
    traits: { horn: true },
    iridescence: 0.85,
    tailGlow: 0x38bdf8,
    coinCost: 450,
    tokensNeeded: 5,
  },
  {
    id: 'scarab',
    group: 'beetles',
    name: 'Emerald',
    species: 'Jewel Scarab',
    desc: 'Mirror-gloss gold-green sun catcher.',
    color: '#059669',
    accent: '#fde047',
    eyeColor: '#fef08a',
    pattern: 'chevron',
    traits: { horn: false },
    iridescence: 1.0,
    tailGlow: 0x34d399,
    coinCost: 850,
    tokensNeeded: 8,
  },
  {
    id: 'firefly',
    group: 'beetles',
    name: 'Nova',
    species: 'Neon Firefly',
    desc: 'Glowing cyber beetle lighting up storm nights.',
    color: '#7c3aed',
    accent: '#22d3ee',
    eyeColor: '#a5f3fc',
    pattern: 'neon',
    traits: { alwaysWings: false },
    iridescence: 0.95,
    tailGlow: 0x22d3ee,
    coinCost: 1400,
    tokensNeeded: 10,
  },

  // --- Ants & Bees ---
  {
    id: 'ant',
    group: 'ants_bees',
    name: 'Cinder',
    species: 'Fire Ant',
    desc: 'Fierce crimson colony sprinter with elbowed feelers.',
    color: '#b91c1c',
    accent: '#f97316',
    eyeColor: '#111827',
    pattern: 'ant',
    traits: { antWaist: true, longAntennae: true },
    iridescence: 0.35,
    tailGlow: 0xf97316,
    coinCost: 350,
    tokensNeeded: 4,
  },
  {
    id: 'bumble',
    group: 'ants_bees',
    name: 'Buzz',
    species: 'Bumble Bee',
    desc: 'Bold striped speedster with humming wings.',
    color: '#f59e0b',
    accent: '#111827',
    eyeColor: '#ffffff',
    pattern: 'stripes',
    traits: { alwaysWings: true },
    iridescence: 0.4,
    tailGlow: 0xfbbf24,
    coinCost: 650,
    tokensNeeded: 6,
  },

  // --- Butterflies ---
  {
    id: 'butterfly',
    group: 'butterflies',
    name: 'Monarch',
    species: 'Butterfly',
    desc: 'Vibrant orange-black wings gliding in the wind.',
    color: '#ea580c',
    accent: '#111827',
    eyeColor: '#fef9c3',
    pattern: 'butterfly',
    traits: { butterflyWings: true },
    iridescence: 0.78,
    tailGlow: 0xfb923c,
    coinCost: 900,
    tokensNeeded: 8,
  },

  // --- Flies & Mosquitoes ---
  {
    id: 'fly',
    group: 'flies',
    name: 'Zipper',
    species: 'House Fly',
    desc: 'Huge ruby compound eyes & turbo buzzing wings.',
    color: '#334155',
    accent: '#14b8a6',
    eyeColor: '#ef4444',
    pattern: 'fly',
    traits: { bigFlyEyes: true, alwaysWings: true },
    iridescence: 0.92,
    tailGlow: 0x2dd4bf,
    coinCost: 500,
    tokensNeeded: 5,
  },
  {
    id: 'mosquito',
    group: 'flies',
    name: 'Skeeter',
    species: 'Mosquito',
    desc: 'Sleek needle-snout night flyer on slender wings.',
    color: '#475569',
    accent: '#e2e8f0',
    eyeColor: '#f87171',
    pattern: 'mosquito',
    traits: { proboscis: true, alwaysWings: true, longAntennae: true },
    iridescence: 0.5,
    tailGlow: 0x94a3b8,
    coinCost: 750,
    tokensNeeded: 6,
  },

  // --- Cockroaches, Crickets & Grasshoppers ---
  {
    id: 'cockroach',
    group: 'hoppers',
    name: 'Roach',
    species: 'Cockroach',
    desc: 'Armored bronze survivor with sweeping antennae.',
    color: '#78350f',
    accent: '#d97706',
    eyeColor: '#fde68a',
    pattern: 'cockroach',
    traits: { longAntennae: true },
    iridescence: 0.42,
    tailGlow: 0xd97706,
    coinCost: 600,
    tokensNeeded: 5,
  },
  {
    id: 'cricket',
    group: 'hoppers',
    name: 'Chord',
    species: 'Cricket',
    desc: 'Midnight jumper with oversized spring hind legs.',
    color: '#1f2937',
    accent: '#6366f1',
    eyeColor: '#c7d2fe',
    pattern: 'cricket',
    traits: { hopperLegs: true, longAntennae: true },
    iridescence: 0.55,
    tailGlow: 0x818cf8,
    coinCost: 800,
    tokensNeeded: 7,
  },
  {
    id: 'grasshopper',
    group: 'hoppers',
    name: 'Vault',
    species: 'Grasshopper',
    desc: 'Bright jade powerhouse built for monster leaps.',
    color: '#16a34a',
    accent: '#bef264',
    eyeColor: '#fef08a',
    pattern: 'grasshopper',
    traits: { hopperLegs: true },
    iridescence: 0.62,
    tailGlow: 0xa3e635,
    coinCost: 1100,
    tokensNeeded: 9,
  },
];

export function getCharacterById(id) {
  return CREW_CHARACTERS.find((c) => c.id === id) || CREW_CHARACTERS[0];
}

export const UPGRADE_DEFS = [
  {
    id: 'jetpack',
    name: 'Jetpack',
    icon: '🚀',
    desc: 'Fly high above all trains & crows',
    baseDuration: 6.0,
    perLevel: 1.8,
    costs: [150, 320, 620, 1050],
  },
  {
    id: 'magnet',
    name: 'Coin Magnet',
    icon: '🧲',
    desc: 'Pull coins across all 3 lanes',
    baseDuration: 7.5,
    perLevel: 2.2,
    costs: [120, 260, 520, 900],
  },
  {
    id: 'sneakers',
    name: 'Super Sneakers',
    icon: '👟',
    desc: 'Jump higher over trains & spires',
    baseDuration: 8.0,
    perLevel: 2.2,
    costs: [120, 260, 520, 900],
  },
  {
    id: 'double',
    name: '2x Multiplier',
    icon: '✖️',
    desc: 'Doubles all points while active',
    baseDuration: 8.5,
    perLevel: 2.5,
    costs: [160, 340, 650, 1100],
  },
  {
    id: 'pogo',
    name: 'Pogo Stick',
    icon: '🦘',
    desc: 'Launch skyward gathering coin arcs',
    baseDuration: 5.0,
    perLevel: 1.5,
    costs: [140, 300, 580, 980],
  },
];

export function getUpgradeDuration(upgradeId, level = 1) {
  const def = UPGRADE_DEFS.find((u) => u.id === upgradeId);
  if (!def) return 6;
  return def.baseDuration + (Math.max(1, level) - 1) * def.perLevel;
}

export const SHOP_CONSUMABLES = [
  { id: 'hoverboard', name: 'Hoverboard', icon: '🛹', desc: 'Crash shield! Press B to activate.', price: 120, qty: 1 },
  { id: 'hoverpack', name: 'Board Pack (×5)', icon: '🛡️', desc: 'Save on crash protection boards.', price: 500, qty: 5 },
  { id: 'mysterybox', name: 'Mystery Box', icon: '🎁', desc: 'Coins, boards, keys or bug tokens!', price: 250, qty: 1 },
  { id: 'key', name: 'Revive Key', icon: '🔑', desc: 'Save yourself after crashing.', price: 400, qty: 1 },
];

export const DAILY_WORDS = [
  'WIRE',
  'BUGS',
  'CROW',
  'RUSH',
  'BOLT',
  'GLIDE',
  'STORM',
  'TURBO',
  'NITRO',
  'SPARK',
  'SPEED',
  'CLOUD',
  'SURGE',
  'FLYER',
];

export function getTodayWordInfo() {
  const d = new Date();
  const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const hash = d.getFullYear() * 372 + (d.getMonth() + 1) * 31 + d.getDate();
  return {
    dateKey,
    word: DAILY_WORDS[hash % DAILY_WORDS.length],
  };
}

export const MISSION_POOL = [
  { type: 'coins', target: 30, label: 'Collect 30 Coins', icon: '🪙', rewardCoins: 100 },
  { type: 'coins', target: 80, label: 'Collect 80 Coins', icon: '🪙', rewardCoins: 200 },
  { type: 'jumps', target: 12, label: 'Jump 12 Times', icon: '⬆️', rewardCoins: 90 },
  { type: 'jumps', target: 25, label: 'Jump 25 Times', icon: '⬆️', rewardCoins: 160 },
  { type: 'dodges', target: 4, label: 'Close-Call 4 Crows', icon: '🦅', rewardCoins: 180 },
  { type: 'distance', target: 350, label: 'Run 350m in Total', icon: '📏', rewardCoins: 140 },
  { type: 'distance', target: 750, label: 'Run 750m in Total', icon: '📏', rewardCoins: 240 },
  { type: 'powerups', target: 3, label: 'Grab 3 Power-Ups', icon: '⚡', rewardCoins: 150 },
  { type: 'hoverboards', target: 1, label: 'Use a Hoverboard', icon: '🛹', rewardCoins: 120 },
  { type: 'mystery', target: 1, label: 'Open a Mystery Box', icon: '🎁', rewardCoins: 160 },
  { type: 'boosts', target: 2, label: 'Hit 2 Boosts / Rings', icon: '🔥', rewardCoins: 150 },
];

export function pickNewMission(existingTypes = []) {
  const pool = MISSION_POOL.filter((m) => !existingTypes.includes(m.type));
  const src = pool.length > 0 ? pool : MISSION_POOL;
  const tpl = src[Math.floor(Math.random() * src.length)];
  return {
    id: `${Date.now()}-${Math.floor(Math.random() * 10000)}`,
    type: tpl.type,
    target: tpl.target,
    progress: 0,
    label: tpl.label,
    icon: tpl.icon,
    rewardCoins: tpl.rewardCoins,
  };
}

export function rollMysteryBoxReward(unlockedIds = ['ladybug']) {
  const locked = CREW_CHARACTERS.filter((c) => !unlockedIds.includes(c.id));
  const r = Math.random();
  if (r < 0.34) {
    const coins = 120 + Math.floor(Math.random() * 180);
    return { kind: 'coins', amount: coins, icon: '🪙', label: `${coins} Coins`, accent: '#fbbf24' };
  }
  if (r < 0.56) {
    const boards = Math.random() < 0.35 ? 2 : 1;
    return { kind: 'hoverboards', amount: boards, icon: '🛹', label: `${boards} Hoverboard${boards > 1 ? 's' : ''}`, accent: '#38bdf8' };
  }
  if (r < 0.72) {
    const keys = Math.random() < 0.25 ? 2 : 1;
    return { kind: 'keys', amount: keys, icon: '🔑', label: `${keys} Revive Key${keys > 1 ? 's' : ''}`, accent: '#a78bfa' };
  }
  if (locked.length > 0) {
    const target = locked[Math.floor(Math.random() * locked.length)];
    const qty = Math.random() < 0.35 ? 2 : 1;
    return {
      kind: 'token',
      characterId: target.id,
      amount: qty,
      icon: '🎟️',
      label: `${qty} ${target.name} Token${qty > 1 ? 's' : ''}`,
      accent: target.color,
    };
  }
  const jackpot = 420;
  return { kind: 'coins', amount: jackpot, icon: '💎', label: `${jackpot} Coin Jackpot!`, accent: '#34d399' };
}

// ==================== 15 DAILY QUESTS (24-HOUR REFRESH) ====================
export const DAILY_RESET_MS = 24 * 60 * 60 * 1000;
export const WEEKLY_RESET_MS = 7 * 24 * 60 * 60 * 1000;

export function generateDailyQuests() {
  const defs = [
    { type: 'runs', target: 1, label: 'Play 1 Run', icon: '▶️', coins: 60 },
    { type: 'coins', target: 40, label: 'Collect 40 Coins', icon: '🪙', coins: 80 },
    { type: 'coins', target: 120, label: 'Collect 120 Coins', icon: '🪙', coins: 150, boards: 1 },
    { type: 'jumps', target: 15, label: 'Jump 15 Times', icon: '⬆️', coins: 75 },
    { type: 'slides', target: 10, label: 'Slide 10 Times', icon: '⬇️', coins: 75 },
    { type: 'distance', target: 400, label: 'Run 400m Total', icon: '📏', coins: 100 },
    { type: 'distance', target: 1000, label: 'Run 1,000m Total', icon: '📏', coins: 180, boards: 1 },
    { type: 'dodges', target: 5, label: 'Close-Call 5 Crows', icon: '🦅', coins: 140 },
    { type: 'powerups', target: 3, label: 'Collect 3 Power-Ups', icon: '⚡', coins: 120 },
    { type: 'boosts', target: 3, label: 'Hit 3 Boosts or Rings', icon: '🔥', coins: 120 },
    { type: 'hoverboards', target: 1, label: 'Activate 1 Hoverboard', icon: '🛹', coins: 100 },
    { type: 'mystery', target: 1, label: 'Open 1 Mystery Box', icon: '🎁', coins: 130 },
    { type: 'letters', target: 2, label: 'Grab 2 Daily Word Letters', icon: '🔤', coins: 150 },
    { type: 'score', target: 5000, label: 'Earn 5,000 Score Total', icon: '🏆', coins: 160, keys: 1 },
    { type: 'runs', target: 3, label: 'Complete 3 Runs Today', icon: '🔁', coins: 200, box: 1 },
  ];
  return defs.map((d, i) => ({
    id: `dq-${i + 1}`,
    ...d,
    progress: 0,
    claimed: false,
  }));
}

// ==================== 45 WEEKLY QUESTS (7-DAY REFRESH) ====================
export function generateWeeklyQuests() {
  const defs = [
    // Runs & Score
    { type: 'runs', target: 5, label: 'Play 5 Runs', icon: '▶️', coins: 150 },
    { type: 'runs', target: 12, label: 'Play 12 Runs', icon: '▶️', coins: 280, boards: 2 },
    { type: 'runs', target: 25, label: 'Play 25 Runs', icon: '🔁', coins: 500, keys: 1 },
    { type: 'score', target: 15000, label: 'Score 15,000 Total', icon: '🏆', coins: 220 },
    { type: 'score', target: 45000, label: 'Score 45,000 Total', icon: '🏆', coins: 400, boards: 2 },
    { type: 'score', target: 100000, label: 'Score 100,000 Total', icon: '👑', coins: 750, keys: 2 },

    // Coins
    { type: 'coins', target: 200, label: 'Collect 200 Coins', icon: '🪙', coins: 160 },
    { type: 'coins', target: 500, label: 'Collect 500 Coins', icon: '🪙', coins: 300, boards: 1 },
    { type: 'coins', target: 1000, label: 'Collect 1,000 Coins', icon: '🪙', coins: 520, keys: 1 },
    { type: 'coins', target: 2000, label: 'Collect 2,000 Coins', icon: '💎', coins: 900, box: 1 },

    // Distance
    { type: 'distance', target: 1500, label: 'Travel 1,500m', icon: '📏', coins: 200 },
    { type: 'distance', target: 4000, label: 'Travel 4,000m', icon: '📏', coins: 360, boards: 1 },
    { type: 'distance', target: 8000, label: 'Travel 8,000m', icon: '📏', coins: 600, keys: 1 },
    { type: 'distance', target: 15000, label: 'Travel 15,000m', icon: '🌍', coins: 1000, box: 1 },

    // Movement & Skills
    { type: 'jumps', target: 40, label: 'Jump 40 Times', icon: '⬆️', coins: 150 },
    { type: 'jumps', target: 100, label: 'Jump 100 Times', icon: '⬆️', coins: 280, boards: 1 },
    { type: 'jumps', target: 220, label: 'Jump 220 Times', icon: '🦘', coins: 480, keys: 1 },
    { type: 'slides', target: 30, label: 'Slide 30 Times', icon: '⬇️', coins: 150 },
    { type: 'slides', target: 80, label: 'Slide 80 Times', icon: '⬇️', coins: 280, boards: 1 },
    { type: 'slides', target: 160, label: 'Slide 160 Times', icon: '💨', coins: 460 },

    // Crows & Close Calls
    { type: 'dodges', target: 10, label: 'Close-Call 10 Crows', icon: '🦅', coins: 220 },
    { type: 'dodges', target: 25, label: 'Close-Call 25 Crows', icon: '🦅', coins: 420, boards: 2 },
    { type: 'dodges', target: 50, label: 'Close-Call 50 Crows', icon: '🦅', coins: 780, keys: 2 },

    // Power-Ups (General + Specific!)
    { type: 'powerups', target: 10, label: 'Grab 10 Power-Ups', icon: '⚡', coins: 220 },
    { type: 'powerups', target: 25, label: 'Grab 25 Power-Ups', icon: '⚡', coins: 450, boards: 1 },
    { type: 'powerups', target: 50, label: 'Grab 50 Power-Ups', icon: '⚡', coins: 800, box: 1 },
    { type: 'jetpack', target: 4, label: 'Use Jetpack 4 Times', icon: '🚀', coins: 240 },
    { type: 'magnet', target: 5, label: 'Use Coin Magnet 5 Times', icon: '🧲', coins: 220 },
    { type: 'sneakers', target: 5, label: 'Use Super Sneakers 5 Times', icon: '👟', coins: 220 },
    { type: 'double', target: 5, label: 'Use 2x Multiplier 5 Times', icon: '✖️', coins: 240 },
    { type: 'pogo', target: 4, label: 'Use Pogo Stick 4 Times', icon: '🦘', coins: 240 },

    // Boosts, Hoverboards, Mystery Boxes, Revives & Words
    { type: 'boosts', target: 10, label: 'Hit 10 Boosts / Rings', icon: '🔥', coins: 260 },
    { type: 'boosts', target: 25, label: 'Hit 25 Boosts / Rings', icon: '🔥', coins: 520, keys: 1 },
    { type: 'hoverboards', target: 3, label: 'Use 3 Hoverboards', icon: '🛹', coins: 200 },
    { type: 'hoverboards', target: 8, label: 'Use 8 Hoverboards', icon: '🛡️', coins: 420, boards: 2 },
    { type: 'mystery', target: 3, label: 'Open 3 Mystery Boxes', icon: '🎁', coins: 260 },
    { type: 'mystery', target: 8, label: 'Open 8 Mystery Boxes', icon: '🎁', coins: 550, keys: 1 },
    { type: 'letters', target: 6, label: 'Collect 6 Word Letters', icon: '🔤', coins: 300, boards: 1 },
    { type: 'letters', target: 15, label: 'Collect 15 Word Letters', icon: '📖', coins: 650, box: 1 },
    { type: 'revives', target: 1, label: 'Revive With a Key Once', icon: '🔑', coins: 250, boards: 2 },

    // All 7 Mode Mastery Quests!
    { type: 'mode_wire', target: 300, label: 'Run 300m on Power Wires', icon: '🪰', coins: 260 },
    { type: 'mode_jetski', target: 300, label: 'Ride 300m on Jet Ski', icon: '🚤', coins: 260 },
    { type: 'mode_subway', target: 300, label: 'Surf 300m in Subway', icon: '🚆', coins: 260 },
    { type: 'mode_highway', target: 300, label: 'Drift 300m on Highway', icon: '🏎️', coins: 260 },
    { type: 'mode_sky', target: 300, label: 'Soar 300m as Sky Glider', icon: '🦅', coins: 260 },
  ];
  // Exactly 45 weekly quests!
  return defs.map((d, i) => ({
    id: `wq-${i + 1}`,
    ...d,
    progress: 0,
    claimed: false,
  }));
}

export function formatTimeRemaining(ms) {
  const clamped = Math.max(0, ms);
  const totalSec = Math.floor(clamped / 1000);
  const days = Math.floor(totalSec / 86400);
  const hrs = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  if (days > 0) return `${days}d ${hrs}h`;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}
