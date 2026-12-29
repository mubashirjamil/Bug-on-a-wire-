import {
  CREW_CHARACTERS,
  UPGRADE_DEFS,
  DAILY_RESET_MS,
  WEEKLY_RESET_MS,
  generateDailyQuests,
  generateWeeklyQuests,
  getTodayWordInfo,
  pickNewMission,
  rollMysteryBoxReward,
} from './progression.js';

const STORAGE_KEY = 'bug_on_a_wire_save_v2';

function makeDefaultSave() {
  const { dateKey, word } = getTodayWordInfo();
  const missions = [];
  const used = [];
  for (let i = 0; i < 3; i++) {
    const m = pickNewMission(used);
    used.push(m.type);
    missions.push(m);
  }
  return {
    bestScore: 0,
    highestLevel: 1,
    muted: false,
    leaderboard: [],
    coins: 200,
    keys: 2,
    hoverboards: 3,
    unlockedCharacters: ['ladybug'],
    selectedCharacter: 'ladybug',
    tokens: {},
    upgrades: {
      jetpack: 1,
      magnet: 1,
      sneakers: 1,
      double: 1,
      pogo: 1,
    },
    baseMultiplier: 1,
    missions,
    dailyWord: {
      dateKey,
      word,
      collected: [], // array of collected letter indices
      completed: false,
    },
    dailyQuests: {
      resetAt: Date.now() + DAILY_RESET_MS,
      quests: generateDailyQuests(),
    },
    weeklyQuests: {
      resetAt: Date.now() + WEEKLY_RESET_MS,
      quests: generateWeeklyQuests(),
    },
  };
}

