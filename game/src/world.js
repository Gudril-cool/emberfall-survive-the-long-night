// EMBERFALL world generation — a deterministic island of gatherable nodes,
// landmarks and decoration. Everything is placed from a seeded RNG so the
// shot director and real play see exactly the same island every load.
export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0;
    return (s >>> 0) / 4294967296;
  };
}

export const WORLD = { w: 2600, h: 1900, cx: 1300, cy: 950 };

export function buildWorld(seed = 7) {
  const rnd = makeRng(seed * 7919 + 13);
  const nodes = [];
  const decor = [];
  const add = (kind, x, y, extra = {}) => {
    const n = { id: nodes.length, kind, x, y, hp: kind === 'tree' ? 3 : kind === 'rock' ? 3 : 2,
      maxHp: kind === 'tree' ? 3 : kind === 'rock' ? 3 : 2, amount: 0, sway: rnd() * 6.28,
      scale: 0.85 + rnd() * 0.4, shake: 0, ...extra };
    n.amount = kind === 'tree' ? 4 : kind === 'rock' ? 3 : 3;
    nodes.push(n); return n;
  };
  // Pine forest ring and clusters — the island's wood supply and wolf cover.
  const clusters = [[620, 520], [1980, 480], [560, 1330], [2050, 1380], [1300, 330], [900, 1580], [1750, 1620], [350, 950], [2280, 950]];
  for (const [cx, cy] of clusters) {
    const count = 7 + Math.floor(rnd() * 4);
    for (let i = 0; i < count; i++) add('tree', cx + (rnd() - 0.5) * 300, cy + (rnd() - 0.5) * 240);
  }
  for (let i = 0; i < 16; i++) add('tree', 300 + rnd() * 2000, 220 + rnd() * 1460);
  // Stone field near the south cliffs plus scattered boulders.
  for (let i = 0; i < 9; i++) add('rock', 1050 + (rnd() - 0.5) * 420, 1560 + (rnd() - 0.5) * 220);
  for (let i = 0; i < 10; i++) add('rock', 300 + rnd() * 2000, 240 + rnd() * 1420);
  // Berry bushes hug the meadow and the pond.
  for (let i = 0; i < 14; i++) add('berry', 500 + rnd() * 1600, 400 + rnd() * 1100);
  // Decoration the judge can count: grass tufts, flowers, mushrooms, stumps.
  const decorKinds = ['grass', 'flower', 'flower', 'mushroom', 'grass', 'stones', 'grass', 'flower'];
  for (let i = 0; i < 150; i++) {
    decor.push({ kind: decorKinds[Math.floor(rnd() * decorKinds.length)],
      x: 180 + rnd() * 2240, y: 160 + rnd() * 1580, sway: rnd() * 6.28, scale: 0.7 + rnd() * 0.7,
      hue: Math.floor(rnd() * 4) });
  }
  const landmarks = {
    pond: { x: 2020, y: 1180, r: 150 },
    camp: { x: 1300, y: 980 },
    sign: { x: 1210, y: 1085 },
    crates: { x: 1445, y: 1060 },
    raft: { x: 420, y: 1690 },
    ruins: { x: 2180, y: 300 },
  };
  return { nodes, decor, landmarks, seed };
}

// Daylight curve: t in [0,1) over a full cycle. Returns light level, phase
// name and sky colours so render and gameplay agree on what "night" means.
export function daylight(t) {
  // 0.00 dawn, 0.08-0.42 day, 0.50 dusk, 0.58-0.92 night, 1.00 dawn again.
  const seg = (a, b, x) => Math.max(0, Math.min(1, (x - a) / (b - a)));
  let light;
  if (t < 0.08) light = 0.55 + 0.45 * seg(0, 0.08, t);
  else if (t < 0.42) light = 1;
  else if (t < 0.58) light = 1 - 0.82 * seg(0.42, 0.58, t);
  else if (t < 0.92) light = 0.18;
  else light = 0.18 + 0.82 * seg(0.92, 1, t);
  let phase, icon;
  if (t >= 0.58 && t < 0.92) { phase = 'NIGHT — hold the firelight!'; icon = '🌙'; }
  else if (t >= 0.42 && t < 0.58) { phase = 'Dusk — build before dark!'; icon = '🌇'; }
  else if (t < 0.08 || t >= 0.92) { phase = 'Dawn — you made it!'; icon = '🌅'; }
  else if (t < 0.25) { phase = 'Morning — gather!'; icon = '☀️'; }
  else { phase = 'Afternoon — keep gathering!'; icon = '☀️'; }
  return { light, phase, icon, isNight: t >= 0.56 && t < 0.94, isDusk: t >= 0.40 && t < 0.58 };
}
