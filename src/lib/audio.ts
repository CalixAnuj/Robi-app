export type AmbientTrackId = 'ambient_pad' | 'lofi_rain' | 'deep_focus' | 'cosmic_drift';

export const AMBIENT_TRACKS: { id: AmbientTrackId; name: string; subtitle: string }[] = [
  { id: 'ambient_pad', name: 'Ambient Pad', subtitle: 'Warm evolving chords' },
  { id: 'lofi_rain', name: 'Lo-Fi Rain', subtitle: 'Soft rain & mellow keys' },
  { id: 'deep_focus', name: 'Deep Focus', subtitle: 'Calm harmonic drone' },
  { id: 'cosmic_drift', name: 'Cosmic Drift', subtitle: 'Airy minor-9th wash' },
];

class RobiAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private sfxVolume = 0.45;
  private musicVolume = 0.28;
  private musicPlaying = false;
  private trackId: AmbientTrackId = 'ambient_pad';

  // Music graph refs
  private musicMasterGain: GainNode | null = null;
  private musicNodes: AudioNode[] = [];
  private chordTimer: number | null = null;
  private chordStep = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      try {
        this.ctx = new AC();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public configure(opts: {
    sfxEnabled?: boolean;
    sfxVolume?: number;
    musicVolume?: number;
    trackId?: AmbientTrackId;
  }) {
    if (opts.sfxEnabled !== undefined) this.sfxEnabled = opts.sfxEnabled;
    if (opts.sfxVolume !== undefined) this.sfxVolume = Math.max(0, Math.min(1, opts.sfxVolume));
    if (opts.musicVolume !== undefined) {
      this.musicVolume = Math.max(0, Math.min(1, opts.musicVolume));
      if (this.musicMasterGain && this.ctx && this.musicPlaying) {
        const now = this.ctx.currentTime;
        this.musicMasterGain.gain.cancelScheduledValues(now);
        this.musicMasterGain.gain.setTargetAtTime(this.musicVolume * 0.4, now, 0.12);
      }
    }
    if (opts.trackId && opts.trackId !== this.trackId) {
      this.trackId = opts.trackId;
      if (this.musicPlaying) {
        this.stopMusicNodes();
        this.startMusicNodes();
      }
    }
  }

  /* ─── Sound Effects (Procedural, zero external files) ─── */
  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainScale = 0.25,
    delay = 0,
    freqEnd?: number
  ) {
    if (!this.sfxEnabled || this.sfxVolume <= 0) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    const peak = Math.max(0.001, gainScale * this.sfxVolume * 0.5);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick() {
    this.playTone(540, 0.055, 'triangle', 0.14, 0, 420);
  }

  public playCheck() {
    this.playTone(523.25, 0.18, 'sine', 0.24, 0);
    this.playTone(659.25, 0.24, 'triangle', 0.18, 0.055);
  }

  public playUncheck() {
    this.playTone(392, 0.14, 'sine', 0.14, 0, 290);
  }

  public playCoin() {
    this.playTone(987.77, 0.16, 'sine', 0.22, 0);
    this.playTone(1318.51, 0.34, 'sine', 0.2, 0.06);
  }

  public playDayComplete() {
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this.playTone(f, 0.42, 'triangle', 0.2, idx * 0.085);
    });
  }

  public playLevelUp() {
    [392, 523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, idx) => {
      this.playTone(f, 0.52, idx % 2 === 0 ? 'triangle' : 'sine', 0.22, idx * 0.075);
    });
  }

  public playFocusEnd() {
    this.playTone(432, 1.8, 'sine', 0.28, 0);
    this.playTone(864, 1.3, 'sine', 0.12, 0.02);
    this.playTone(648, 1.5, 'triangle', 0.1, 0.15);
  }

  public playWarning() {
    this.playTone(220, 0.22, 'sawtooth', 0.09, 0, 185);
    this.playTone(175, 0.3, 'triangle', 0.12, 0.18, 145);
  }

  /* ─── Ambient Background Music Engine ─── */
  public setMusicPlaying(play: boolean) {
    if (play === this.musicPlaying) return;
    if (play) {
      this.ensureContext();
      this.musicPlaying = true;
      this.startMusicNodes();
    } else {
      this.musicPlaying = false;
      this.stopMusicNodes();
    }
  }

  public isMusicPlaying(): boolean {
    return this.musicPlaying;
  }

  private createNoiseBuffer(ctx: AudioContext, seconds = 3): AudioBuffer {
    const bufferSize = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const out = buffer.getChannelData(0);
    // Soft pink-ish noise
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  private startMusicNodes() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(Math.max(0.001, this.musicVolume * 0.4), ctx.currentTime + 1.1);
    master.connect(ctx.destination);
    this.musicMasterGain = master;
    this.musicNodes.push(master);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value =
      this.trackId === 'deep_focus' ? 520 : this.trackId === 'lofi_rain' ? 900 : 780;
    filter.Q.value = 0.9;
    filter.connect(master);
    this.musicNodes.push(filter);

    if (this.trackId === 'lofi_rain') {
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 4);
      noise.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 850;
      rainFilter.Q.value = 0.45;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0.42;
      noise.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(master);
      noise.start();
      this.musicNodes.push(noise, rainFilter, rainGain);
    }

    if (this.trackId === 'deep_focus') {
      const freqs = [110, 164.81, 220, 329.63];
      freqs.forEach((f, i) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = i % 2 === 0 ? 'sine' : 'triangle';
        osc.frequency.value = f;
        osc.detune.value = (i - 1.5) * 4;
        g.gain.value = i < 2 ? 0.16 : 0.06;
        osc.connect(g);
        g.connect(filter);
        osc.start();
        this.musicNodes.push(osc, g);
      });
    }

    const playChord = () => {
      if (!this.musicPlaying || !this.ctx || !this.musicMasterGain) return;
      const now = this.ctx.currentTime;
      const progressions: Record<AmbientTrackId, number[][]> = {
        ambient_pad: [
          [174.61, 220.0, 261.63, 329.63], // Fmaj7
          [196.0, 246.94, 293.66, 392.0], // G6
          [164.81, 196.0, 246.94, 329.63], // Em7
          [130.81, 196.0, 246.94, 293.66], // Cmaj9
        ],
        lofi_rain: [
          [146.83, 174.61, 220.0, 261.63], // Dm7
          [196.0, 246.94, 293.66, 349.23], // G7
          [130.81, 164.81, 196.0, 246.94], // Cmaj7
          [164.81, 207.65, 246.94, 329.63], // E7ish mellow
        ],
        deep_focus: [
          [220, 329.63],
          [261.63, 392],
          [246.94, 329.63],
          [196, 293.66],
        ],
        cosmic_drift: [
          [146.83, 220.0, 261.63, 329.63, 440], // Dm9
          [116.54, 174.61, 220.0, 293.66], // Bbmaj7
          [130.81, 196.0, 246.94, 329.63], // Cmaj7
          [110.0, 164.81, 196.0, 261.63], // Am7
        ],
      };

      const chords = progressions[this.trackId];
      const chord = chords[this.chordStep % chords.length];
      this.chordStep++;
      const dur = this.trackId === 'lofi_rain' ? 5.2 : 6.4;

      chord.forEach((freq, idx) => {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = this.trackId === 'cosmic_drift' ? 'sine' : idx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, now);
        osc.detune.setValueAtTime((idx - 1) * 3.5, now);

        const peak = this.trackId === 'deep_focus' ? 0.05 : 0.09;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(peak, now + 1.4);
        g.gain.linearRampToValueAtTime(peak * 0.72, now + dur - 1.5);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur + 0.4);

        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + dur + 0.5);
      });
    };

    playChord();
    const intervalMs = this.trackId === 'lofi_rain' ? 4600 : 5800;
    this.chordTimer = window.setInterval(playChord, intervalMs);
  }

  private stopMusicNodes() {
    if (this.chordTimer !== null) {
      window.clearInterval(this.chordTimer);
      this.chordTimer = null;
    }
    const ctx = this.ctx;
    const master = this.musicMasterGain;
    const nodesToStop = [...this.musicNodes];
    this.musicNodes = [];
    this.musicMasterGain = null;

    if (ctx && master) {
      try {
        const now = ctx.currentTime;
        master.gain.cancelScheduledValues(now);
        master.gain.setValueAtTime(Math.max(0.0001, master.gain.value), now);
        master.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      } catch {
        // Ignore ramp edge cases
      }
      window.setTimeout(() => {
        for (const n of nodesToStop) {
          try {
            if ('stop' in n && typeof (n as OscillatorNode).stop === 'function') {
              (n as OscillatorNode).stop();
            }
            n.disconnect();
          } catch {
            // Already stopped
          }
        }
      }, 500);
    }
  }
}

export const robiAudio = new RobiAudioEngine();
