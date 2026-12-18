// Synthesized sound effects via the WebAudio API — no audio files.
// Every sound is built from oscillators + an envelope so the whole game ships as code.
let ctx = null;
let muted = false;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) ctx = new AC();
  }
  // Browsers suspend audio until a gesture; resume on demand.
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function setMuted(v) { muted = v; }
export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

// A single enveloped tone.
function tone(freq, dur, type = 'sine', gain = 0.18, when = 0, slideTo = null) {
  const c = ac();
  if (!c || muted) return;
  const t0 = c.currentTime + when;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// Short filtered noise burst (impacts, shields, frost shimmer).
function noise(dur, gain = 0.12, when = 0, hp = 600) {
  const c = ac();
  if (!c || muted) return;
  const t0 = c.currentTime + when;
  const frames = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, frames, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const src = c.createBufferSource();
  src.buffer = buf;
  const filt = c.createBiquadFilter();
  filt.type = 'highpass';
  filt.frequency.value = hp;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filt).connect(g).connect(c.destination);
  src.start(t0);
}

export const sfx = {
  play()  { tone(523.25, 0.14, 'triangle', 0.16); tone(783.99, 0.18, 'sine', 0.10, 0.04); },
  spell() { tone(880, 0.12, 'sine', 0.12); tone(1174.66, 0.22, 'sine', 0.10, 0.05); noise(0.25, 0.05, 0, 1800); },
  attack(){ tone(196, 0.12, 'sawtooth', 0.14, 0, 110); noise(0.09, 0.14, 0.02, 500); },
  hurt()  { tone(150, 0.16, 'square', 0.12, 0, 90); noise(0.12, 0.10, 0, 400); },
  frost() { tone(1318.51, 0.3, 'sine', 0.08); tone(1567.98, 0.4, 'sine', 0.06, 0.06); noise(0.4, 0.04, 0, 3000); },
  shield(){ tone(659.25, 0.2, 'sine', 0.1); tone(987.77, 0.3, 'triangle', 0.07, 0.05); },
  turn()  { tone(392, 0.18, 'sine', 0.12); tone(587.33, 0.22, 'sine', 0.1, 0.07); },
  draw()  { tone(1046.5, 0.07, 'triangle', 0.08); },
  error() { tone(110, 0.18, 'square', 0.12, 0, 82); },
  win()   { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.4, 'triangle', 0.14, i * 0.12)); },
  lose()  { [392, 329.63, 261.63, 196].forEach((f, i) => tone(f, 0.5, 'sine', 0.12, i * 0.14)); },
};
