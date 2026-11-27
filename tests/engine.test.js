import test from "node:test";
import assert from "node:assert/strict";
import {
  initial,
  reducer,
  shape,
  place,
  autoplace,
  occupied,
  quantity,
  fits,
  saleValue,
  restore,
  persist,
  needle,
  windowSize,
} from "../src/engine.js";
import { FISH, NPC, weatherAt } from "../src/data.js";
import { existsSync, readFileSync } from "node:fs";
const run = (g, ...actions) => actions.reduce(reducer, g);
const fishAt = (g, type) =>
  run(
    g,
    { type: "cast", fish: type, target: 0.5 },
    { type: "fishTime", dt: 1.4 },
    { type: "fishTime", dt: Math.PI / 2 / 3.05 },
    { type: "strike" },
  );
const memory = () => {
  const store = new Map();
  return {
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => store.set(k, v),
  };
};
test("рейс от причала до продажи с намеренной ручной раскладкой", () => {
  const sea = reducer(initial(), { type: "depart" }),
    caught = fishAt(sea, "sardine");
  assert.equal(caught.fish.stage, "landed");
  const packed = reducer(caught, { type: "stash", x: 3, y: 1, rotation: 1 });
  assert.equal(packed.items[0].rotation, 1);
  const dock = run(
    packed,
    { type: "move", delta: -10 },
    { type: "travel", sign: -1 },
  );
  assert.equal(dock.scene, "harbor");
  const sold = reducer(dock, { type: "sell" });
  assert.equal(sold.coins, 30);
  assert.equal(quantity(sold), 0);
  assert.equal(reducer(sold, { type: "sell" }), sold);
});
test("сорвавшаяся рыба и пропущенная поклёвка не попадают в трюм", () => {
  const sea = reducer(initial(), { type: "depart" });
  const bite = run(
    sea,
    { type: "cast", fish: "eel", target: 0.6 },
    { type: "fishTime", dt: 2 },
  );
  for (const miss of [
    reducer(bite, { type: "strike" }),
    reducer(bite, { type: "fishTime", dt: 9 }),
  ]) {
    assert.equal(miss.fish.stage, "miss");
    assert.equal(reducer(miss, { type: "stash", auto: true }), miss);
    assert.equal(reducer(miss, { type: "release" }).fish, null);
  }
});
test("пятая рыба занимает новую пачку, включая повёрнутый асимметричный улов", () => {
  for (const type of Object.keys(FISH))
    for (let r = 0; r < 4; r++) {
      let g = place(initial(), type, 1, 0, r);
      for (let i = 1; i < 5; i++) g = autoplace(g, type);
      assert.deepEqual(
        g.items.map((it) => it.qty),
        [4, 1],
        type + " " + r,
      );
      assert.equal(occupied(g), FISH[type].cells.length * 2);
    }
});
test("занятые клетки, границы и поворот настоящих фигур", () => {
  let g = place(initial(), "ray", 0, 0, 0);
  assert.ok(fits(g, "sardine", 2, 1, 0));
  assert.ok(!fits(g, "sardine", 0, 1, 0));
  assert.ok(!fits(g, "tuna", 6, 4, 0));
  const r = reducer(g, {
    type: "relocate",
    id: g.items[0].id,
    x: 3,
    y: 1,
    rotation: 1,
  });
  assert.equal(r.items[0].rotation, 1);
  assert.equal(shape("ray", 1).length, 4);
  assert.deepEqual(shape("eel", 4), shape("eel", 0));
});
test("перекладывание объединяет пачки только до четырёх и сохраняет остаток", () => {
  let g = initial();
  for (let i = 0; i < 6; i++) g = autoplace(g, "perch");
  g = reducer(g, { type: "sellOne", id: g.items[0].id });
  const [a, b] = g.items;
  const moved = reducer(g, {
    type: "relocate",
    id: b.id,
    x: a.x,
    y: a.y,
    rotation: 0,
  });
  assert.deepEqual(
    moved.items.map((s) => s.qty),
    [4, 1],
  );
  assert.equal(quantity(moved), 5);
});
test("в полном трюме улов остаётся на крючке до решения игрока", () => {
  let g = initial();
  for (let i = 0; i < 80; i++) g = autoplace(g, "sardine");
  assert.equal(occupied(g), 40);
  assert.equal(autoplace(g, "ray"), null);
  g = fishAt(reducer(g, { type: "depart" }), "ray");
  assert.equal(reducer(g, { type: "stash", auto: true }), g);
  assert.equal(g.fish.stage, "landed");
});
test("заказ резервирует ровно две сардины и выдаёт награду один раз", () => {
  let g = reducer(initial(), { type: "accept" });
  for (let i = 0; i < 5; i++) g = autoplace(g, "sardine");
  g = autoplace(g, "tuna");
  assert.equal(saleValue(g), 54);
  g = reducer(g, { type: "sell" });
  assert.equal(quantity(g), 2);
  assert.equal(g.coins, 78);
  assert.equal(reducer(g, { type: "sellOne", id: g.items[0].id }), g);
  g = reducer(g, { type: "fulfill" });
  assert.equal(g.coins, 100);
  assert.equal(quantity(g), 0);
  assert.equal(g.order, "done");
  assert.equal(reducer(g, { type: "fulfill" }), g);
});
test("буи требуют близости, связывают три акватории и ведут домой", () => {
  let g = reducer(initial(), { type: "depart" });
  assert.equal(reducer(g, { type: "travel", sign: 1 }), g);
  for (const next of [1, 2]) {
    g = run(g, { type: "move", delta: 100 }, { type: "travel", sign: 1 });
    assert.equal(g.zone, next);
  }
  const last = reducer(g, { type: "move", delta: 100 });
  assert.equal(reducer(last, { type: "travel", sign: 1 }), last);
  for (const next of [1, 0]) {
    g = run(g, { type: "move", delta: -100 }, { type: "travel", sign: -1 });
    assert.equal(g.zone, next);
  }
  g = run(g, { type: "move", delta: -100 }, { type: "travel", sign: -1 });
  assert.equal(g.scene, "harbor");
  assert.deepEqual(g.discovered, [0, 1, 2]);
});
test("в море наступают ночь, новый день, туман и дождь", () => {
  let g = { ...initial(), scene: "sea", minutes: 1438 };
  g = reducer(g, { type: "tick" });
  assert.equal(g.day, 2);
  assert.equal(g.minutes, 4);
  assert.deepEqual(
    [0, 36, 72, 108].map((t) => weatherAt(t, 0)),
    ["clear", "fog", "clear", "rain"],
  );
});
test("покупки учитывают деньги и применяют улучшение единожды", () => {
  let g = initial();
  assert.equal(reducer(g, { type: "buy", id: "gram" }), g);
  g = { ...g, coins: 100 };
  for (const id of ["gram", "medzi", "plex"]) {
    g = reducer(g, { type: "buy", id });
    assert.equal(reducer(g, { type: "buy", id }), g);
  }
  assert.equal(g.coins, 19);
  assert.equal(g.rows, 6);
  assert.ok(windowSize(g) > windowSize(initial()));
  assert.equal(reducer(g, { type: "depart", zone: 1 }).zone, 1);
  assert.equal(reducer(initial(), { type: "depart", zone: 1 }).zone, 0);
});
test("сохранение сохраняет фазу подсечки и геометрию трюма", () => {
  const db = memory();
  let g = autoplace(initial(), "octopus");
  g = run(
    g,
    { type: "depart" },
    { type: "cast", fish: "ray", target: 0.5 },
    { type: "fishTime", dt: 1.4 },
    { type: "fishTime", dt: 0.4 },
  );
  persist(g, db);
  assert.deepEqual(restore(db), g);
  assert.ok(needle(g.fish.t) > 0);
});
test("нечитаемое и повреждённое сохранение обрабатывается безопасно", () => {
  assert.equal(restore({ getItem: () => "{broken" }), null);
  assert.equal(
    restore({
      getItem: () => {
        throw Error("disabled");
      },
    }),
    null,
  );
  for (const patch of [
    { zone: 20 },
    { minutes: -1 },
    { history: null },
    { order: "?" },
    { items: [{ id: 1, type: "frog", qty: 3 }] },
    { items: [null] },
  ])
    assert.equal(
      restore({ getItem: () => JSON.stringify({ ...initial(), ...patch }) }),
      null,
    );
});
test("все семь домов, жители и рыба связаны с файлами арта", () => {
  const file = (p) => new URL("../" + p, import.meta.url);
  const map = JSON.parse(readFileSync(file("src/harbor-map.json")));
  assert.deepEqual(map.map((p) => p.id).sort(), Object.keys(NPC).sort());
  for (const [prefix, table] of [
    ["fish", FISH],
    ["npc", NPC],
  ])
    for (const id of Object.keys(table))
      assert.ok(existsSync(file("public/art/" + prefix + "-" + id + ".webp")));
  for (const key of [
    "harbor",
    "sea-gulf",
    "sea-polis",
    "sea-cavern",
    "sea-vessel",
  ])
    assert.ok(existsSync(file("public/art/" + key + ".webp")));
});
