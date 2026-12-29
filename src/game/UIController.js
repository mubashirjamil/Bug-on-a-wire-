import { LEVELS_3D } from '../game3d/levels3d.js';
import {
  CREW_CATEGORIES,
  CREW_CHARACTERS,
  UPGRADE_DEFS,
  SHOP_CONSUMABLES,
  getUpgradeDuration,
  formatTimeRemaining,
} from './progression.js';

const SVG_SOUND_ON = `<svg viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
const SVG_SOUND_OFF = `<svg viewBox="0 0 24 24"><path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`;
const SVG_PAUSE = `<svg viewBox="0 0 24 24"><line x1="9" y1="6" x2="9" y2="18"/><line x1="15" y1="6" x2="15" y2="18"/></svg>`;
const SVG_HEART = `<svg viewBox="0 0 24 24"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;

const CAUSE_LABELS = {
  crow: 'CAUGHT BY A CROW',
  train: 'HIT BY A SUBWAY TRAIN',
  traffic: 'WRECKED IN TRAFFIC',
  barrier: 'SMASHED INTO A BARRIER',
  buoy: 'CRASHED INTO A BUOY',
  balloon: 'HIT A SKY BALLOON',
  lava: 'MELTED BY LAVA SPIRE',
  ice: 'SHATTERED ON GLACIER ICE',
  spark: 'ZAPPED ON THE WIRE',
};

const MODE_LABELS = {
  wire: 'WIRE',
  jetski: 'JET SKI',
  subway: 'SUBWAY',
  highway: 'HIGHWAY',
  sky: 'SKY GLIDER',
  lava: 'LAVA',
  ice: 'ICE SLIDE',
};

