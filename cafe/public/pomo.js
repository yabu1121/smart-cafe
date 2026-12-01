// ポモドーロ。作業と休憩をくり返し、4回ごとに長い休憩(休憩の3倍)
const $ = (q) => document.querySelector(q), ONE = 60000, LATE = 5 * ONE;
const today = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Tokyo" });
const s = { work: 25, rest: 5, phase: "work", round: 0, left: 0, end: 0, count: 0, day: today() };
try {
  const v = JSON.parse(localStorage.getItem("cafe-pomo")) ?? {};
  if (v.work >= 1 && v.work <= 120) s.work = v.work; if (v.rest >= 1 && v.rest <= 60) s.rest = v.rest;
  if (v.day === s.day && v.count > 0) s.count = v.count;
} catch {}
const save = () => { try { localStorage.setItem("cafe-pomo", JSON.stringify({ work: s.work, rest: s.rest, count: s.count, day: s.day })); } catch {} };
const NAME = { work: "作業", rest: "休憩", long: "長い休憩" };
const len = () => (s.phase === "work" ? s.work : s.phase === "rest" ? s.rest : s.rest * 3) * ONE;
let ac = null;
function chime(up) {
  if (!ac) return;
  (up ? [784, 988, 1319] : [1319, 988, 784]).forEach((f, i) => { // 始まりは上がる音、休憩は下がる音
    const t = ac.currentTime + i * 0.28, o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.16, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + 1.2);
  });
}
function move(finished) {
  if (s.phase === "work") {
    if (finished) { if (s.day !== today()) { s.day = today(); s.count = 0; } s.count++; s.round++; save(); }
    s.phase = finished && s.round % 4 === 0 ? "long" : "rest";
  } else s.phase = "work";
  s.left = len();
}
function show() {
  if (s.day !== today()) { s.day = today(); s.count = 0; save(); }
  const ms = s.end ? Math.max(0, s.end - Date.now()) : s.left, sec = Math.ceil(ms / 1000), txt = `${String(Math.floor(sec / 60)).padStart(2, "0")}:${String(sec % 60).padStart(2, "0")}`;
  $("#left").textContent = txt; $("#phase").textContent = NAME[s.phase]; $("#pomo").classList.toggle("rest", s.phase !== "work");
  $("#pbar i").style.width = 100 * (1 - ms / len()) + "%";
  $("#go").textContent = s.end ? "止める" : s.left < len() ? "再開" : "始める";
  $("#done").textContent = `今日 ${s.count}回`;
  $("#lwork").disabled = $("#lrest").disabled = !!s.end;
  document.title = s.end ? `${txt} ${NAME[s.phase]}｜スマートカフェ` : "スマートカフェ";
}
function tick() {
  if (s.end && Date.now() >= s.end) {
    const late = Date.now() - s.end; move(true); chime(s.phase === "work");
    s.end = late > LATE ? 0 : Date.now() + s.left; // パソコンが眠っていたら、次は止めて待つ
  }
  show();
}
$("#go").onclick = () => {
  ac ??= new AudioContext(); ac.resume();
  if (s.end) { s.left = Math.max(0, s.end - Date.now()); s.end = 0; } else s.end = Date.now() + s.left;
  tick();
};
$("#skip").onclick = () => { const run = !!s.end; move(false); s.end = run ? Date.now() + s.left : 0; show(); };
$("#reset").onclick = () => { s.end = 0; s.left = len(); show(); };
for (const [id, k, max] of [["#lwork", "work", 120], ["#lrest", "rest", 60]]) {
  const e = $(id); e.value = s[k];
  e.onchange = () => { const fresh = s.left === len(); s[k] = Math.min(max, Math.max(1, Math.round(+e.value) || s[k])); e.value = s[k]; if (fresh || s.left > len()) s.left = len(); save(); show(); };
}
s.left = len(); show(); setInterval(tick, 250);