export class StorageManager {
  constructor() {
    this.data = this.load();
    this._checkDailyReset();
  }

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem('bug_on_a_wire_save_v1');
      if (!raw) return makeDefaultSave();
      const parsed = JSON.parse(raw);
      const base = makeDefaultSave();
      return {
        ...base,
        ...parsed,
        leaderboard: Array.isArray(parsed.leaderboard) ? parsed.leaderboard.slice(0, 5) : [],
        unlockedCharacters: Array.isArray(parsed.unlockedCharacters) && parsed.unlockedCharacters.length > 0
          ? parsed.unlockedCharacters
          : ['ladybug'],
        tokens: parsed.tokens && typeof parsed.tokens === 'object' ? parsed.tokens : {},
        upgrades: { ...base.upgrades, ...(parsed.upgrades || {}) },
        missions: Array.isArray(parsed.missions) && parsed.missions.length === 3 ? parsed.missions : base.missions,
        dailyWord: parsed.dailyWord || base.dailyWord,
        dailyQuests: parsed.dailyQuests && Array.isArray(parsed.dailyQuests.quests) && parsed.dailyQuests.quests.length === 15
          ? parsed.dailyQuests
          : base.dailyQuests,
        weeklyQuests: parsed.weeklyQuests && Array.isArray(parsed.weeklyQuests.quests) && parsed.weeklyQuests.quests.length === 45
          ? parsed.weeklyQuests
          : base.weeklyQuests,
        baseMultiplier: Math.min(30, Math.max(1, Number(parsed.baseMultiplier) || 1)),
        coins: Number.isFinite(Number(parsed.coins)) ? Number(parsed.coins) : base.coins,
        keys: Number.isFinite(Number(parsed.keys)) ? Number(parsed.keys) : base.keys,
        hoverboards: Number.isFinite(Number(parsed.hoverboards)) ? Number(parsed.hoverboards) : base.hoverboards,
      };
    } catch {
      return makeDefaultSave();
    }
  }

  _checkDailyReset() {
    const today = getTodayWordInfo();
    let dirty = false;
    if (!this.data.dailyWord || this.data.dailyWord.dateKey !== today.dateKey) {
      this.data.dailyWord = {
        dateKey: today.dateKey,
        word: today.word,
        collected: [],
        completed: false,
      };
      dirty = true;
    }
    const now = Date.now();
    if (!this.data.dailyQuests || now >= (this.data.dailyQuests.resetAt || 0)) {
      this.data.dailyQuests = {
        resetAt: now + DAILY_RESET_MS,
        quests: generateDailyQuests(),
      };
      dirty = true;
    }
    if (!this.data.weeklyQuests || now >= (this.data.weeklyQuests.resetAt || 0)) {
      this.data.weeklyQuests = {
        resetAt: now + WEEKLY_RESET_MS,
        quests: generateWeeklyQuests(),
      };
      dirty = true;
    }
    if (dirty) this.save();
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // ignore quota errors
    }
  }

  // ---- Scores & Leaderboard ----
  getBestScore() { return this.data.bestScore; }
  getHighestLevel() { return Math.min(5, Math.max(1, this.data.highestLevel)); }
  isMuted() { return this.data.muted; }
  setMuted(muted) { this.data.muted = Boolean(muted); this.save(); }
  getLeaderboard() { return this.data.leaderboard; }

  unlockLevel(level) {
    if (level > this.data.highestLevel) {
      this.data.highestLevel = Math.min(5, level);
      this.save();
    }
  }

  recordRun({ score, level, distance, closeCalls }) {
    const cleanScore = Math.max(0, Math.floor(score));
    const isNewBest = cleanScore > this.data.bestScore;
    if (isNewBest) this.data.bestScore = cleanScore;
    if (level > this.data.highestLevel) this.data.highestLevel = Math.min(5, level);

    const entry = {
      id: `${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      score: cleanScore,
      level,
      distance: Math.floor(distance),
      closeCalls,
      date: new Date().toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    };

    if (cleanScore > 0) {
      this.data.leaderboard.push(entry);
      this.data.leaderboard.sort((a, b) => b.score - a.score);
      this.data.leaderboard = this.data.leaderboard.slice(0, 5);
    }

    this.save();
    return { isNewBest, entryId: entry.id, leaderboard: this.data.leaderboard };
  }

  clearScores() {
    this.data.bestScore = 0;
    this.data.leaderboard = [];
    this.save();
  }

  // ---- Economy (Coins, Keys, Hoverboards) ----
  getCoins() { return this.data.coins; }
  addCoins(n) {
    this.data.coins = Math.max(0, this.data.coins + Math.floor(n));
    this.save();
    return this.data.coins;
  }
  spendCoins(n) {
    if (this.data.coins < n) return false;
    this.data.coins -= n;
    this.save();
    return true;
  }

  getKeys() { return this.data.keys; }
  addKeys(n) { this.data.keys = Math.max(0, this.data.keys + n); this.save(); }
  spendKeys(n) {
    if (this.data.keys < n) return false;
    this.data.keys -= n;
    this.save();
    return true;
  }

  getHoverboards() { return this.data.hoverboards; }
  addHoverboards(n) { this.data.hoverboards = Math.max(0, this.data.hoverboards + n); this.save(); }
  consumeHoverboard() {
    if (this.data.hoverboards <= 0) return false;
    this.data.hoverboards -= 1;
    this.save();
    return true;
  }

  // ---- Core Crew Characters ----
  getSelectedCharacter() { return this.data.selectedCharacter; }
  getUnlockedCharacters() { return this.data.unlockedCharacters; }
  getTokens(charId) { return this.data.tokens[charId] || 0; }

  selectCharacter(charId) {
    if (!this.data.unlockedCharacters.includes(charId)) return false;
    this.data.selectedCharacter = charId;
    this.save();
    return true;
  }

  unlockCharacterWithCoins(charId) {
    const def = CREW_CHARACTERS.find((c) => c.id === charId);
    if (!def || this.data.unlockedCharacters.includes(charId)) return false;
    if (!this.spendCoins(def.coinCost)) return false;
    this.data.unlockedCharacters.push(charId);
    this.data.selectedCharacter = charId;
    this.save();
    return true;
  }

  unlockCharacterWithTokens(charId) {
    const def = CREW_CHARACTERS.find((c) => c.id === charId);
    if (!def || this.data.unlockedCharacters.includes(charId)) return false;
    if ((this.data.tokens[charId] || 0) < def.tokensNeeded) return false;
    this.data.tokens[charId] -= def.tokensNeeded;
    this.data.unlockedCharacters.push(charId);
    this.data.selectedCharacter = charId;
    this.save();
    return true;
  }

  // ---- Power-Up Upgrades ----
  getUpgradeLevel(id) { return this.data.upgrades[id] || 1; }
  buyUpgrade(id) {
    const def = UPGRADE_DEFS.find((u) => u.id === id);
    if (!def) return false;
    const lvl = this.getUpgradeLevel(id);
    if (lvl >= 5) return false;
    const cost = def.costs[lvl - 1];
    if (!this.spendCoins(cost)) return false;
    this.data.upgrades[id] = lvl + 1;
    this.save();
    return true;
  }

  // ---- Mystery Box ----
  openMysteryBox() {
    const reward = rollMysteryBoxReward(this.data.unlockedCharacters);
    if (reward.kind === 'coins') {
      this.addCoins(reward.amount);
    } else if (reward.kind === 'hoverboards') {
      this.addHoverboards(reward.amount);
    } else if (reward.kind === 'keys') {
      this.addKeys(reward.amount);
    } else if (reward.kind === 'token') {
      this.data.tokens[reward.characterId] = (this.data.tokens[reward.characterId] || 0) + reward.amount;
      this.save();
    }
    this.recordMissionEvent('mystery', 1);
    return reward;
  }

  // ---- Missions & Base Score Multiplier (up to 30x!) ----
  getBaseMultiplier() { return this.data.baseMultiplier; }
  getMissions() { return this.data.missions; }

  recordMissionEvent(type, amount = 1) {
    this._checkDailyReset();
    let completed = [];
    for (let i = 0; i < this.data.missions.length; i++) {
      const m = this.data.missions[i];
      if (m.type !== type) continue;
      m.progress = Math.min(m.target, m.progress + amount);
      if (m.progress >= m.target) {
        this.data.coins += m.rewardCoins;
        const oldMult = this.data.baseMultiplier;
        this.data.baseMultiplier = Math.min(30, this.data.baseMultiplier + 1);
        completed.push({ ...m, newMultiplier: this.data.baseMultiplier, multIncreased: this.data.baseMultiplier > oldMult });
        const otherTypes = this.data.missions.filter((_, idx) => idx !== i).map((x) => x.type);
        this.data.missions[i] = pickNewMission(otherTypes);
      }
    }

    // Advance matching 15 Daily Quests & 45 Weekly Quests simultaneously!
    let questDirty = false;
    for (const q of this.data.dailyQuests.quests) {
      if (!q.claimed && q.type === type && q.progress < q.target) {
        q.progress = Math.min(q.target, q.progress + amount);
        questDirty = true;
      }
    }
    for (const q of this.data.weeklyQuests.quests) {
      if (!q.claimed && q.type === type && q.progress < q.target) {
        q.progress = Math.min(q.target, q.progress + amount);
        questDirty = true;
      }
    }

    if (completed.length > 0 || questDirty || amount > 0) this.save();
    return completed;
  }

  // ---- Daily (15) & Weekly (45) Quests ----
  getDailyQuests() {
    this._checkDailyReset();
    return this.data.dailyQuests;
  }

  getWeeklyQuests() {
    this._checkDailyReset();
    return this.data.weeklyQuests;
  }

  getClaimableQuestCount() {
    this._checkDailyReset();
    const d = this.data.dailyQuests.quests.filter((q) => !q.claimed && q.progress >= q.target).length;
    const w = this.data.weeklyQuests.quests.filter((q) => !q.claimed && q.progress >= q.target).length;
    return { daily: d, weekly: w, total: d + w };
  }

  claimQuest(scope, questId) {
    this._checkDailyReset();
    const bucket = scope === 'weekly' ? this.data.weeklyQuests.quests : this.data.dailyQuests.quests;
    const q = bucket.find((x) => x.id === questId);
    if (!q || q.claimed || q.progress < q.target) return null;
    q.claimed = true;
    const rewards = { coins: q.coins || 0, boards: q.boards || 0, keys: q.keys || 0, boxReward: null };
    if (rewards.coins) this.data.coins += rewards.coins;
    if (rewards.boards) this.data.hoverboards += rewards.boards;
    if (rewards.keys) this.data.keys += rewards.keys;
    if (q.box) rewards.boxReward = this.openMysteryBox();
    this.save();
    return rewards;
  }

  claimAllQuests(scope) {
    this._checkDailyReset();
    const bucket = scope === 'weekly' ? this.data.weeklyQuests.quests : this.data.dailyQuests.quests;
    let count = 0;
    let totalCoins = 0;
    let totalBoards = 0;
    let totalKeys = 0;
    let totalBoxes = 0;
    for (const q of bucket) {
      if (!q.claimed && q.progress >= q.target) {
        q.claimed = true;
        count++;
        if (q.coins) { this.data.coins += q.coins; totalCoins += q.coins; }
        if (q.boards) { this.data.hoverboards += q.boards; totalBoards += q.boards; }
        if (q.keys) { this.data.keys += q.keys; totalKeys += q.keys; }
        if (q.box) { this.openMysteryBox(); totalBoxes += 1; }
      }
    }
    if (count > 0) this.save();
    return { count, totalCoins, totalBoards, totalKeys, totalBoxes };
  }

  // ---- Daily Word Hunt ----
  getDailyWord() {
    this._checkDailyReset();
    return this.data.dailyWord;
  }

  getNextMissingLetter() {
    const dw = this.getDailyWord();
    if (dw.completed) return null;
    for (let i = 0; i < dw.word.length; i++) {
      if (!dw.collected.includes(i)) {
        return { index: i, char: dw.word[i] };
      }
    }
    return null;
  }

  collectDailyLetter(index) {
    const dw = this.getDailyWord();
    if (dw.completed || dw.collected.includes(index)) return { completed: false };
    dw.collected.push(index);
    if (dw.collected.length >= dw.word.length) {
      dw.completed = true;
      this.addCoins(300);
      this.addKeys(1);
      const boxReward = this.openMysteryBox();
      this.save();
      return { completed: true, word: dw.word, bonusCoins: 300, bonusKey: 1, boxReward };
    }
    this.save();
    return { completed: false, collected: dw.collected.length, total: dw.word.length };
  }
}
