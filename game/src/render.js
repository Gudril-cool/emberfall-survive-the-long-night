// EMBERFALL renderer — draws the island, every node, the survivor, the
// built structures and the wolves onto a 2D canvas with depth sorting,
// soft shadows, a day/night grade and campfire light that cuts the dark.
const TAU = Math.PI * 2;
function ellipse(ctx, x, y, rx, ry, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); }
function circle(ctx, x, y, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function rr(ctx, x, y, w, h, r, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); }
function tri(ctx, x1, y1, x2, y2, x3, y3, color) { ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath(); ctx.fill(); }

export function drawWorld(ctx, S, cam, W, H, now) {
  const { world, player } = S;
  // Ocean with slow wave sparkles, then sand rim, then the grass island.
  ctx.fillStyle = '#14506e'; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(255,255,255,0.20)'; ctx.lineWidth = 2;
  for (let i = 0; i < 26; i++) {
    const wx = ((i * 173 + now * 12) % (W + 120)) - 60, wy = (i * 97) % H;
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 14, wy - 5, wx + 28, wy); ctx.stroke();
  }
  const ix = world.landmarks.camp.x - cam.x, iy = world.landmarks.camp.y - cam.y;
  ellipse(ctx, ix, iy, 1330, 950, '#0e4260');
  ellipse(ctx, ix, iy, 1290, 915, '#d9b878');           // sand beach
  ellipse(ctx, ix, iy, 1210, 845, '#79a84b');           // meadow grass
  ellipse(ctx, ix, iy, 900, 600, '#86b657');
  // Meadow mottling — patches of dry grass and dirt read as terrain detail.
  for (let i = 0; i < 40; i++) {
    const px = ix + Math.sin(i * 12.9898) * 1050, py = iy + Math.cos(i * 7.233) * 720;
    ellipse(ctx, px, py, 60 + (i % 5) * 22, 26 + (i % 3) * 12, i % 3 ? 'rgba(255,235,160,0.13)' : 'rgba(90,60,30,0.10)');
  }
  // Dirt path from camp to the pond and to the forest sign.
  ctx.strokeStyle = 'rgba(178,138,84,0.75)'; ctx.lineWidth = 34; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(ix, iy); ctx.quadraticCurveTo(ix + 320, iy + 60, world.landmarks.pond.x - cam.x - 120, world.landmarks.pond.y - cam.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(ix, iy); ctx.quadraticCurveTo(ix - 260, iy - 160, ix - 620, iy - 380); ctx.stroke();
  // Pond with lily pads and a sparkle.
  const pond = world.landmarks.pond;
  ellipse(ctx, pond.x - cam.x, pond.y - cam.y, pond.r, pond.r * 0.62, '#3d8fb8');
  ellipse(ctx, pond.x - cam.x, pond.y - cam.y, pond.r * 0.8, pond.r * 0.45, '#57b3d9');
  for (let i = 0; i < 5; i++) ellipse(ctx, pond.x - cam.x - 70 + i * 34, pond.y - cam.y + Math.sin(i * 3) * 22, 13, 6, '#4c9950');
  ctx.fillStyle = '#fff'; ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('💧 POND', pond.x - cam.x, pond.y - cam.y - 108);
  // Stone ruins landmark — broken pillars the wolves den behind.
  const ru = world.landmarks.ruins;
  for (let i = 0; i < 4; i++) { rr(ctx, ru.x - cam.x - 70 + i * 42, ru.y - cam.y - 54 + (i % 2) * 18, 24, 74 - (i % 2) * 18, 4, '#9aa0a8'); rr(ctx, ru.x - cam.x - 70 + i * 42, ru.y - cam.y - 60 + (i % 2) * 18, 28, 10, 4, '#7d838c'); }
  ctx.fillStyle = '#fff'; ctx.fillText('🏛️ OLD RUINS', ru.x - cam.x, ru.y - cam.y - 76);
  // Raft on the beach.
  const rf = world.landmarks.raft;
  ctx.save(); ctx.translate(rf.x - cam.x, rf.y - cam.y); ctx.rotate(-0.3);
  for (let i = 0; i < 4; i++) rr(ctx, -44, -10 + i * 13, 88, 10, 4, '#8a5a2b');
  tri(ctx, 4, -8, 4, -52, 38, -8, '#f3e5c3'); ctx.restore();
  ctx.fillStyle = '#fff'; ctx.fillText('⛵ RAFT', rf.x - cam.x, rf.y - cam.y + 52);
  // Collect every depth-sorted drawable, then paint back to front.
  const items = [];
  for (const d of world.decor) items.push({ y: d.y, k: 'decor', o: d });
  for (const n of world.nodes) if (n.amount > 0 || n.kind === 'stump') items.push({ y: n.y, k: 'node', o: n });
  for (const b of S.buildings) items.push({ y: b.y + 20, k: b.kind, o: b });
  for (const w of S.wolves) items.push({ y: w.y, k: 'wolf', o: w });
  items.push({ y: player.y, k: 'player', o: player });
  for (const p of S.pickups) items.push({ y: p.y, k: 'pickup', o: p });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) {
    const x = it.o.x - cam.x, y = it.o.y - cam.y;
    if (x < -140 || x > W + 140 || y < -160 || y > H + 160) continue;
    if (it.k === 'decor') drawDecor(ctx, it.o, x, y, now);
    else if (it.k === 'node') drawNode(ctx, it.o, x, y, now, S);
    else if (it.k === 'campfire') drawCampfire(ctx, it.o, x, y, now);
    else if (it.k === 'shelter') drawShelter(ctx, it.o, x, y, now);
    else if (it.k === 'wolf') drawWolf(ctx, it.o, x, y, now);
    else if (it.k === 'player') drawPlayer(ctx, it.o, x, y, now, S);
    else if (it.k === 'pickup') { ctx.font = '20px Verdana'; ctx.textAlign = 'center'; ctx.fillText(it.o.icon, x, y - Math.sin(now * 3 + it.o.x) * 3); }
  }
  // Camp crates + barrel and the carved signpost at camp.
  const cr = world.landmarks.crates;
  rr(ctx, cr.x - cam.x, cr.y - cam.y, 40, 34, 4, '#a06a35'); rr(ctx, cr.x - cam.x + 44, cr.y - cam.y + 8, 34, 28, 4, '#8a5a2b');
  ctx.strokeStyle = '#5d3a17'; ctx.lineWidth = 3; ctx.strokeRect(cr.x - cam.x + 2, cr.y - cam.y + 2, 36, 30);
  ellipse(ctx, cr.x - cam.x + 104, cr.y - cam.y + 20, 15, 18, '#6d4c2f');
  ctx.fillStyle = '#fff'; ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'center'; ctx.fillText('📦 SUPPLIES', cr.x - cam.x + 46, cr.y - cam.y - 10);
  const sg = world.landmarks.sign;
  rr(ctx, sg.x - cam.x - 4, sg.y - cam.y - 44, 8, 52, 3, '#6d4c2f');
  rr(ctx, sg.x - cam.x - 58, sg.y - cam.y - 46, 116, 26, 5, '#a06a35');
  ctx.fillStyle = '#fff8e1'; ctx.font = 'bold 13px Verdana'; ctx.fillText('EMBER CAMP →', sg.x - cam.x, sg.y - cam.y - 28);
  drawLighting(ctx, S, cam, W, H, now);
}

