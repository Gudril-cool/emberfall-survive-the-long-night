// EMBERFALL — Survive the Long Night. A complete survival game in static
// files: explore one island, gather wood / stone / berries by day, build a
// campfire and a shelter, eat to keep hunger up, and hold the firelight
// against wolf packs at night. Score is nights survived + work done.
// Controls: WASD / arrows move, mouse click chops / mines / fights, E
// interacts, Q eats a berry, 1 builds a campfire, 2 builds a shelter,
// M mutes. No network request is ever made at runtime.
import { buildWorld, daylight, WORLD } from './world.js';
import { drawWorld } from './render.js';
import { stageShot } from './shots.js';
import { Sound } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
let W = 1280, H = 720;
function resize() { W = canvas.width = innerWidth; H = canvas.height = innerHeight; }
addEventListener('resize', resize); resize();

const $ = id => document.getElementById(id);
const sound = new Sound();
const keys = new Set();
let mouse = { x: 0, y: 0, down: false };

const S = {
  world: buildWorld(Number(params.get('seed') || 7)),
  player: { x: WORLD.cx, y: WORLD.cy + 60, face: 1, moving: false, swing: 0, hurt: 0, speed: 235 },
  cam: { x: WORLD.cx - 640, y: WORLD.cy - 300 },
  inv: { wood: 0, stone: 0, berry: 0 },
  health: 100, hunger: 88, warmth: 90,
  time: 0.14, day: 1, score: 0, nights: 0,
  buildings: [], wolves: [], popups: [], pickups: [],
  fires: 0, shelterBuilt: false, started: false, over: false,
  daylight: daylight(0.14), nearNode: null, nearWolf: null,
  questState: { wood: false, fire: false, shelter: false, night: false },
  banner: '', buildPanelOpen: true, shotMode: null, wasNight: false, wolfTimer: 0, chopCd: 0,
  makeWolf(x, y, state = 'stalk') {
    return { x, y, hp: 3, maxHp: 3, state, face: -1, seed: Math.random() * 9, biteCd: 0, speed: 118 + Math.random() * 30 };
  },
  syncHud() {
    $('health-fill').style.width = `${Math.max(0, S.health)}%`; $('health-val').textContent = Math.ceil(S.health);
    $('hunger-fill').style.width = `${Math.max(0, S.hunger)}%`; $('hunger-val').textContent = Math.ceil(S.hunger);
    $('warmth-fill').style.width = `${Math.max(0, S.warmth)}%`; $('warmth-val').textContent = Math.ceil(S.warmth);
    $('inv-wood').textContent = S.inv.wood; $('inv-stone').textContent = S.inv.stone;
    $('inv-berry').textContent = S.inv.berry; $('inv-fire').textContent = S.fires;
    $('clock-day').textContent = `${S.daylight.icon} DAY ${S.day}`;
    $('clock-phase').textContent = S.daylight.phase;
    $('clock-score').textContent = `⭐ Score ${S.score} · 🌙 Nights ${S.nights}`;
    if (S.banner) $('banner').textContent = S.banner;
    const q = S.questState;
    const setQ = (id, done, text) => { const el = $(id); el.className = done ? 'obj done' : 'obj'; el.textContent = `${done ? '☑' : '☐'} ${text}`; };
    setQ('q-wood', q.wood, 'Chop wood ×5'); setQ('q-fire', q.fire, 'Build a campfire (5🪵 3🪨)');
    setQ('q-shelter', q.shelter, 'Build a shelter (8🪵 2🪨)'); setQ('q-night', q.night, 'Survive the night');
    $('btn-fire').classList.toggle('ready', S.inv.wood >= 5 && S.inv.stone >= 3);
    $('btn-shelter').classList.toggle('ready', S.inv.wood >= 8 && S.inv.stone >= 2);
    $('status').textContent = `Day ${S.day}, health ${Math.ceil(S.health)}, hunger ${Math.ceil(S.hunger)}, wood ${S.inv.wood}, stone ${S.inv.stone}, berries ${S.inv.berry}`;
  },
};
window.__ember = S;

