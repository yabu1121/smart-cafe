import * as sound from "./sound.js";
import { playing } from "./bgm.js";
import "./pomo.js";
import { advance, create, has, jstDay, MENU, STOCK, MIN } from "./sim.js";
const $ = (q) => document.querySelector(q);
const still = matchMedia("(prefers-reduced-motion:reduce)").matches;
// 384×216の小さな画面に描き、整数倍に引き伸ばす
const VW = 384, VH = 216;
const cv = $("#scene"), out = cv.getContext("2d");
const lo = new OffscreenCanvas(VW, VH), c = lo.getContext("2d");
let S = null, K = 2, DPR = 1;

// 画面を埋める。縦横比がかけ離れた画面では、切り取りすぎないよう余白を残す
let OX = 0, OY = 0;
function fit() {
  DPR = devicePixelRatio || 1;
  const w = $("#stage").clientWidth, h = $("#stage").clientHeight, a = w / VW, b = h / VH;
  K = Math.min(Math.max(a, b), Math.min(a, b) * 1.3);
  OX = (w - VW * K) / 2; OY = (h - VH * K) * 0.25; // 縦は黒板が切れないよう上を残す
  cv.width = Math.round(w * DPR); cv.height = Math.round(h * DPR); out.imageSmoothingEnabled = false;
  const e = $("#speaker").style; e.left = OX + SPK[0] * K + "px"; e.top = OY + SPK[1] * K + "px"; e.width = SPK[2] * K + "px"; e.height = SPK[3] * K + "px";
  $("#pomo").style.top = (OX + (SPK[0] + SPK[2]) * K > w - 222 ? OY + (SPK[1] + SPK[3]) * K + 40 : 16) + "px"; // 狭い画面ではスピーカーの下へ
  const d = $("#deck").style, dx = Math.max(8, OX + (SPK[0] - 4) * K - 290); d.left = dx + "px"; d.top = "16px";
}
const SPK = [292, 12, 20, 34];
const TX = [72, 162, 252], TY = [146, 190];
const SEAT = []; for (const y of TY) for (const x of TX) SEAT.push([x - 22, y], [x + 22, y]);
SEAT.push([334, 148], [334, 190]);
const TABLE = []; for (const y of TY) for (const x of TX) TABLE.push([x, y]);
TABLE.push([316, 148], [316, 190]);
const DOOR = [366, 222], AISLE = 126, TILL = [160, 126], STAFF_AT = [[182, 90], [224, 90], [266, 90]];
// ---- ドットの部品 ----
const R = (x, y, w, h, f) => { c.fillStyle = f; c.fillRect(Math.round(x), Math.round(y), w, h); };
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
function sky(h) {
  const k = [[0, [20, 24, 64]], [4.5, [32, 40, 92]], [6, [248, 160, 128]], [8, [136, 208, 240]], [15.5, [128, 200, 232]], [17, [248, 144, 88]], [18.5, [80, 56, 120]], [20, [24, 28, 72]], [24, [20, 24, 64]]];
  for (let i = 1; i < k.length; i++) if (h <= k[i][0]) return mix(k[i - 1][1], k[i][1], (h - k[i - 1][0]) / (k[i][0] - k[i - 1][0]));
  return k[0][1];
}
const HEAD = { down: ["...hhhhhh...", "..hhhhhhhh..", ".hhhhhhhhhh.", ".hhhsssshhh.", ".hssssssssh.", ".hskssssksh.", ".hskssssksh.", "..spssssps..", "...ssssss..."],
  up: ["...hhhhhh...", "..hhhhhhhh..", ".hhhhhhhhhh.", ".hhhhhhhhhh.", ".hhhhhhhhhh.", ".hhhhhhhhhh.", ".hhhhhhhhhh.", "..hhhhhhhh..", "...ssssss..."],
  side: ["...hhhhhh...", "..hhhhhhhh..", ".hhhhhhhhh..", ".hhhhhhsss..", ".hhhhsssss..", ".hhhssskss..", ".hhhssskss..", "..hssssps...", "...sssss...."] };
