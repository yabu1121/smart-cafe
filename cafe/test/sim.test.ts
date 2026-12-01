import test from "node:test";
import assert from "node:assert/strict";
import { create, advance, STOCK, SEATS } from "../src/sim.ts";

const T0 = Math.floor(Date.UTC(2026, 9, 31, 15) / 60000);

test("28日回しても店が壊れない", () => {
  const s = create(T0); advance(s, T0 + 28 * 1440);
  for (const k of STOCK) for (const l of s.lots[k.sku]) assert.ok(l.qty >= 0 && Number.isFinite(l.qty));
  const guests = s.days.reduce((a, d) => a + d.guests, 0), late = s.days.slice(14);
  assert.ok(guests / s.days.length > 300);
  assert.ok(late.reduce((a, d) => a + d.missed, 0) / late.reduce((a, d) => a + d.guests, 0) < 0.05);
  assert.ok(JSON.stringify(s).length < 500000);
});
test("分けて進めても一気に進めても同じ", () => {
  const a = create(T0), b = create(T0);
  advance(a, T0 + 4000);
  for (let t = T0 + 37; t < T0 + 4000; t += 37) advance(b, t);
  advance(b, T0 + 4000);
  assert.deepEqual(a, b);
});
test("前の客が立つまで、同じ席に次の客を案内しない", () => {
  const s = create(T0), all = new Map<number, (typeof s.guests)[number]>();
  while (s.minute < T0 + 5 * 1440) { advance(s, s.minute + 1); for (const g of s.guests) if (g.seat >= 0) all.set(g.id, g); }
  for (let seat = 0; seat < SEATS; seat++) {
    const l = [...all.values()].filter((g) => g.seat === seat).sort((a, b) => a.at - b.at);
    assert.ok(l.length > 0);
    for (let i = 1; i < l.length; i++) assert.ok(l[i].at >= l[i - 1].leave);
  }
  assert.ok([...all.values()].every((g) => g.seat < SEATS));
});