function toast(text, ms = 2100) { const el = $('toast'); el.textContent = text; clearTimeout(toast.t); toast.t = setTimeout(() => { el.textContent = ''; }, ms); }
function popup(x, y, text, color = '#ffe082') { S.popups.push({ x, y, text, life: 1.6, color }); }

function nearestNode(maxD = 78) {
  let best = null, bd = maxD;
  for (const n of S.world.nodes) { if (n.amount <= 0) continue; const d = Math.hypot(n.x - S.player.x, n.y - S.player.y); if (d < bd) { bd = d; best = n; } }
  return best;
}
function gather(node) {
  if (!node || S.chopCd > 0) return;
  S.chopCd = 0.34; S.player.swing = 1; node.shake = 1;
  node.hp -= 1; S.player.face = node.x >= S.player.x ? 1 : -1;
  if (node.kind === 'rock') sound.mine(); else sound.chop();
  if (node.hp > 0) { popup(node.x, node.y - 90, node.kind === 'tree' ? '🪓 CHOP!' : node.kind === 'rock' ? '⛏️ CRACK!' : '✋ PICK!', '#fff'); return; }
  node.amount -= 1; node.hp = node.maxHp;
  const gain = node.kind === 'tree' ? ['wood', '🪵 WOOD'] : node.kind === 'rock' ? ['stone', '🪨 STONE'] : ['berry', '🫐 BERRIES'];
  const count = node.kind === 'berry' ? 2 : 1;
  S.inv[gain[0]] += count; S.score += node.kind === 'berry' ? 6 : 10;
  popup(node.x, node.y - 110, `+${count} ${gain[1]}!`);
  S.pickups.push({ x: node.x + 30, y: node.y + 26, icon: gain[1].split(' ')[0], life: 2.4 });
  sound.pop();
  if (S.inv.wood >= 5) S.questState.wood = true;
  if (node.amount <= 0 && node.kind === 'tree') { node.kind = 'stump'; popup(node.x, node.y - 60, '🌲 Felled! +🪵 logs', '#a5d6a7'); }
  S.syncHud();
}
function eatBerry() {
  if (S.inv.berry <= 0) { toast('🫐 No berries — pick a berry bush first!'); return; }
  S.inv.berry -= 1; S.hunger = Math.min(100, S.hunger + 24); S.health = Math.min(100, S.health + 3);
  popup(S.player.x, S.player.y - 76, '+24 🍖 HUNGER', '#ffd54f'); sound.eat(); S.syncHud();
}
function build(kind) {
  const cost = kind === 'campfire' ? { wood: 5, stone: 3 } : { wood: 8, stone: 2 };
  if (S.inv.wood < cost.wood || S.inv.stone < cost.stone) {
    toast(kind === 'campfire' ? '🔥 Campfire needs 5🪵 + 3🪨 — keep gathering!' : '⛺ Shelter needs 8🪵 + 2🪨 — keep gathering!'); return;
  }
  S.inv.wood -= cost.wood; S.inv.stone -= cost.stone;
  const bx = S.player.x + S.player.face * 74, by = S.player.y + 26;
  S.buildings.push({ kind, x: bx, y: by, lightR: 225 });
  S.score += kind === 'campfire' ? 50 : 80; sound.build();
  if (kind === 'campfire') { S.fires += 1; S.questState.fire = true; popup(bx, by - 90, '🔥 CAMPFIRE BUILT! Wolves fear its light'); }
  else { S.shelterBuilt = true; S.questState.shelter = true; popup(bx, by - 120, '⛺ SHELTER BUILT! Rest here to heal'); }
  S.syncHud();
}
$('btn-fire').addEventListener('click', () => build('campfire'));
$('btn-shelter').addEventListener('click', () => build('shelter'));
$('btn-eat').addEventListener('click', eatBerry);
$('ov-btn').addEventListener('click', () => { S.started = true; $('overlay').classList.add('hidden'); sound.ensure(); });

