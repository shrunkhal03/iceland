import type { SharedMusicState } from '../types';
import { getApiBase } from '../network/socketClient';

const TRACK_CHORDS: Record<string, { tempoMs: number; chords: number[][]; wave: OscillatorType }> = {
  'moonlit-celesta': {
    tempoMs: 880,
    wave: 'triangle',
    chords: [
      [261.63, 329.63, 392.0, 493.88, 587.33],
      [220.0, 261.63, 329.63, 392.0, 493.88],
      [174.61, 220.0, 261.63, 329.63, 392.0],
      [196.0, 246.94, 293.66, 392.0, 440.0],
    ],
  },
  'starlight-waltz': {
    tempoMs: 680,
    wave: 'sine',
    chords: [
      [293.66, 369.99, 440.0, 554.37, 659.25],
      [246.94, 293.66, 369.99, 440.0, 493.88],
      [196.0, 246.94, 293.66, 369.99, 440.0],
      [220.0, 277.18, 329.63, 440.0, 493.88],
    ],
  },
  'midnight-dance': {
    tempoMs: 460,
    wave: 'sawtooth',
    chords: [
      [261.63, 311.13, 392.0, 466.16, 523.25],
      [207.65, 261.63, 311.13, 392.0, 466.16],
      [233.08, 293.66, 349.23, 440.0, 523.25],
      [196.0, 246.94, 293.66, 392.0, 466.16],
    ],
  },
};

