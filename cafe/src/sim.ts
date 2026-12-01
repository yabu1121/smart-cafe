// 24時間営業の仮想カフェ。時刻は日本時間の実時間。乱数は「店の種＋時刻」だけで決まる。
export const MIN = 60000, DAY = 86400000, JST = 9 * 3600000;
export type Lot = { qty: number; exp: number };
export type Guest = { id: number; at: number; seat: number; menu: string; served: number; leave: number; look: number };
export type Stock = { sku: string; name: string; unit: string; pack: number; packYen: number; leadDays: number; shelfDays: number; marginYen: number };
export type Log = { t: number; kind: string; text: string };
export type State = {
  minute: number; nextId: number;
  lots: Record<string, Lot[]>;
  coming: { sku: string; day: number; qty: number }[];
  history: Record<string, { date: string; used: number; stockout: boolean }[]>;
  usedToday: Record<string, number>; outToday: Record<string, boolean>;
  guests: Guest[]; log: Log[];
  today: { guests: number; sales: number; missed: number; missedYen: number; wasteYen: number };
  days: { date: string; guests: number; sales: number; missed: number; missedYen: number; wasteYen: number }[];
};

export const STOCK: Stock[] = [
  { sku: "milk", name: "牛乳", unit: "L", pack: 1, packYen: 240, leadDays: 1, shelfDays: 6, marginYen: 1500 },
  { sku: "beans", name: "珈琲豆", unit: "kg", pack: 1, packYen: 2800, leadDays: 3, shelfDays: 30, marginYen: 18000 },
  { sku: "bread", name: "食パン", unit: "斤", pack: 1, packYen: 320, leadDays: 1, shelfDays: 3, marginYen: 1400 },
  { sku: "egg", name: "卵", unit: "個", pack: 10, packYen: 280, leadDays: 1, shelfDays: 12, marginYen: 2400 },
  { sku: "lemon", name: "レモン", unit: "個", pack: 5, packYen: 500, leadDays: 2, shelfDays: 9, marginYen: 2400 },
  { sku: "ice", name: "バニラアイス", unit: "L", pack: 2, packYen: 1600, leadDays: 2, shelfDays: 60, marginYen: 9000 },
  { sku: "roll", name: "シナモンロール", unit: "個", pack: 1, packYen: 170, leadDays: 1, shelfDays: 1, marginYen: 250 },
];
export const MENU: Record<string, { name: string; yen: number; w: number; hot: number; uses: Record<string, number>; cup: string }> = {
  blend: { name: "ブレンド", yen: 480, w: 30, hot: -0.01, uses: { beans: 0.015, milk: 0.02 }, cup: "hot" },
  latte: { name: "カフェラテ", yen: 560, w: 26, hot: 0, uses: { beans: 0.018, milk: 0.18 }, cup: "hot" },
  soda: { name: "クリームソーダ", yen: 680, w: 14, hot: 0.05, uses: { ice: 0.08 }, cup: "soda" },
  lemon: { name: "レモンスカッシュ", yen: 620, w: 9, hot: 0.05, uses: { lemon: 1 }, cup: "soda" },
  toast: { name: "たまごトースト", yen: 720, w: 12, hot: 0, uses: { bread: 0.34, egg: 2 }, cup: "plate" },
  roll: { name: "シナモンロール", yen: 420, w: 11, hot: 0, uses: { roll: 1 }, cup: "plate" },
};
export const SEATS = 14;
// 1時間の来客の目安。どの時間も客がいて、昼から夜はほぼ満席になる
const CROWD = [18, 16, 14, 14, 14, 16, 18, 22, 26, 30, 34, 38, 40, 42, 42, 42, 42, 40, 38, 36, 34, 30, 26, 22];

