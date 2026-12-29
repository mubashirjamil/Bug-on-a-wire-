// Procedural Web Audio engine for the 3D Wire / Jet Ski / Subway runner.
// Zero external asset dependencies: crisp synthesized foley & continuous ambience.

export class AudioEngine3d {
  constructor(initiallyMuted = false) {
    this.muted = Boolean(initiallyMuted);
    this.ctx = null;
    this.master = null;
    this.noiseBuffer = null;
    this.engineGain = null;
    this.engineFilter = null;
    this.initialized = false;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.42;
      this.master.connect(this.ctx.destination);

      // Pink-ish noise buffer
      const sr = this.ctx.sampleRate;
      const len = sr * 2.4;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const d = this.noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.996 * b0 + w * 0.03;
        b1 = 0.984 * b1 + w * 0.035;
        b2 = 0.95 * b2 + w * 0.048;
        d[i] = (b0 + b1 + b2 + w * 0.1) * 1.3;
      }

      // Continuous dynamic ambience (wind on wire / water spray on jetski / rail hum on subway)
      const amb = this.ctx.createBufferSource();
      amb.buffer = this.noiseBuffer;
      amb.loop = true;

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'bandpass';
      this.engineFilter.frequency.value = 300;
      this.engineFilter.Q.value = 1.2;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0.02;

      amb.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);
      amb.start();

      this.initialized = true;
    } catch {
      // ignore if audio blocked
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  updateAmbience(mode, speed, jetpackActive, rainIntensity, active) {
    if (!this.initialized || !this.engineGain || !this.engineFilter) return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0.015, now, 0.2);
      this.engineFilter.frequency.setTargetAtTime(260, now, 0.2);
      return;
    }

    if (jetpackActive) {
      this.engineGain.gain.setTargetAtTime(0.22, now, 0.1);
      this.engineFilter.frequency.setTargetAtTime(520 + speed * 4, now, 0.1);
    } else if (mode === 'jetski') {
      this.engineGain.gain.setTargetAtTime(0.16, now, 0.12);
      this.engineFilter.frequency.setTargetAtTime(680 + speed * 12, now, 0.12);
    } else if (mode === 'highway') {
      this.engineGain.gain.setTargetAtTime(0.13, now, 0.12);
      this.engineFilter.frequency.setTargetAtTime(190 + speed * 7, now, 0.12);
    } else if (mode === 'sky') {
      this.engineGain.gain.setTargetAtTime(0.14, now, 0.12);
      this.engineFilter.frequency.setTargetAtTime(760 + speed * 8, now, 0.12);
    } else if (mode === 'lava') {
      this.engineGain.gain.setTargetAtTime(0.12, now, 0.12);
      this.engineFilter.frequency.setTargetAtTime(140 + speed * 3, now, 0.12);
    } else if (mode === 'ice') {
      this.engineGain.gain.setTargetAtTime(0.11, now, 0.12);
      this.engineFilter.frequency.setTargetAtTime(1150 + speed * 10, now, 0.12);
    } else if (mode === 'subway') {
      this.engineGain.gain.setTargetAtTime(0.095 + rainIntensity * 0.05, now, 0.12);
      this.engineFilter.frequency.setTargetAtTime(240 + speed * 4, now, 0.12);
    } else {
      this.engineGain.gain.setTargetAtTime(0.055 + rainIntensity * 0.08, now, 0.12);
      this.engineFilter.frequency.setTargetAtTime(340 + speed * 6, now, 0.12);
    }
  }

  playBoost() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.28);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.36);
  }

  playLaneSwitch(mode) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    if (mode === 'wire') {
      // subtle metallic wire twang
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(210 + Math.random() * 55, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.18);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.22);
    } else if (mode === 'jetski') {
      // water carve whoosh
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(950, now);
      bp.frequency.exponentialRampToValueAtTime(420, now + 0.14);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      src.connect(bp);
      bp.connect(g);
      g.connect(this.master);
      src.start(now, Math.random(), 0.17);
    } else {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(320, now);
      osc.frequency.exponentialRampToValueAtTime(460, now + 0.06);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.09);
    }
  }

  playJump(isRamp = false) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = isRamp ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(isRamp ? 190 : 250, now);
    osc.frequency.exponentialRampToValueAtTime(isRamp ? 690 : 540, now + (isRamp ? 0.2 : 0.12));
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(isRamp ? 0.16 : 0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isRamp ? 0.25 : 0.14));
    osc.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playSlide() {
    if (!this.initialized || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(1400, now);
    f.frequency.exponentialRampToValueAtTime(320, now + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    src.connect(f);
    f.connect(g);
    g.connect(this.master);
    src.start(now, Math.random(), 0.22);
  }

  playCoin(combo = 1) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const scale = [587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5];
    const freq = scale[Math.min(scale.length - 1, Math.max(0, combo - 1))];
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.setValueAtTime(freq * 1.25, now + 0.045);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  playCrowCaw(isRaven = false) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const base = isRaven ? 260 : 410;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base * 0.9, now);
    osc.frequency.linearRampToValueAtTime(base * 1.15, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(base * 0.7, now + 0.26);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = isRaven ? 800 : 1200;
    bp.Q.value = 2.6;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.17, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(bp);
    bp.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.29);
  }

  playTrainHorn() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    [155.56, 196.0, 233.08].forEach((f) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 640;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.055, now + 0.05);
      g.gain.setValueAtTime(0.05, now + 0.26);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.5);
    });
  }

  playPortalSwitch() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    [330, 440, 659.25, 880].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(f, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  playPowerUp() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + i * 0.05;
      osc.frequency.setValueAtTime(f, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.28);
    });
  }

  playHit(shielded = false) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    if (shielded) {
      [780, 520, 380].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        const t = now + i * 0.03;
        osc.frequency.setValueAtTime(f, t);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.16, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.22);
      });
      return;
    }

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.28);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  playCloseCall() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.09);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.13, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  playThunder() {
    if (!this.initialized || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, now);
    lp.frequency.exponentialRampToValueAtTime(55, now + 1.4);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.32, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    src.start(now, 0, 1.55);
  }

  playLevelUp() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + i * 0.07;
      osc.frequency.setValueAtTime(f, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.52);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.55);
    });
  }
}
