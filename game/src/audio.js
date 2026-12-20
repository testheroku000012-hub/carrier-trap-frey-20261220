// Procedural WebAudio: engine rumble, wire-catch clank, wave-off horn, catapult whoosh.
// Everything synthesized; no audio files, no network.
let ctx = null, engineOsc = null, engineGain = null, muted = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = ctx.createOscillator(); engineOsc.type = 'sawtooth'; engineOsc.frequency.value = 55;
    const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = 28;
    const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(filter); sub.connect(filter); filter.connect(engineGain); engineGain.connect(ctx.destination);
    engineOsc.start(); sub.start();
  } catch { ctx = null; }
}
export function setEngine(throttle, on) {
  if (!ctx || !engineGain) return;
  const t = ctx.currentTime;
  engineGain.gain.setTargetAtTime(muted || !on ? 0 : 0.015 + throttle * 0.05, t, 0.1);
  engineOsc.frequency.setTargetAtTime(48 + throttle * 85, t, 0.1);
}
export function toggleMute() { muted = !muted; if (muted && engineGain) engineGain.gain.value = 0; return muted; }
export function isMuted() { return muted; }

function burst(freq, dur, type = 'square', vol = 0.12, slideTo = null) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol, filterFreq) {
  if (!ctx || muted) return;
  const n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = filterFreq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(ctx.destination); src.start();
}
export const sfx = {
  wireCatch() { noise(0.18, 0.5, 900); burst(140, 0.35, 'triangle', 0.25, 60); setTimeout(() => burst(880, 0.12, 'sine', 0.1), 120); },
  bolter() { noise(0.7, 0.3, 1400); burst(220, 0.6, 'sawtooth', 0.08, 520); },
  waveoff() { burst(392, 0.22, 'square', 0.1); setTimeout(() => burst(392, 0.3, 'square', 0.1), 260); },
  catapult() { noise(1.1, 0.45, 700); burst(90, 1.0, 'sawtooth', 0.12, 340); },
  gate() { burst(1046, 0.14, 'sine', 0.1); setTimeout(() => burst(1568, 0.18, 'sine', 0.1), 110); },
  splash() { noise(1.2, 0.5, 500); burst(70, 0.9, 'sine', 0.25, 35); },
  click() { burst(660, 0.06, 'sine', 0.06); },
};
