import { FISH, NPC, ZONES } from "./data.js";

export const COLS = 8,
  STACK = 4,
  SAVE = "port-of-seven.v1";
export const initial = () => ({
  version: 1,
  scene: "harbor",
  day: 1,
  minutes: 1060,
  coins: 24,
  rows: 5,
  items: [],
  seq: 1,
  zone: 0,
  position: 18,
  elapsed: 0,
  rod: false,
  chart: false,
  order: "available",
  visited: [],
  discovered: [0],
  caught: 0,
  best: null,
  fish: null,
  history: [],
  trips: 0,
  sold: 0,
});
export function shape(type, rotation = 0) {
  let cells = FISH[type].cells;
  for (let i = 0; i < rotation % 4; i++) {
    const maxY = Math.max(...cells.map((p) => p[1]));
    cells = cells.map(([x, y]) => [maxY - y, x]);
  }
  return cells;
}
export const occupied = (g) =>
  g.items.reduce((n, s) => n + FISH[s.type].cells.length, 0);
export const quantity = (g, type) =>
  g.items
    .filter((s) => !type || s.type === type)
    .reduce((n, s) => n + s.qty, 0);
export function fits(g, type, x, y, rotation, except) {
  if (!Number.isInteger(x) || !Number.isInteger(y)) return false;
  const taken = new Set(
    g.items
      .filter((s) => s.id !== except)
      .flatMap((s) =>
        shape(s.type, s.rotation).map(
          ([dx, dy]) => (s.y + dy) * COLS + s.x + dx,
        ),
      ),
  );
  return shape(type, rotation).every(
    ([dx, dy]) =>
      x + dx >= 0 &&
      y + dy >= 0 &&
      x + dx < COLS &&
      y + dy < g.rows &&
      !taken.has((y + dy) * COLS + x + dx),
  );
}
export function place(g, type, x, y, rotation = 0, id = null) {
  const source = g.items.find((s) => s.id === id);
  const target = g.items.find(
    (s) =>
      s.id !== id &&
      s.type === type &&
      s.qty < STACK &&
      shape(s.type, s.rotation).some(
        ([dx, dy]) => s.x + dx === x && s.y + dy === y,
      ),
  );
  if (target) {
    const count = Math.min(STACK - target.qty, source?.qty || 1);
    return {
      ...g,
      items: g.items
        .map((s) =>
          s.id === target.id
            ? { ...s, qty: s.qty + count }
            : s.id === id
              ? { ...s, qty: s.qty - count }
              : s,
        )
        .filter((s) => s.qty > 0),
    };
  }
  if (!fits(g, type, x, y, rotation, id)) return null;
  if (source)
    return {
      ...g,
      items: g.items.map((s) => (s.id === id ? { ...s, x, y, rotation } : s)),
    };
  return {
    ...g,
    seq: g.seq + 1,
    items: [...g.items, { id: g.seq, type, x, y, rotation, qty: 1 }],
  };
}
export function autoplace(g, type, rotation = 0) {
  const stack = g.items.find((s) => s.type === type && s.qty < STACK);
  if (stack) {
    const [dx, dy] = shape(type, stack.rotation)[0];
    return place(g, type, stack.x + dx, stack.y + dy, rotation);
  }
  for (let r = 0; r < 4; r++)
    for (let y = 0; y < g.rows; y++)
      for (let x = 0; x < COLS; x++) {
        const next = place(g, type, x, y, (rotation + r) % 4);
        if (next) return next;
      }
  return null;
}
export function persist(g, storage = window.localStorage) {
  storage.setItem(SAVE, JSON.stringify(g));
}
export function restore(storage) {
  try {
    const g = JSON.parse((storage || window.localStorage).getItem(SAVE));
    if (
      g?.version !== 1 ||
      !["sea", "harbor"].includes(g.scene) ||
      !Array.isArray(g.items) ||
      ![5, 6].includes(g.rows)
    )
      return null;
    const integer = (value, min, max = Number.MAX_SAFE_INTEGER) =>
      Number.isSafeInteger(value) && value >= min && value <= max;
    if (
      !integer(g.day, 1) ||
      !integer(g.minutes, 0, 1439) ||
      !integer(g.coins, 0) ||
      !integer(g.zone, 0, ZONES.length - 1) ||
      !Number.isFinite(g.position) ||
      g.position < 0 ||
      g.position > 100 ||
      !integer(g.elapsed, 0) ||
      !integer(g.seq, 1)
    )
      return null;
    if (
      !Array.isArray(g.history) ||
      !g.history.every((v) => typeof v === "string") ||
      !Array.isArray(g.visited) ||
      !g.visited.every((id) => Object.hasOwn(NPC, id)) ||
      !Array.isArray(g.discovered) ||
      !g.discovered.every((n) => integer(n, 0, ZONES.length - 1))
    )
      return null;
    if (
      !["available", "active", "done"].includes(g.order) ||
      ![g.caught, g.trips, g.sold].every((v) => integer(v, 0)) ||
      (g.best !== null && !Object.hasOwn(FISH, g.best))
    )
      return null;
    if (
      g.fish &&
      (g.scene !== "sea" ||
        !Object.hasOwn(FISH, g.fish.type) ||
        !["waiting", "bite", "landed", "miss"].includes(g.fish.stage) ||
        !Number.isFinite(g.fish.t) ||
        !Number.isFinite(g.fish.target))
    )
      return null;
    const checked = { ...initial(), ...g, items: [] };
    for (const s of g.items) {
      if (
        !s ||
        !integer(s.id, 1, g.seq - 1) ||
        !Object.hasOwn(FISH, s.type) ||
        !Number.isInteger(s.qty) ||
        s.qty < 1 ||
        s.qty > STACK ||
        ![0, 1, 2, 3].includes(s.rotation) ||
        !fits(checked, s.type, s.x, s.y, s.rotation) ||
        checked.items.some((i) => i.id === s.id)
      )
        return null;
      checked.items.push(s);
    }
    return checked;
  } catch {
    return null;
  }
}
export const saleValue = (g, reserve = g.order === "active") =>
  g.items.reduce((sum, s) => sum + s.qty * FISH[s.type].price, 0) -
  (reserve ? Math.min(2, quantity(g, "sardine")) * FISH.sardine.price : 0);
