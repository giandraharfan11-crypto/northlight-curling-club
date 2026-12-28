// Procedural WebAudio: granite rumble, brush swish, stone clicks, chimes.
// Everything is synthesised — the game ships no audio files.
let ctx = null, master = null, muted = false;
let rumbleGain = null, brushGain = null;

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.8;
  master.connect(ctx.destination);
  rumbleGain = loopedNoise(160, 0.0);
  brushGain = loopedNoise(2600, 0.0);
}
function loopedNoise(freq, gain) {
  const len = ctx.sampleRate * 2;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.04 * white) / 1.04;      // soften into a low rumble
    data[i] = freq < 500 ? last * 3.2 : white * 0.35;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = freq < 500 ? 'lowpass' : 'bandpass';
  filter.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start();
  return g;
}
export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.8;
  return muted;
}
export function isMuted() { return muted; }

// Stone-on-ice rumble follows the running stone's speed; brush follows sweeping.
export function updateSlideAudio(speed, sweeping) {
  if (!ctx) return;
  const t = ctx.currentTime;
  rumbleGain.gain.setTargetAtTime(Math.min(0.5, speed / 700), t, 0.08);
  brushGain.gain.setTargetAtTime(sweeping && speed > 20 ? 0.16 : 0, t, 0.05);
}
export function stopSlideAudio() { updateSlideAudio(0, false); }

function tone(freq, dur, type, vol, when = 0, glideTo = null) {
  if (!ctx) return;
  const t0 = ctx.currentTime + when;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
// The sharp granite click of a takeout, scaled by impact.
export function stoneClick(power) {
  if (!ctx) return;
  const v = Math.min(0.6, 0.12 + power / 600);
  tone(1900 + Math.random() * 500, 0.09, 'triangle', v);
  tone(3400, 0.05, 'sine', v * 0.6);
}
export function releaseWhoosh() { tone(320, 0.35, 'sine', 0.10, 0, 140); }
export function scoreChime(points) {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < Math.min(4, 1 + points); i++) tone(notes[i], 0.5, 'sine', 0.16, i * 0.11);
}
export function blankTone() { tone(392, 0.4, 'sine', 0.12); tone(329.63, 0.55, 'sine', 0.12, 0.16); }
export function uiTick() { tone(880, 0.06, 'sine', 0.06); }
// A short swell of crowd noise for a big end or a championship stone.
export function crowdSwell() {
  if (!ctx) return;
  const len = ctx.sampleRate * 1.6;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass'; filter.frequency.value = 900; filter.Q.value = 0.6;
  const g = ctx.createGain(); g.gain.value = 0.22;
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start();
}
export function winFanfare() {
  [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) =>
    tone(f, 0.55, 'triangle', 0.18, i * 0.15));
}