export class UIController {
  constructor(storage, audio, getEngine) {
    this.storage = storage;
    this.audio = audio;
    this.getEngine = getEngine;
    this.selectedLevel = 1;
    this.selectedMode = 'auto';
    this.bannerTimer = null;

    this.$ = (id) => document.getElementById(id);

    this.els = {
      hud: this.$('hud'),
      score: this.$('hud-score'),
      baseMult: this.$('hud-base-mult'),
      combo: this.$('hud-combo'),
      coins: this.$('hud-coins'),
      keys: this.$('hud-keys'),
      boards: this.$('hud-boards'),
      hsTbody: this.$('hud-hs-tbody'),
      dailyWordHud: this.$('hud-daily-word'),
      newBestPill: this.$('new-best-pill'),
      levelBadge: this.$('hud-level-badge'),
      modeBadge: this.$('hud-mode-badge'),
      levelName: this.$('hud-level-name'),
      distance: this.$('hud-distance'),
      progressFill: this.$('hud-progress-fill'),
      lives: this.$('hud-lives'),
      powerups: this.$('hud-powerups'),
      controlHint: this.$('control-hint'),

      levelBanner: this.$('level-banner'),
      bannerEyebrow: this.$('banner-eyebrow'),
      bannerTitle: this.$('banner-title'),
      bannerSub: this.$('banner-sub'),

      screenTitle: this.$('screen-title'),
      levelPills: this.$('level-pills'),
      modePills: this.$('mode-pills'),
      titleBest: this.$('title-best-summary'),
      titleCoins: this.$('title-coins'),
      titleKeys: this.$('title-keys'),
      titleBoards: this.$('title-boards'),

      modalScores: this.$('modal-scores'),
      leaderboardList: this.$('leaderboard-list'),
      modalCrew: this.$('modal-crew'),
      crewGrid: this.$('crew-grid'),
      modalShop: this.$('modal-shop'),
      shopCoins: this.$('shop-coins'),
      shopItemsGrid: this.$('shop-items-grid'),
      shopUpgradesGrid: this.$('shop-upgrades-grid'),
      modalMissions: this.$('modal-missions'),
      missionsMultVal: this.$('missions-mult-val'),
      missionsList: this.$('missions-list'),
      dailyWordModal: this.$('daily-word-modal'),
      questsBadge: this.$('quests-badge'),
      qpaneMissions: this.$('qpane-missions'),
      qpaneDaily: this.$('qpane-daily'),
      qpaneWeekly: this.$('qpane-weekly'),
      dailyCountdown: this.$('daily-countdown'),
      weeklyCountdown: this.$('weekly-countdown'),
      dailyQuestsList: this.$('daily-quests-list'),
      weeklyQuestsList: this.$('weekly-quests-list'),
      btnClaimAllDaily: this.$('btn-claim-all-daily'),
      btnClaimAllWeekly: this.$('btn-claim-all-weekly'),
      modalMystery: this.$('modal-mystery'),
      mysteryIcon: this.$('mystery-icon'),
      mysteryLabel: this.$('mystery-label'),
      modalRevive: this.$('modal-revive'),
      btnReviveYes: this.$('btn-revive-yes'),
      btnReviveNo: this.$('btn-revive-no'),

      screenPause: this.$('screen-pause'),
      screenGameOver: this.$('screen-gameover'),
      goBadge: this.$('go-badge'),
      goTitle: this.$('go-title'),
      goScore: this.$('go-score'),
      goNewBest: this.$('go-new-best'),
      goLevel: this.$('go-level'),
      goDistance: this.$('go-distance'),
      goCoins: this.$('go-coins'),
      goCombo: this.$('go-combo'),
      goLeaderboard: this.$('go-leaderboard'),

      btnPlay: this.$('btn-play'),
      btnQuality: this.$('btn-quality'),
      btnMute: this.$('btn-mute'),
      btnTitleMute: this.$('btn-title-mute'),
      btnPause: this.$('btn-pause'),
      btnHudBoard: this.$('btn-hud-board'),
      btnTitleScores: this.$('btn-title-scores'),
      btnTitleCrew: this.$('btn-title-crew'),
      btnTitleShop: this.$('btn-title-shop'),
      btnTitleMissions: this.$('btn-title-missions'),
      btnCloseScores: this.$('btn-close-scores'),
      btnScoresOk: this.$('btn-scores-ok'),
      btnClearScores: this.$('btn-clear-scores'),
      btnCloseCrew: this.$('btn-close-crew'),
      btnCloseShop: this.$('btn-close-shop'),
      btnCloseMissions: this.$('btn-close-missions'),
      btnMysteryOk: this.$('btn-mystery-ok'),
      btnResume: this.$('btn-resume'),
      btnPauseRestart: this.$('btn-pause-restart'),
      btnPauseMenu: this.$('btn-pause-menu'),
      btnRetry: this.$('btn-retry'),
      btnGoMenu: this.$('btn-go-menu'),
    };

    this._bindEvents();
    this.syncMuteIcons();
    this.els.btnPause.innerHTML = SVG_PAUSE;
    this.renderLives(3, 3);
    this.refreshTitleMeta();
  }

