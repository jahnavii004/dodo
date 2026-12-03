// Lightweight Web Audio API sound effects (no external audio assets needed)
let audioCtx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) audioCtx = new AudioCtx();
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration = 0.14, type = 'triangle', volume = 0.15, delay = 0) {
  const ctx = getCtx();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + delay);
  gain.gain.setValueAtTime(volume, ctx.currentTime + delay);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + delay);
  osc.stop(ctx.currentTime + delay + duration);
}

export const soundFX = {
  pop(enabled = true) {
    if (!enabled) return;
    playTone(520, 0.08, 'sine', 0.1);
  },
  reveal(enabled = true) {
    if (!enabled) return;
    playTone(440, 0.12, 'triangle', 0.14, 0);
    playTone(659, 0.22, 'triangle', 0.16, 0.1);
  },
  podium(enabled = true) {
    if (!enabled) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      playTone(f, 0.28, 'triangle', 0.18, idx * 0.12);
    });
  },
};
