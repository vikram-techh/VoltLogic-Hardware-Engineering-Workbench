// Synthesized Web Audio API mechanical hardware SFX (zero external assets).
// Muted by default and unlocked gracefully on first user interaction.

let audioCtx: AudioContext | null = null;
let sfxEnabled = false;

export function setSfxEnabled(enabled: boolean): void {
  sfxEnabled = enabled;
  if (enabled) {
    ensureContext();
  }
}

export function isSfxEnabled(): boolean {
  return sfxEnabled;
}

function ensureContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioContextCtor) return null;
    try {
      audioCtx = new AudioContextCtor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export type SfxKind = 'click' | 'toggleOn' | 'toggleOff' | 'cell' | 'copy' | 'preset';

export function playSfx(kind: SfxKind = 'click', force = false): void {
  if (!sfxEnabled && !force) return;
  const ctx = ensureContext();
  if (!ctx) return;

  const now = ctx.currentTime;

  if (kind === 'click' || kind === 'cell') {
    // Crisp tactile micro-switch click (short high-passed transient + tiny woody body)
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = kind === 'cell' ? 'triangle' : 'square';
    const baseFreq = kind === 'cell' ? 920 : 1400;
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.24, now + 0.028);

    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.035);
    return;
  }

  if (kind === 'toggleOn' || kind === 'toggleOff') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    if (kind === 'toggleOn') {
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(1180, now + 0.045);
    } else {
      osc.frequency.setValueAtTime(840, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.048);
    }
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.06);
    return;
  }

  if (kind === 'copy') {
    const notes = [880, 1320];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.045;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.095);
    });
    return;
  }

  if (kind === 'preset') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(930, now + 0.06);
    gain.gain.setValueAtTime(0.04, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }
}
