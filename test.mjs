// Plays whole bot matches without graphics: node test.mjs
import { createLessons } from './learn.js';
import { createDemo, partsOf } from './demo.js';
import assert from 'node:assert/strict';
import { DODGE_WAIT, MODS, addDummy, HEROES, LEVELS, aimPath, createGame, addPlayer, step, BOXES, KINDS, HALF_W, CEIL, MAX_PLAYERS } from './sim.js';

let kos = 0, matches = 0; const used = new Set();
for (let run = 0; run < 4; run++) {
  const S = createGame(5);
  let phase = S.phase;
  for (let t = 0; t < 60 * 260; t++) {
    step(S);
    for (const e of S.ev) { if (e.e === 'ko') kos++; if (e.e === 'burst') used.add(e.k); if (e.e === 'boost' || e.e === 'slash') used.add(e.k); }
    S.ev.length = 0;
    if (phase !== S.phase) { if (S.phase === 'over') matches++; phase = S.phase; }
    for (const p of S.players) {
      assert(Number.isFinite(p.x + p.y + p.hp + p.inp.a), 'state stays finite');
      assert(Math.abs(p.x) <= HALF_W && p.y >= -0.01 && p.y <= CEIL, `in bounds ${p.x},${p.y}`);
      if (!p.dead) assert(!BOXES.some(([x, top, w, h]) => Math.abs(p.x - x) < w / 2 && p.y + 0.02 < top && p.y + 1.6 > top - h), 'never inside rock');
      assert(p.atk.length <= 5 && p.sup.length <= 3);
    }
    assert(S.drops.length <= 26 && S.shots.length < 200);
  }
}
assert(matches >= 4, 'every match ends');
assert(kos > 20, `bots fight (${kos} knockouts)`);
assert.equal(used.size, KINDS.length, 'every pip kind gets used');

