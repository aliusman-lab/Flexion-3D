let audioCtx = null;
let mutedState = false;

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playToneSequence(notes, type = 'sine', peakGain = 0.08) {
  if (mutedState) return;
  try {
    const ctx = getAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    notes.forEach(({ freq, start, duration }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + start);

      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + duration + 0.02);
    });
  } catch {
    // Ignore WebAudio restrictions cleanly
  }
}

export function isSoundMuted() {
  return mutedState;
}

export function setSoundMuted(nextMuted) {
  mutedState = Boolean(nextMuted);
  return mutedState;
}

export function playRingHit() {
  playToneSequence(
    [
      { freq: 523.25, start: 0, duration: 0.08 },
      { freq: 783.99, start: 0.055, duration: 0.12 },
    ],
    'sine',
    0.075
  );
}

export function playRepDone() {
  playToneSequence(
    [
      { freq: 440, start: 0, duration: 0.09 },
      { freq: 659.25, start: 0.08, duration: 0.14 },
    ],
    'triangle',
    0.07
  );
}

export function playSafetyAlert() {
  playToneSequence(
    [
      { freq: 240, start: 0, duration: 0.11 },
      { freq: 196, start: 0.13, duration: 0.15 },
    ],
    'triangle',
    0.085
  );
}