addEventListener('keydown', e => {
  keys.add(e.code);
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (!S.started) { S.started = true; $('overlay').classList.add('hidden'); }
  if (e.code === 'KeyE') gather(S.nearNode);
  if (e.code === 'KeyQ') eatBerry();
  if (e.code === 'Digit1') build('campfire');
  if (e.code === 'Digit2') build('shelter');
  if (e.code === 'Space') attack();
  if (e.code === 'KeyM') toast(sound.toggle() ? '🔇 Sound off' : '🔊 Sound on');
});
addEventListener('keyup', e => keys.delete(e.code));
canvas.addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; });
canvas.addEventListener('mousedown', e => {
  sound.ensure(); if (!S.started) { S.started = true; $('overlay').classList.add('hidden'); }
  const wx = S.cam.x + e.clientX, wy = S.cam.y + e.clientY;
  const wolf = S.wolves.find(w => Math.hypot(w.x - wx, w.y - wy) < 52 && Math.hypot(w.x - S.player.x, w.y - S.player.y) < 120);
  if (wolf) { S.player.face = wolf.x >= S.player.x ? 1 : -1; attack(); return; }
  const node = S.world.nodes.find(n => n.amount > 0 && Math.hypot(n.x - wx, n.y - wy) < 58);
  if (node && Math.hypot(node.x - S.player.x, node.y - S.player.y) < 96) gather(node);
});
function attack() {
  if (S.chopCd > 0) return; S.chopCd = 0.32; S.player.swing = 1;
  let hit = false;
  for (const w of [...S.wolves]) {
    if (Math.hypot(w.x - S.player.x, w.y - S.player.y) < 92) {
      w.hp -= 1; hit = true; popup(w.x, w.y - 70, '🪓 HIT! Wolf HP ' + Math.max(0, w.hp), '#ffccbc'); sound.mine();
      w.x += (w.x >= S.player.x ? 26 : -26);
      if (w.hp <= 0) {
        const wasAlpha = w.alpha;
        S.wolves.splice(S.wolves.indexOf(w), 1); S.score += wasAlpha ? 120 : 60;
        popup(w.x, w.y - 40, wasAlpha ? '👑 ALPHA DOWN! +120 — the pack scatters!' : '🏆 WOLF DRIVEN OFF! +60', '#a5d6a7');
        S.pickups.push({ x: w.x + 14, y: w.y + 16, icon: '🍖', meat: true, life: 14 });
        if (wasAlpha) for (const o of S.wolves) o.state = 'flee';
      }
    }
  }
  if (!hit && S.nearNode) gather(S.nearNode);
}

function spawnNightWolves() {
  // One pack, one alpha: the alpha leads from the front while the others
  // fan out to flank angles, so the pack surrounds instead of queueing.
  const camp = S.world.landmarks.camp;
  const pack = 2 + Math.min(3, S.day);
  for (let i = 0; i < pack; i++) {
    const a = (i / pack) * Math.PI * 2 + S.day;
    const w = S.makeWolf(camp.x + Math.cos(a) * 720, camp.y + Math.sin(a) * 520, 'stalk');
    w.flank = a; // this wolf's approach angle around the survivor
    if (i === 0) { w.alpha = true; w.hp = 5; w.maxHp = 5; w.speed = 104; }
    S.wolves.push(w);
  }
  popup(S.player.x, S.player.y - 120, '🐺 AWOOO! The pack is hunting — one alpha leads them!', '#ff8a80');
  toast(`🐺 A pack of ${pack} wolves leaves the treeline…`); sound.growl();
}
function nearFire(x, y) { return S.buildings.some(b => b.kind === 'campfire' && Math.hypot(b.x - x, b.y - y) < (b.lightR || 225) * 0.82); }
function nearShelter(x, y) { return S.buildings.some(b => b.kind === 'shelter' && !b.half && Math.hypot(b.x - x, b.y - y) < 120); }