  _bindEvents() {
    this.els.btnPlay.addEventListener('click', () => {
      this.getEngine()?.startGame(this.selectedLevel, this.selectedMode);
    });

    this.els.btnHudBoard?.addEventListener('click', () => {
      this.getEngine()?.activateHoverboard();
    });

    const qualities = ['ultra', 'high', 'balanced'];
    let qIdx = 0;
    this.els.btnQuality?.addEventListener('click', () => {
      qIdx = (qIdx + 1) % qualities.length;
      const q = qualities[qIdx];
      this.els.btnQuality.textContent = q.toUpperCase();
      this.getEngine()?.setQuality(q);
    });

    this.els.modePills.querySelectorAll('.mode-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.selectedMode = btn.dataset.mode;
        this.els.modePills.querySelectorAll('.mode-pill').forEach((b) => {
          b.classList.toggle('active', b === btn);
        });
        this.getEngine()?.setPreferredMode(this.selectedMode);
      });
    });

    const toggleMute = () => {
      this.audio.unlock();
      const next = !this.storage.isMuted();
      this.storage.setMuted(next);
      this.audio.setMuted(next);
      this.syncMuteIcons();
    };
    this.els.btnMute.addEventListener('click', toggleMute);
    this.els.btnTitleMute.addEventListener('click', toggleMute);

    this.els.btnPause.addEventListener('click', () => this.getEngine()?.togglePause());
    this.els.btnResume.addEventListener('click', () => this.getEngine()?.togglePause());
    this.els.btnPauseRestart.addEventListener('click', () => {
      this.els.screenPause.classList.add('hidden');
      this.getEngine()?.startGame(this.selectedLevel, this.selectedMode);
    });
    this.els.btnPauseMenu.addEventListener('click', () => {
      this.els.screenPause.classList.add('hidden');
      this.getEngine()?.returnToMenu();
    });
    this.els.btnRetry.addEventListener('click', () => {
      this.getEngine()?.startGame(this.selectedLevel, this.selectedMode);
    });
    this.els.btnGoMenu.addEventListener('click', () => this.getEngine()?.returnToMenu());

    // Revive buttons
    this.els.btnReviveYes.addEventListener('click', () => {
      this.els.modalRevive.classList.add('hidden');
      this.getEngine()?.reviveRun();
    });
    this.els.btnReviveNo.addEventListener('click', () => {
      this.els.modalRevive.classList.add('hidden');
      this.getEngine()?.declineRevive();
    });

    // Scores modal
    this.els.btnTitleScores.addEventListener('click', () => {
      this.renderLeaderboard(this.els.leaderboardList, this.storage.getLeaderboard());
      this.els.modalScores.classList.remove('hidden');
    });
    const closeScores = () => this.els.modalScores.classList.add('hidden');
    this.els.btnCloseScores.addEventListener('click', closeScores);
    this.els.btnScoresOk.addEventListener('click', closeScores);
    this.els.btnClearScores.addEventListener('click', () => {
      this.storage.clearScores();
      this.renderLeaderboard(this.els.leaderboardList, []);
      this.refreshTitleMeta();
    });

    // Core Crew modal
    this.els.btnTitleCrew.addEventListener('click', () => {
      this.renderCrew();
      this.els.modalCrew.classList.remove('hidden');
    });
    this.els.btnCloseCrew.addEventListener('click', () => this.els.modalCrew.classList.add('hidden'));

    // Shop & Upgrades modal
    this.els.btnTitleShop.addEventListener('click', () => {
      this.renderShop();
      this.els.modalShop.classList.remove('hidden');
    });
    this.els.btnCloseShop.addEventListener('click', () => this.els.modalShop.classList.add('hidden'));

    // Missions & Daily/Weekly Quests modal
    this._questTab = 'missions';
    this.els.btnTitleMissions.addEventListener('click', () => {
      this.renderMissions();
      this.els.modalMissions.classList.remove('hidden');
    });
    this.els.btnCloseMissions.addEventListener('click', () => this.els.modalMissions.classList.add('hidden'));

    this.els.modalMissions.querySelectorAll('.qtab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._questTab = btn.dataset.qtab;
        this.els.modalMissions.querySelectorAll('.qtab-btn').forEach((b) => b.classList.toggle('active', b === btn));
        this.renderMissions();
      });
    });

    this.els.btnClaimAllDaily.addEventListener('click', () => {
      const res = this.storage.claimAllQuests('daily');
      if (res.count > 0) {
        this.audio.playLevelUp();
        this.showBanner('DAILY REWARDS!', `Claimed ${res.count} Quests`, `+${res.totalCoins}🪙${res.totalBoards ? ` · +${res.totalBoards}🛹` : ''}${res.totalKeys ? ` · +${res.totalKeys}🔑` : ''}`);
      }
      this.renderMissions();
      this.refreshTitleMeta();
    });

    this.els.btnClaimAllWeekly.addEventListener('click', () => {
      const res = this.storage.claimAllQuests('weekly');
      if (res.count > 0) {
        this.audio.playLevelUp();
        this.showBanner('WEEKLY REWARDS!', `Claimed ${res.count} Quests`, `+${res.totalCoins}🪙${res.totalBoards ? ` · +${res.totalBoards}🛹` : ''}${res.totalKeys ? ` · +${res.totalKeys}🔑` : ''}`);
      }
      this.renderMissions();
      this.refreshTitleMeta();
    });

    // Mystery reveal OK
    this.els.btnMysteryOk.addEventListener('click', () => {
      this.els.modalMystery.classList.add('hidden');
      this.refreshTitleMeta();
    });

    // Close modals on backdrop click
    [this.els.modalScores, this.els.modalCrew, this.els.modalShop, this.els.modalMissions].forEach((m) => {
      m.addEventListener('click', (e) => {
        if (e.target === m) m.classList.add('hidden');
      });
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        [this.els.modalScores, this.els.modalCrew, this.els.modalShop, this.els.modalMissions, this.els.modalMystery].forEach((m) => m.classList.add('hidden'));
      }
    });
  }

  syncMuteIcons() {
    const icon = this.storage.isMuted() ? SVG_SOUND_OFF : SVG_SOUND_ON;
    this.els.btnMute.innerHTML = icon;
    this.els.btnTitleMute.innerHTML = icon;
  }

  refreshTitleMeta() {
    const best = this.storage.getBestScore();
    const highest = this.storage.getHighestLevel();
    this.els.titleCoins.textContent = this.storage.getCoins().toLocaleString();
    this.els.titleKeys.textContent = this.storage.getKeys();
    this.els.titleBoards.textContent = this.storage.getHoverboards();
    this.els.titleBest.textContent = `BEST: ${best.toLocaleString()}  ·  MULTIPLIER: ${this.storage.getBaseMultiplier()}×  ·  LVL ${highest}`;
    const claimable = this.storage.getClaimableQuestCount();
    if (this.els.questsBadge) {
      this.els.questsBadge.textContent = String(claimable.total);
      this.els.questsBadge.classList.toggle('hidden', claimable.total === 0);
    }
    if (this.selectedLevel > highest) this.selectedLevel = 1;

    this.els.levelPills.innerHTML = '';
    LEVELS_3D.forEach((lvl) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'lvl-pill' + (lvl.id === this.selectedLevel ? ' active' : '');
      const locked = lvl.id > highest;
      btn.disabled = locked;
      btn.textContent = locked ? `🔒 ${lvl.id}` : `${lvl.id} · ${lvl.name.split(' ')[0]}`;
      btn.addEventListener('click', () => {
        this.selectedLevel = lvl.id;
        this.refreshTitleMeta();
      });
      this.els.levelPills.appendChild(btn);
    });
  }

  renderCrew(activeCategory = this._crewCategory || 'all') {
    this._crewCategory = activeCategory;
    const unlocked = this.storage.getUnlockedCharacters();
    const selected = this.storage.getSelectedCharacter();
    const coins = this.storage.getCoins();

    this.els.crewGrid.innerHTML = '';

    // Category filter bar spanning full width of crew modal
    const tabs = document.createElement('div');
    tabs.className = 'crew-tabs';
    CREW_CATEGORIES.forEach((cat) => {
      const tb = document.createElement('button');
      tb.type = 'button';
      tb.className = `lvl-pill${cat.id === activeCategory ? ' active' : ''}`;
      tb.textContent = cat.label;
      tb.addEventListener('click', () => this.renderCrew(cat.id));
      tabs.appendChild(tb);
    });
    this.els.crewGrid.appendChild(tabs);

    const list = activeCategory === 'all'
      ? CREW_CHARACTERS
      : CREW_CHARACTERS.filter((c) => c.group === activeCategory);

    list.forEach((c) => {
      const isOwned = unlocked.includes(c.id);
      const isSelected = selected === c.id;
      const tokens = this.storage.getTokens(c.id);

      const card = document.createElement('div');
      card.className = `crew-card${isSelected ? ' selected' : ''}`;
      card.innerHTML = `
        <div class="crew-swatch" style="background:linear-gradient(135deg, ${c.color}, ${c.accent})"></div>
        <div class="crew-name">${c.name}</div>
        <div class="crew-species">${c.species}</div>
        <div class="crew-desc">${c.desc}</div>
        ${!isOwned ? `<div class="crew-token-bar">🎟️ ${tokens}/${c.tokensNeeded} tokens</div>` : ''}
      `;

      if (isOwned) {
        const btn = document.createElement('button');
        btn.className = isSelected ? 'secondary-btn' : 'primary-btn compact-btn';
        btn.textContent = isSelected ? 'Selected ✓' : 'Select';
        btn.disabled = isSelected;
        btn.addEventListener('click', () => {
          this.storage.selectCharacter(c.id);
          this.getEngine()?.setCharacter(c.id);
          this.renderCrew();
        });
        card.appendChild(btn);
      } else {
        if (tokens >= c.tokensNeeded) {
          const btnTok = document.createElement('button');
          btnTok.className = 'primary-btn compact-btn';
          btnTok.textContent = `Unlock (${c.tokensNeeded} 🎟️)`;
          btnTok.addEventListener('click', () => {
            this.storage.unlockCharacterWithTokens(c.id);
            this.getEngine()?.setCharacter(c.id);
            this.renderCrew();
            this.refreshTitleMeta();
          });
          card.appendChild(btnTok);
        }
        const btnCoin = document.createElement('button');
        btnCoin.className = 'secondary-btn';
        btnCoin.disabled = coins < c.coinCost;
        btnCoin.textContent = `Buy ${c.coinCost} 🪙`;
        btnCoin.addEventListener('click', () => {
          if (this.storage.unlockCharacterWithCoins(c.id)) {
            this.audio.playLevelUp();
            this.getEngine()?.setCharacter(c.id);
            this.renderCrew();
            this.refreshTitleMeta();
          }
        });
        card.appendChild(btnCoin);
      }

      this.els.crewGrid.appendChild(card);
    });
  }

  renderShop() {
    const coins = this.storage.getCoins();
    this.els.shopCoins.textContent = coins.toLocaleString();

    this.els.shopItemsGrid.innerHTML = '';
    SHOP_CONSUMABLES.forEach((item) => {
      const card = document.createElement('div');
      card.className = 'shop-card';
      card.innerHTML = `
        <div class="shop-icon">${item.icon}</div>
        <div class="shop-title">${item.name}</div>
        <div class="shop-desc">${item.desc}</div>
      `;
      const btn = document.createElement('button');
      btn.className = 'primary-btn compact-btn';
      btn.disabled = coins < item.price;
      btn.textContent = `${item.price} 🪙`;
      btn.addEventListener('click', () => {
        if (!this.storage.spendCoins(item.price)) return;
        this.audio.playPowerUp();
        if (item.id === 'hoverboard' || item.id === 'hoverpack') {
          this.storage.addHoverboards(item.qty);
        } else if (item.id === 'key') {
          this.storage.addKeys(item.qty);
        } else if (item.id === 'mysterybox') {
          const reward = this.storage.openMysteryBox();
          this.showMysteryReveal(reward);
        }
        this.renderShop();
        this.refreshTitleMeta();
      });
      card.appendChild(btn);
      this.els.shopItemsGrid.appendChild(card);
    });

    this.els.shopUpgradesGrid.innerHTML = '';
    UPGRADE_DEFS.forEach((u) => {
      const lvl = this.storage.getUpgradeLevel(u.id);
      const isMax = lvl >= 5;
      const cost = isMax ? 0 : u.costs[lvl - 1];
      const dur = getUpgradeDuration(u.id, lvl).toFixed(1);
      const pips = Array.from({ length: 5 }, (_, i) => `<span class="upg-pip${i < lvl ? ' filled' : ''}"></span>`).join('');

      const card = document.createElement('div');
      card.className = 'shop-card';
      card.innerHTML = `
        <div class="shop-icon">${u.icon}</div>
        <div class="shop-title">${u.name} · Lv ${lvl}</div>
        <div class="upg-pips">${pips}</div>
        <div class="shop-desc">${u.desc} (${dur}s)</div>
      `;
      const btn = document.createElement('button');
      btn.className = isMax ? 'secondary-btn' : 'primary-btn compact-btn';
      btn.disabled = isMax || coins < cost;
      btn.textContent = isMax ? 'MAXED ✓' : `Upgrade ${cost} 🪙`;
      btn.addEventListener('click', () => {
        if (this.storage.buyUpgrade(u.id)) {
          this.audio.playLevelUp();
          this.renderShop();
          this.refreshTitleMeta();
        }
      });
      card.appendChild(btn);
      this.els.shopUpgradesGrid.appendChild(card);
    });
  }

  renderMissions() {
    const tab = this._questTab || 'missions';
    this.els.qpaneMissions.classList.toggle('hidden', tab !== 'missions');
    this.els.qpaneDaily.classList.toggle('hidden', tab !== 'daily');
    this.els.qpaneWeekly.classList.toggle('hidden', tab !== 'weekly');

    // Multiplier Missions
    this.els.missionsMultVal.textContent = `${this.storage.getBaseMultiplier()}×`;
    this.els.missionsList.innerHTML = this.storage.getMissions().map((m) => {
      const pct = Math.min(100, Math.round((m.progress / m.target) * 100));
      return `
        <div class="mission-row">
          <div style="font-size:20px;">${m.icon}</div>
          <div>
            <div style="font-size:13px;font-weight:700;">${m.label} <span class="mono" style="color:var(--text-dim);font-size:11px;">(${m.progress}/${m.target})</span></div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
          </div>
          <div class="mission-reward">+${m.rewardCoins}🪙<br/>+1× MULT</div>
        </div>
      `;
    }).join('');

    const dw = this.storage.getDailyWord();
    this.els.dailyWordModal.innerHTML = dw.word.split('').map((ch, idx) =>
      `<span class="dw-tile${dw.collected.includes(idx) ? ' got' : ''}">${ch}</span>`
    ).join('');

    // 15 Daily Quests (24h reset)
    const dq = this.storage.getDailyQuests();
    this.els.dailyCountdown.textContent = `Resets in ${formatTimeRemaining(dq.resetAt - Date.now())}`;
    this._renderQuestBucket(this.els.dailyQuestsList, dq.quests, 'daily');
    this.els.btnClaimAllDaily.disabled = dq.quests.filter((q) => !q.claimed && q.progress >= q.target).length === 0;

    // 45 Weekly Quests (7d reset)
    const wq = this.storage.getWeeklyQuests();
    this.els.weeklyCountdown.textContent = `Resets in ${formatTimeRemaining(wq.resetAt - Date.now())}`;
    this._renderQuestBucket(this.els.weeklyQuestsList, wq.quests, 'weekly');
    this.els.btnClaimAllWeekly.disabled = wq.quests.filter((q) => !q.claimed && q.progress >= q.target).length === 0;
  }

  _renderQuestBucket(container, quests, scope) {
    container.innerHTML = '';
    quests.forEach((q) => {
      const done = q.progress >= q.target;
      const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
      const rewardParts = [`+${q.coins}🪙`];
      if (q.boards) rewardParts.push(`+${q.boards}🛹`);
      if (q.keys) rewardParts.push(`+${q.keys}🔑`);
      if (q.box) rewardParts.push(`+1🎁`);

      const row = document.createElement('div');
      row.className = `mission-row${q.claimed ? ' claimed' : (done ? ' ready' : '')}`;
      row.innerHTML = `
        <div style="font-size:19px;">${q.icon}</div>
        <div>
          <div style="font-size:13px;font-weight:700;">${q.label} <span class="mono" style="color:var(--text-dim);font-size:11px;">(${q.progress}/${q.target})</span></div>
          <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
        </div>
      `;

      const right = document.createElement('div');
      right.className = 'mission-reward';
      if (q.claimed) {
        right.innerHTML = `<span style="color:#34d399;">CLAIMED ✓</span>`;
      } else if (done) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'claim-btn';
        btn.textContent = `CLAIM ${rewardParts[0]}`;
        btn.addEventListener('click', () => {
          const res = this.storage.claimQuest(scope, q.id);
          if (res) {
            this.audio.playLevelUp();
            if (res.boxReward) this.showMysteryReveal(res.boxReward);
            this.renderMissions();
            this.refreshTitleMeta();
          }
        });
        right.appendChild(btn);
      } else {
        right.innerHTML = rewardParts.join(' ');
      }
      row.appendChild(right);
      container.appendChild(row);
    });
  }

  showMysteryReveal(reward) {
    this.els.mysteryIcon.textContent = reward.icon || '🎁';
    this.els.mysteryLabel.textContent = reward.label || 'Reward!';
    this.els.modalMystery.classList.remove('hidden');
  }

  renderHudHighScoreTable(leaderboard, currentScore, currentLevel) {
    // Combine saved Top 5 + live player entry so you see yourself climbing the table in real time!
    const rows = (leaderboard || []).map((r) => ({ score: r.score, level: r.level, isPlayer: false }));
    rows.push({ score: currentScore, level: currentLevel, isPlayer: true });
    rows.sort((a, b) => b.score - a.score);
    const top = rows.slice(0, 5);

    this.els.hsTbody.innerHTML = top.map((r, i) => `
      <tr class="${r.isPlayer ? 'is-player' : (i === 0 ? 'is-top' : '')}">
        <td>${i + 1}</td>
        <td>${r.isPlayer ? 'YOU ' : ''}${r.score.toLocaleString()}</td>
        <td>L${r.level}</td>
      </tr>
    `).join('');
  }

  handleEvent(type, data) {
    switch (type) {
      case 'menu':
        this.els.hud.classList.add('hidden');
        this.els.controlHint.classList.add('hidden');
        this.els.screenPause.classList.add('hidden');
        this.els.screenGameOver.classList.add('hidden');
        this.els.modalRevive.classList.add('hidden');
        this.els.screenTitle.classList.remove('hidden');
        this.refreshTitleMeta();
        break;

      case 'gameStart':
        this.els.screenTitle.classList.add('hidden');
        this.els.modalScores.classList.add('hidden');
        this.els.modalCrew.classList.add('hidden');
        this.els.modalShop.classList.add('hidden');
        this.els.modalMissions.classList.add('hidden');
        this.els.screenPause.classList.add('hidden');
        this.els.screenGameOver.classList.add('hidden');
        this.els.modalRevive.classList.add('hidden');
        this.els.newBestPill.classList.add('hidden');
        this.els.hud.classList.remove('hidden');
        this.els.controlHint.classList.remove('hidden', 'fade-out');
        this.showBanner(`LEVEL ${data.level}`, data.levelName, data.subtitle);
        break;

      case 'hud':
        this.els.score.textContent = data.score.toLocaleString();
        this.els.baseMult.textContent = `${data.baseMultiplier}×`;
        this.els.coins.textContent = data.coins.toLocaleString();
        this.els.keys.textContent = data.keys;
        this.els.boards.textContent = data.hoverboards;
        if (data.combo > 1) {
          this.els.combo.textContent = `x${data.combo}`;
          this.els.combo.classList.remove('hidden');
        } else {
          this.els.combo.classList.add('hidden');
        }
        this.els.levelBadge.textContent = `LVL ${data.level}`;
        this.els.modeBadge.textContent = MODE_LABELS[data.mode] || data.mode.toUpperCase();
        this.els.modeBadge.className = `mode-badge ${data.mode}`;
        this.els.levelName.textContent = data.levelName;
        this.els.distance.textContent = `${data.distance}m`;
        this.els.progressFill.style.width = `${Math.round(data.progress * 100)}%`;
        this.renderLives(data.lives, data.maxLives);
        this.renderPowerups(data);
        this.renderHudHighScoreTable(data.leaderboard, data.score, data.level);
        if (data.dailyWord) {
          this.els.dailyWordHud.innerHTML = data.dailyWord.word.split('').map((ch, idx) =>
            `<span class="dw-mini${data.dailyWord.collected.includes(idx) ? ' got' : ''}">${ch}</span>`
          ).join('');
        }
        break;

      case 'newBest':
        this.els.newBestPill.classList.remove('hidden');
        break;

      case 'levelUp':
        this.showBanner(`LEVEL ${data.level}`, data.name, data.subtitle);
        break;

      case 'missionDone':
        this.showBanner('MISSION COMPLETE!', data.label, `+${data.rewardCoins} Coins · Multiplier now ${data.newMultiplier}×!`);
        break;

      case 'mysteryOpened':
        this.showBanner('MYSTERY BOX!', data.label, 'Added to your inventory');
        break;

      case 'dailyLetter':
        if (data.completed) {
          this.showBanner('WORD COMPLETE!', data.word, '+300 Coins · +1 Key · Mystery Box!');
        } else {
          this.showBanner('DAILY WORD', `Found "${data.char}"!`, `${data.collected}/${data.total} letters collected`);
        }
        break;

      case 'revivePrompt':
        this.els.btnReviveYes.textContent = `🔑 Revive (${data.keyCost} Key${data.keyCost > 1 ? 's' : ''})`;
        this.els.modalRevive.classList.remove('hidden');
        break;

      case 'revived':
        this.els.modalRevive.classList.add('hidden');
        this.showBanner('SAVED!', 'Back in Action!', 'Crash shield active');
        break;

      case 'hideHint':
        this.els.controlHint.classList.add('fade-out');
        break;

      case 'paused':
        this.els.screenPause.classList.toggle('hidden', !data);
        break;

      case 'toggleMute':
        this.els.btnMute.click();
        break;

      case 'gameOver':
        this.els.controlHint.classList.add('hidden');
        this.els.screenPause.classList.add('hidden');
        this.els.modalRevive.classList.add('hidden');
        this.els.goBadge.textContent = CAUSE_LABELS[data.cause] || 'RUN ENDED';
        this.els.goTitle.textContent = data.isNewBest ? 'Incredible Run!' : 'Run Complete';
        this.els.goScore.textContent = data.score.toLocaleString();
        this.els.goNewBest.classList.toggle('hidden', !data.isNewBest);
        this.els.goLevel.textContent = `${data.level}`;
        this.els.goDistance.textContent = `${data.distance}m`;
        this.els.goCoins.textContent = `${data.runCoins || 0}`;
        this.els.goCombo.textContent = `x${data.maxCombo}`;
        this.renderLeaderboard(this.els.goLeaderboard, data.leaderboard, data.entryId);
        this.els.screenGameOver.classList.remove('hidden');
        break;
    }
  }

  renderLives(lives, maxLives) {
    let html = '';
    for (let i = 0; i < maxLives; i++) {
      html += `<span class="life-heart${i >= lives ? ' lost' : ''}">${SVG_HEART}</span>`;
    }
    if (this.els.lives.dataset.state !== `${lives}/${maxLives}`) {
      this.els.lives.innerHTML = html;
      this.els.lives.dataset.state = `${lives}/${maxLives}`;
    }
  }

  renderPowerups(data) {
    const chips = [];
    if (data.hoverboardTimer > 0.1) chips.push(`<span class="pu-chip board">🛹 ${Math.ceil(data.hoverboardTimer)}s</span>`);
    if (data.jetpackTimer > 0.1) chips.push(`<span class="pu-chip jetpack">🚀 ${Math.ceil(data.jetpackTimer)}s</span>`);
    if (data.pogoTimer > 0.1) chips.push(`<span class="pu-chip pogo">🦘 ${Math.ceil(data.pogoTimer)}s</span>`);
    if (data.sneakersTimer > 0.1) chips.push(`<span class="pu-chip sneakers">👟 ${Math.ceil(data.sneakersTimer)}s</span>`);
    if (data.magnetTimer > 0.1) chips.push(`<span class="pu-chip magnet">🧲 ${Math.ceil(data.magnetTimer)}s</span>`);
    if (data.doubleTimer > 0.1) chips.push(`<span class="pu-chip double">2× ${Math.ceil(data.doubleTimer)}s</span>`);
    const html = chips.join('');
    if (this.els.powerups.dataset.html !== html) {
      this.els.powerups.innerHTML = html;
      this.els.powerups.dataset.html = html;
    }
  }

  showBanner(eyebrow, title, subtitle) {
    const el = this.els.levelBanner;
    this.els.bannerEyebrow.textContent = eyebrow;
    this.els.bannerTitle.textContent = title;
    this.els.bannerSub.textContent = subtitle;
    el.classList.remove('hidden');
    el.style.animation = 'none';
    void el.offsetWidth;
    el.style.animation = '';
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => el.classList.add('hidden'), 2800);
  }

  renderLeaderboard(container, list, highlightId = null) {
    if (!list || list.length === 0) {
      container.innerHTML = `<div class="lb-empty">No runs recorded yet. Hit PLAY to set the first score!</div>`;
      return;
    }
    container.innerHTML = list.map((row, idx) => `
      <div class="lb-row${row.id === highlightId ? ' highlight' : ''}">
        <span class="lb-rank">#${idx + 1}</span>
        <span class="lb-score">${row.score.toLocaleString()}</span>
        <span class="lb-meta">Lvl ${row.level} · ${row.distance}m</span>
        <span class="lb-meta">${row.date || ''}</span>
      </div>
    `).join('');
  }
}
