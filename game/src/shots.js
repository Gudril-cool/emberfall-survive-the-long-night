// EMBERFALL shot director — stages four distinct, honest game states for
// the screenshots. Each stage only sets the same state real play uses
// (time of day, inventory, buildings, wolves, player pose) and lets the
// normal renderer draw it; nothing is composited or edited afterwards.
export function stageShot(S, name) {
  const camp = S.world.landmarks.camp;
  const near = (kind, x, y, r) => S.world.nodes.filter(n => n.kind === kind && Math.hypot(n.x - x, n.y - y) < r);
  S.shotMode = name;
  if (name === 'cover') {
    S.time = 0.50; S.day = 1;                                   // dusk
    S.player.x = camp.x - 70; S.player.y = camp.y + 46; S.player.face = 1;
    S.inv = { wood: 7, stone: 4, berry: 3 }; S.health = 82; S.hunger = 64; S.warmth = 78; S.score = 120;
    S.buildings.push({ kind: 'campfire', x: camp.x + 55, y: camp.y + 30, lightR: 225 });
    S.buildings.push({ kind: 'shelter', x: camp.x - 190, y: camp.y - 66 });
    S.fires = 1; S.shelterBuilt = true;
    S.wolves.push(S.makeWolf(camp.x + 330, camp.y - 30, 'stalk'));
    S.banner = '🌇 DUSK — the fire is lit, a wolf circles the treeline!';
    S.questState = { wood: true, fire: true, shelter: true, night: false };
    S.cam.x = camp.x - 640; S.cam.y = camp.y - 330;
  } else if (name === 'gather') {
    S.time = 0.18; S.day = 1;                                   // bright morning
    // Pick the most isolated pine near camp so the survivor and the swing
    // read clearly instead of drowning inside a dense cluster.
    const trees = S.world.nodes.filter(n => n.kind === 'tree');
    const isolated = trees.map(t => ({ t, n: S.world.nodes.filter(o => o !== t && Math.hypot(o.x - t.x, o.y - t.y) < 170).length }))
      .filter(c => c.t.y > camp.y - 260 && Math.hypot(c.t.x - camp.x, c.t.y - camp.y) < 900).sort((a, b) => a.n - b.n || Math.hypot(a.t.x - camp.x, a.t.y - camp.y) - Math.hypot(b.t.x - camp.x, b.t.y - camp.y))[0];
    const tree = (isolated && isolated.t) || near('tree', camp.x - 620, camp.y - 380, 320)[0] || trees[0];
    S.player.x = tree.x - 40; S.player.y = tree.y + 24; S.player.face = 1; S.player.swing = 0.55;
    tree.hp = 1; tree.shake = 1;
    S.inv = { wood: 4, stone: 1, berry: 2 }; S.health = 96; S.hunger = 81; S.warmth = 88; S.score = 40;
    S.popups.push({ x: tree.x + 6, y: tree.y - 148, text: '+1 🪵 WOOD!', life: 2, color: '#ffe082' });
    S.popups.push({ x: tree.x - 30, y: tree.y - 84, text: '🪓 CHOP! CHOP!', life: 2, color: '#fff' });
    S.pickups.push({ x: tree.x + 34, y: tree.y + 30, icon: '🪵' }, { x: tree.x + 62, y: tree.y + 44, icon: '🪵' }, { x: tree.x - 58, y: tree.y + 40, icon: '🪵' });
    S.banner = '☀️ MORNING — chop pines, mine boulders, pick berries!';
    S.cam.x = tree.x - 600; S.cam.y = tree.y - 330;
  } else if (name === 'build') {
    S.time = 0.34; S.day = 1;                                   // afternoon build
    S.player.x = camp.x + 30; S.player.y = camp.y + 88; S.player.face = -1;
    S.inv = { wood: 9, stone: 5, berry: 4 }; S.health = 91; S.hunger = 73; S.warmth = 84; S.score = 85;
    S.buildings.push({ kind: 'campfire', x: camp.x - 120, y: camp.y + 44, lightR: 190 });
    S.buildings.push({ kind: 'shelter', x: camp.x + 165, y: camp.y + 6, half: true });
    S.fires = 1;
    S.popups.push({ x: camp.x - 60, y: camp.y - 158, text: '🔨 BUILDING SHELTER… 8🪵 2🪨', life: 2, color: '#ffe082' });
    S.pickups.push({ x: camp.x + 96, y: camp.y + 96, icon: '🪵' }, { x: camp.x + 128, y: camp.y + 108, icon: '🪨' }, { x: camp.x + 64, y: camp.y + 112, icon: '🪨' });
    S.banner = '🔨 AFTERNOON — spend wood + stone to build before dark!';
    S.questState = { wood: true, fire: true, shelter: false, night: false };
    S.buildPanelOpen = true;
    S.cam.x = camp.x - 640; S.cam.y = camp.y - 320;
  } else if (name === 'night') {
    S.time = 0.72; S.day = 1;                                   // deep night threat
    S.player.x = camp.x - 30; S.player.y = camp.y + 52; S.player.face = 1; S.player.hurt = 1;
    S.inv = { wood: 3, stone: 1, berry: 1 }; S.health = 58; S.hunger = 34; S.warmth = 62; S.score = 210;
    S.buildings.push({ kind: 'campfire', x: camp.x + 90, y: camp.y + 26, lightR: 235 });
    S.buildings.push({ kind: 'shelter', x: camp.x - 200, y: camp.y - 60 });
    S.fires = 1; S.shelterBuilt = true;
    const w1 = S.makeWolf(camp.x + 235, camp.y + 6, 'chase'); w1.hp = 2; w1.alpha = true; w1.maxHp = 5;
    const w2 = S.makeWolf(camp.x + 300, camp.y + 120, 'chase'); w2.flank = 2.2;
    S.wolves.push(w1, w2);
    S.popups.push({ x: camp.x + 60, y: camp.y - 186, text: '⚠️ WOLVES INSIDE THE LIGHT!', life: 2, color: '#ff8a80' });
    S.banner = '🌙 NIGHT 1 — two wolves test the firelight. Fight or stay by the fire!';
    S.questState = { wood: true, fire: true, shelter: true, night: false };
    S.cam.x = camp.x - 640; S.cam.y = camp.y - 330;
  }
  S.syncHud();
}