const BODY = { down: ["..oooooooo..", ".oooooooooo.", ".oaaaaaaaao.", ".saaaaaaaas.", "..aaaaaaaa.."], up: ["..oooooooo..", ".oooooooooo.", ".ooooaaoooo.", ".soooooooos.", "..oooooooo.."], side: ["...oooooo...", "..oooooooo..", "..oooaaaao..", "..ossaaaa...", "...oooaaa..."] };
const LEGS = [["..nnn..nnn..", "..nnn..nnn..", "..bbb..bbb.."], ["..nnn..nnn..", "..bbb..nnn..", ".......bbb.."], ["..nnn..nnn..", "..nnn..bbb..", "..bbb......."], ["............"]];
const COATS = ["#d83850", "#3070c0", "#f0c840", "#50c0a0", "#9060b0", "#e88848", "#486058", "#f0a0b8", "#d0d8d8"];
const HAIR = ["#382820", "#583820", "#202030", "#885830", "#b8b0a8", "#a04830"], SKIN = ["#f8d0a8", "#e8b088", "#c08858"];
const cache = new Map();
function sprite(look, dir, leg, staff) {
  const key = look + dir + leg + (staff ? "s" : ""); if (cache.has(key)) return cache.get(key);
  const o = new OffscreenCanvas(14, 19), x = o.getContext("2d"), coat = staff ? "#205850" : COATS[look % 9];
  const pal = { h: HAIR[look % 6], s: SKIN[(look >> 2) % 3], k: "#282028", p: "#f09888", o: coat, a: staff ? "#f8f8f0" : coat, n: ["#384058", "#584030", "#303838"][look % 3], b: "#282028" };
  const rows = [...HEAD[dir], ...BODY[dir], ...LEGS[leg]];
  if (look % 3 === 1) for (let i = 4; i < 10; i++) rows[i] = dir === "side" ? "h" + rows[i].slice(1) : "h" + rows[i].slice(1, 11) + "h"; // 長い髪
  const on = (r, q) => rows[r]?.[q] && rows[r][q] !== ".";
  for (let r = -1; r <= rows.length; r++) for (let q = -1; q <= 12; q++) { // 外側に1ドットの縁
    if (on(r, q)) x.fillStyle = pal[rows[r][q]]; else if (on(r + 1, q) || on(r - 1, q) || on(r, q + 1) || on(r, q - 1)) x.fillStyle = "#281c20"; else continue;
    x.fillRect(q + 1, r + 1, 1, 1);
  }
  cache.set(key, o); return o;
}
function person(p, look, o = {}) {
  const x = Math.round(p[0]), y = Math.round(p[1]), f = o.walk && !still ? 1 + (Math.floor(performance.now() / 160) % 2) : o.sit ? 3 : 0;
  c.fillStyle = "rgba(40,20,20,.3)"; c.fillRect(x - 5, y - 1, 10, 2); c.fillRect(x - 3, y + 1, 6, 1);
  const im = sprite(look, o.dir === "left" || o.dir === "right" ? "side" : o.dir || "down", f, o.staff), top = y - (o.sit ? 20 : 18);
  if (o.dir === "left") { c.save(); c.translate(x + 7, top); c.scale(-1, 1); c.drawImage(im, 0, 0); c.restore(); } else c.drawImage(im, x - 7, top);
  if (o.cup) cup(x, y - 5, o.cup);
}
function cup(x, y, kind) {
  x = Math.round(x); y = Math.round(y);
  if (kind === "plate") { R(x - 5, y - 1, 10, 2, "#f8f8f0"); R(x - 3, y - 4, 6, 3, "#d89840"); R(x - 2, y - 4, 3, 1, "#f0c878"); return; }
  if (kind === "soda") { R(x - 3, y - 8, 6, 8, "#48c890"); R(x - 2, y - 7, 1, 5, "#a8f0d0"); R(x - 3, y - 10, 6, 3, "#fff4d8"); R(x, y - 12, 2, 2, "#d83850"); return; }
  R(x - 4, y - 1, 8, 1, "#c8d0c8"); R(x - 3, y - 4, 6, 3, "#f8f8f0"); R(x - 2, y - 4, 4, 1, "#683818"); R(x + 3, y - 3, 1, 2, "#f8f8f0");
  if (!still) { const t = Math.floor(performance.now() / 350 + x) % 3; R(x - 1 + (t % 2), y - 7 - t, 1, 2, "rgba(255,255,255,.6)"); }
}

