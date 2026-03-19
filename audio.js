export class AudioSystem {
  constructor() {
    this._ctx = null;
    this._buffers = {};
    this._enabled = false;
    this._footstepTimer = 0;
    this._footstepInterval = 0.38;
  }

  async init() {
    try {
      this._ctx = new (window.AudioContext || window.webkitAudioContext)();
      // iOS Safari starts AudioContext in 'suspended' state — must resume inside user gesture
      if (this._ctx.state === 'suspended') await this._ctx.resume();
      await this._generateBuffers();
      this._enabled = true;
    } catch (e) {
      console.warn('Audio init failed:', e);
    }
  }

  async _generateBuffers() {
    const ac = this._ctx;
    const sr = ac.sampleRate;

    // Helper: create buffer from fill function
    const mkBuf = (duration, fillFn) => {
      const len = Math.floor(sr * duration);
      const buf = ac.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      fillFn(data, len, sr);
      return buf;
    };

    // Pistol: 880 Hz sine chirp, 0.15s
    this._buffers.pistol = mkBuf(0.15, (d, len, sr) => {
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 25);
        d[i] = Math.sin(2 * Math.PI * 880 * t * (1 - t * 3)) * env * 0.8;
      }
    });

    // Shotgun: white noise through shape, 0.4s
    this._buffers.shotgun = mkBuf(0.4, (d, len, sr) => {
      // Simple lowpass simulation: accumulate noise
      let prev = 0;
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 8) * (t < 0.02 ? t / 0.02 : 1);
        const noise = (Math.random() * 2 - 1);
        prev = prev * 0.3 + noise * 0.7;
        d[i] = prev * env * 0.9;
      }
    });

    // Enemy hit: 1200 Hz triangle, 0.1s
    this._buffers.enemyHit = mkBuf(0.1, (d, len, sr) => {
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 40);
        const phase = (1200 * t) % 1;
        d[i] = (phase < 0.5 ? phase * 4 - 1 : 3 - phase * 4) * env * 0.5;
      }
    });

    // Player hit: 60 Hz sine thud, 0.2s
    this._buffers.playerHit = mkBuf(0.2, (d, len, sr) => {
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 12);
        d[i] = Math.sin(2 * Math.PI * 60 * t) * env * 0.9;
      }
    });

    // Enemy death: glide 600 → 100 Hz, 0.5s
    this._buffers.enemyDeath = mkBuf(0.5, (d, len, sr) => {
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 4) * (t < 0.02 ? t / 0.02 : 1);
        const freq = 600 * Math.exp(-t * 3.4);
        const phase = (t * freq) % 1;
        const tri = phase < 0.5 ? phase * 4 - 1 : 3 - phase * 4;
        d[i] = tri * env * 0.6;
      }
    });

    // Enemy shoot: descending zap 1800→400 Hz, 0.18s
    this._buffers.enemyShoot = mkBuf(0.18, (d, len, sr) => {
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 14) * (t < 0.01 ? t / 0.01 : 1);
        const freq = 1800 * Math.exp(-t * 8);
        d[i] = Math.sin(2 * Math.PI * freq * t) * env * 0.6;
      }
    });

    // Footstep: 80 Hz click, 0.05s
    this._buffers.footstep = mkBuf(0.05, (d, len, sr) => {
      for (let i = 0; i < len; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 80);
        d[i] = Math.sin(2 * Math.PI * 80 * t) * env * 0.3 +
               (Math.random() * 2 - 1) * env * 0.1;
      }
    });
  }

  play(name, x, y, playerX, playerY) {
    if (!this._enabled || !this._buffers[name]) return;
    const ac = this._ctx;
    if (ac.state === 'suspended') { ac.resume().then(() => this.play(name, x, y, playerX, playerY)); return; }

    const src = ac.createBufferSource();
    src.buffer = this._buffers[name];

    // Spatial audio if position provided
    if (x !== undefined && playerX !== undefined) {
      const dx = x - playerX;
      const dy = y - playerY;
      const dist = Math.sqrt(dx*dx + dy*dy);
      const maxDist = 12;
      if (dist > maxDist) return;

      const gain = ac.createGain();
      gain.gain.value = Math.max(0, 1 - dist / maxDist);
      const panner = ac.createStereoPanner();
      panner.pan.value = Math.max(-1, Math.min(1, dx / 6));
      src.connect(gain);
      gain.connect(panner);
      panner.connect(ac.destination);
    } else {
      const gain = ac.createGain();
      gain.gain.value = 0.7;
      src.connect(gain);
      gain.connect(ac.destination);
    }

    src.start();
  }

  updateFootsteps(dt, player, isMoving) {
    if (!isMoving) { this._footstepTimer = 0; return; }
    this._footstepTimer += dt;
    if (this._footstepTimer >= this._footstepInterval) {
      this._footstepTimer = 0;
      this.play('footstep');
    }
  }
}