// One duel on the top island per slug: hero at x = -2 fires right at a foe `gap` metres away
function duel(k, gap = 4, before = () => {}) {
  const S = createGame(0), hero = addPlayer(S, 'Hero'), foe = addPlayer(S, 'Foe'); S.dropIn = 1e9;
  Object.assign(hero, { x: -2, y: 25, safe: 0 }); Object.assign(foe, { x: -2 + gap, y: 25, safe: 0 });
  (KINDS[k].support ? hero.sup : hero.atk).push(k); hero.inp[KINDS[k].support ? 'g' : 'f'] = true;
  before(foe, hero);
  const seen = [], run = secs => { for (let i = 0; i < secs * 60; i++) { step(S); seen.push(...S.ev); S.ev.length = 0; } };
  return { S, hero, foe, seen, run, count: e => seen.filter(v => v.e === e).length };
}
const id = name => KINDS.findIndex(K => K.name === name);
for (const [name, held, secs] of [['Voltplume', 'shock', 2], ['Gustmantle', 'spin', 2], ['Rimeback', 'ice', 5], ['Silkfoot', 'web', 5]]) {
  const d = duel(id(name)); d.foe.inp.r = true; d.run(0.4);
  assert.equal(d.foe.held, held, name);
  assert.equal(d.count('fire'), 1, 'one catch, one shot');
  d.run(secs - 0.6); assert.equal(d.foe.held, held, name + ' lasts'); d.run(0.6); assert.equal(d.foe.held, '', name + ' ends');
}
{ const d = duel(id('Cinderfrill')); d.run(0.5); assert(d.foe.burn > 2); const { hp } = d.foe; d.run(1); assert(d.foe.hp < hp - 4, 'burning hurts'); }
{ const d = duel(id('Cinderfrill')), seen = []; d.run(0.5); d.foe.hp = 0.05; for (let i = 0; i < 9; i++) { step(d.S); seen.push(...d.S.ev); d.S.ev = []; } assert(seen.some(e => e.e === 'ko' && e.ash), 'burning to death leaves ash'); }
for (const [name, ash] of [['Voltplume', 'shock'], ['Boomgill', 'blast'], ['Longsight', '']]) { const d = duel(id(name), 4, f => { f.hp = 5; }); d.run(0.6); assert.equal(d.seen.find(e => e.e === 'ko').ash, ash, name + ' leaves ' + (ash || 'no') + ' ash'); }
{ const d = duel(id('Rimeback')), seen = []; d.run(0.5); assert.equal(d.foe.held, 'ice'); for (let i = 0; i < 60 * 5; i++) { step(d.S); seen.push(...d.S.ev); d.S.ev = []; } assert.equal(seen.filter(e => e.e === 'free' && e.held === 'ice').length, 1, 'the ice breaks once'); }
{ const d = duel(id('Cinderfrill'), 4, f => { f.held = 'ice'; f.hold = 5; }); d.run(0.5); assert(d.foe.burn <= 0 && d.foe.hp < 100, 'frozen foes do not burn'); }
{ const d = duel(id('Glimmergill')); d.run(0.4); assert(d.foe.blind > 2.5 && d.hero.blind <= 0); }
{ const d = duel(id('Dizzybell')); d.run(0.4); assert(d.foe.drunk > 7); }
{ const d = duel(id('Boomgill')); d.run(0.5); assert(d.foe.hp >= 40 && d.foe.hp < 60, 'blast hits hard, 60 at most'); }
{ // Springbell: up, down onto its owner, then slugs and foes bounce off for 20 seconds
  const d = duel(id('Springbell'), 5), { S, hero, foe } = d; d.run(0.5); hero.inp.g = false; d.run(2.5); assert(hero.bubble > 16 && foe.bubble <= 0, 'the bubble lands on its owner');
  foe.hp = 100; foe.x = 3; foe.atk = [id('Voltplume')]; foe.inp.a = Math.PI; foe.inp.f = true; d.run(0.6); foe.inp.f = false; assert(hero.hp === 100 && foe.hp < 100, 'a slug comes back to whoever fired it');
  Object.assign(foe, { x: hero.x + 1.2, y: hero.y, vx: 0, hold: 0 }); d.run(0.1); assert(foe.vx > 8, 'foes bounce off'); foe.x = 30; foe.y = 13; d.run(hero.bubble - 0.2); assert(hero.bubble > 0); d.run(0.4); assert(hero.bubble <= 0 && d.count('pop') === 1, 'it pops after 20 seconds');
}
{ const S = createGame(0), p = addPlayer(S, 'Hero'); S.dropIn = 1e9; p.x = 6; p.y = 0; p.inp.u = true; let secs = 0; while (p.fuel > 0 && secs < 20) { step(S); secs += 1 / 60; } assert(secs > 6 && secs < 6.8, 'a full tank flies for over 6 seconds ' + secs); }
{ const d = duel(id('Thornfoot')); d.run(0.4); const [v] = d.S.patches; assert.equal(d.S.patches.length, 1); assert(v.air, 'a hit on a player uses the mid-air vines'); d.foe.inp.r = true; d.run(1); assert(Math.abs(v.x - d.foe.x) < 0.3 && d.foe.x > 4, 'vines follow the player'); d.run(3); assert(!d.S.patches.length && d.foe.hp > 0, 'and let go before they kill'); }
{ // landed slugs walk about, stay on their ledge and keep apart
  const S = createGame(0); S.drops = [0, 1, 2, 3].map(n => ({ id: 900 + n, k: n, x: -1 + n * 0.1, y: 25, down: true, life: 18 })); S.dropIn = 1e9; let near = 0, far = 0;
  for (let t = 0; t < 60 * 15; t++) { step(S); assert(S.drops.every(d => Math.abs(d.x) < 3.5 && d.y === 25), 'a slug left its ledge'); far = Math.max(far, ...S.drops.map(d => Math.abs(d.x + 1))); if (t > 300) for (const a of S.drops) for (const b of S.drops) if (a.id < b.id && Math.abs(a.x - b.x) < 0.5) near++; }
  assert(far > 1.5, 'slugs move'); assert(near / (600 * 6) < 0.2, `slugs overlap ${near}`);
}
{ const S = createGame(0), hero = addPlayer(S, 'Hero'), dummy = addDummy(S), x = dummy.x; Object.assign(hero, { x: x - 6, y: 0, atk: [0], safe: 0 }); S.dropIn = 1e9; for (let t = 0; t < 60; t++) step(S); hero.inp.f = true; let fired = 0; for (let t = 0; t < 60 * 6; t++) { S.ev = []; step(S); fired += S.ev.filter(e => e.e === 'fire').length; } assert(dummy.hp < 100 && fired === 1 && Math.abs(dummy.x - x) < 0.6, 'the dummy takes hits, never fires and returns to its spot'); }
for (const [a, air] of [[-1.2, false], [1.5, true]]) { const d = duel(id('Thornfoot'), 30, (f, h) => { h.inp.a = a; }); d.run(2); assert.equal(d.seen.find(e => e.e === 'burst').air, air, air ? 'a ceiling hit is mid-air' : 'a floor hit is on the ground'); }
for (const [m, off, shots] of [[0, 0.9, 1], [0, -0.7, 1], [1, 0, 2]]) { // off centre too, and both shots of a twin barrel, go back to whoever fired
  const S = createGame(0), safe = addPlayer(S, 'In'), foe = addPlayer(S, 'Out'); S.dropIn = 1e9; Object.assign(safe, { x: 6, y: 0, safe: 0, bubble: 20 }); Object.assign(foe, { x: 14, y: 0, safe: 0, atk: [id('Razorfrond')] });
  Object.assign(foe.inp, { f: true, m, a: Math.atan2(off, -8) }); const seen = []; for (let t = 0; t < 60; t++) { step(S); seen.push(...S.ev); S.ev = []; foe.inp.f = false; }
  assert.equal(seen.filter(e => e.e === 'bounce').length, shots); assert.equal(seen.filter(e => e.e === 'slash' && e.x > 12).length, shots, 'it hits whoever fired'); assert.equal(safe.hp, 100);
}
{ // a lobbed slug waits for the arm to swing up, and one tap is enough. Being caught half way keeps it in hand
  const d = duel(id('Honeygill')); d.run(0.1); d.hero.inp.g = false; assert(d.hero.raise > 0 && d.hero.sup.length === 1 && !d.count('fire')); d.run(0.1); assert(d.count('fire') === 1 && !d.hero.sup.length);
  const c = duel(id('Honeygill')); c.run(0.1); c.hero.inp.g = false; Object.assign(c.hero, { held: 'ice', hold: 0.5 }); c.run(1); assert(c.hero.sup.length === 1 && !c.count('fire'));
}
{ // first-match hints: one at a time, in order, each gone once done
  const S = createGame(0), p = addPlayer(S, 'New'), foe = addPlayer(S, 'Foe'), L = createLessons('junk'); S.dropIn = 1e9; Object.assign(p, { x: 6, y: 0, safe: 0 }); Object.assign(foe, { x: 14, y: 0 });
  const run = (secs, inp = {}) => { Object.assign(p.inp, { l: false, r: false, u: false, f: false, g: false, d: false }, inp); let out; for (let i = 0; i < secs * 60; i++) { step(S); out = L.watch(p, S, 1 / 60); } return out; };
  assert.equal(run(1).tip, 'move'); assert.equal(run(0.6, { r: true }).tip, 'fly'); assert.equal(run(0.8, { u: true }).tip, 'catch'); run(1);
  S.drops.push({ id: 99, k: 9, x: p.x + 2, y: 0, down: true, life: 9 }, { id: 98, k: 0, x: p.x + 5, y: 0, down: true, life: 9 }); assert.equal(run(1 / 60).target.id, 98, 'points at an attack slug'); S.drops = [];
  p.atk = [0]; const aim = run(0.1); assert(aim.tip === 'fire' && aim.target === foe); assert.equal(run(0.1, { f: true }).tip, 'goal'); assert.equal(run(4.2).tip, 'dodge'); assert.equal(run(0.1, { d: true }).tip, '');
  p.sup = [9]; assert.equal(run(2).tip, 'support'); assert.equal(run(0.1, { g: true }).tip, ''); assert.equal(createLessons([...L.done]).watch(p, S, 1).tip, '', 'they stay learned');
}
for (const [k, K] of KINDS.entries()) { // the menu demo of each slug shows what its lines promise
  const d = createDemo(k, 0, 0), parts = partsOf(k), seen = parts.map(() => []); let low = 100, caught = false;
  for (let i = 0; i < 60 * (parts.reduce((s, p) => s + p.secs, 0) - 0.1); i++) { d.tick(); seen[d.n].push(...d.S.ev); d.S.ev = []; if (d.n === parts.findIndex(p => p.say === K.info)) { low = Math.min(low, d.foe.hp); caught ||= d.foe.hold > 0; } }
  const has = (n, e) => seen[n].some(v => v.e === e);
  if (K.lob) { assert(has(0, 'miss') && has(1, 'boost'), K.name + ' demo lands'); if (K.lob === 'bubble') assert(has(2, 'bounce'), 'the demo bubble bounces a slug'); continue; }
  assert(seen[0].some(e => e.e === 'burst' && !e.air), K.name + ' demo hits the ground'); assert(low < 100 && caught === !!K.hold, K.name + ' demo hits its foe');
  if (K.bounces) assert(seen[1].filter(e => e.e === 'bounce').length === 2 && d.S.players.length === 2, 'the demo sniper bounces');
  if (k < 3) assert.equal(seen.at(-1).find(e => e.e === 'ko')?.ash, ['fire', 'shock', 'blast'][k], K.name + ' demo ends in ash');
}
assert.deepEqual([1, 4, 7, 10, 13].map(gap => { const d = duel(id('Knucklefin'), 0, (f, h) => { h.x = 4.8; f.x = 4.8 + gap; h.y = f.y = 0; }); d.run(2); assert(d.foe.hp > 0, 'a full-health foe survives it'); return d.count('punch'); }), [8, 7, 6, 5, 5], 'closer means more punches');
{ const d = duel(id('Razorfrond'), 2), far = addPlayer(d.S, 'Far'); Object.assign(far, { x: 2.5, y: 25, safe: 0 }); d.run(0.4); assert(d.foe.hp < 100 && far.hp < 100, 'cutter passes through'); }
for (const [name, field, want] of [['Honeygill', 'hp', 100], ['Shellback', 'armor', 60]]) {
  const start = (f, h) => { h.hp = f.hp = 30; f.x = 3; };
  let d = duel(id(name), 5, start); d.hero.inp.a = 0; d.run(2); assert.equal(d.hero[field], want, name + ' lands on its owner');
  d = duel(id(name), 5, start); d.run(0.2); d.hero.x = 0.5; d.run(2); assert.notEqual(d.hero[field], want, 'moving away misses'); assert.equal(d.count('miss'), 1);
  d = duel(id(name), 5, start); d.run(0.2); d.hero.x = 1; d.foe.x = -2; d.run(2); assert.equal(d.foe[field], want, 'whoever stands there gets it');
}
{ const d = duel(id('Boomgill'), 4, f => { f.armor = 60; }); d.run(0.5); assert(d.foe.armor < 60 && d.foe.hp > 80, 'armour soaks damage first'); }
for (let i = 0; i < 40; i++) { // the sniper's line must match its real path
  const d = duel(id('Longsight'), 4, f => { f.dead = 99; }); d.hero.inp.a = i * 0.157 + 0.03;
  const path = aimPath(d.hero); assert(path.length <= 5);
  d.run(1.5); const hits = d.seen.filter(e => e.e === 'bounce');
  hits.forEach((e, n) => assert(Math.hypot(e.x - path[n + 1][0], e.y - path[n + 1][1]) < 0.01, 'line matches shot'));
}