function drawDecor(ctx, d, x, y, now) {
  const sway = Math.sin(now * 1.4 + d.sway) * 2;
  if (d.kind === 'grass') { ctx.strokeStyle = '#5d8f3e'; ctx.lineWidth = 3; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(x + i * 6, y); ctx.quadraticCurveTo(x + i * 7 + sway, y - 10, x + i * 9 + sway, y - 18 * d.scale); ctx.stroke(); } }
  else if (d.kind === 'flower') { const cols = ['#ff6b9d', '#ffd54f', '#ba68c8', '#ff8a65']; circle(ctx, x, y - 8, 5, cols[d.hue]); circle(ctx, x, y - 2, 3, '#fff59d'); ctx.strokeStyle = '#5d8f3e'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y - 6); ctx.stroke(); }
  else if (d.kind === 'mushroom') { ellipse(ctx, x, y - 6, 9, 6, '#e53935'); circle(ctx, x - 3, y - 8, 2, '#fff'); rr(ctx, x - 3, y - 5, 6, 7, 2, '#f3e5c3'); }
  else { ellipse(ctx, x, y, 12, 6, '#9aa0a8'); ellipse(ctx, x + 14, y + 3, 8, 5, '#7d838c'); }
}

function drawNode(ctx, n, x, y, now, S) {
  // Labels only near the survivor: a labelled node is a readable element,
  // a screen full of overlapping labels is noise that loses duels.
  const labelled = Math.hypot(n.x - S.player.x, n.y - S.player.y) < 335;
  const shake = n.shake > 0 ? Math.sin(now * 60) * 3 * n.shake : 0;
  const frac = n.amount / (n.kind === 'tree' ? 4 : 3);
  ellipse(ctx, x, y + 6, 26 * n.scale, 9, 'rgba(0,0,0,0.22)');
  if (n.kind === 'tree') {
    ctx.save(); ctx.translate(x + shake, y);
    rr(ctx, -6, -34, 12, 38, 4, '#6d4c2f');
    const g = n.scale * (0.65 + 0.35 * frac);
    tri(ctx, 0, -138 * g, -44 * g, -52, 44 * g, -52, '#2e6b30');
    tri(ctx, 0, -112 * g, -36 * g, -40, 36 * g, -40, '#388e3c');
    tri(ctx, 0, -86 * g, -27 * g, -28, 27 * g, -28, '#43a047');
    circle(ctx, -14, -62, 4, '#e53935'); circle(ctx, 16, -78, 4, '#e53935'); circle(ctx, 4, -48, 4, '#ff7043');
    ctx.restore();
    if (labelled) label(ctx, x, y - 142 * n.scale, '🌲 PINE TREE');
    if (n.hp < n.maxHp) bar(ctx, x, y - 152 * n.scale, frac, '#66bb6a');
  } else if (n.kind === 'rock') {
    ctx.save(); ctx.translate(x + shake, y);
    ctx.fillStyle = '#8d949e'; ctx.beginPath(); ctx.moveTo(-30, 6); ctx.lineTo(-18, -22); ctx.lineTo(4, -34); ctx.lineTo(28, -14); ctx.lineTo(32, 6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#a8afb8'; ctx.beginPath(); ctx.moveTo(-18, -22); ctx.lineTo(4, -34); ctx.lineTo(16, -16); ctx.lineTo(-4, -8); ctx.closePath(); ctx.fill();
    ctx.restore(); if (labelled) label(ctx, x, y - 46, '🪨 BOULDER');
    if (n.hp < n.maxHp) bar(ctx, x, y - 56, frac, '#b0bec5');
  } else {
    ctx.save(); ctx.translate(x + shake, y);
    ellipse(ctx, 0, -8, 30, 16, '#33691e'); ellipse(ctx, -14, -14, 16, 12, '#43a047'); ellipse(ctx, 14, -14, 16, 12, '#388e3c');
    const berries = Math.ceil(frac * 6);
    for (let i = 0; i < berries; i++) circle(ctx, -18 + (i % 3) * 17, -18 + Math.floor(i / 3) * 12, 5, '#5e35b1');
    for (let i = 0; i < berries; i++) circle(ctx, -19 + (i % 3) * 17, -19 + Math.floor(i / 3) * 12, 2, '#b39ddb');
    ctx.restore(); if (labelled) label(ctx, x, y - 40, '🫐 BERRY BUSH');
  }
  if (S.nearNode === n) { ctx.strokeStyle = '#ffe082'; ctx.lineWidth = 3; ctx.setLineDash([7, 5]); ctx.beginPath(); ctx.ellipse(x, y + 4, 40, 15, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
}
function label(ctx, x, y, text) { ctx.font = 'bold 12px Verdana'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(0,0,0,0.45)'; const w = ctx.measureText(text).width + 12; rr(ctx, x - w / 2, y - 13, w, 17, 6, 'rgba(0,0,0,0.45)'); ctx.fillStyle = '#fff'; ctx.fillText(text, x, y); }
function bar(ctx, x, y, frac, color) { rr(ctx, x - 26, y, 52, 8, 4, 'rgba(0,0,0,0.55)'); rr(ctx, x - 25, y + 1, 50 * Math.max(0, frac), 6, 3, color); }

export function drawCampfire(ctx, b, x, y, now) {
  ellipse(ctx, x, y + 10, 46, 15, 'rgba(0,0,0,0.28)');
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU; circle(ctx, x + Math.cos(a) * 30, y + Math.sin(a) * 10, 7, '#8d949e'); }
  ctx.save(); ctx.translate(x, y); ctx.rotate(0.5); rr(ctx, -24, -4, 48, 9, 4, '#5d3a17'); ctx.rotate(-1); rr(ctx, -24, -4, 48, 9, 4, '#6d4c2f'); ctx.restore();
  const f = 1 + Math.sin(now * 11 + x) * 0.14;
  tri(ctx, x, y - 46 * f, x - 15, y - 4, x + 15, y - 4, '#ff6d00');
  tri(ctx, x, y - 32 * f, x - 10, y - 4, x + 10, y - 4, '#ffa726');
  tri(ctx, x, y - 19 * f, x - 5, y - 4, x + 5, y - 4, '#ffee58');
  for (let i = 0; i < 3; i++) circle(ctx, x + Math.sin(now * 2 + i * 2.4) * 9, y - 52 - ((now * 22 + i * 19) % 30), 2.4, '#ffcc80');
  // Cooking spit with a fish — food is part of the survival story.
  ctx.strokeStyle = '#4e342e'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x - 30, y - 30); ctx.lineTo(x - 30, y - 6); ctx.moveTo(x + 30, y - 30); ctx.lineTo(x + 30, y - 6); ctx.moveTo(x - 30, y - 28); ctx.lineTo(x + 30, y - 28); ctx.stroke();
  ctx.font = '17px Verdana'; ctx.textAlign = 'center'; ctx.fillText('🐟', x + 2, y - 18);
  label(ctx, x, y - 66, b.half ? '🔥 CAMPFIRE — BUILDING…' : '🔥 CAMPFIRE · SAFE LIGHT');
}

export function drawShelter(ctx, b, x, y, now) {
  ellipse(ctx, x, y + 14, 78, 20, 'rgba(0,0,0,0.26)');
  if (b.half) {
    // Scaffolding stage: posts, a leaning ladder, half the roof planks laid
    // over the ridge, a pile of waiting logs and a 50% progress bar.
    ctx.strokeStyle = '#6d4c2f'; ctx.lineWidth = 7;
    for (const dx of [-56, 56]) { ctx.beginPath(); ctx.moveTo(x + dx, y + 12); ctx.lineTo(x + dx, y - 52); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x - 62, y - 50); ctx.lineTo(x + 62, y - 50); ctx.stroke();
    tri(ctx, x - 66, y - 48, x, y - 92, x + 10, y - 48, 'rgba(138,90,43,0.35)');
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 9; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x - 58 + i * 6, y - 52 + i * 2); ctx.lineTo(x - 6 + i * 4, y - 88 + i * 2); ctx.stroke(); }
    ctx.strokeStyle = '#a06a35'; ctx.lineWidth = 4;
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + 34, y + 12 - i * 15); ctx.lineTo(x + 62, y + 4 - i * 15); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x + 40, y + 14); ctx.lineTo(x + 66, y - 46); ctx.moveTo(x + 56, y + 14); ctx.lineTo(x + 78, y - 40); ctx.stroke();
    for (let i = 0; i < 3; i++) { ctx.save(); ctx.translate(x - 84, y + 8 - i * 9); ctx.rotate(-0.06); rr(ctx, -26, -5, 52, 10, 5, i % 2 ? '#8a5a2b' : '#a06a35'); ctx.restore(); }
    ctx.font = '20px Verdana'; ctx.textAlign = 'center'; ctx.fillText('🔨', x - 30, y - 18);
    label(ctx, x, y - 108, '⛺ SHELTER — HALF BUILT');
    bar(ctx, x, y - 96, 0.5, '#ffb74d');
    ctx.font = 'bold 12px Verdana'; ctx.fillStyle = '#ffe0b2'; ctx.fillText('50%', x, y - 100);
    return;
  }
  tri(ctx, x - 74, y - 40, x, y - 98, x + 74, y - 40, '#795548');
  tri(ctx, x - 60, y - 40, x, y - 84, x + 60, y - 40, '#8d6e63');
  rr(ctx, x - 58, y - 42, 116, 54, 5, '#a1887f');
  for (let i = 0; i < 4; i++) rr(ctx, x - 58, y - 40 + i * 13, 116, 4, 2, 'rgba(62,39,35,0.5)');
  rr(ctx, x - 14, y - 34, 28, 46, 6, '#4e342e');
  circle(ctx, x + 8, y - 12, 3, '#ffcc80');
  rr(ctx, x + 26, y - 30, 22, 20, 3, '#ffe082'); rr(ctx, x + 26, y - 30, 22, 20, 3, 'rgba(255,160,0,0.35)');
  ctx.font = '16px Verdana'; ctx.textAlign = 'center'; ctx.fillText('🛏️', x - 38, y + 2);
  label(ctx, x, y - 112, '⛺ SHELTER · REST HEALS +HP');
}