// ---- 人の動き(時刻だけで決まる) ----
function along(pts, t) {
  const L = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1])); let d = Math.min(1, Math.max(0, t)) * L.reduce((a, b) => a + b, 0);
  for (let i = 0; i < L.length; i++) {
    const a = pts[i], b = pts[i + 1];
    if (d <= L[i]) { const k = L[i] ? d / L[i] : 0, dx = b[0] - a[0], dy = b[1] - a[1]; return { p: [a[0] + dx * k, a[1] + dy * k], dir: Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "left" : "right") : dy < 0 ? "up" : "down", walk: 1 }; }
    d -= L[i];
  }
  return { p: pts[pts.length - 1], dir: "down" };
}
const toSeat = (i) => { const [x, y] = SEAT[i], g = i >= 12 ? 352 : i % 2 ? x + 23 : x - 23; return [[g, AISLE], [g, y], [x, y]]; };
function guest(g, t, queue) {
  const s = (t - g.at) / 1000; if (s < 0) return null;
  const line = [TILL[0] + queue * 15, TILL[1]], gate = [366, AISLE];
  if (s < 14) return along([DOOR, gate, line], s / 14);
  if (s < 60 || (g.seat < 0 && t < g.leave)) return { p: line, dir: "up" };
  if (g.seat < 0) { const k = (t - g.leave) / 12000; return k < 1 ? along([line, gate, DOOR], k) : null; }
  if (s < 74) return along([line, ...toSeat(g.seat)], (s - 60) / 14);
  if (t < g.leave) return { p: SEAT[g.seat], dir: g.seat >= 12 ? "left" : g.seat % 2 ? "left" : "right", sit: 1 };
  const k = (t - g.leave) / 16000;
  return k < 1 ? along([...toSeat(g.seat).reverse(), gate, DOOR], k) : null;
}