const rate = {};
for (const level in LEVELS) { // knockouts in the same playing time
  rate[level] = 0;
  for (let r = 0; r < 40; r++) { const G = createGame(5, level); for (let t = 0; t < 60 * 90; t++) { step(G); rate[level] += G.ev.filter(e => e.e === 'ko').length; G.ev.length = 0; } }
}
assert(rate.easy < rate.medium && rate.medium < rate.hard, JSON.stringify(rate));
console.log('knockouts by level', rate);

const full = createGame(MAX_PLAYERS);
for (let i = 0; i < MAX_PLAYERS; i++) assert(addPlayer(full, 'P' + i), 'a friend replaces a bot');
assert.equal(addPlayer(full, 'late'), null, 'a full room refuses');
{ const S = createGame(3); assert.equal(addPlayer(S, 'A', 4).hero, 4, 'keeps the chosen character'); for (const bad of [undefined, 9, -1, 'x', 'length', null]) assert(Number.isInteger(addPlayer(createGame(0), 'B', bad).hero), 'a bad choice still gets a character'); }
assert.equal(new Set(full.players.map(p => p.color)).size, MAX_PLAYERS);
console.log(`ok: ${matches} matches, ${kos} knockouts, all ${used.size} pips used`);
{ // touch controls fit every screen, never cover each other, and survive bad saved settings
  const { layout, tidy, ORDER } = await import('./pad.js');
  for (const [w, h] of [[568, 320], [667, 375], [844, 390], [932, 430], [1180, 820], [1366, 1024], [320, 568], [390, 844], [820, 1180]]) {
    const at = layout(w, h, {}, [0, 44, 21, 44]);
    for (const a of ORDER) { const [x, y, d] = at[a]; assert(d >= 44 && x >= d / 2 && y >= d / 2 && x <= w - d / 2 && y <= h - d / 2, `${a} is off a ${w}x${h} screen`); for (const b of ORDER) if (a < b) assert(Math.hypot(x - at[b][0], y - at[b][1]) >= (d + at[b][2]) / 2 - 1, `${a} covers ${b} on ${w}x${h}`); }
    const [x, y, d] = layout(w, h, { fire: [1, 0, 2] }).fire; assert(x === w - d / 2 && y === d / 2, 'a dragged button stays on the screen');
  }
  assert.deepEqual(tidy({ mode: 'x', wide: { fire: [NaN, 1, 1], stick: [0.5, 9, 9] } }), { mode: 'auto', wide: { stick: [0.5, 1, 2.2] }, tall: {} }); assert.equal(tidy(null).mode, 'auto');
}
{ // blaster mods
  const mod = name => MODS.findIndex(m => m.name === name), fire = (name, slug, gap = 4, before = () => {}) => duel(id(slug), gap, (f, h) => { h.inp.m = mod(name); before(f, h); });
  const hp = name => { const d = fire(name, 'Voltplume'); d.run(0.6); return 100 - d.foe.hp; }, plain = hp('Standard blaster');
  { const d = fire('Twin Barrel', 'Voltplume'); step(d.S); assert.equal(d.S.shots.length, 2, 'twin fires two'); assert.equal(d.hero.atk.length, 0, 'for one slug'); }
  assert(hp('Twin Barrel') > plain * 1.15 && hp('Twin Barrel') < plain * 1.45, 'twin hits a bit harder in total'); assert(hp('Accelerator') > plain * 1.1);
  { const v = n => { const d = fire(n, 'Voltplume'); step(d.S); return d.S.shots[0].vx; }; assert(v('Accelerator') > v('Standard blaster') * 1.5, 'accelerator is faster'); }
  { const near = n => { const d = fire(n, 'Voltplume', 4, (f, h) => { Object.assign(h, { x: 6, y: 0 }); Object.assign(f, { x: 14, y: 0 }); h.inp.a = 0.5; }); d.run(0.8); return d.foe.hp < 100; }; assert(!near('Standard blaster') && near('Seeking Chip'), 'the chip bends a miss into a hit'); }
  for (const [name, got] of [['Standard blaster', 0], ['Slug Magnet', 1]]) { const S = createGame(0), p = addPlayer(S, 'Hero'); S.dropIn = 1e9; Object.assign(p, { x: -3, y: 25 }); p.inp.m = mod(name); S.drops = [{ id: 900, k: 0, x: 2, y: 25, down: true, life: 1, vx: 0, turn: 99, shy: 99 }]; for (let t = 0; t < 50; t++) step(S); assert.equal(p.atk.length, got, name + ' pulls ' + got); }
}
{ // dodge: a short burst that slugs pass through, then a wait
  const d = duel(id('Voltplume'), 4); d.foe.inp.d = d.foe.inp.r = true; d.S.players[0].inp.f = false; const x = d.foe.x; Object.assign(d.foe, { x: 0, y: 0 }); d.run(0.2); const far = d.foe.x; assert(far > 3 && far < 6, 'dodge distance ' + far); d.foe.inp.d = false; d.run(0.1); assert(Math.abs(d.foe.vx) <= 9.01, 'back to walking speed'); assert(d.foe.dodge > 1 && d.count('dodge') === 1); d.foe.inp.d = true; d.run(DODGE_WAIT - 0.6); assert.equal(d.count('dodge'), 1, 'must wait'); d.run(0.6); assert.equal(d.count('dodge'), 2);
  const e = duel(id('Boomgill'), 4); e.foe.dodge = DODGE_WAIT; e.foe.vx = 0; e.run(0.19); assert.equal(e.foe.hp, 100, 'a dodge avoids the hit');
  for (const [y, roll] of [[0, -2], [8, -1]]) { const S = createGame(0), p = addPlayer(S, 'Hero'); S.dropIn = 1e9; Object.assign(p, { x: 5, y: y && 4, vy: 0, ground: false }); if (!y) step(S); p.inp.l = p.inp.d = true; step(S); assert.equal(p.roll, roll, 'slides on the ground, twists in the air'); }
}
{ const S = createGame(0), a = addPlayer(S, 'A'), b = addPlayer(S, 'B'); Object.assign(a, { x: -2, y: 25, safe: 0, atk: [0] }); Object.assign(b, { x: 2, y: 25, safe: 0, hp: 1 }); S.dropIn = 1e9; a.inp.f = true; const seen = []; for (let t = 0; t < 40; t++) { step(S); seen.push(...S.ev); S.ev = []; } const ko = seen.find(e => e.e === 'ko'); assert(ko.to === a.id && ko.coins === 100, 'a knockout pays its killer'); }
{ // the shop
  globalThis.document ??= {}; const { choose, tidyPurse } = await import('./shop.js'), p = tidyPurse({ coins: 1300, owned: [], on: 0 });
  assert(!choose(p, 4) && p.coins === 1300, 'too dear'); assert(choose(p, 2) && p.coins === 500 && p.on === 2, 'buying fits it'); assert(choose(p, 3) && p.coins === 0 && p.on === 3); assert(choose(p, 2) && p.on === 2 && p.coins === 0, 'owned mods are free to swap'); choose(p, 2); assert.equal(p.on, 0, 'and come off'); assert(!choose(p, 0) && !choose(p, 99));
  assert.deepEqual(tidyPurse({ coins: -5, owned: [9, 1, 1, 'x'], on: 2 }), { coins: 0, owned: [1], on: 0 }); assert.equal(tidyPurse(null).coins, 0);
}
{ // only hard bots use blaster mods and dodge, and they do not dodge everything
  for (const level of ['easy', 'medium', 'hard']) {
    const S = createGame(1, level), bot = S.players[0], hero = addPlayer(S, 'Hero'), mods = new Set(); let dodged = 0, hit = 0; const n = 200;
    for (let i = 0; i < n; i++) {
      Object.assign(S, { drops: [], shots: [], patches: [], dropIn: 1e9, time: 200, phase: 'play' }); hero.kills = 0;
      Object.assign(hero, { x: 6, y: 0, vx: 0, vy: 0, hp: 100, dead: 0, safe: 0, cd: 0, atk: [id('Voltplume')] }); Object.assign(hero.inp, { a: 0, f: true });
      Object.assign(bot, { x: 13, y: 0, vx: 0, vy: 0, hp: 100, dead: 0, safe: 0, hold: 0, grace: 0, dodge: 0, atk: [], sup: [] }); bot.ai = { wait: 9, goal: { x: 13, y: 0 } };
      mods.add(bot.inp.m); let d = false; for (let t = 0; t < 30; t++) { step(S); hero.inp.f = false; d ||= S.ev.some(e => e.e === 'dodge' && e.id === bot.id); S.ev = []; }
      dodged += d; hit += bot.hp < 100; if (d) assert.equal(bot.hp, 100, 'a well timed dodge works');
    }
    if (level === 'hard') assert(dodged > n * 0.45 && dodged < n * 0.75 && hit === n - dodged && !mods.has(0), `hard dodges ${dodged} of ${n}`); else assert(!dodged && hit === n && mods.size === 1 && mods.has(0), level + ' does neither');
  }
  const S = createGame(7, 'hard'); assert(new Set(Array.from({ length: 20 }, () => createGame(7, 'hard').players.map(p => p.inp.m)).flat()).size === MODS.length - 1, 'every mod turns up'); assert.equal(addDummy(createGame(0, 'hard')).inp.m, 0, 'the dummy stays plain');
  let dodges = 0; for (let t = 0; t < 60 * 60; t++) { step(S); dodges += S.ev.filter(e => e.e === 'dodge').length; S.ev = []; assert(S.players.every(p => Number.isFinite(p.x + p.y))); } assert(dodges > 3, 'they dodge in real matches ' + dodges); console.log('hard bots dodged', dodges, 'times in a minute');
}