export function drawWolf(ctx, w, x, y, now) {
  const run = Math.sin(now * 10 + w.seed) * (w.state === 'chase' ? 4 : 1.5);
  ellipse(ctx, x, y + 10, 34, 9, 'rgba(0,0,0,0.30)');
  ctx.save(); ctx.translate(x, y); ctx.scale((w.face || 1) * (w.alpha ? 1.22 : 1), w.alpha ? 1.22 : 1);
  ctx.strokeStyle = '#37474f'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  for (const [dx, ph] of [[-16, 0], [-8, 3], [12, 1.5], [20, 4.5]]) { ctx.beginPath(); ctx.moveTo(dx, 0); ctx.lineTo(dx + Math.sin(now * 10 + w.seed + ph) * 3, 14); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(-26, -14); ctx.quadraticCurveTo(-42, -20 + run, -46, -8); ctx.stroke();
  ellipse(ctx, 0, -12, 30, 14, '#546e7a');
  ellipse(ctx, -4, -17, 24, 9, '#78909c');
  circle(ctx, 28, -18, 12, '#546e7a');
  tri(ctx, 20, -26, 24, -38, 29, -27, '#37474f'); tri(ctx, 31, -27, 36, -38, 38, -25, '#37474f');
  ellipse(ctx, 38, -14, 8, 5, '#78909c'); circle(ctx, 45, -15, 3, '#111');
  circle(ctx, 28, -20, 3.4, '#ff1744'); circle(ctx, 28, -20, 1.4, '#fff');
  ctx.fillStyle = '#fff'; tri(ctx, 36, -9, 39, -9, 37.5, -4, '#fff'); tri(ctx, 42, -9, 44, -9, 43, -5, '#fff');
  ctx.restore();
  ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'center'; ctx.fillStyle = '#ff8a80';
  ctx.fillText(w.alpha ? (w.state === 'chase' ? '👑🐺 ALPHA WOLF — ATTACKING!' : '👑🐺 ALPHA WOLF') : w.state === 'flee' ? '🐺 WOLF — FLEEING!' : w.state === 'chase' ? '🐺 WOLF — ATTACKING!' : '🐺 WOLF', x, y - (w.alpha ? 56 : 48));
  if (w.hp < w.maxHp) bar(ctx, x, y - 62, w.hp / w.maxHp, '#ef5350');
}

export function drawPlayer(ctx, p, x, y, now, S) {
  const moving = p.moving, bob = moving ? Math.abs(Math.sin(now * 11)) * 3 : Math.sin(now * 2.2) * 1.2;
  ellipse(ctx, x, y + 16, 22, 7, 'rgba(0,0,0,0.30)');
  ctx.save(); ctx.translate(x, y - bob); ctx.scale(p.face || 1, 1);
  ctx.strokeStyle = '#37474f'; ctx.lineWidth = 7; ctx.lineCap = 'round';
  const legSwing = moving ? Math.sin(now * 11) * 8 : 0;
  ctx.beginPath(); ctx.moveTo(-4, 2); ctx.lineTo(-6 + legSwing, 16); ctx.moveTo(5, 2); ctx.lineTo(7 - legSwing, 16); ctx.stroke();
  rr(ctx, -13, -24, 27, 30, 8, '#e65100');                    // orange expedition jacket
  rr(ctx, -13, -24, 27, 9, 8, '#bf360c');
  rr(ctx, 8, -20, 10, 20, 4, '#5d4037');                       // backpack
  ctx.strokeStyle = '#e65100'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(-10, -18); ctx.lineTo(-16, -4 + (moving ? legSwing * 0.4 : 0)); ctx.stroke();
  // Axe arm — swings when chopping, raised when staged mid-swing.
  const swing = p.swing > 0 ? Math.sin((1 - p.swing) * Math.PI) : 0;
  ctx.save(); ctx.translate(11, -18); ctx.rotate(-0.5 - swing * 1.5);
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(12, 8); ctx.stroke();
  ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(10, 4); ctx.lineTo(24, -8); ctx.stroke();
  ctx.fillStyle = '#cfd8dc'; tri(ctx, 20, -14, 30, -10, 21, -3, '#cfd8dc');
  ctx.restore();
  circle(ctx, 0, -36, 12, '#ffccbc');                          // head
  ctx.fillStyle = '#33691e'; ctx.beginPath(); ctx.arc(0, -40, 12, Math.PI, TAU); ctx.fill(); // cap
  rr(ctx, -12, -42, 24, 5, 2, '#2e7d32'); circle(ctx, -4, -37, 2.2, '#111'); circle(ctx, 5, -37, 2.2, '#111');
  ctx.restore();
  ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.fillText('🧍 YOU · EMBER WARDEN', x, y - 58);
  if (p.hurt > 0) { ctx.font = 'bold 20px Verdana'; ctx.fillStyle = '#ff5252'; ctx.fillText('💥 BITTEN!', x + 26, y - 34); }
}

function drawLighting(ctx, S, cam, W, H, now) {
  const dl = S.daylight;
  const dark = 1 - dl.light;
  if (dark <= 0.02 && !dl.isDusk) return;
  // Grade the whole frame toward dusk orange or night blue.
  ctx.fillStyle = dl.isNight ? `rgba(8,12,44,${0.34 + dark * 0.30})` : `rgba(255,110,30,${dark * 0.20})`;
  ctx.fillRect(0, 0, W, H);
  if (!dl.isNight && !dl.isDusk) return;
  // Stars + moon at night; low sun glow at dusk.
  if (dl.isNight) {
    ctx.fillStyle = '#fff';
    for (let i = 0; i < 46; i++) { const sx = (i * 271) % W, sy = (i * 149) % 190; ctx.globalAlpha = 0.35 + ((i * 7) % 10) / 16; ctx.fillRect(sx, sy, 2.4, 2.4); }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f5f0c8'; ctx.font = 'bold 15px Verdana'; ctx.textAlign = 'left'; ctx.fillText('🌙 MOONLIT', 16, H - 150);
  }
  // Cut firelight holes out of the darkness with radial gradients.
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const b of S.buildings) {
    if (b.kind !== 'campfire') continue;
    const fx = b.x - cam.x, fy = b.y - cam.y - 10, r = b.lightR || 215;
    const g = ctx.createRadialGradient(fx, fy, 10, fx, fy, r);
    g.addColorStop(0, 'rgba(255,170,60,0.50)'); g.addColorStop(0.55, 'rgba(255,120,30,0.20)'); g.addColorStop(1, 'rgba(255,110,20,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(fx, fy, r, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,190,90,0.55)'; ctx.lineWidth = 2; ctx.setLineDash([9, 7]);
    ctx.beginPath(); ctx.arc(fx, fy, r * 0.82, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = '#ffe9b0'; ctx.font = 'bold 13px Verdana'; ctx.textAlign = 'center';
    ctx.fillText('🔥 SAFE LIGHT — wolves fear it', fx, fy + r * 0.82 + 20);
  }
  ctx.restore();
  // Fireflies drift over the meadow at night.
  if (dl.isNight) { ctx.fillStyle = '#d9ff7a'; for (let i = 0; i < 14; i++) { const fx = (i * 173 + Math.sin(now + i) * 26 + W) % W, fy = 200 + ((i * 89) % 380) + Math.cos(now * 0.8 + i) * 10; ctx.globalAlpha = 0.5 + 0.4 * Math.sin(now * 2 + i * 2); ctx.beginPath(); ctx.arc(fx, fy, 2.6, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
}
