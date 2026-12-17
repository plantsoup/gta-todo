let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctor) {
      audioCtx = new Ctor();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playUiTick(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(640, now);
  osc.frequency.exponentialRampToValueAtTime(920, now + 0.045);

  gain.gain.setValueAtTime(0.055, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.06);
}

export function playPinDrop(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(480, now);
  osc.frequency.exponentialRampToValueAtTime(190, now + 0.12);

  gain.gain.setValueAtTime(0.09, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.15);
}

/**
 * Crisp GTA checkpoint chime when completing a sub-mission.
 */
export function playSubMissionCheck(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [
    { freq: 587.33, start: 0.0, dur: 0.08, vol: 0.06 }, // D5
    { freq: 880.0, start: 0.055, dur: 0.12, vol: 0.07 }, // A5
  ];

  for (const n of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(n.freq, now + n.start);

    gain.gain.setValueAtTime(0.001, now + n.start);
    gain.gain.linearRampToValueAtTime(n.vol, now + n.start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + n.start + n.dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + n.start);
    osc.stop(now + n.start + n.dur + 0.02);
  }
}

/**
 * Brighter 3-note "main mission unlocked!" cue when all sub-missions are done.
 */
export function playSubMissionAllCleared(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const notes = [
    { freq: 523.25, start: 0.0, dur: 0.11, vol: 0.065 },  // C5
    { freq: 659.25, start: 0.07, dur: 0.13, vol: 0.07 },  // E5
    { freq: 1046.5, start: 0.14, dur: 0.28, vol: 0.085 }, // C6
  ];

  for (const n of notes) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(n.freq, now + n.start);

    gain.gain.setValueAtTime(0.001, now + n.start);
    gain.gain.linearRampToValueAtTime(n.vol, now + n.start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + n.start + n.dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + n.start);
    osc.stop(now + n.start + n.dur + 0.02);
  }
}

/**
 * Iconic Vice / GTA-inspired warm synth-brass triumph chord on Mission Passed!
 */
export function playMissionPassed(enabled: boolean): void {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;

  // Classic rising arpeggio into lush major 9th Vice synth chord
  const notes = [
    { freq: 392.0, start: 0.0, dur: 0.22, vol: 0.08 },   // G4
    { freq: 493.88, start: 0.11, dur: 0.24, vol: 0.08 }, // B4
    { freq: 587.33, start: 0.22, dur: 0.28, vol: 0.09 }, // D5
    // Lush finale chord (C5 + E5 + G5 + B5 + D6)
    { freq: 523.25, start: 0.34, dur: 1.15, vol: 0.09 },
    { freq: 659.25, start: 0.34, dur: 1.15, vol: 0.08 },
    { freq: 783.99, start: 0.34, dur: 1.15, vol: 0.08 },
    { freq: 987.77, start: 0.38, dur: 1.1, vol: 0.055 },
  ];

  for (const n of notes) {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(n.freq, now + n.start);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1800, now + n.start);
    filter.frequency.exponentialRampToValueAtTime(950, now + n.start + n.dur);

    gain.gain.setValueAtTime(0.0001, now + n.start);
    gain.gain.linearRampToValueAtTime(n.vol, now + n.start + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + n.start + n.dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now + n.start);
    osc.stop(now + n.start + n.dur + 0.04);
  }
}
