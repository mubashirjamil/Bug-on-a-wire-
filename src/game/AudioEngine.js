export class AudioEngine {
  constructor(initiallyMuted = false) {
    this.muted = initiallyMuted;
    this.ctx = null;
    this.master = null;
    this.windGain = null;
    this.windFilter = null;
    this.noiseBuffer = null;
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

      // Shared white noise buffer for wind, wings, rain, thunder, crackles
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 2.5;
      this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = (b0 + b1 + b2 + white * 0.08) * 1.4;
      }

      // Ambient wind loop
      const windSource = this.ctx.createBufferSource();
      windSource.buffer = this.noiseBuffer;
      windSource.loop = true;

      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'bandpass';
      this.windFilter.frequency.value = 320;
      this.windFilter.Q.value = 1.6;

      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0.02;

      windSource.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.master);
      windSource.start();

      this.initialized = true;
    } catch {
      // gracefully ignore audio failure
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.42, this.ctx.currentTime, 0.04);
    }
  }

  updateAmbience(windIntensity, rainIntensity, active = true) {
    if (!this.initialized || !this.windGain || !this.windFilter || !this.ctx) return;
    const now = this.ctx.currentTime;
    const targetGain = active ? Math.min(0.22, 0.018 + Math.abs(windIntensity) * 0.085 + rainIntensity * 0.09) : 0.02;
    const targetFreq = 240 + Math.abs(windIntensity) * 520 + rainIntensity * 480;
    this.windGain.gain.setTargetAtTime(targetGain, now, 0.15);
    this.windFilter.frequency.setTargetAtTime(targetFreq, now, 0.15);
  }

  // Resonant metallic wire twang shifted by wire index (0 = top high, 3 = bottom low)
  playWireTwang(wireIndex, strength = 0.6) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const baseFreqs = [265, 222, 185, 152];
    const f = baseFreqs[Math.max(0, Math.min(3, wireIndex))] || 200;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(f * (1 + strength * 0.09), now);
    osc.frequency.exponentialRampToValueAtTime(f, now + 0.12);

    const osc2 = this.ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(f * 2.02, now);

    const gain = this.ctx.createGain();
    const vol = Math.min(0.26, 0.08 + strength * 0.16);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    const overGain = this.ctx.createGain();
    overGain.gain.setValueAtTime(vol * 0.32, now);
    overGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    osc2.connect(overGain);
    overGain.connect(gain);
    gain.connect(this.master);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.36);
    osc2.stop(now + 0.2);
  }

  playJump(isHop = false) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = isHop ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(isHop ? 260 : 320, now);
    osc.frequency.exponentialRampToValueAtTime(isHop ? 540 : 620, now + 0.09);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = isHop ? 1200 : 2000;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(isHop ? 0.11 : 0.12, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  playBerry(combo = 1, isFirefly = false) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const pentatonic = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66];
    const idx = Math.min(pentatonic.length - 1, Math.max(0, combo - 1));
    const freq = pentatonic[idx] * (isFirefly ? 1.25 : 1);

    const notes = isFirefly ? [freq, freq * 1.25, freq * 1.5] : [freq, freq * 1.5];
    notes.forEach((n, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(n, t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(isFirefly ? 0.16 : 0.13, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + (isFirefly ? 0.28 : 0.18));

      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  // Raspy realistic crow caw using modulated sawtooth + bandpass formant
  playCrowCaw(isRaven = false) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const base = isRaven ? 260 + Math.random() * 40 : 410 + Math.random() * 65;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base * 0.88, now);
    osc.frequency.linearRampToValueAtTime(base * 1.12, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(base * 0.72, now + 0.26);

    const vib = this.ctx.createOscillator();
    vib.frequency.value = isRaven ? 34 : 46;
    const vibGain = this.ctx.createGain();
    vibGain.gain.value = isRaven ? 24 : 36;
    vib.connect(vibGain);
    vibGain.connect(osc.frequency);

    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isRaven ? 780 : 1220, now);
    bp.Q.value = 2.8;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.03);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(bp);
    bp.connect(gain);
    gain.connect(this.master);

    osc.start(now);
    vib.start(now);
    osc.stop(now + 0.3);
    vib.stop(now + 0.3);
  }

  playWingWhoosh() {
    if (!this.initialized || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, now);
    filter.frequency.exponentialRampToValueAtTime(190, now + 0.22);
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.19, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now, Math.random() * 1.2, 0.25);
  }

  playCloseCall() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1320, now + 0.09);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  playSparkCrackle() {
    if (!this.initialized || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2600;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.14, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    src.connect(hp);
    hp.connect(g);
    g.connect(this.master);
    src.start(now, Math.random() * 1.5, 0.1);
  }

  playHit(shielded = false) {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    if (shielded) {
      [780, 520, 390].forEach((f, i) => {
        const osc = this.ctx.createOscillator();
        osc.type = 'triangle';
        const t = now + i * 0.03;
        osc.frequency.setValueAtTime(f, t);
        osc.frequency.exponentialRampToValueAtTime(f * 0.65, t + 0.18);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.16, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(g);
        g.connect(this.master);
        osc.start(t);
        osc.stop(t + 0.24);
      });
      return;
    }

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.25);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 480;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  playThunder() {
    if (!this.initialized || this.muted || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(220, now);
    lp.frequency.exponentialRampToValueAtTime(55, now + 1.5);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.65);

    src.connect(lp);
    lp.connect(g);
    g.connect(this.master);
    src.start(now, 0, 1.7);
  }

  playPowerUp() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(f, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.16, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  playLevelUp() {
    if (!this.initialized || this.muted) return;
    const now = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(f, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.15, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.58);
    });
  }
}