// Procedural Web Audio API + synchronized MP3 shared audio engine
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private loopTimer: number | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainGain: GainNode | null = null;
  private rainEnabled = false;
  private unlocked = false;
  private muted = false;
  private musicVol = 0.45;
  private sfxVol = 0.65;
  private step = 0;
  private intenseMode = false;

  // Shared synchronized music state
  private currentTrackId = 'moonlit-celesta';
  private currentKind: 'synth' | 'upload' = 'synth';
  private isPlaying = true;
  private audioEl: HTMLAudioElement | null = null;
  private activeUrl = '';

  unlock() {
    if (this.unlocked) {
      if (this.ctx?.state === 'suspended') {
        void this.ctx.resume();
      }
      if (this.audioEl && this.currentKind === 'upload' && this.isPlaying) {
        void this.audioEl.play().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.masterGain.connect(this.ctx.destination);
      this.musicGain.connect(this.masterGain);
      this.sfxGain.connect(this.masterGain);
      this.applyVolumes();
      this.unlocked = true;
      this.startAmbientLoop();
    } catch {
      // AudioContext unavailable
    }
  }

  setVolumes(music: number, sfx: number, muted: boolean) {
    this.musicVol = Math.max(0, Math.min(1, music));
    this.sfxVol = Math.max(0, Math.min(1, sfx));
    this.muted = muted;
    this.applyVolumes();
  }

  setIntense(intense: boolean) {
    this.intenseMode = intense;
  }

  setRainAmbience(enabled: boolean) {
    this.rainEnabled = enabled;
    if (!this.ctx || !this.masterGain) return;
    if (enabled) {
      if (!this.rainSource) {
        const bufferSize = this.ctx.sampleRate * 2;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        let b0 = 0, b1 = 0, b2 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.997 * b0 + white * 0.029;
          b1 = 0.985 * b1 + white * 0.032;
          b2 = 0.95 * b2 + white * 0.048;
          data[i] = (b0 + b1 + b2 + white * 0.14) * 0.3;
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        src.loop = true;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1100;
        const g = this.ctx.createGain();
        g.gain.value = 0.0001;
        src.connect(filter);
        filter.connect(g);
        g.connect(this.masterGain);
        src.start();
        this.rainSource = src;
        this.rainGain = g;
      }
      this.rainGain?.gain.setTargetAtTime(this.muted ? 0 : 0.22 * this.sfxVol, this.ctx.currentTime, 0.35);
    } else if (this.rainGain) {
      this.rainGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.35);
    }
  }

  syncMusicState(state: SharedMusicState, serverOffsetMs = 0) {
    this.currentTrackId = state.trackId || 'moonlit-celesta';
    this.currentKind = state.kind === 'upload' ? 'upload' : 'synth';
    this.isPlaying = Boolean(state.playing);

    if (this.currentKind === 'upload' && state.url) {
      const fullUrl = state.url.startsWith('http') ? state.url : `${getApiBase()}${state.url}`;
      if (!this.audioEl) {
        this.audioEl = new Audio();
        this.audioEl.loop = true;
        this.audioEl.crossOrigin = 'anonymous';
      }
      if (this.activeUrl !== fullUrl) {
        this.activeUrl = fullUrl;
        this.audioEl.src = fullUrl;
        this.audioEl.load();
      }
      this.audioEl.volume = this.muted ? 0 : this.musicVol;

      const serverNow = Date.now() + serverOffsetMs;
      const targetPos = state.playing
        ? Math.max(0, state.positionSec + (serverNow - state.updatedAt) / 1000)
        : Math.max(0, state.positionSec);

      if (Math.abs(this.audioEl.currentTime - targetPos) > 1.8) {
        try {
          if (Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 0) {
            this.audioEl.currentTime = targetPos % this.audioEl.duration;
          } else {
            this.audioEl.currentTime = targetPos;
          }
        } catch {
          // metadata may still be loading
        }
      }

      if (state.playing && this.unlocked) {
        void this.audioEl.play().catch(() => {});
      } else {
        this.audioEl.pause();
      }
    } else {
      if (this.audioEl) {
        this.audioEl.pause();
      }
    }
  }

  getAudioElement(): HTMLAudioElement | null {
    return this.audioEl;
  }

  private applyVolumes() {
    if (this.audioEl) {
      this.audioEl.volume = this.muted ? 0 : this.musicVol;
    }
    if (this.rainGain && this.ctx) {
      this.rainGain.gain.setTargetAtTime(
        this.muted || !this.rainEnabled ? 0.0001 : 0.22 * this.sfxVol,
        this.ctx.currentTime,
        0.15
      );
    }
    if (!this.ctx || !this.masterGain || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 1, now, 0.08);
    this.musicGain.gain.setTargetAtTime(this.musicVol * 0.4, now, 0.1);
    this.sfxGain.gain.setTargetAtTime(this.sfxVol * 0.5, now, 0.08);
  }

  private startAmbientLoop() {
    if (this.loopTimer !== null) return;
    const tick = () => {
      const cfg = TRACK_CHORDS[this.currentTrackId] || TRACK_CHORDS['moonlit-celesta'];
      if (
        this.ctx &&
        this.musicGain &&
        !this.muted &&
        this.isPlaying &&
        this.currentKind === 'synth' &&
        this.ctx.state === 'running'
      ) {
        const chordIdx = Math.floor(this.step / 4) % cfg.chords.length;
        const beat = this.step % 4;
        const chord = cfg.chords[chordIdx];

        if (beat === 0) {
          chord.slice(0, 4).forEach((freq, i) => {
            this.playPad(freq * 0.5, cfg.tempoMs * 0.0044, 0.065 - i * 0.01);
          });
        }

        const arpNote = chord[(this.step + beat) % chord.length];
        this.playBell(arpNote * (beat === 2 ? 2 : 1), cfg.tempoMs * 0.0018, this.intenseMode ? 0.11 : 0.075, cfg.wave);

        if (this.currentTrackId === 'midnight-dance' && beat % 2 === 0) {
          this.playKick();
        }
        if (this.intenseMode && beat % 2 === 0) {
          const highNote = chord[(this.step + 2) % chord.length] * 2;
          this.playBell(highNote, 0.75, 0.055, 'triangle');
        }
        this.step++;
      }
      this.loopTimer = window.setTimeout(
        tick,
        this.intenseMode ? Math.max(380, cfg.tempoMs * 0.72) : cfg.tempoMs
      );
    };
    tick();
  }

  private playKick() {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  private playPad(freq: number, dur: number, vol: number) {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(vol, now + 0.45);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + dur + 0.1);
  }

  private playBell(freq: number, dur: number, vol: number, wave: OscillatorType = 'triangle') {
    if (!this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, now);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(wave === 'sawtooth' ? 1200 : 2600, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(wave === 'sawtooth' ? vol * 0.45 : vol, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.musicGain);
    osc.start(now);
    osc.stop(now + dur + 0.05);
  }

  playHeartChime() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const notes = [587.33, 739.99, 880, 1174.66];
    notes.forEach((n, idx) => {
      const now = this.ctx!.currentTime + idx * 0.075;
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(0.14, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.5);
    });
  }

  playFireworkBoom() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110 + Math.random() * 30, now);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.35);
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.42);

    const bufferSize = this.ctx.sampleRate * 0.35;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.25));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900 + Math.random() * 800, now);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.14, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    noise.connect(filter);
    filter.connect(ng);
    ng.connect(this.sfxGain);
    noise.start(now);
  }

  playClick() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(640, now);
    osc.frequency.exponentialRampToValueAtTime(860, now + 0.06);
    g.gain.setValueAtTime(0.07, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  playMessagePop() {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.08);
    g.gain.setValueAtTime(0.1, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  dispose() {
    if (this.loopTimer !== null) {
      clearTimeout(this.loopTimer);
      this.loopTimer = null;
    }
    if (this.audioEl) {
      this.audioEl.pause();
      this.audioEl = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.unlocked = false;
  }
}

export const soundEngine = new SoundEngine();