export function rand(...k: number[]) {
  let h = 2166136261;
  for (const n of k) { h = Math.imul(h ^ (n | 0), 16777619); h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15; }
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
export const jstDay = (minute: number) => Math.floor((minute * MIN + JST) / DAY);
export const jstMin = (minute: number) => Math.floor((minute * MIN + JST) / MIN) % 1440;
export const dateOf = (day: number) => new Date(day * DAY).toISOString().slice(0, 10);

export function weather(day: number) {
  const doy = (day - 20454) % 365;
  const temp = Math.round(16 - 11 * Math.cos((2 * Math.PI * (doy - 25)) / 365) + (rand(day, 71) - 0.5) * 8);
  const r = rand(day, 72);
  return { temp, sky: r < 0.25 ? "雨" : r < 0.55 ? "くもり" : "晴れ" };
}
const total = (lots: Lot[]) => lots.reduce((a, l) => a + l.qty, 0);

export function create(minute: number): State {
  const day = jstDay(minute);
  const s: State = { minute, nextId: 1, lots: {}, coming: [], history: {}, usedToday: {}, outToday: {}, guests: [], log: [],
    today: { guests: 0, sales: 0, missed: 0, missedYen: 0, wasteYen: 0 }, days: [] };
  // 開店初日の棚。1日使用量の目安は売れ筋から置いた仮の値
  const first: Record<string, number> = { milk: 70, beans: 40, bread: 70, egg: 350, lemon: 225, ice: 40, roll: 120 };
  for (const k of STOCK) { s.lots[k.sku] = [{ qty: first[k.sku], exp: day + k.shelfDays }]; s.history[k.sku] = []; }
  return s;
}

function pick(seed: number[], temp: number, can: (m: string) => boolean) {
  const ks = Object.keys(MENU).filter(can);
  const ws = ks.map((k) => Math.max(1, MENU[k].w * (1 + MENU[k].hot * (temp - 16))));
  let r = rand(...seed) * ws.reduce((a, b) => a + b, 0);
  for (let i = 0; i < ks.length; i++) if ((r -= ws[i]) < 0) return ks[i];
  return ks[ks.length - 1];
}
const say = (s: State, kind: string, text: string, sec = 0) => { s.log.push({ t: s.minute * MIN + sec * 1000, kind, text }); if (s.log.length > 40) s.log.shift(); };

export function has(s: State, menu: string) { return Object.entries(MENU[menu].uses).every(([k, q]) => total(s.lots[k]) >= q - 1e-9); }

function serve(s: State) {
  const l = CROWD[Math.floor(jstMin(s.minute) / 60)] / 60;
  if (rand(s.minute, 1) >= l) return;
  const sec = Math.floor(rand(s.minute, 2) * 60), temp = weather(jstDay(s.minute)).temp;
  const want = pick([s.minute, 3], temp, () => true);
  let menu = want;
  if (!has(s, want)) {
    for (const [k, q] of Object.entries(MENU[want].uses)) if (total(s.lots[k]) < q - 1e-9) s.outToday[k] = true;
    s.today.missed++; s.today.missedYen += MENU[want].yen;
    say(s, "miss", `${MENU[want].name}が品切れ`, sec);
    menu = pick([s.minute, 4], temp, (m) => has(s, m));
    if (!menu || rand(s.minute, 5) < 0.5) return;
  }
  for (const [k, q] of Object.entries(MENU[menu].uses)) {
    let need = q; s.usedToday[k] = (s.usedToday[k] ?? 0) + q;
    for (const lot of s.lots[k]) { const u = Math.min(need, lot.qty); lot.qty -= u; need -= u; }
  }
  s.today.guests++; s.today.sales += MENU[menu].yen;
  const at = s.minute * MIN + sec * 1000;
  const taken = new Set(s.guests.filter((g) => g.leave > at).map((g) => g.seat));
  const free = Array.from({ length: SEATS }, (_, i) => i).filter((i) => !taken.has(i));
  const seat = free.length ? free[Math.floor(rand(s.minute, 6) * free.length)] : -1;
  const served = at + 75000 + Math.floor(90 + rand(s.minute, 7) * 150) * 1000;
  const leave = seat < 0 ? at + 150000 : served + Math.floor(600 + rand(s.minute, 8) * 2100) * 1000;
  s.guests.push({ id: s.nextId++, at, seat, menu, served: seat < 0 ? at + 100000 : served, leave, look: Math.floor(rand(s.minute, 9) * 1000) });
  say(s, "order", MENU[menu].name + (seat < 0 ? "（持ち帰り）" : ""), sec);
}

// 注文係。1日の平均を、届くまでの日数ぶんに少し余裕を見て頼むだけ
function closing(s: State) {
  const day = jstDay(s.minute), date = dateOf(day);
  // 23:40から日付が変わるまでの分は翌日の実績に入れる(POSの締め時刻と同じ考え方)
  for (const k of STOCK) {
    s.history[k.sku].push({ date, used: Math.round((s.usedToday[k.sku] ?? 0) * 1000) / 1000, stockout: !!s.outToday[k.sku] });
    if (s.history[k.sku].length > 56) s.history[k.sku].shift();
  }
  s.usedToday = {}; s.outToday = {};
  let n = 0;
  for (const k of STOCK) {
    const past = s.history[k.sku].slice(-7), avg = past.reduce((a, h) => a + h.used, 0) / past.length;
    const onHand = s.lots[k.sku].filter((l) => l.exp > day + 1).reduce((a, l) => a + l.qty, 0);
    const onOrder = s.coming.filter((c) => c.sku === k.sku).reduce((a, c) => a + c.qty, 0);
    const packs = Math.max(0, Math.ceil((avg * (k.leadDays + 0.3) * 1.3 - onHand - onOrder) / k.pack));
    if (packs) { n++; s.coming.push({ sku: k.sku, day: day + k.leadDays, qty: packs * k.pack }); }
  }
  say(s, "order", `店員が${n}品を注文`);
}
function morning(s: State) {
  const day = jstDay(s.minute); let n = 0;
  for (const c of s.coming.filter((c) => c.day <= day)) {
    const k = STOCK.find((x) => x.sku === c.sku)!; n++;
    s.lots[c.sku].push({ qty: c.qty, exp: day + k.shelfDays });
  }
  s.coming = s.coming.filter((c) => c.day > day);
  if (n) say(s, "truck", `${n}品が届きました`);
}
function sweep(s: State) {
  const day = jstDay(s.minute);
  for (const k of STOCK) {
    for (const l of s.lots[k.sku]) if (l.exp <= day) s.today.wasteYen += (l.qty / k.pack) * k.packYen;
    s.lots[k.sku] = s.lots[k.sku].filter((l) => l.exp > day && l.qty > 1e-9);
  }
}

export function step(s: State) {
  s.minute++;
  const m = jstMin(s.minute);
  if (m === 0) {
    s.days.push({ date: dateOf(jstDay(s.minute) - 1), ...s.today, wasteYen: Math.round(s.today.wasteYen) });
    if (s.days.length > 28) s.days.shift();
    s.today = { guests: 0, sales: 0, missed: 0, missedYen: 0, wasteYen: 0 };
  }
  if (m === 330) sweep(s);
  if (m === 331) morning(s);
  if (m === 1420) closing(s);
  serve(s);
  const now = s.minute * MIN;
  if (s.minute % 5 === 0) s.guests = s.guests.filter((g) => g.leave + 120000 > now);
}
export function advance(s: State, to: number) { while (s.minute < to) step(s); }
