// Sounds, made not shipped: short WebAudio tones, no audio files, no network.
// The game is fully playable muted; every tone is a small reward or warning.
let context = null;

function audio() {
  if (context === null) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
  }
  if (context.state === 'suspended') void context.resume();
  return context;
}

/** One tone: `frequency` Hz, `seconds` long, `kind` waveform, `loud` 0..1. */
function tone(frequency, seconds, kind, loud) {
  const ctx = audio();
  if (ctx === null) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = kind;
  osc.frequency.value = frequency;
  gain.gain.setValueAtTime(loud, ctx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start();
  osc.stop(ctx.currentTime + seconds);
}

/** A rising two-note chirp when a word banks. Higher streak, higher chirp. */
export function playBanked(streak) {
  const base = 520 + Math.min(streak, 10) * 24;
  tone(base, 0.09, 'sine', 0.12);
  window.setTimeout(() => tone(base * 1.5, 0.12, 'sine', 0.12), 70);
}

/** A low buzz when a word is rejected and a life is lost. */
export function playRejected() {
  tone(180, 0.18, 'sawtooth', 0.08);
  window.setTimeout(() => tone(140, 0.22, 'sawtooth', 0.08), 90);
}

/** A bright arpeggio on level-up. */
export function playLevelUp() {
  [660, 830, 990].forEach((freq, i) => {
    window.setTimeout(() => tone(freq, 0.12, 'triangle', 0.12), i * 80);
  });
}

/** A soft click when a rack tile is tapped. */
export function playTap() {
  tone(880, 0.05, 'square', 0.04);
}
