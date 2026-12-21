// ASHFALL audio: everything synthesized with WebAudio — engine, wind, drops,
// splashes, rings, warnings. No audio files, works offline. Starts on first input.
let ctx = null, engineOsc = null, engineGain = null, windGain = null, master = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
  } catch { return; }
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  // Engine: sawtooth + sub oscillator through a lowpass, pitch follows throttle.
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 62;
  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.value = 31;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0.0;
  engineOsc.connect(filter); sub.connect(filter);
  filter.connect(engineGain); engineGain.connect(master);
  engineOsc.start(); sub.start();
  engineOsc._sub = sub; engineOsc._filter = filter;
  // Wind: filtered noise, gain follows airspeed.
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noise = ctx.createBufferSource();
  noise.buffer = buffer; noise.loop = true;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass'; band.frequency.value = 700; band.Q.value = 0.6;
  windGain = ctx.createGain();
  windGain.gain.value = 0;
  noise.connect(band); band.connect(windGain); windGain.connect(master);
  noise.start();
}

export function updateAudio(state) {
  if (!ctx || !engineOsc) return;
  const p = state.plane;
  const rpm = p.engineOut ? 0 : 52 + p.throttle * 96;
  engineOsc.frequency.setTargetAtTime(rpm, ctx.currentTime, 0.08);
  engineOsc._sub.frequency.setTargetAtTime(rpm / 2, ctx.currentTime, 0.08);
  engineOsc._filter.frequency.setTargetAtTime(300 + p.throttle * 900, ctx.currentTime, 0.1);
  engineGain.gain.setTargetAtTime(p.engineOut ? 0 : 0.05 + p.throttle * 0.075, ctx.currentTime, 0.1);
  windGain.gain.setTargetAtTime(Math.min(0.16, Math.max(0, (p.speed - 30) / 520)), ctx.currentTime, 0.15);
}

function tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, freq, gain = 0.25) {
  if (!ctx) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass'; filter.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start();
}

export function playEvent(ev) {
  if (!ctx) return;
  switch (ev.kind) {
    case 'drop': tone(880, 0.55, 'sine', 0.10, 220); break;
    case 'splash': noiseBurst(0.7, 900, 0.32); tone(140, 0.5, 'sine', 0.18, 60); break;
    case 'flare': tone(1320, 0.4, 'triangle', 0.12, 1760); noiseBurst(0.3, 2400, 0.1); break;
    case 'ring': tone(1046, 0.16, 'triangle', 0.16); tone(1568, 0.24, 'triangle', 0.16, null, 0.1); break;
    case 'finish':
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.34, 'triangle', 0.17, null, i * 0.12));
      break;
    case 'achievement': tone(784, 0.2, 'triangle', 0.15); tone(1175, 0.32, 'triangle', 0.15, null, 0.13); break;
    case 'crash': noiseBurst(1.1, 320, 0.45); tone(70, 0.9, 'sine', 0.3, 34); break;
    case 'touchdown': noiseBurst(0.28, 500, 0.22); tone(96, 0.3, 'sine', 0.16, 55); break;
    case 'liftoff': tone(392, 0.3, 'triangle', 0.1, 587); break;
    case 'stall': tone(1180, 0.13, 'square', 0.045); break;
    case 'denied': tone(196, 0.2, 'square', 0.07); break;
    case 'refill': noiseBurst(0.5, 1400, 0.18); tone(660, 0.25, 'triangle', 0.1, 880, 0.08); break;
    case 'shutter': noiseBurst(0.07, 3200, 0.2); tone(1568, 0.18, 'triangle', 0.12, null, 0.09); break;
    case 'engineout': tone(440, 0.9, 'sawtooth', 0.08, 70); break;
    case 'load': tone(523, 0.2, 'triangle', 0.12); break;
    case 'go': tone(784, 0.22, 'triangle', 0.15); tone(1046, 0.3, 'triangle', 0.15, null, 0.14); break;
    case 'banner': tone(587, 0.16, 'triangle', 0.07); break;
    default: break;
  }
}
