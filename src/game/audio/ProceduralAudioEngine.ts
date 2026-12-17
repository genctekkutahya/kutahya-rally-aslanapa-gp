import { VehicleSoundProfile } from '../config/vehicles';

/**
 * Pure Web Audio API procedural automotive sound synthesizer.
 * Zero external MP3/WAV dependencies: synthesizes distinct audio profiles for
 * TOGG T10X (futuristic EV whine), Tofaş Doğan SLX (throaty 1.6L carburetor + shift burbles),
 * Tofaş Şahin (vintage 4-cyl hum), and Anadolu Traktör 43 (rhythmic chugging diesel).
 */
export class ProceduralAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;

  // Continuous engine nodes
  private oscMain: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private harmGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Diesel rhythmic chug LFO modulator
  private chugLfo: OscillatorNode | null = null;
  private chugDepth: GainNode | null = null;
  private chugBaseGain: GainNode | null = null;

  // Continuous noise loops (tire screech + nitro boost)
  private tireGain: GainNode | null = null;
  private tireFilter: BiquadFilterNode | null = null;
  private nitroGain: GainNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;

  // Live Custom Vehicle Horn Nodes (Tofaş Havalı Korna, Traktör Kornası, TOGG/Tesla EV, Mercedes/BMW Fanfare)
  private hornOscs: OscillatorNode[] = [];
  private hornGain: GainNode | null = null;
  private hornActive = false;

  private soundProfile: VehicleSoundProfile = 'electric';
  private initialized = false;
  private muted = false;
  private paused = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    this.syncMasterGain();
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused && this.hornActive) {
      this.setHornActive(false);
    }
    this.syncMasterGain();
  }

  public setSoundProfile(profile: VehicleSoundProfile): void {
    if (this.hornActive) this.setHornActive(false);
    this.soundProfile = profile;
    this.applyOscillatorWaveforms();
  }

  private applyOscillatorWaveforms(): void {
    if (!this.oscMain || !this.oscSub || !this.oscHarmonic || !this.harmGain) return;
    if (this.soundProfile === 'electric') {
      this.oscMain.type = 'sine';
      this.oscSub.type = 'triangle';
      this.oscHarmonic.type = 'sine';
      this.harmGain.gain.value = 0.24;
    } else if (this.soundProfile === 'v8_luxury') {
      this.oscMain.type = 'sawtooth';
      this.oscSub.type = 'sine';
      this.oscHarmonic.type = 'triangle';
      this.harmGain.gain.value = 0.16;
    } else if (this.soundProfile === 'inline6_turbo') {
      this.oscMain.type = 'sawtooth';
      this.oscSub.type = 'sawtooth';
      this.oscHarmonic.type = 'square';
      this.harmGain.gain.value = 0.2;
    } else if (this.soundProfile === 'carb_rwd') {
      this.oscMain.type = 'sawtooth';
      this.oscSub.type = 'square';
      this.oscHarmonic.type = 'sawtooth';
      this.harmGain.gain.value = 0.18;
    } else if (this.soundProfile === 'vintage_4cyl') {
      this.oscMain.type = 'sawtooth';
      this.oscSub.type = 'triangle';
      this.oscHarmonic.type = 'triangle';
      this.harmGain.gain.value = 0.14;
    } else {
      // diesel_tractor: gritty low-end sawtooth + square pulse
      this.oscMain.type = 'sawtooth';
      this.oscSub.type = 'square';
      this.oscHarmonic.type = 'square';
      this.harmGain.gain.value = 0.22;
    }
  }

  private syncMasterGain(): void {
    if (!this.ctx || !this.masterGain) return;
    const target = this.muted || this.paused ? 0 : 0.34;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
  }

  /**
   * Initializes Web Audio graph lazily on first user gesture.
   */
  public unlock(): void {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (this.initialized) return;
    this.initialized = true;

    const ctx = this.ctx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted || this.paused ? 0 : 0.34;
    this.masterGain.connect(ctx.destination);

    // --- Engine Multi-Oscillator Synthesizer ---
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 340;
    this.engineFilter.Q.value = 2.2;

    // Rhythmic chug stage (modulated by LFO for diesel tractor, flat 1.0 for others)
    this.chugBaseGain = ctx.createGain();
    this.chugBaseGain.gain.value = 1.0;

    this.chugLfo = ctx.createOscillator();
    this.chugLfo.type = 'sine';
    this.chugLfo.frequency.value = 10;

    this.chugDepth = ctx.createGain();
    this.chugDepth.gain.value = 0.0;
    this.chugLfo.connect(this.chugDepth);
    this.chugDepth.connect(this.chugBaseGain.gain);

    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;

    this.oscMain = ctx.createOscillator();
    this.oscMain.frequency.value = 62;

    this.oscSub = ctx.createOscillator();
    this.oscSub.frequency.value = 31;

    this.oscHarmonic = ctx.createOscillator();
    this.oscHarmonic.frequency.value = 124;

    this.harmGain = ctx.createGain();
    this.harmGain.gain.value = 0.14;

    this.applyOscillatorWaveforms();

    this.oscMain.connect(this.engineFilter);
    this.oscSub.connect(this.engineFilter);
    this.oscHarmonic.connect(this.harmGain);
    this.harmGain.connect(this.engineFilter);

    this.engineFilter.connect(this.chugBaseGain);
    this.chugBaseGain.connect(this.engineGain);
    this.engineGain.connect(this.masterGain);

    this.oscMain.start();
    this.oscSub.start();
    this.oscHarmonic.start();
    this.chugLfo.start();

    // --- Shared White Noise Buffer for Tire Screech & Nitro Whoosh ---
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }

    const tireSource = ctx.createBufferSource();
    tireSource.buffer = noiseBuffer;
    tireSource.loop = true;

    this.tireFilter = ctx.createBiquadFilter();
    this.tireFilter.type = 'bandpass';
    this.tireFilter.frequency.value = 1450;
    this.tireFilter.Q.value = 5.5;

    this.tireGain = ctx.createGain();
    this.tireGain.gain.value = 0;

    tireSource.connect(this.tireFilter);
    this.tireFilter.connect(this.tireGain);
    this.tireGain.connect(this.masterGain);
    tireSource.start();

    const nitroSource = ctx.createBufferSource();
    nitroSource.buffer = noiseBuffer;
    nitroSource.loop = true;

    this.nitroFilter = ctx.createBiquadFilter();
    this.nitroFilter.type = 'bandpass';
    this.nitroFilter.frequency.value = 520;
    this.nitroFilter.Q.value = 1.4;

    this.nitroGain = ctx.createGain();
    this.nitroGain.gain.value = 0;

    nitroSource.connect(this.nitroFilter);
    this.nitroFilter.connect(this.nitroGain);
    this.nitroGain.connect(this.masterGain);
    nitroSource.start();
  }

  public updateTelemetry(
    rpm: number,
    maxRpm: number,
    throttle: number,
    driftIntensity: number,
    isNitro: boolean,
    isDriving: boolean
  ): void {
    if (!this.ctx || !this.initialized) return;
    const now = this.ctx.currentTime;

    if (!isDriving) {
      this.engineGain?.gain.setTargetAtTime(0.0, now, 0.08);
      this.tireGain?.gain.setTargetAtTime(0.0, now, 0.06);
      this.nitroGain?.gain.setTargetAtTime(0.0, now, 0.06);
      return;
    }

    const rpmNorm = Math.max(0.04, Math.min(1.15, rpm / Math.max(1000, maxRpm)));

    if (this.soundProfile === 'electric') {
      // Futuristic smooth electric motor whine + inverter shimmer
      const baseFreq = 165 + rpmNorm * 680;
      this.oscMain?.frequency.setTargetAtTime(baseFreq, now, 0.03);
      this.oscSub?.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.03);
      this.oscHarmonic?.frequency.setTargetAtTime(baseFreq * 2.5, now, 0.03);

      this.engineFilter?.frequency.setTargetAtTime(750 + rpmNorm * 2400 + throttle * 520, now, 0.04);
      this.engineFilter?.Q.setTargetAtTime(1.2, now, 0.05);
      this.chugDepth?.gain.setTargetAtTime(0.0, now, 0.04);
      this.chugBaseGain?.gain.setTargetAtTime(1.0, now, 0.04);

      const evVol = 0.04 + rpmNorm * 0.14 + throttle * 0.08;
      this.engineGain?.gain.setTargetAtTime(evVol, now, 0.04);
    } else if (this.soundProfile === 'diesel_tractor') {
      // Deep rhythmic chugging Anatolian farm tractor diesel (pat-pat-pat!)
      const baseFreq = 26 + rpmNorm * 52;
      this.oscMain?.frequency.setTargetAtTime(baseFreq, now, 0.035);
      this.oscSub?.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.035);
      this.oscHarmonic?.frequency.setTargetAtTime(baseFreq * 1.5, now, 0.035);

      this.engineFilter?.frequency.setTargetAtTime(175 + rpmNorm * 460 + throttle * 240, now, 0.04);
      this.engineFilter?.Q.setTargetAtTime(3.0, now, 0.05);

      const chugHz = 7.5 + rpmNorm * 18.5;
      this.chugLfo?.frequency.setTargetAtTime(chugHz, now, 0.04);
      this.chugBaseGain?.gain.setTargetAtTime(0.68, now, 0.04);
      this.chugDepth?.gain.setTargetAtTime(0.46, now, 0.04);

      const dieselVol = 0.22 + throttle * 0.14 + rpmNorm * 0.09;
      this.engineGain?.gain.setTargetAtTime(dieselVol, now, 0.05);
    } else if (this.soundProfile === 'v8_luxury') {
      // Smooth, deep cross-plane V8 Biturbo rumble (Mercedes-Benz S 580)
      const baseFreq = 38 + rpmNorm * 136;
      this.oscMain?.frequency.setTargetAtTime(baseFreq, now, 0.03);
      this.oscSub?.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.03);
      this.oscHarmonic?.frequency.setTargetAtTime(baseFreq * 1.5, now, 0.03);

      this.engineFilter?.frequency.setTargetAtTime(220 + rpmNorm * 1180 + throttle * 460, now, 0.04);
      this.engineFilter?.Q.setTargetAtTime(1.8, now, 0.05);
      this.chugDepth?.gain.setTargetAtTime(0.0, now, 0.04);
      this.chugBaseGain?.gain.setTargetAtTime(1.0, now, 0.04);

      const engVol = 0.13 + throttle * 0.14 + rpmNorm * 0.09;
      this.engineGain?.gain.setTargetAtTime(engVol, now, 0.045);
    } else if (this.soundProfile === 'inline6_turbo') {
      // High-revving metallic 3.0L Twin-Turbo Inline-6 snarl (BMW M3 Competition)
      const baseFreq = 54 + rpmNorm * 212;
      this.oscMain?.frequency.setTargetAtTime(baseFreq, now, 0.025);
      this.oscSub?.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.025);
      this.oscHarmonic?.frequency.setTargetAtTime(baseFreq * 3.0, now, 0.025);

      this.engineFilter?.frequency.setTargetAtTime(310 + rpmNorm * 1850 + throttle * 640, now, 0.032);
      this.engineFilter?.Q.setTargetAtTime(3.1, now, 0.05);
      this.chugDepth?.gain.setTargetAtTime(0.0, now, 0.04);
      this.chugBaseGain?.gain.setTargetAtTime(1.0, now, 0.04);

      const engVol = 0.17 + throttle * 0.16 + rpmNorm * 0.11;
      this.engineGain?.gain.setTargetAtTime(engVol, now, 0.04);
    } else if (this.soundProfile === 'carb_rwd') {
      // Throaty 1.6L Doğan SLX carburetor/exhaust rumble
      const baseFreq = 46 + rpmNorm * 168;
      this.oscMain?.frequency.setTargetAtTime(baseFreq, now, 0.028);
      this.oscSub?.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.028);
      this.oscHarmonic?.frequency.setTargetAtTime(baseFreq * 1.98, now, 0.028);

      this.engineFilter?.frequency.setTargetAtTime(240 + rpmNorm * 1450 + throttle * 560, now, 0.035);
      this.engineFilter?.Q.setTargetAtTime(2.8, now, 0.05);
      this.chugDepth?.gain.setTargetAtTime(0.0, now, 0.04);
      this.chugBaseGain?.gain.setTargetAtTime(1.0, now, 0.04);

      const engVol = 0.17 + throttle * 0.15 + rpmNorm * 0.1;
      this.engineGain?.gain.setTargetAtTime(engVol, now, 0.045);
    } else {
      // Classic vintage 4-cylinder Tofaş Şahin hum
      const baseFreq = 50 + rpmNorm * 150;
      this.oscMain?.frequency.setTargetAtTime(baseFreq, now, 0.032);
      this.oscSub?.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.032);
      this.oscHarmonic?.frequency.setTargetAtTime(baseFreq * 2.04, now, 0.032);

      this.engineFilter?.frequency.setTargetAtTime(210 + rpmNorm * 1120 + throttle * 400, now, 0.04);
      this.engineFilter?.Q.setTargetAtTime(1.9, now, 0.05);
      this.chugDepth?.gain.setTargetAtTime(0.0, now, 0.04);
      this.chugBaseGain?.gain.setTargetAtTime(1.0, now, 0.04);

      const engVol = 0.14 + throttle * 0.12 + rpmNorm * 0.09;
      this.engineGain?.gain.setTargetAtTime(engVol, now, 0.05);
    }

    const screechVol = Math.max(0, Math.min(0.24, driftIntensity * 0.24));
    this.tireGain?.gain.setTargetAtTime(screechVol, now, 0.04);
    this.tireFilter?.frequency.setTargetAtTime(1280 + driftIntensity * 520, now, 0.05);

    this.nitroGain?.gain.setTargetAtTime(isNitro ? 0.28 : 0.0, now, 0.05);
    this.nitroFilter?.frequency.setTargetAtTime(isNitro ? 780 + rpmNorm * 440 : 400, now, 0.06);
  }

  /**
   * Satisfying exhaust pop / carburetor burble on gear shifts for Doğan SLX & Şahin.
   */
  public playShiftBurble(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    if (this.soundProfile === 'electric') return;
    const now = this.ctx.currentTime;
    const pops = this.soundProfile === 'inline6_turbo' ? 3 : this.soundProfile === 'carb_rwd' ? 2 : 1;

    for (let i = 0; i < pops; i++) {
      const t0 = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(this.soundProfile === 'diesel_tractor' ? 68 : 118 - i * 18, t0);
      osc.frequency.exponentialRampToValueAtTime(36, t0 + 0.08);

      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(420, t0);

      g.gain.setValueAtTime(this.soundProfile === 'carb_rwd' ? 0.26 : 0.16, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.09);

      osc.connect(filt);
      filt.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.095);
    }
  }

  public playCountdownBeep(isGo: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = isGo ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    g.gain.setValueAtTime(0.42, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (isGo ? 0.45 : 0.22));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + (isGo ? 0.46 : 0.24));
  }

  public playCollisionThud(impactSpeed: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const strength = Math.min(1, impactSpeed / 25);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.18);
    g.gain.setValueAtTime(0.45 * strength + 0.1, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playCheckpointChime(isLapComplete: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = isLapComplete ? [523.25, 659.25, 783.99, 1046.5] : [659.25, 880];
    notes.forEach((freq, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const t0 = now + idx * 0.085;
      osc.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.26, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.3);
    });
  }

  /**
   * Starts or stops the vehicle-specific horn ('H' key / touch button):
   * - Tofaş Doğan SLX & Şahin: Classic Turkish multi-trumpet Havalı Korna!
   * - Anadolu Traktör 43: Deep brass agricultural tractor horn
   * - TOGG T10X & Tesla Model Y: Crisp modern dual-tone EV horn
   * - Mercedes S 580 & BMW M3: Deep German executive dual-pitch fanfare horn
   */
  public setHornActive(active: boolean): void {
    if (active === this.hornActive) return;
    if (!active) {
      this.hornActive = false;
      const now = this.ctx?.currentTime ?? 0;
      if (this.hornGain && this.ctx) {
        this.hornGain.gain.setTargetAtTime(0.0001, now, 0.025);
      }
      const oldOscs = this.hornOscs;
      this.hornOscs = [];
      this.hornGain = null;
      window.setTimeout(() => {
        for (const o of oldOscs) {
          try {
            o.stop();
            o.disconnect();
          } catch {
            // ignore
          }
        }
      }, 90);
      return;
    }

    this.unlock();
    if (!this.ctx || !this.masterGain || this.muted || this.paused) return;
    this.hornActive = true;

    const ctx = this.ctx;
    const now = ctx.currentTime;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);

    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';

    let freqs: number[];
    let wave: OscillatorType;
    let peakVol: number;

    if (this.soundProfile === 'carb_rwd' || this.soundProfile === 'vintage_4cyl') {
      // Iconic Turkish Tofaş Havalı Korna (3-trumpet bright major triad air-horn!)
      freqs = [587.33, 739.99, 880.0];
      wave = 'sawtooth';
      filt.frequency.value = 2650;
      filt.Q.value = 2.4;
      peakVol = 0.24;
    } else if (this.soundProfile === 'diesel_tractor') {
      freqs = [185.0, 233.08];
      wave = 'sawtooth';
      filt.frequency.value = 980;
      filt.Q.value = 2.8;
      peakVol = 0.3;
    } else if (this.soundProfile === 'v8_luxury' || this.soundProfile === 'inline6_turbo') {
      freqs = [349.23, 440.0];
      wave = 'sawtooth';
      filt.frequency.value = 1650;
      filt.Q.value = 1.6;
      peakVol = 0.25;
    } else {
      freqs = [415.3, 523.25];
      wave = 'triangle';
      filt.frequency.value = 1950;
      filt.Q.value = 1.4;
      peakVol = 0.28;
    }

    g.gain.setTargetAtTime(peakVol, now, 0.018);
    filt.connect(g);
    g.connect(this.masterGain);

    const oscs: OscillatorNode[] = [];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = wave;
      if (this.soundProfile === 'carb_rwd' || this.soundProfile === 'vintage_4cyl') {
        osc.frequency.setValueAtTime(f * 0.93, now + idx * 0.018);
        osc.frequency.exponentialRampToValueAtTime(f, now + idx * 0.018 + 0.055);
      } else {
        osc.frequency.setValueAtTime(f, now);
      }
      osc.connect(filt);
      osc.start(now);
      oscs.push(osc);
    });

    this.hornOscs = oscs;
    this.hornGain = g;
  }

  public playTractorYieldHonk(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t0 = now + i * 0.16;
      const osc = this.ctx.createOscillator();
      const filt = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(215, t0);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(920, t0);
      g.gain.setValueAtTime(0.22, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.11);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.masterGain);
      osc.start(t0);
      osc.stop(t0 + 0.12);
    }
  }

  public playHighBeamClick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1350, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.028);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  public playRadarShutter(isOverLimit: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const beep = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    beep.type = 'sine';
    beep.frequency.setValueAtTime(isOverLimit ? 1560 : 980, now);
    bg.gain.setValueAtTime(0.26, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    beep.connect(bg);
    bg.connect(this.masterGain);
    beep.start(now);
    beep.stop(now + 0.15);

    if (isOverLimit) {
      const b2 = this.ctx.createOscillator();
      const g2 = this.ctx.createGain();
      b2.type = 'triangle';
      b2.frequency.setValueAtTime(2080, now + 0.09);
      g2.gain.setValueAtTime(0.28, now + 0.09);
      g2.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      b2.connect(g2);
      g2.connect(this.masterGain);
      b2.start(now + 0.09);
      b2.stop(now + 0.25);
    }
  }

  public dispose(): void {
    this.setHornActive(false);
    try {
      this.oscMain?.stop();
      this.oscSub?.stop();
      this.oscHarmonic?.stop();
      this.chugLfo?.stop();
      this.ctx?.close();
    } catch {
      // Ignore audio cleanup errors
    }
    this.ctx = null;
    this.initialized = false;
  }
}
