import { GameSettings } from './types';

export class AudioSystem {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;

  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private screechGain: GainNode | null = null;
  private screechSource: AudioBufferSourceNode | null = null;

  private hornActive = false;
  private hornOsc1: OscillatorNode | null = null;
  private hornOsc2: OscillatorNode | null = null;
  private hornGain: GainNode | null = null;

  private muted = false;
  private unlocked = false;
  private settings: GameSettings;

  constructor(settings: GameSettings) {
    this.settings = { ...settings };
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.settings.masterVolume;
      this.masterGain.connect(this.ctx.destination);

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.settings.sfxVolume;
      this.sfxGain.connect(this.masterGain);

      this.ambienceGain = this.ctx.createGain();
      this.ambienceGain.gain.value = this.settings.ambienceVolume * 0.16;
      this.ambienceGain.connect(this.masterGain);

      // Shared white noise buffer for ambience, tire screech, braking, rain, collisions
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, length, sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        // Soft pink-ish blend
        lastOut = (lastOut + 0.04 * white) / 1.04;
        data[i] = lastOut * 2.5 + white * 0.25;
      }

      // Engine synth (dual oscillators + lowpass)
      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 220;
      this.engineFilter.Q.value = 1.6;
      this.engineFilter.connect(this.engineGain);

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc1.frequency.value = 54;
      const g1 = this.ctx.createGain();
      g1.gain.value = 0.26;
      this.engineOsc1.connect(g1);
      g1.connect(this.engineFilter);
      this.engineOsc1.start();

      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc2.type = 'triangle';
      this.engineOsc2.frequency.value = 108;
      const g2 = this.ctx.createGain();
      g2.gain.value = 0.18;
      this.engineOsc2.connect(g2);
      g2.connect(this.engineFilter);
      this.engineOsc2.start();

      // City ambience bed
      const ambSource = this.ctx.createBufferSource();
      ambSource.buffer = this.noiseBuffer;
      ambSource.loop = true;
      const ambFilter = this.ctx.createBiquadFilter();
      ambFilter.type = 'lowpass';
      ambFilter.frequency.value = 340;
      ambSource.connect(ambFilter);
      ambFilter.connect(this.ambienceGain);
      ambSource.start();

      // Tire screech / brake loop
      this.screechSource = this.ctx.createBufferSource();
      this.screechSource.buffer = this.noiseBuffer;
      this.screechSource.loop = true;
      const screechFilter = this.ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1650;
      screechFilter.Q.value = 4.0;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      this.screechSource.connect(screechFilter);
      screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.sfxGain);
      this.screechSource.start();

      this.unlocked = true;
    } catch {
      // Web Audio blocked or unavailable
    }
  }

  public updateSettings(settings: GameSettings): void {
    this.settings = { ...settings };
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.ambienceGain) return;
    const t = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.settings.masterVolume, t, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume, t, 0.04);
    this.ambienceGain.gain.setTargetAtTime(this.settings.ambienceVolume * 0.16, t, 0.08);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    this.updateSettings(this.settings);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public updateEngine(
    active: boolean,
    rpmRatio: number,
    throttle: number,
    speedKmh: number,
    screechAmount: number,
    isRaining: boolean,
  ): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc1 || !this.engineOsc2 || !this.engineFilter || !this.screechGain) {
      return;
    }
    const t = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, t, 0.08);
      this.screechGain.gain.setTargetAtTime(0, t, 0.05);
      return;
    }

    const clampedRpm = Math.max(0, Math.min(1, rpmRatio));
    const baseFreq = 46 + clampedRpm * 138 + Math.min(speedKmh, 180) * 0.16;
    this.engineOsc1.frequency.setTargetAtTime(baseFreq, t, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(baseFreq * 1.98, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(200 + clampedRpm * 640 + throttle * 260, t, 0.06);

    const engLevel = this.settings.engineVolume * (0.14 + throttle * 0.14 + clampedRpm * 0.12);
    this.engineGain.gain.setTargetAtTime(engLevel, t, 0.06);

    const screechTarget = Math.max(0, Math.min(1, screechAmount)) * 0.14;
    this.screechGain.gain.setTargetAtTime(screechTarget, t, 0.04);

    if (this.ambienceGain) {
      const rainBoost = isRaining ? 1.85 : 1.0;
      this.ambienceGain.gain.setTargetAtTime(this.settings.ambienceVolume * 0.16 * rainBoost, t, 0.15);
    }
  }

  public setHorn(on: boolean): void {
    if (!this.ctx || !this.sfxGain) return;
    if (on === this.hornActive) return;
    this.hornActive = on;
    const t = this.ctx.currentTime;

    if (on) {
      this.hornGain = this.ctx.createGain();
      this.hornGain.gain.setValueAtTime(0.001, t);
      this.hornGain.gain.exponentialRampToValueAtTime(0.18, t + 0.025);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 1400;

      this.hornOsc1 = this.ctx.createOscillator();
      this.hornOsc1.type = 'sawtooth';
      this.hornOsc1.frequency.value = 392; // G4

      this.hornOsc2 = this.ctx.createOscillator();
      this.hornOsc2.type = 'sawtooth';
      this.hornOsc2.frequency.value = 493.88; // B4

      this.hornOsc1.connect(filter);
      this.hornOsc2.connect(filter);
      filter.connect(this.hornGain);
      this.hornGain.connect(this.sfxGain);

      this.hornOsc1.start(t);
      this.hornOsc2.start(t);
    } else if (this.hornGain && this.hornOsc1 && this.hornOsc2) {
      const g = this.hornGain;
      const o1 = this.hornOsc1;
      const o2 = this.hornOsc2;
      g.gain.setTargetAtTime(0.0001, t, 0.025);
      setTimeout(() => {
        try {
          o1.stop();
          o2.stop();
          o1.disconnect();
          o2.disconnect();
          g.disconnect();
        } catch {
          // ignore
        }
      }, 120);
      this.hornGain = null;
      this.hornOsc1 = null;
      this.hornOsc2 = null;
    }
  }

  public playCollision(intensity: number): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const amp = Math.max(0.12, Math.min(1, intensity));
    const t = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(110 + amp * 40, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.16);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(amp * 0.45, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(og);
    og.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.24);

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 500 + amp * 700;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(amp * 0.35, t);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(filt);
    filt.connect(ng);
    ng.connect(this.sfxGain);
    src.start(t);
    src.stop(t + 0.2);
  }

  public playClick(): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.045);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.1, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  public playChime(type: 'checkpoint' | 'success' | 'discover' | 'fail'): void {
    if (!this.ctx || !this.sfxGain) return;
    const t = this.ctx.currentTime;
    const notes =
      type === 'success'
        ? [523.25, 659.25, 783.99, 1046.5]
        : type === 'discover'
          ? [440, 554.37, 659.25]
          : type === 'fail'
            ? [329.63, 277.18, 220]
            : [587.33, 880];

    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const start = t + idx * 0.075;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.16, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  public dispose(): void {
    this.setHorn(false);
    try {
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
  }
}
