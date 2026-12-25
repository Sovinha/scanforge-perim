'use client';

export type SfxName =
  | 'CLICK'
  | 'LAND'
  | 'MANA'
  | 'SPELL'
  | 'MUGIC'
  | 'ATTACK'
  | 'VICTORY'
  | 'DEFEAT'
  | 'SCAN_SWEEP'
  | 'SCAN_SUCCESS'
  | 'SCAN_ALERT'
  | 'PORTAL'
  | 'BOOSTER'
  | 'QUEST_CLAIM';

let audioCtx: AudioContext | null = null;
let sfxEnabled = true;

export function setSfxEnabled(enabled: boolean): void {
  sfxEnabled = enabled;
}

export function isSfxEnabled(): boolean {
  return sfxEnabled;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined' || !sfxEnabled) return null;
  const Ctor =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    audioCtx = new Ctor();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  return audioCtx;
}

function playTone(
  ctx: AudioContext,
  freq: number,
  duration: number,
  delay = 0,
  type: OscillatorType = 'sine',
  gainPeak = 0.08,
  endFreq?: number
) {
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (endFreq !== undefined) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + duration + 0.02);
}

/**
 * Plays a lightweight, smooth synthesized Web Audio sound effect.
 * Zero external audio assets; safe no-op in SSR or when muted.
 */
export function playSfx(name: SfxName): void {
  const ctx = getAudioContext();
  if (!ctx) return;

  switch (name) {
    case 'CLICK':
      playTone(ctx, 560, 0.06, 0, 'triangle', 0.04, 680);
      break;
    case 'LAND':
      playTone(ctx, 220, 0.14, 0, 'triangle', 0.07, 170);
      playTone(ctx, 330, 0.12, 0.04, 'sine', 0.05, 390);
      break;
    case 'MANA':
      playTone(ctx, 660, 0.12, 0, 'sine', 0.06, 880);
      break;
    case 'SPELL':
      playTone(ctx, 380, 0.2, 0, 'triangle', 0.07, 760);
      playTone(ctx, 570, 0.18, 0.05, 'sine', 0.05, 920);
      break;
    case 'MUGIC':
      playTone(ctx, 523.25, 0.22, 0, 'sine', 0.07);
      playTone(ctx, 659.25, 0.22, 0.06, 'sine', 0.07);
      playTone(ctx, 783.99, 0.28, 0.12, 'triangle', 0.07);
      break;
    case 'ATTACK':
      playTone(ctx, 180, 0.15, 0, 'sawtooth', 0.06, 90);
      playTone(ctx, 300, 0.1, 0.03, 'triangle', 0.05, 140);
      break;
    case 'VICTORY':
      playTone(ctx, 523.25, 0.18, 0, 'triangle', 0.08);
      playTone(ctx, 659.25, 0.18, 0.11, 'triangle', 0.08);
      playTone(ctx, 783.99, 0.2, 0.22, 'triangle', 0.08);
      playTone(ctx, 1046.5, 0.42, 0.34, 'sine', 0.09);
      break;
    case 'DEFEAT':
      playTone(ctx, 340, 0.24, 0, 'triangle', 0.07, 260);
      playTone(ctx, 250, 0.36, 0.2, 'sine', 0.07, 150);
      break;
    case 'SCAN_SWEEP':
      playTone(ctx, 320, 0.32, 0, 'sine', 0.05, 840);
      break;
    case 'SCAN_SUCCESS':
      playTone(ctx, 587.33, 0.14, 0, 'sine', 0.07);
      playTone(ctx, 880, 0.24, 0.09, 'sine', 0.08);
      break;
    case 'SCAN_ALERT':
      playTone(ctx, 440, 0.14, 0, 'sawtooth', 0.05, 360);
      playTone(ctx, 440, 0.18, 0.18, 'sawtooth', 0.05, 310);
      break;
    case 'PORTAL':
      playTone(ctx, 240, 0.28, 0, 'sine', 0.06, 680);
      playTone(ctx, 480, 0.24, 0.06, 'triangle', 0.04, 960);
      break;
    case 'BOOSTER':
      playTone(ctx, 440, 0.12, 0, 'triangle', 0.06);
      playTone(ctx, 554.37, 0.12, 0.08, 'triangle', 0.06);
      playTone(ctx, 659.25, 0.14, 0.16, 'triangle', 0.07);
      playTone(ctx, 880, 0.32, 0.24, 'sine', 0.08);
      break;
    case 'QUEST_CLAIM':
      playTone(ctx, 659.25, 0.12, 0, 'sine', 0.07);
      playTone(ctx, 987.77, 0.26, 0.09, 'sine', 0.08);
      break;
  }
}

// ============================================================================
// PROCEDURAL AMBIENT SOUNDTRACK (ZERO HEAVY MP3 ASSETS)
// ============================================================================
let ambientActive = false;
let ambientNodes: {
  oscs: OscillatorNode[];
  master: GainNode;
} | null = null;

export function isAmbientEnabled(): boolean {
  return ambientActive;
}

export function setAmbientEnabled(enabled: boolean): void {
  if (typeof window === 'undefined') return;
  if (enabled === ambientActive) return;

  if (!enabled) {
    ambientActive = false;
    if (ambientNodes) {
      try {
        const ctx = getAudioContext();
        if (ctx) {
          ambientNodes.master.gain.exponentialRampToValueAtTime(
            0.0001,
            ctx.currentTime + 0.35
          );
        }
        const toStop = ambientNodes;
        window.setTimeout(() => {
          toStop.oscs.forEach((o) => {
            try {
              o.stop();
              o.disconnect();
            } catch {
              // ignore
            }
          });
          toStop.master.disconnect();
        }, 400);
      } catch {
        // ignore
      }
      ambientNodes = null;
    }
    return;
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return;

  try {
    const ctx = getAudioContext() ?? new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;

    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.exponentialRampToValueAtTime(0.022, ctx.currentTime + 1.2);

    filter.connect(master);
    master.connect(ctx.destination);

    // Warm fantasy arcane D-dorian pad (D3, A3, C4)
    const freqs = [146.83, 220.0, 261.63];
    const oscs = freqs.map((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = idx === 1 ? -4 : idx === 2 ? 5 : 0;
      osc.connect(filter);
      osc.start();
      return osc;
    });

    ambientNodes = { oscs, master };
    ambientActive = true;
  } catch {
    ambientActive = false;
  }
}