const log = (g, msg) => [msg, ...g.history].slice(0, 20);
function reserveFish(items, n) {
  return items.flatMap((s) => {
    const keep = s.type === "sardine" ? Math.min(n, s.qty) : 0;
    n -= keep;
    return keep ? [{ ...s, qty: keep }] : [];
  });
}
export function reducer(g, a) {
  switch (a.type) {
    case "new":
      return initial();
    case "visit":
      return g.visited.includes(a.id)
        ? g
        : { ...g, visited: [...g.visited, a.id] };
    case "depart": {
      const zone = a.zone === 1 && g.chart ? 1 : 0;
      return {
        ...g,
        scene: "sea",
        zone,
        position: 18,
        fish: null,
        trips: g.trips + 1,
        discovered: [...new Set([...g.discovered, zone])],
        history: log(g, "Выход в море · " + ZONES[zone].name),
      };
    }
    case "travel": {
      if (
        g.scene !== "sea" ||
        g.fish ||
        !(a.sign === 1 ? g.position >= 85 : g.position <= 15)
      )
        return g;
      const dest = g.zone + a.sign;
      if (dest < 0)
        return {
          ...g,
          scene: "harbor",
          fish: null,
          history: log(g, "Возвращение на причал"),
        };
      if (!ZONES[dest]) return g;
      return {
        ...g,
        zone: dest,
        position: a.sign > 0 ? 13 : 87,
        discovered: [...new Set([...g.discovered, dest])],
        history: log(g, "Буй пройден · " + ZONES[dest].name),
      };
    }
    case "move":
      return g.scene === "sea" && !g.fish
        ? { ...g, position: Math.min(98, Math.max(2, g.position + a.delta)) }
        : g;
    case "tick": {
      if (g.scene !== "sea") return g;
      const mins = g.minutes + 6;
      return {
        ...g,
        elapsed: g.elapsed + 1,
        minutes: mins % 1440,
        day: g.day + (mins >= 1440 ? 1 : 0),
      };
    }
    case "cast":
      return g.scene === "sea" && !g.fish && FISH[a.fish]
        ? {
            ...g,
            fish: { type: a.fish, stage: "waiting", t: 0, target: a.target },
          }
        : g;
    case "fishTime": {
      const f = g.fish;
      if (!f || !["waiting", "bite"].includes(f.stage)) return g;
      const t = f.t + a.dt;
      if (f.stage === "waiting" && t >= 1.4)
        return { ...g, fish: { ...f, stage: "bite", t: 0 } };
      if (f.stage === "bite" && t > 8)
        return { ...g, fish: { ...f, stage: "miss", t: 0 } };
      return { ...g, fish: { ...f, t } };
    }
    case "strike": {
      const f = g.fish;
      if (f?.stage !== "bite") return g;
      return {
        ...g,
        fish: {
          ...f,
          stage:
            Math.abs(needle(f.t) - f.target) <= windowSize(g) / 2
              ? "landed"
              : "miss",
          t: 0,
        },
      };
    }
    case "release":
      return { ...g, fish: null };
    case "stash": {
      if (g.fish?.stage !== "landed") return g;
      const type = g.fish.type,
        next = a.auto
          ? autoplace(g, type, a.rotation)
          : place(g, type, a.x, a.y, a.rotation);
      if (!next) return g;
      const best =
        !g.best || FISH[g.best].price < FISH[type].price ? type : g.best;
      return {
        ...next,
        fish: null,
        caught: g.caught + 1,
        best,
        history: log(g, "Улов в трюме · " + FISH[type].name),
      };
    }
    case "relocate": {
      const s = g.items.find((i) => i.id === a.id);
      if (!s) return g;
      return place(g, s.type, a.x, a.y, a.rotation, s.id) || g;
    }
    case "accept":
      return g.scene === "harbor" && g.order === "available"
        ? {
            ...g,
            order: "active",
            history: log(g, "Принят заказ «К вечернему столу»"),
          }
        : g;
    case "fulfill": {
      if (
        g.scene !== "harbor" ||
        g.order !== "active" ||
        quantity(g, "sardine") < 2
      )
        return g;
      let n = 2;
      const items = g.items.flatMap((s) => {
        const take = s.type === "sardine" ? Math.min(n, s.qty) : 0;
        n -= take;
        return s.qty > take ? [{ ...s, qty: s.qty - take }] : [];
      });
      return {
        ...g,
        items,
        coins: g.coins + 22,
        order: "done",
        history: log(g, "Заказ Меланта сдан · +22 драхмы"),
      };
    }
    case "sell": {
      const gain = saleValue(g);
      if (g.scene !== "harbor" || !gain) return g;
      const items = reserveFish(g.items, g.order === "active" ? 2 : 0);
      return {
        ...g,
        items,
        coins: g.coins + gain,
        sold: g.sold + quantity(g) - items.reduce((n, s) => n + s.qty, 0),
        history: log(g, "Улов продан · +" + gain + " драхм"),
      };
    }
    case "sellOne": {
      const s = g.items.find((i) => i.id === a.id);
      if (
        g.scene !== "harbor" ||
        !s ||
        (s.type === "sardine" &&
          g.order === "active" &&
          quantity(g, "sardine") <= 2)
      )
        return g;
      return {
        ...g,
        coins: g.coins + FISH[s.type].price,
        sold: g.sold + 1,
        items: g.items.flatMap((i) =>
          i.id !== s.id ? [i] : i.qty > 1 ? [{ ...i, qty: i.qty - 1 }] : [],
        ),
      };
    }
    case "buy": {
      const key = { gram: "rows", plex: "chart", medzi: "rod" }[a.id],
        cost = NPC[a.id]?.price;
      if (
        g.scene !== "harbor" ||
        !key ||
        g.coins < cost ||
        (key === "rows" ? g.rows > 5 : g[key])
      )
        return g;
      return {
        ...g,
        [key]: key === "rows" ? 6 : true,
        coins: g.coins - cost,
        history: log(g, NPC[a.id].service + " · −" + cost + " драхм"),
      };
    }
    default:
      return g;
  }
}
export const needle = (t) => (1 - Math.cos(t * 3.05)) * 0.5;
export const windowSize = (g) => (g.rod ? 0.36 : 0.27);
export function drawFish(g) {
  if (!g.caught && g.zone === 0) return "sardine";
  const fish = ZONES[g.zone].fish;
  return fish[Math.floor(Math.random() * fish.length)];
}