function room(sk, rain, h, d, t, lum) {
  // 壁
  R(0, 0, VW, 72, "#2c7068"); for (let x = 0; x < VW; x += 8) R(x, 0, 1, 52, "#286860");
  R(0, 50, VW, 2, "#d8b080"); R(0, 52, VW, 20, "#784830"); for (let x = 0; x < VW; x += 12) { R(x, 53, 1, 19, "#603820"); R(x + 1, 53, 1, 19, "#905838"); }
  // 窓
  const w = rain ? mix(sk, [96, 112, 128], 0.5) : sk;
  for (const x of [8]) {
    R(x - 2, 8, 56, 40, "#4c2c1c"); R(x, 10, 52, 36, `rgb(${w})`);
    c.save(); c.beginPath(); c.rect(x, 10, 52, 36); c.clip();
    const night = lum < 0.35;
    if (night && !rain) for (let i = 0; i < 9; i++) R(x + (i * 17) % 52, 11 + (i * 7) % 14, 1, 1, "#f8f0c0");
    if (night && !rain) { R(x + 38, 13, 7, 7, "#f8f0c8"); R(x + 36, 12, 5, 6, `rgb(${w})`); }
    if (!night && !rain) { const cx = still ? 10 : Math.floor(t / 1500) % 90 - 24; R(x + cx, 17, 18, 4, "#f8f8f8"); R(x + cx + 4, 14, 9, 4, "#f8f8f8"); }
    for (const [a, b, e] of [[0, 14, 12], [13, 20, 11], [25, 12, 13], [39, 18, 14]]) { R(x + a, 46 - b, e, b, `rgb(${mix(w, [32, 40, 64], 0.6)})`); if (night) for (let i = 0; i < 4; i++) R(x + a + 2 + (i % 2) * 5, 46 - b + 3 + (i >> 1) * 5, 2, 2, (i + a) % 3 ? "#f8d060" : "#384058"); }
    if (rain === "rain") for (let i = 0; i < 14; i++) R(x + (i * 11) % 52, 10 + ((i * 13 + (still ? 0 : t / 14)) % 36), 1, 3, "rgba(220,235,255,.7)");
    if (rain === "snow") for (let i = 0; i < 18; i++) R(x + (i * 11 + (still ? 0 : Math.sin(t / 700 + i) * 2)) % 52, 10 + ((i * 13 + (still ? 0 : t / 60)) % 36), 1, 1, "#f8f8f8");
    if (rain === "cloud") for (let i = 0; i < 4; i++) R(x - 16 + (i * 23 + (still ? 0 : Math.floor(t / 2500))) % 84, 12 + (i * 5) % 11, 22, 4, `rgba(${mix(w, [255, 255, 255], 0.3)},.8)`);
    c.restore(); R(x + 25, 10, 2, 36, "#4c2c1c"); R(x, 27, 52, 2, "#4c2c1c"); R(x - 4, 47, 60, 3, "#d8b080");
  }
  // 棚
  R(118, 14, 62, 3, "#905838"); R(118, 32, 62, 3, "#905838");
  R(118, 34, 62, 3, "#905838"); for (let i = 0; i < 8; i++) { R(120 + i * 7, 8, 5, 6, ["#f8f8f0", "#d83850", "#f8f8f0", "#f0c840"][i % 4]); R(120 + i * 7, 26, 5, 8, ["#683818", "#50c0a0", "#904820", "#f8f8f0"][i % 4]); R(121 + i * 7, 28, 3, 3, "#f8e8c8"); }
  // 黒板と時計
  R(190, 10, 94, 40, "#905838"); R(192, 12, 90, 36, "#183430");
  R(320, 16, 20, 34, "#603820"); R(322, 18, 16, 16, "#f8f8f0"); R(324, 37, 12, 11, "#3c2010");
  const px = (a, l) => { for (let i = 0; i <= l; i++) R(330 + Math.sin(a) * i, 26 - Math.cos(a) * i, 1, 1, "#281c20"); };
  px((h / 12) * 6.283, 4); px((d.getUTCMinutes() / 60) * 6.283, 6); const sw = still ? 0 : Math.round(Math.sin(t / 500) * 3); R(329 + sw, 41, 3, 4, "#f0c840"); R(330, 37, 1, 4, "#f0c840");
  // スピーカー。曲が流れている間は振動板が動く
  const beat = playing() && !still ? Math.floor(t / 260) % 2 : 0, [sx, sy] = SPK;
  R(sx, sy, 20, 34, "#281c20"); R(sx + 1, sy + 1, 18, 32, "#905838"); R(sx + 2, sy + 2, 16, 30, "#3c2820");
  R(sx + 7, sy + 4, 6, 6, "#687c78"); R(sx + 9, sy + 6, 2, 2, "#281c20");
  R(sx + 4, sy + 14, 12, 14, "#687c78"); R(sx + 5 - beat, sy + 15 - beat, 10 + beat * 2, 12 + beat * 2, "#283438"); R(sx + 8, sy + 19, 4, 4, "#98aca8");
  R(sx + 15, sy + 30, 2, 1, playing() ? "#48f090" : "#704030");
  if (playing() && !still) for (let i = 0; i < 2; i++) { const k = (t / 2400 + i / 2) % 1, nx = sx + 3 + i * 11 + Math.sin(k * 6 + i) * 3, ny = sy + 4 - k * 16; R(nx, ny, 3, 2, "#f0d040"); R(nx + 2, ny - 5, 1, 6, "#f0d040"); }
  // 床
  for (let y = 72; y < VH; y += 12) for (let x = -24 + ((y / 12) % 2) * 24; x < VW; x += 48) { R(x, y, 47, 11, (x + y) % 5 ? "#c89058" : "#c08850"); R(x, y + 11, 48, 1, "#a06c3c"); R(x + 47, y, 1, 12, "#a06c3c"); R(x + 8, y + 4, 10, 1, "#b88048"); }
  R(0, 72, VW, 3, "rgba(60,30,20,.35)");
  if (lum > 0.5 && !rain) { c.fillStyle = "rgba(255,240,180,.22)"; for (let i = 0; i < 46; i++) c.fillRect(14 + i * 0.6, 100 + i, 40, 1); }
  R(346, 206, 40, 10, "#a02840"); R(348, 208, 36, 8, "#c83850");
}
function frame() {
  requestAnimationFrame(frame);
  const t = Date.now(), d = new Date(t + 9 * 3600e3), h = d.getUTCHours() + d.getUTCMinutes() / 60;
  const sk = sky(h), wet = sky0?.sky === "雪" ? "snow" : sky0?.sky === "雨" ? "rain" : "", rain = wet || (sky0?.sky === "くもり" ? "cloud" : ""), lum = (sk[0] + sk[1] + sk[2]) / 765;
  room(sk, rain, h, d, t, lum);
  const L = [], put = (y, f) => L.push([y, f]);
  put(100, () => { // 冷蔵庫。中身は本当の残量
    R(67, 30, 40, 72, "#281c20"); R(68, 31, 38, 70, "#e8f0ec"); R(68, 31, 38, 5, "#f8f8f8"); R(102, 31, 4, 70, "#b8ccc4"); R(71, 39, 29, 46, "#183c40"); R(72, 40, 27, 44, "#88d8d0");
    for (const y of [54, 69, 83]) R(72, y, 27, 1, "#f8f8f8");
    (S?.stock ?? []).forEach((k, i) => { const f = Math.min(1, k.onHand / Math.max(0.01, k.perDay * Math.max(1, k.leadDays) * 2)), n = Math.ceil(f * 10 - 1e-6), x = 73 + (i % 3) * 9, y = [54, 69, 83][Math.floor(i / 3)]; if (i < 7 && n > 0) { R(x, y - n, 7, n, ["#f8f8f0", "#784020", "#e0a858", "#f8e0c0", "#f0d040", "#fff0d0", "#c87838"][i]); R(x, y - n, 7, 1, "#fff"); } });
    R(98, 56, 2, 14, "#687c78"); R(72, 89, 27, 8, "#d0dcd6"); });
  put(84, () => { R(126, 66, 220, 16, "#603820"); R(126, 62, 220, 5, "#b87c4c"); R(134, 43, 34, 21, "#281c20"); R(135, 44, 32, 19, "#c8d4d0"); R(135, 44, 32, 4, "#f8f8f8"); R(139, 52, 8, 4, "#383840"); R(153, 52, 8, 4, "#383840"); R(163, 58, 2, 2, "#48c890"); R(174, 50, 10, 14, "#281c20"); R(175, 51, 8, 12, "#d83850"); R(177, 53, 4, 3, "#f8d0d0"); R(290, 54, 8, 9, "#f8f8f0"); R(300, 52, 8, 11, "#50c0a0"); });
  put(112, () => { // カウンター
    R(125, 91, 222, 24, "#281c20"); R(126, 92, 220, 9, "#f0d8a8"); R(126, 92, 220, 1, "#fff0d0"); R(126, 101, 220, 13, "#905838"); for (let x = 130; x < 344; x += 18) R(x, 103, 14, 9, "#a86840");
    R(150, 80, 20, 14, "#281c20"); R(151, 81, 18, 6, "#305850"); R(152, 82, 12, 3, "#88f0a0"); R(151, 87, 18, 6, "#d8e0dc"); for (let i = 0; i < 5; i++) R(153 + i * 3, 89, 2, 2, "#788c88");
    R(284, 76, 46, 18, "#281c20"); R(285, 77, 44, 16, "#b0e8e0"); R(285, 84, 44, 1, "#f8f8f8");
    const roll = S?.stock.find((k) => k.sku === "roll")?.onHand ?? 0; for (let i = 0; i < Math.min(12, Math.ceil(roll)); i++) { const x = 287 + (i % 6) * 7, y = i < 6 ? 88 : 80; R(x, y, 5, 4, "#c87838"); R(x + 1, y + 1, 3, 1, "#f8d8a0"); } });
  TABLE.forEach(([x, y], i) => put(y + 2, () => { const w = i < 12 && i < 6 ? 13 : 9; R(x - 2, y - 6, 4, 9, "#603820"); R(x - 5, y + 2, 10, 2, "#482818"); R(x - w, y - 13, w * 2, 9, "#281c20"); R(x - w + 1, y - 12, w * 2 - 2, 6, "#f0d8a8"); R(x - w + 1, y - 6, w * 2 - 2, 1, "#b88850"); }));
  SEAT.forEach(([x, y], i) => put(y - 1, () => { if (i >= 12) { R(x - 8, y - 14, 20, 18, "#281c20"); R(x - 7, y - 13, 18, 16, "#205850"); R(x + 7, y - 13, 4, 16, "#2c7068"); return; } R(x - 6, y - 4, 12, 6, "#281c20"); R(x - 5, y - 3, 10, 3, "#d83850"); R(x - 5, y, 10, 1, "#902038"); R(x - 4, y + 2, 1, 2, "#281c20"); R(x + 3, y + 2, 1, 2, "#281c20"); }));
  put(120, () => { R(16, 104, 18, 14, "#281c20"); R(17, 105, 16, 12, "#c86840"); R(17, 105, 16, 3, "#e08858"); for (const [x, y, w, g] of [[12, 92, 12, 0], [24, 90, 12, 1], [17, 82, 14, 2], [20, 76, 9, 1]]) R(x, y, w, 12, ["#388850", "#48a060", "#58b870"][g]); });
  if (S) {
    const inLine = S.guests.filter((g) => t >= g.at && (t - g.at < 60000 || (g.seat < 0 && t < g.leave))).sort((a, b) => a.at - b.at), busy = [];
    for (const g of S.guests) {
      const q = guest(g, t, Math.max(0, inLine.indexOf(g))); if (!q) continue;
      const kind = S.menu[g.menu].cup; put(q.p[1], () => person(q.p, g.look, q));
      if (g.seat >= 0 && t > g.served && t < g.leave) { const [x, y] = TABLE[g.seat >= 12 ? g.seat - 6 : g.seat >> 1], o = g.seat >= 12 ? 0 : g.seat % 2 ? 6 : -6; put(y + 3, () => cup(x + o, y - 7, kind)); }
      const dt = (t - g.served) / 1000; if (g.seat >= 0 && Math.abs(dt) < 14) busy.push([g, dt, kind]);
    }
    const n = h >= 23 || h < 6 ? 1 : h >= 11 && h < 18 ? 3 : 2;
    for (let i = 0; i < n; i++) {
      let q = { p: STAFF_AT[i], dir: "down" }; const b = busy[i];
      if (b) { const pts = [STAFF_AT[i], [356, 90], [356, AISLE], ...toSeat(b[0].seat).slice(0, 2)]; q = along(b[1] < 0 ? pts : pts.reverse(), (b[1] < 0 ? b[1] + 14 : b[1]) / 14); if (b[1] < 0) q.cup = b[2]; }
      put(q.p[1], () => person(q.p, i * 7 + 2, { ...q, staff: 1 }));
    }
  }
  L.sort((a, b) => a[0] - b[0]).forEach((x) => x[1]());
  const dark = Math.max(0, 0.46 - lum * 0.8);
  if (dark > 0) { // 夜。灯りは段のある円で落とす
    c.fillStyle = `rgba(16,20,72,${dark})`; c.fillRect(0, 0, VW, VH); c.globalCompositeOperation = "lighter";
    for (const [x, y] of [...TABLE, [180, 96], [300, 96]]) for (const r of [34, 24, 14]) { c.fillStyle = `rgba(255,170,80,${dark * 0.17})`; for (let j = -r; j < r; j += 2) { const w = Math.round(Math.sqrt(r * r - j * j) / 2) * 2; c.fillRect(x - w, y - 8 + Math.round(j / 4) * 2, w * 2, 1); } }
    c.globalCompositeOperation = "source-over";
  }
  out.fillStyle = "#12302d"; out.fillRect(0, 0, cv.width, cv.height);
  out.drawImage(lo, OX * DPR, OY * DPR, VW * K * DPR, VH * K * DPR);
  if (S) { // 黒板の字だけは原寸で書く
    const k = K * DPR, bx = OX * DPR, by = OY * DPR; out.font = `${5.6 * k}px DotGothic16,monospace`; out.textBaseline = "top";
    Object.values(S.menu).forEach((m, i) => { out.fillStyle = m.sold ? "#eaf1ec" : "#7f9b94"; out.textAlign = "left"; out.fillText(m.name, bx + 195 * k, by + (13 + i * 5.7) * k); out.textAlign = "right"; out.fillText(m.sold ? m.yen : "品切れ", bx + 279 * k, by + (13 + i * 5.7) * k); });
  }
}

