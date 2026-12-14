// Tiny WebAudio synth for Starfall Banner: every sound is generated, so the
// game ships zero audio files and works fully offline. Created lazily on the
// first user gesture, as browsers require.

let ctx = null;
let muted = false;

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(value) {
  muted = value;
}

export function isMuted() {
  return muted;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0, lowpass = 1200) {
  if (muted) return;
  const ac = ensure();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.06); },
  move() { noise(0.12, 0.04, 0, 600); },
  confirm() { tone(523, 0.09, 'triangle', 0.08); tone(784, 0.12, 'triangle', 0.08, null, 0.07); },
  cancel() { tone(392, 0.09, 'triangle', 0.06, 330); },
  hit() { noise(0.16, 0.16, 0, 900); tone(140, 0.16, 'square', 0.07, 70); },
  crit() { noise(0.25, 0.2, 0, 1600); tone(880, 0.22, 'sawtooth', 0.08, 220); },
  miss() { noise(0.14, 0.05, 0, 2400); },
  fire() { noise(0.45, 0.18, 0, 700); tone(220, 0.4, 'sawtooth', 0.05, 55); },
  heal() { tone(659, 0.18, 'sine', 0.08); tone(988, 0.28, 'sine', 0.08, null, 0.1); },
  death() { tone(330, 0.4, 'triangle', 0.1, 82); noise(0.3, 0.08, 0, 500); },
  turn() { tone(440, 0.12, 'triangle', 0.07); tone(587, 0.16, 'triangle', 0.07, null, 0.1); },
  enemyTurn() { tone(220, 0.18, 'triangle', 0.08); tone(196, 0.24, 'triangle', 0.08, null, 0.13); },
  victory() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, 'triangle', 0.1, null, i * 0.14));
  },
  defeat() {
    [392, 330, 262, 196].forEach((f, i) => tone(f, 0.36, 'triangle', 0.09, null, i * 0.17));
  },
};