function update(dt) {
  if (!S.started || S.over) return;
  const cycle = 150; // seconds per full day
  const prev = S.time; S.time = (S.time + dt / cycle) % 1;
  if (S.time < prev) { S.day += 1; }
  S.daylight = daylight(S.time);
  if (S.daylight.isNight && !S.wasNight) { S.wasNight = true; spawnNightWolves(); S.banner = '🌙 NIGHT — wolves are hunting. Stay in the firelight!'; }
  if (!S.daylight.isNight && S.wasNight && S.time > 0.9 || (!S.daylight.isNight && S.wasNight && S.time < 0.4 && prev > 0.9)) { /* dawn handled below */ }
  if (S.wasNight && !S.daylight.isNight) {
    S.wasNight = false; S.nights += 1; S.score += 100; S.questState.night = true;
    S.wolves = S.wolves.filter(w => false); toast(`🌅 Dawn! Night ${S.nights} survived +100`); sound.dawn();
    S.banner = `🌅 DAY ${S.day} — you survived the night! Gather and rebuild.`;
    S.questState = { wood: false, fire: S.questState.fire, shelter: S.questState.shelter, night: false };
  }
  // Movement — WASD / arrows, island-clamped by a soft ellipse.
  let dx = 0, dy = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
  const len = Math.hypot(dx, dy) || 1;
  S.player.moving = !!(dx || dy);
  if (S.player.moving) {
    S.player.x += (dx / len) * S.player.speed * dt; S.player.y += (dy / len) * S.player.speed * dt;
    if (dx) S.player.face = dx > 0 ? 1 : -1;
    const ex = (S.player.x - WORLD.cx) / 1180, ey = (S.player.y - WORLD.cy) / 820;
    if (ex * ex + ey * ey > 1) { S.player.x -= (dx / len) * S.player.speed * dt; S.player.y -= (dy / len) * S.player.speed * dt; }
  }
  S.chopCd = Math.max(0, S.chopCd - dt); S.player.swing = Math.max(0, S.player.swing - dt * 2.6);
  S.player.hurt = Math.max(0, S.player.hurt - dt);
  for (const n of S.world.nodes) n.shake = Math.max(0, n.shake - dt * 3);
  S.nearNode = nearestNode();
  const prompt = $('prompt');
  if (S.nearNode) { prompt.classList.remove('hidden'); prompt.textContent = S.nearNode.kind === 'tree' ? '🌲 Press E or click — CHOP TREE (+🪵)' : S.nearNode.kind === 'rock' ? '🪨 Press E or click — MINE BOULDER (+🪨)' : '🫐 Press E or click — PICK BERRIES (+🫐)'; }
  else prompt.classList.add('hidden');
  // Survival meters: hunger always drains, faster at night; starving and
  // freezing bite health; fire and shelter give warmth and healing back.
  S.hunger = Math.max(0, S.hunger - dt * (S.daylight.isNight ? 0.48 : 0.34));
  const byFire = nearFire(S.player.x, S.player.y), byShelter = nearShelter(S.player.x, S.player.y);
  S.warmth = Math.max(0, Math.min(100, S.warmth + dt * (byFire ? 9 : S.daylight.isNight ? -1.6 : 2.5)));
  if (S.hunger <= 0) S.health -= dt * 2.0;
  if (S.warmth <= 12 && S.daylight.isNight) S.health -= dt * 1.4;
  if (byShelter && byFire) S.health = Math.min(100, S.health + dt * 3.0);
  else if (byShelter) S.health = Math.min(100, S.health + dt * 1.2);
  // Wolves: stalk in, test the light, bite, and flee fire and dawn.
  for (const w of [...S.wolves]) {
    w.biteCd = Math.max(0, w.biteCd - dt);
    const d = Math.hypot(S.player.x - w.x, S.player.y - w.y);
    const inLight = nearFire(w.x, w.y);
    w.face = S.player.x >= w.x ? 1 : -1;
    if (!S.daylight.isNight && S.time > 0.05) { S.wolves.splice(S.wolves.indexOf(w), 1); continue; }
    if (w.state === 'flee') { // alpha down: run for the treeline and vanish
      w.x += (w.x >= S.player.x ? 1 : -1) * 190 * dt; w.y += (w.y >= S.player.y ? 1 : -1) * 120 * dt;
      if (d > 560) S.wolves.splice(S.wolves.indexOf(w), 1);
    }
    else if (inLight && d > 120) { w.state = 'stalk'; w.x += (w.x >= S.player.x ? 1 : -1) * 34 * dt; }
    else {
      w.state = 'chase';
      // Flank, don't queue: each wolf aims at its own point on a ring
      // around the survivor, the alpha aims straight at the survivor.
      const tx = w.alpha ? S.player.x : S.player.x + Math.cos(w.flank || 0) * 52;
      const ty = w.alpha ? S.player.y : S.player.y + Math.sin(w.flank || 0) * 40;
      const dd = Math.hypot(tx - w.x, ty - w.y) || 1;
      if (d > 34) { w.x += ((tx - w.x) / dd) * w.speed * dt; w.y += ((ty - w.y) / dd) * w.speed * dt; }
      else if (w.biteCd <= 0) { w.biteCd = 1.15; S.health -= 6; S.player.hurt = 1; popup(S.player.x, S.player.y - 84, '-6 ❤️ WOLF BITE!', '#ff8a80'); sound.hurt(); }
    }
  }
  // Dropped meat is food: walk over it to eat it on the spot.
  for (const p of [...S.pickups]) {
    if (p.meat && Math.hypot(p.x - S.player.x, p.y - S.player.y) < 34) {
      S.pickups.splice(S.pickups.indexOf(p), 1); S.hunger = Math.min(100, S.hunger + 18);
      popup(S.player.x, S.player.y - 76, '+18 🍖 HUNGER — wolf meat!', '#ffd54f'); sound.eat();
    }
  }
  for (const p of [...S.popups]) { p.life -= dt; p.y -= dt * 26; if (p.life <= 0) S.popups.splice(S.popups.indexOf(p), 1); }
  for (const p of [...S.pickups]) { if (p.life !== undefined) { p.life -= dt; if (p.life <= 0) S.pickups.splice(S.pickups.indexOf(p), 1); } }
  if (!shotName) { S.cam.x += ((S.player.x - W / 2) - S.cam.x) * Math.min(1, dt * 5); S.cam.y += ((S.player.y - H / 2) - S.cam.y) * Math.min(1, dt * 5); }
  if (S.health <= 0) {
    S.over = true; $('overlay').classList.remove('hidden');
    $('ov-title').textContent = '🌑 THE EMBERS FADE…';
    $('ov-text').textContent = `You survived ${S.nights} night(s) and scored ${S.score}. The island keeps your campfire's ashes. Press the button to try again.`;
    $('ov-btn').textContent = '🔥 Relight — play again';
    $('ov-btn').onclick = () => location.reload();
  }
  S.syncHud();
}