// ---- 店の時間 ----
const hm = (t) => new Date(t).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tokyo" });
let sim = null;
function look() {
  const s = sim;
  S = { guests: s.guests,
    menu: Object.fromEntries(Object.entries(MENU).map(([k, m]) => [k, { name: m.name, yen: m.yen, cup: m.cup, sold: has(s, k) }])),
    stock: STOCK.map((k) => { const past = s.history[k.sku].slice(-7); return { ...k, onHand: s.lots[k.sku].reduce((a, l) => a + l.qty, 0), perDay: past.length ? past.reduce((a, h) => a + h.used, 0) / past.length : 0 }; }) };
}
// 店を今の1分先まで進める
function catchUp() {
  const to = Math.floor(Date.now() / MIN) + 1;
  if (sim.minute < to) { advance(sim, to); look(); }
}
function start() {
  sim = create((jstDay(Math.floor(Date.now() / MIN)) - 8) * 1440 - 540); // 8日前に開店したことにして今まで進める
  catchUp();
}
// 東京のいまの天気
let sky0 = null; // { temp: 気温。自分で選んだ天気のときはnull, sky, got }
function byHand() { sky0 = { temp: null, sky: $("#wsel").value, got: 0 }; }
$("#wsel").onchange = byHand;
async function getWeather() {
  try {
    const base = "https://www.jma.go.jp/bosai/", get = async (p) => { const r = await fetch(base + p); if (!r.ok) throw new Error(p + " " + r.status); return r; };
    // 東京の観測値。3時間ごとのファイルに10分おきに入っている
    const at = (await (await get("amedas/data/latest_time.txt")).text()).trim(), hh = String(Math.floor(+at.slice(11, 13) / 3) * 3).padStart(2, "0");
    const [obs, fc] = await Promise.all([get(`amedas/data/point/44132/${at.slice(0, 10).replaceAll("-", "")}_${hh}.json`), get("forecast/data/forecast/130000.json")].map((p) => p.then((r) => r.json())));
    const now = Object.keys(obs).sort().map((k) => obs[k]).filter((o) => o.temp?.[0] != null).pop(); if (!now) throw new Error("観測値がありません");
    const temp = now.temp[0], wet = (now.precipitation10m?.[0] ?? 0) > 0;
    // 降っていなければ、晴れかくもりかは東京地方の予報のいまの区間で決める
    const ts = fc[0].timeSeries[0], i = Math.max(0, ts.timeDefines.filter((t) => Date.parse(t) <= Date.now()).length - 1), text = ts.areas.find((x) => x.area.code === "130010").weathers[i];
    sky0 = { temp: Math.round(temp), sky: wet ? (temp <= 1.5 ? "雪" : "雨") : text.startsWith("晴") ? "晴れ" : "くもり", got: Date.now() };
    $("#wsel").hidden = true; $("#src").hidden = false;
  } catch (e) { console.warn("天気を取得できません", e); if (!sky0 || Date.now() - sky0.got > 3 * 3600e3) { $("#wsel").hidden = false; $("#src").hidden = true; byHand(); } } // 3時間とれなければ、選んでもらう
}
getWeather(); setInterval(getWeather, 15 * MIN);
// 店の出来事に合わせて効果音を鳴らす
let prev = Date.now(), nextStep = 0, nextClink = 0;
const panOf = (g) => (g.seat < 0 ? 0 : (SEAT[g.seat][0] / VW) * 1.6 - 0.8);
function noises(t, inside) {
  sound.scene(inside, sky0?.sky === "雨");
  const was = prev; prev = t; if (t - was > 3000) return; // 裏から戻った直後にまとめて鳴らさない
  const hit = (x) => was < x && t >= x;
  let walking = null;
  for (const g of S.guests) {
    if (hit(g.at) || hit(g.leave + (g.seat < 0 ? 9000 : 13000))) sound.play("bell");
    if (hit(g.at + 20000)) sound.play("till");
    if (hit(g.at + 42000) && S.menu[g.menu].cup === "hot") sound.play("machine");
    if (g.seat >= 0 && (hit(g.at + 74000) || hit(g.leave))) sound.play("chair", panOf(g));
    if (g.seat >= 0 && hit(g.served)) sound.play("cup", panOf(g));
    const q = guest(g, t, 0); if (q?.walk) walking = (q.p[0] / VW) * 1.6 - 0.8;
  }
  if (walking !== null && t >= nextStep) { sound.play("step", walking); nextStep = t + 400; }
  if (t >= nextClink) { const eat = S.guests.filter((g) => g.seat >= 0 && t > g.served && t < g.leave); if (eat.length) sound.play("clink", panOf(eat[Math.floor(Math.random() * eat.length)])); nextClink = t + (1500 + Math.random() * 60000) / Math.max(1, eat.length); }
}
for (const k of ["talk", "fx", "rain"]) { const e = $("#v-" + k); e.value = sound.level[k] * 100; e.oninput = () => sound.set(k, e.value / 100); }
$("#sound").onclick = async () => { const b = $("#sound"); b.disabled = true; try { await sound.toggle(); } finally { b.disabled = false; } b.textContent = sound.on() ? "店の音を止める" : "店の音を出す"; b.setAttribute("aria-pressed", sound.on()); };
const deck = (show) => { $("#deck").hidden = !show; $("#speaker").setAttribute("aria-expanded", show); };
$("#speaker").onclick = () => deck($("#deck").hidden);
$("#deckclose").onclick = () => { deck(false); $("#speaker").focus(); };
addEventListener("keydown", (e) => { if (e.key === "Escape" && !$("#deck").hidden) { deck(false); $("#speaker").focus(); } });
addEventListener("pointerdown", (e) => { if (!$("#deck").hidden && !e.target.closest("#deck,#speaker,#tv,#agree")) deck(false); });
function tick() {
  if (!S) return; catchUp(); const t = Date.now(), inside = S.guests.filter((g) => t >= g.at && t < g.leave).length, seated = S.guests.filter((g) => g.seat >= 0 && t >= g.at && t < g.leave).length;
  noises(t, inside);
  $("#ctext").textContent = `${new Date(t).toLocaleDateString("ja-JP", { month: "numeric", day: "numeric", weekday: "short", timeZone: "Asia/Tokyo" })} ${hm(t)}　${!sky0 ? "東京の天気を確認中" : sky0.temp === null ? `${sky0.sky}（東京の天気を取得できません）` : `東京 ${sky0.sky} ${sky0.temp}℃`}　${seated >= SEAT.length ? "満席" : `空席 ${SEAT.length - seated}`}`;
}
setInterval(tick, 250);

addEventListener("resize", fit); fit(); start(); tick(); frame();
