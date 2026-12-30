// Plays whole bot matches without graphics: node test.mjs
import assert from 'node:assert/strict';
import { addDummy, HEROES, LEVELS, aimPath, createGame, addPlayer, step, BOXES, KINDS, HALF_W, CEIL, MAX_PLAYERS } from './sim.js';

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
{ const d = duel(id('Boomgill')); d.run(0.5); assert(d.foe.hp < 45, 'blast hits hard'); }
{ const d = duel(id('Springbell')); d.run(0.3); assert(Math.abs(d.foe.vx) > 8, 'bounce knocks away'); }
{ const d = duel(id('Thornfoot')); d.run(0.4); const [v] = d.S.patches; assert.equal(d.S.patches.length, 1); assert(v.air, 'a hit on a player uses the mid-air vines'); d.foe.inp.r = true; d.run(1); assert(Math.abs(v.x - d.foe.x) < 0.3 && d.foe.x > 4, 'vines follow the player'); d.run(3); assert(!d.S.patches.length && d.foe.hp > 0, 'and let go before they kill'); }
{ // landed slugs walk about, stay on their ledge and keep apart
  const S = createGame(0); S.drops = [0, 1, 2, 3].map(n => ({ id: 900 + n, k: n, x: -1 + n * 0.1, y: 25, down: true, life: 18 })); S.dropIn = 1e9; let near = 0, far = 0;
  for (let t = 0; t < 60 * 15; t++) { step(S); assert(S.drops.every(d => Math.abs(d.x) < 3.5 && d.y === 25), 'a slug left its ledge'); far = Math.max(far, ...S.drops.map(d => Math.abs(d.x + 1))); if (t > 300) for (const a of S.drops) for (const b of S.drops) if (a.id < b.id && Math.abs(a.x - b.x) < 0.5) near++; }
  assert(far > 1.5, 'slugs move'); assert(near / (600 * 6) < 0.2, `slugs overlap ${near}`);
}
{ const S = createGame(0), hero = addPlayer(S, 'Hero'), dummy = addDummy(S), x = dummy.x; Object.assign(hero, { x: x - 6, y: 0, atk: [0], safe: 0 }); S.dropIn = 1e9; for (let t = 0; t < 60; t++) step(S); hero.inp.f = true; let fired = 0; for (let t = 0; t < 60 * 6; t++) { S.ev = []; step(S); fired += S.ev.filter(e => e.e === 'fire').length; } assert(dummy.hp < 100 && fired === 1 && Math.abs(dummy.x - x) < 0.6, 'the dummy takes hits, never fires and returns to its spot'); }
for (const [a, air] of [[-1.2, false], [1.5, true]]) { const d = duel(id('Thornfoot'), 30, (f, h) => { h.inp.a = a; }); d.run(2); assert.equal(d.seen.find(e => e.e === 'burst').air, air, air ? 'a ceiling hit is mid-air' : 'a floor hit is on the ground'); }
assert.deepEqual([1, 2, 3, 4, 5].map(gap => { const d = duel(id('Knucklefin'), gap); d.run(1.2); return d.count('punch'); }), [5, 4, 3, 2, 1], 'closer means more punches');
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
  for (let r = 0; r < 12; r++) { const G = createGame(5, level); for (let t = 0; t < 60 * 90; t++) { step(G); rate[level] += G.ev.filter(e => e.e === 'ko').length; G.ev.length = 0; } }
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
