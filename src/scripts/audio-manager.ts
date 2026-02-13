/* ═══════════════════════════════════════════════════════════
   AUDIO MANAGER — Web Audio API synthesized sounds

   No external files needed. All sounds are generated
   procedurally using oscillators and noise.
   AudioContext is created on first user gesture (click/touch).
   ═══════════════════════════════════════════════════════════ */

export class AudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientOscillators: OscillatorNode[] = [];
  private initialized = false;
  private ytPlayer: any = null;

  /** Call on first user gesture to unlock audio */
  init(): void {
    if (this.initialized) return;
    try {
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.6;
      this.masterGain.connect(this.ctx.destination);
      this.initialized = true;
    } catch {
      // Web Audio not supported — silently degrade
    }
  }

  private ensureCtx(): AudioContext | null {
    if (!this.ctx) return null;
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    return this.ctx;
  }

  /* ── Ambient background pad ── */
  startAmbient(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;

    this.ambientGain = ctx.createGain();
    this.ambientGain.gain.value = 0;
    this.ambientGain.connect(this.masterGain);

    // Warm chord: C4, E4, G4, B4 (soft sine waves)
    const freqs = [261.63, 329.63, 392.00, 493.88];
    for (const freq of freqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;

      const oscGain = ctx.createGain();
      oscGain.gain.value = 0.08;
      osc.connect(oscGain);
      oscGain.connect(this.ambientGain);
      osc.start();
      this.ambientOscillators.push(osc);
    }

    // Sub-bass drone
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.value = 130.81; // C3
    const subGain = ctx.createGain();
    subGain.gain.value = 0.06;
    sub.connect(subGain);
    subGain.connect(this.ambientGain);
    sub.start();
    this.ambientOscillators.push(sub);

    // Fade in over 3 seconds
    this.ambientGain.gain.linearRampToValueAtTime(0.35, ctx.currentTime + 3);
  }

  stopAmbient(): void {
    if (!this.ambientGain || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.ambientGain.gain.linearRampToValueAtTime(0, now + 2);
    const oscs = this.ambientOscillators;
    setTimeout(() => {
      for (const o of oscs) {
        try { o.stop(); } catch { /* already stopped */ }
      }
    }, 2500);
    this.ambientOscillators = [];
  }

  /* ── Cookie crack sound ── */
  playCrack(intensity: number): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;

    // Noise burst for crack
    const duration = 0.08 + intensity * 0.04;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 2);
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    // Bandpass for woody crack sound
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 800 + intensity * 600;
    filter.Q.value = 1.5;

    const gain = ctx.createGain();
    gain.gain.value = 0.3 + intensity * 0.2;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    source.start();
  }

  /* ── Sparkle / twinkle ── */
  playSparkle(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const baseFreq = 1200 + Math.random() * 1800;
    osc.frequency.setValueAtTime(baseFreq, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 1.5, ctx.currentTime + 0.1);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.2);
  }

  /* ── Whoosh (letter flying) ── */
  playWhoosh(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;

    // Filtered noise sweep
    const duration = 1.2;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      data[i] = (Math.random() * 2 - 1) * Math.sin(t * Math.PI);
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(200, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(2000, ctx.currentTime + 0.6);
    filter.frequency.exponentialRampToValueAtTime(400, ctx.currentTime + duration);
    filter.Q.value = 2;

    const gain = ctx.createGain();
    gain.gain.value = 0.15;

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    source.start();
  }

  /* ── Success fanfare ── */
  playSuccess(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;

    // Ascending arpeggio: C5 → E5 → G5 → C6
    const notes = [523.25, 659.25, 783.99, 1046.50];
    const noteDelay = 0.15;

    for (let i = 0; i < notes.length; i++) {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = notes[i];

      const gain = ctx.createGain();
      const startTime = ctx.currentTime + i * noteDelay;
      gain.gain.setValueAtTime(0, startTime);
      gain.gain.linearRampToValueAtTime(0.2, startTime + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.6);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(startTime);
      osc.stop(startTime + 0.7);
    }

    // Final shimmer chord
    const chordTime = ctx.currentTime + notes.length * noteDelay + 0.1;
    const chordFreqs = [523.25, 659.25, 783.99, 1046.50];
    for (const freq of chordFreqs) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, chordTime);
      gain.gain.linearRampToValueAtTime(0.1, chordTime + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.001, chordTime + 2);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(chordTime);
      osc.stop(chordTime + 2.1);
    }
  }

  /* ── Heartbeat thump ── */
  playHeartbeat(): void {
    const ctx = this.ensureCtx();
    if (!ctx || !this.masterGain) return;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(80, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(40, ctx.currentTime + 0.15);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.25, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  }

  /* ── YouTube background music ("Sin Querer" by Bacanos) ── */
  startMusic(): void {
    if (this.ytPlayer || typeof (window as any).YT === 'undefined') return;

    this.ytPlayer = new (window as any).YT.Player('yt-player', {
      videoId: 'HA41YfFCO2g',
      playerVars: {
        autoplay: 1,
        loop: 1,
        playlist: 'HA41YfFCO2g',
        controls: 0,
        disablekb: 1,
        fs: 0,
        modestbranding: 1,
      },
      events: {
        onReady: (e: any) => {
          e.target.setVolume(35);
          e.target.playVideo();
        },
      },
    });
  }
}
