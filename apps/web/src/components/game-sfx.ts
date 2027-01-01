export type GameSfxKind = "click" | "complete" | "main-passed" | "redeem";

const STORAGE_KEY = "mainline:sfx-enabled";

let sharedCtx: AudioContext | null = null;
let cachedSfxEnabled: boolean | null = null;

export function isSfxEnabled(): boolean {
  if (cachedSfxEnabled !== null) {
    return cachedSfxEnabled;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    cachedSfxEnabled = raw === null ? true : raw === "1";
    return cachedSfxEnabled;
  } catch {
    return true;
  }
}

export function setSfxEnabled(enabled: boolean): void {
  cachedSfxEnabled = enabled;
  try {
    window.localStorage.setItem(STORAGE_KEY, enabled ? "1" : "0");
  } catch {
    // Ignore restricted storage environments.
  }
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  return sharedCtx;
}

const sequences: Record<GameSfxKind, readonly number[]> = {
  click: [440, 554],
  complete: [523.25, 659.25],
  "main-passed": [523.25, 659.25, 783.99, 1046.5],
  redeem: [587.33, 880],
};

export function playGameSfx(kind: GameSfxKind): void {
  if (!isSfxEnabled()) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }
    const now = ctx.currentTime;
    const notes = sequences[kind];
    notes.forEach((freq, index) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = now + index * 0.075;
      osc.type = kind === "main-passed" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.06, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.26);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.28);
    });
  } catch {
    // Audio playback is an optional enhancement.
  }
}
