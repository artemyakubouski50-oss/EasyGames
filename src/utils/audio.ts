let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playTone(
  enabled: boolean,
  frequency: number,
  duration = 0.09,
  type: OscillatorType = 'sine',
  volume = 0.06
): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, ctx.currentTime);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // ignore audio failures on restricted contexts
  }
}

export function playClickSound(enabled: boolean): void {
  playTone(enabled, 620, 0.045, 'triangle', 0.04);
}

export function playWinSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(enabled, 523.25, 0.12, 'triangle', 0.06);
  setTimeout(() => playTone(enabled, 659.25, 0.12, 'triangle', 0.06), 70);
  setTimeout(() => playTone(enabled, 783.99, 0.22, 'sine', 0.07), 140);
}

export function playLoseSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(enabled, 280, 0.14, 'sawtooth', 0.035);
  setTimeout(() => playTone(enabled, 195, 0.22, 'triangle', 0.04), 90);
}

export function playTickSound(enabled: boolean): void {
  playTone(enabled, 880, 0.03, 'sine', 0.025);
}