function drawPopups(now) {
  ctx.textAlign = 'center';
  for (const p of S.popups) {
    ctx.font = 'bold 19px Verdana'; ctx.fillStyle = 'rgba(0,0,0,0.55)';
    const x = p.x - S.cam.x, y = p.y - S.cam.y;
    ctx.fillText(p.text, x + 2, y + 2); ctx.fillStyle = p.color || '#ffe082'; ctx.fillText(p.text, x, y);
  }
  // Birds by day, a warning vignette when health is low.
  if (!S.daylight.isNight) { ctx.font = '17px Verdana'; for (let i = 0; i < 4; i++) ctx.fillText('🕊️', (i * 330 + now * 26) % (W + 60) - 30, 120 + Math.sin(now * 2 + i * 2) * 14 + i * 26); }
  if (S.health < 32 && !S.over) { const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.36, W / 2, H / 2, H * 0.78); g.addColorStop(0, 'rgba(180,0,0,0)'); g.addColorStop(1, 'rgba(180,0,0,0.42)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.font = 'bold 19px Verdana'; ctx.textAlign = 'center'; ctx.fillStyle = '#ff8a80'; ctx.fillText('⚠️ HEALTH LOW — eat, rest at your shelter!', W / 2, H - 92); }
}

let last = performance.now(), elapsed = 0, frames = 0;
function loop(t) {
  const dt = Math.min(0.05, (t - last) / 1000); last = t; elapsed += dt;
  if (!shotName) update(dt);
  drawWorld(ctx, S, S.cam, W, H, elapsed);
  drawPopups(elapsed);
  frames++;
  if (shotName && frames > 14) window.__shotReady = true;
  requestAnimationFrame(loop);
}

if (shotName) {
  S.started = true; $('overlay').classList.add('hidden');
  stageShot(S, shotName);
  S.daylight = daylight(S.time);
  S.syncHud();
} else {
  $('overlay').classList.remove('hidden');
  S.banner = '🌅 Gather by day — the wolves come at night!';
  S.syncHud();
}
requestAnimationFrame(loop);
