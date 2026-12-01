// 店の音。音源ファイルは使わず、その場で合成する
let ac = null, bus = {}, rainSrc = null;
export const level = { talk: 0.5, fx: 0.5, rain: 0.5 };
try { const v = JSON.parse(localStorage.getItem("cafe-sound")); for (const k in level) if (Number.isFinite(v?.[k])) level[k] = Math.min(1, Math.max(0, v[k])); } catch {}
const rnd = (a, b) => a + Math.random() * (b - a);

function noise(ctx, sec) {
  const b = ctx.createBuffer(1, sec * ctx.sampleRate, ctx.sampleRate), d = b.getChannelData(0); let p = 0;
  for (let i = 0; i < d.length; i++) { p = 0.97 * p + 0.03 * (Math.random() * 2 - 1); d[i] = p * 6; }
  return b;
}
function hall(ctx) {
  const n = ctx.sampleRate * 0.9, b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; }
  const v = ctx.createConvolver(); v.buffer = b; return v;
}
// 何を言っているか分からない話し声。母音のような響きを重ね、壁越しくらいにこもらせる
function chatter(sec, voices) {
  const o = new OfflineAudioContext(2, sec * 24000, 24000), mix = o.createBiquadFilter(); mix.type = "lowpass"; mix.frequency.value = 1100;
  const wet = o.createGain(); wet.gain.value = 0.5; mix.connect(o.destination); mix.connect(hall(o)).connect(wet).connect(o.destination);
  const V = [[700, 1150], [320, 1900], [340, 1250], [500, 1700], [470, 850]];
  for (let k = 0; k < voices; k++) {
    const s = o.createOscillator(), base = k % 2 ? rnd(175, 235) : rnd(95, 140), g = o.createGain(), pan = o.createStereoPanner();
    s.type = "sawtooth"; s.frequency.value = base; g.gain.value = 0; pan.pan.value = rnd(-0.9, 0.9);
    const f = [0, 1].map(() => { const q = o.createBiquadFilter(); q.type = "bandpass"; q.Q.value = 5; s.connect(q).connect(g); return q; });
    g.connect(pan).connect(mix); s.start();
    let t = rnd(0, 3); const near = rnd(0.3, 1);
    while (t < sec - 1) {
      const end = Math.min(sec - 0.4, t + rnd(0.8, 3.2));
      for (; t < end;) {
        const d = rnd(0.11, 0.23), v = V[Math.floor(rnd(0, 5))];
        f.forEach((q, i) => q.frequency.setTargetAtTime(v[i], t, 0.03));
        s.frequency.setTargetAtTime(base * rnd(0.88, 1.18), t, 0.06);
        g.gain.setTargetAtTime(0.16 * near * rnd(0.5, 1), t, 0.025); g.gain.setTargetAtTime(0, t + d * 0.65, 0.03); t += d;
      }
      t += rnd(0.5, 4);
    }
  }
  return o.startRendering();
}
export const on = () => ac?.state === "running";
export async function toggle() {
  if (ac) { ac.state === "running" ? await ac.suspend() : await ac.resume(); return; }
  ac = new AudioContext();
  const room = hall(ac), wet = ac.createGain(); wet.gain.value = 0.18; room.connect(wet).connect(ac.destination);
  for (const k of ["talk", "fx", "rain"]) { bus[k] = ac.createGain(); bus[k].gain.value = k === "fx" ? level.fx * 3 : 0; bus[k].connect(ac.destination); }
  bus.fx.connect(room);
  rainSrc = ac.createBufferSource(); rainSrc.buffer = noise(ac, 7); rainSrc.loop = true;
  const hp = ac.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 500; rainSrc.connect(hp).connect(bus.rain); rainSrc.start();
  const air = ac.createBufferSource(), ag = ac.createGain(); air.buffer = noise(ac, 5); air.loop = true; ag.gain.value = 0.06; air.connect(ag).connect(bus.talk); air.start();
  for (const b of await Promise.all([chatter(23, 7), chatter(31, 7)])) { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.connect(bus.talk); s.start(); } // 長さの違う2本で、くり返しを目立たなくする
}
// 客の数と天気で音量が変わる
export function scene(inside, rain) {
  if (!ac) return; const t = ac.currentTime;
  bus.talk.gain.setTargetAtTime(level.talk * (0.12 + 0.88 * Math.min(1, inside / 14)) * 3.2, t, 0.8);
  bus.fx.gain.setTargetAtTime(level.fx * 3, t, 0.05);
  bus.rain.gain.setTargetAtTime(rain ? level.rain * 0.5 : 0, t, 0.8);
}
export function set(k, v) { level[k] = v; try { localStorage.setItem("cafe-sound", JSON.stringify(level)); } catch {} }

function tone(f, at, len, vol, type = "sine", pan = 0) {
  const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner();
  o.type = type; o.frequency.value = f; p.pan.value = pan; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(p).connect(bus.fx); o.start(t); o.stop(t + len + 0.05);
}
function hiss(at, len, f, q, vol, pan = 0) {
  const t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner();
  s.buffer = (hiss.b ??= noise(ac, 3)); s.loop = true; b.type = "bandpass"; b.frequency.value = f; b.Q.value = q; p.pan.value = pan;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.15, len * 0.2)); g.gain.setTargetAtTime(0, t + len * 0.6, len * 0.12);
  s.connect(b).connect(g).connect(p).connect(bus.fx); s.start(t, rnd(0, 2)); s.stop(t + len + 0.4);
}
const FX = {
  bell: () => { for (const [f, d] of [[2093, 0], [2637, 0.13], [2093, 0.42]]) { tone(f, d, 1.1, 0.07, "sine", 0.7); tone(f * 2.76, d, 0.4, 0.02, "sine", 0.7); } },
  till: () => { tone(1320, 0, 0.09, 0.03, "square", -0.1); tone(1760, 0.1, 0.12, 0.03, "square", -0.1); hiss(0.35, 0.25, 2500, 1, 0.4, -0.1); },
  machine: () => { hiss(0, 2.6, 3200, 0.8, 0.5, -0.15); hiss(0.2, 2.2, 900, 2, 0.35, -0.15); },
  cup: (p = 0) => { const f = rnd(2600, 3600); tone(f, 0, 0.16, 0.05, "sine", p); tone(f * 1.52, 0.01, 0.1, 0.025, "sine", p); tone(f * 0.93, 0.11, 0.14, 0.03, "sine", p); },
  clink: (p = 0) => { const f = rnd(3000, 4800); tone(f, 0, 0.12, 0.02, "sine", p); tone(f * 1.47, 0, 0.07, 0.01, "sine", p); },
  step: (p = 0) => { hiss(0, 0.07, rnd(180, 260), 1.2, 0.5, p); },
  chair: (p = 0) => { hiss(0, 0.28, 420, 4, 0.5, p); },
};
export function play(name, pan) { if (on()) FX[name](pan); }
