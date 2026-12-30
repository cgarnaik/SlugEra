// Match rules, physics and bots. No rendering or DOM here, so `node test.mjs` can run whole matches.
export const HALF_W = 36, CEIL = 34, MAX_HP = 100, MAX_ARMOR = 60, MAX_ATTACK = 5, MAX_SUPPORT = 3, MAX_PLAYERS = 8, GOAL = 12, MATCH_TIME = 240;
export const DT = 1 / 60;
const HW = 0.45, TALL = 1.7, CHEST = 0.95;

// [centre x, top y, width, height]
export const BOXES = [
  [0, 0, 90, 5], [-24, 3, 10, 3], [24, 3, 10, 3], [0, 2, 8, 2],
  [-12, 8, 11, 1.5], [12, 8, 11, 1.5], [0, 13.5, 13, 1.6], [-26, 13, 10, 1.6], [26, 13, 10, 1.6],
  [-13, 19.5, 8, 1.4], [13, 19.5, 8, 1.4], [0, 25, 7, 1.3],
];

// Each slug is one shot: it transforms into `form` in flight. `hold` stops the victim for `secs`.
// `lob` slugs ignore aim: they fly straight up, transform, and help whoever they land on.
export const KINDS = [
  { name: 'Cinderfrill', form: 'Blazeray', color: 0xd83a5e, info: 'Fire: burns foes for 3 seconds', speed: 30, dmg: 40, r: 2.6, burn: 3 },
  { name: 'Voltplume', form: 'Stormcoil', color: 0xb58bff, info: 'Electric: shocks foes still for 2 seconds', speed: 42, dmg: 30, r: 1.4, hold: 'shock', secs: 2 },
  { name: 'Boomgill', form: 'Magmaroar', color: 0x5a4a66, info: 'Blast: a huge explosion', speed: 25, dmg: 78, r: 5 },
  { name: 'Knucklefin', form: 'Ironclaw', color: 0x3f7fd0, info: 'Punch: closer means more hits, up to 5', speed: 32, dmg: 18, r: 1 },
  { name: 'Longsight', form: 'Needlejet', color: 0x2fb5a0, info: 'Sniper: aim line, bounces off 3 walls', speed: 70, dmg: 62, r: 0.8, bounces: 3, life: 1.3 },
  { name: 'Gustmantle', form: 'Galewhorl', color: 0xa8ecd0, info: 'Tornado: spins foes for 2 seconds', speed: 30, dmg: 24, r: 2.4, hold: 'spin', secs: 2 },
  { name: 'Razorfrond', form: 'Scythewing', color: 0xc9d3dc, info: 'Cutter: slices through every foe', speed: 36, dmg: 44, r: 0.8, pierce: true },
  { name: 'Thornfoot', form: 'Bramblehide', color: 0x7fb23f, info: 'Thorn: leaves a thorn patch', speed: 27, dmg: 42, r: 2.2, patch: true },
  { name: 'Springbell', form: 'Boingbell', color: 0xff8fc0, info: 'Bounce: ricochets, knocks foes away', support: true, speed: 26, dmg: 14, r: 1.6, bounces: 7, life: 4.5, push: 26 },
  { name: 'Rimeback', form: 'Glacierhorn', color: 0x7fd8ff, info: 'Ice: freezes a foe for 5 seconds', support: true, speed: 30, dmg: 8, r: 1.4, hold: 'ice', secs: 5 },
  { name: 'Silkfoot', form: 'Loomstrider', color: 0x8a5f9e, info: 'Spider: webs a foe for 5 seconds', support: true, speed: 30, dmg: 6, r: 1.4, hold: 'web', secs: 5 },
  { name: 'Glimmergill', form: 'Flarelantern', color: 0xfff0a0, info: 'Blind: white screen for 3 seconds', support: true, speed: 30, dmg: 4, r: 3.5, blind: 3 },
  { name: 'Dizzybell', form: 'Swirlcap', color: 0xd267c8, info: 'Dizzy: drunk controls for 8 seconds', support: true, speed: 30, dmg: 4, r: 2.5, drunk: 8 },
  { name: 'Shellback', form: 'Bulwark', color: 0x8fa1b8, info: 'Armour: extra health bar. Stay under it', support: true, lob: 'armor' },
  { name: 'Honeygill', form: 'Sunshell', color: 0xffc93d, info: 'Healer: full health. Stay under it', support: true, lob: 'heal' },
];
// Bots: aim error (radians), turn speed, seconds between plans, chance to fire per plan.
export const LEVELS = {
  easy: { err: 0.34, turn: 4, wait: 0.75, fire: 0.3 },
  medium: { err: 0.15, turn: 8, wait: 0.4, fire: 0.6 },
  hard: { err: 0.05, turn: 16, wait: 0.2, fire: 0.95 },
};
const DUMMY_X = 13;
const pickOf = (list, i) => Math.min(i, list.length - 1);
export const loaded = p => p.atk[pickOf(p.atk, p.inp.s)]; // the attack slug that fires next
export const aimOf = p => p.inp.a + (p.drunk > 0 ? Math.sin(p.drunk * 4) * 0.7 : 0);
const bagFor = (p, k) => KINDS[k].support ? p.sup : p.atk;
const hasRoom = (p, k) => bagFor(p, k).length < (KINDS[k].support ? MAX_SUPPORT : MAX_ATTACK);
const BOT_NAMES = ['Tansy', 'Rook', 'Juniper', 'Bracken', 'Wren', 'Sorrel', 'Thistle'];

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const chest = p => p.y + CHEST;
const noInput = () => ({ l: false, r: false, u: false, f: false, g: false, a: 0, s: 0, z: 0 });

function boxAt(x0, y0, x1, y1) {
  return BOXES.find(([x, top, w, h]) => x1 > x - w / 2 && x0 < x + w / 2 && y1 > top - h && y0 < top);
}
function clearLine(x0, y0, x1, y1) {
  const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 0.4);
  for (let i = 1; i < n; i++) {
    const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n;
    if (boxAt(x, y, x, y)) return false;
  }
  return true;
}

// Moves a shot by `len`. Returns true when it stops at a wall with no bounces left.
function fly(s, len) {
  const v = Math.hypot(s.vx, s.vy), nx = s.x + s.vx / v * len, ny = s.y + s.vy / v * len;
  const solid = (x, y) => Math.abs(x) > HALF_W || y > CEIL || !!boxAt(x, y, x, y);
  if (!solid(nx, ny)) { s.x = nx; s.y = ny; return false; }
  if (!s.bounces) return true;
  s.bounces--;
  const sideways = solid(nx, s.y), upright = solid(s.x, ny);
  if (sideways || !upright) s.vx = -s.vx;
  if (upright || !sideways) s.vy = -s.vy;
  return false;
}
const stride = v => { const n = Math.ceil(v * DT / 0.35); return [n, v * DT / n]; };
function muzzle(p, a) {
  const x = p.x + Math.cos(a) * 0.6, y = chest(p) + Math.sin(a) * 0.6;
  return boxAt(x, y, x, y) || Math.abs(x) > HALF_W ? { x: p.x, y: chest(p) } : { x, y }; // never start inside a wall
}
// Corner points of the sniper's path, traced with the same steps as the real shot.
export function aimPath(p) {
  const k = loaded(p), K = KINDS[k];
  if (!K?.bounces || p.hold > 0) return null;
  const a = aimOf(p), s = { ...muzzle(p, a), vx: Math.cos(a), vy: Math.sin(a), bounces: K.bounces }, pts = [[s.x, s.y]], [n, len] = stride(K.speed);
  for (let i = 0; i < n * K.life / DT; i++) {
    const left = s.bounces, stop = fly(s, len);
    if (stop) break;
    if (left !== s.bounces) pts.push([s.x, s.y]);
  }
  pts.push([s.x, s.y]);
  return pts;
}

// Where a match is played. Looks only: every level has the same ledges.
export const MAPS = ['Glowing Cavern', 'Magma Forge', 'Frostbite Cavern', 'Bramble Jungle', 'Lightning Ridge', 'Underworld Citadel', 'Golden Orchard'];
export function createGame(bots, level = 'medium', map = 0) {
  const S = { level, map, players: [], drops: [], shots: [], patches: [], ev: [], time: MATCH_TIME, phase: 'play', dropIn: 0.5, uid: 1 };
  for (let i = 0; i < bots; i++) addPlayer(S, null);
  return S;
}

// looks only: every character plays the same
export const HEROES = ['Marksman', 'Juggernaut', 'Outlaw', 'Engineer', 'Warrior'];
export function addPlayer(S, name, hero) {
  if (S.players.length >= MAX_PLAYERS) {
    const bot = S.players.findIndex(p => p.bot); // a friend takes a bot's place
    if (bot < 0) return null;
    S.players.splice(bot, 1);
  }
  const free = (list, key) => list.find(v => !S.players.some(p => p[key] === v));
  const p = {
    id: S.uid++, bot: name === null, name: name ?? free(BOT_NAMES, 'name') ?? 'Bot',
    hero: Number.isInteger(hero) && HEROES[hero] ? hero : S.uid % HEROES.length, // bots, and anything odd a guest sends, get one in turn
    color: free([0, 1, 2, 3, 4, 5, 6, 7], 'color'), inp: noInput(), kills: 0, deaths: 0, ai: {},
  };
  S.players.push(p);
  spawn(S, p);
  return p;
}

// A target for trying slugs on: it never fires, and walks back to its spot when it is knocked away.
export function addDummy(S) {
  const p = Object.assign(addPlayer(S, null), { name: 'Dummy', dummy: true }); spawn(S, p);
  return p;
}

function spawn(S, p) {
  let best = -1;
  for (const [x, y, w] of BOXES) {
    const sx = clamp(x + rand(-w / 3, w / 3), -HALF_W + 2, HALF_W - 2);
    if (boxAt(sx - HW, y + 0.1, sx + HW, y + TALL)) continue;
    const foes = S.players.filter(o => o !== p && !o.dead).map(o => Math.hypot(o.x - sx, o.y - y));
    const score = Math.min(30, ...foes) + rand(0, 6);
    if (score > best) { best = score; p.x = sx; p.y = y; }
  }
  Object.assign(p, {
    vx: 0, vy: 0, hp: MAX_HP, armor: 0, fuel: 1, atk: [], sup: [], cd: 0, dead: 0, safe: 2, ground: true, jet: false,
    burn: 0, burnBy: 0, held: '', hold: 0, grace: 0, blind: 0, drunk: 0, punch: null,
  });
  if (p.dummy) Object.assign(p, { x: DUMMY_X, y: 0, safe: 0.5 });
}

// Also run by online guests to predict their own warden.
export function movePlayer(p, dt) {
  const i = p.hold > 0 ? noInput() : p.inp, reel = p.drunk > 0;
  const dir = (i.r - i.l) * (reel ? 0.6 : 1) + (reel && p.hold <= 0 ? Math.sin(p.drunk * 3) * 0.6 : 0), up = i.u && !(reel && Math.sin(p.drunk * 7) < -0.2);
  const acc = Math.abs(p.vx) > 9.5 ? 25 : p.ground ? 80 : 42; // knockback fades slowly
  p.vx += clamp(dir * 9 - p.vx, -acc * dt, acc * dt);
  p.jet = false;
  if (up && p.ground) p.vy = 9;
  else if (up && p.fuel > 0) {
    p.jet = true;
    p.fuel = Math.max(0, p.fuel - dt / 1.9);
    p.vy = Math.min(p.vy + 50 * dt, Math.max(p.vy, 10.5));
  }
  if (!up) p.fuel = Math.min(1, p.fuel + dt / (p.ground ? 0.9 : 4.5));
  p.vy = p.hold > 0 && p.held === 'spin' ? 2.5 : Math.max(p.vy - 26 * dt, -22); // a tornado lifts its victim

  p.x = clamp(p.x + p.vx * dt, -HALF_W + HW, HALF_W - HW);
  let b = boxAt(p.x - HW, p.y + 0.01, p.x + HW, p.y + TALL);
  if (b) { p.x = p.x < b[0] ? b[0] - b[2] / 2 - HW : b[0] + b[2] / 2 + HW; p.vx = 0; }
  p.y += p.vy * dt;
  p.ground = false;
  b = boxAt(p.x - HW, p.y, p.x + HW, p.y + TALL);
  if (b) {
    if (p.vy <= 0) { p.y = b[1]; p.ground = true; } else p.y = b[1] - b[3] - TALL;
    p.vy = 0;
  }
  if (p.y > CEIL - TALL) { p.y = CEIL - TALL; p.vy = Math.min(0, p.vy); }
}

const free = (S, p) => { S.ev.push({ e: 'free', held: p.held, x: p.x, y: chest(p) }); p.held = ''; p.hold = 0; }; // the trap breaks open
function hurt(S, p, amount, by, k) { // k: the slug, when its own hit did this
  if (p.dead || p.safe > 0 || S.phase !== 'play') return;
  const soaked = Math.min(p.armor, amount);
  p.armor -= soaked;
  p.hp -= amount - soaked;
  if (p.hp > 0) return;
  p.hp = 0; p.dead = 3; p.deaths++; p.atk = []; p.sup = [];
  const killer = S.players.find(o => o.id === by);
  if (killer && killer !== p) killer.kills++;
  const ash = p.burn > 0 ? 'fire' : k === 1 || p.held === 'shock' ? 'shock' : k === 2 ? 'blast' : ''; // these leave only ash
  if (p.hold > 0) free(S, p);
  S.ev.push({ e: 'ko', x: p.x, y: chest(p), who: p.name, by: killer && killer !== p ? killer.name : '', c: p.color, hero: p.hero, left: Math.cos(p.inp.a) < 0, ash });
  if (killer?.kills >= GOAL) endMatch(S);
}
function endMatch(S) { S.phase = 'over'; S.time = 9; }

// What a slug does to one victim, apart from splash distance.
function strike(S, p, s, amount) {
  if (p.safe > 0) return;
  const K = KINDS[s.k];
  if (K.burn && p.held !== 'ice') { p.burn = K.burn; p.burnBy = s.owner; } // ice protects from burning
  if (K.hold && p.hold <= 0 && p.grace <= 0) { p.held = K.hold; p.hold = K.secs; if (K.hold === 'ice') p.burn = 0; }
  if (K.blind) p.blind = K.blind;
  if (K.drunk) p.drunk = K.drunk;
  hurt(S, p, amount, s.owner, s.k);
}
function burst(S, s, victim) {
  const { x, y, k, owner } = s, K = KINDS[k], air = !!victim || !boxAt(x - 0.05, y - 0.7, x + 0.05, y); // air: nothing to stand on just below
  S.ev.push({ e: 'burst', k, x, y, air });
  for (const p of S.players) {
    const dx = p.x - x, dy = chest(p) - y, d = Math.hypot(dx, dy) || 1;
    if (p.dead || p.safe > 0 || d > K.r + 0.7) continue;
    if (p.id === owner) { if (k === 2) hurt(S, p, K.dmg * 0.35, owner, k); continue; } // only the blast slug hurts its owner
    const push = K.push ?? 6;
    p.vx += dx / d * push; p.vy += dy / d * push * 0.5 + push * 0.25;
    if (k === 3) p.punch ??= { n: clamp(6 - Math.round(Math.hypot(p.x - s.ox, chest(p) - s.oy)), 1, 5), t: 0, by: owner };
    else strike(S, p, s, K.dmg * (1 - 0.5 * Math.min(1, d / (K.r + 0.7)) * (K.r > 2)));
  }
  if (K.patch && victim) S.patches = S.patches.filter(t => t.on !== victim.id); // one tangle a player
  if (K.patch) S.patches.push({ id: S.uid++, x, y, owner, life: victim ? 3 : 6, air, on: victim?.id });
}

function act(S, p, dt) {
  const i = p.inp;
  p.cd -= dt;
  if (p.cd > 0 || p.hold > 0 || (!i.f && !i.g)) return;
  const attack = i.f && p.atk.length > 0, bag = attack ? p.atk : i.g ? p.sup : [];
  if (!bag.length) return;
  const [k] = bag.splice(pickOf(bag, attack ? i.s : i.z), 1), K = KINDS[k], a = K.lob ? Math.PI / 2 : aimOf(p), speed = K.speed ?? 15, at = muzzle(p, a);
  p.cd = 0.5; p.safe = 0;
  S.shots.push({ id: S.uid++, k, ...at, ox: p.x, oy: chest(p), vx: K.lob ? 0 : Math.cos(a) * speed, vy: Math.sin(a) * speed, owner: p.id, age: 0, bounces: K.bounces ?? 0, cut: [] });
  S.ev.push({ e: 'fire', k, ...at });
}

// Healer and armour slugs: straight up, then down on whoever is underneath.
function lobbed(S, s) {
  s.vy -= 20 * DT;
  const y = s.y + s.vy * DT, wall = y > CEIL || boxAt(s.x, y, s.x, y);
  if (!wall) s.y = y;
  else if (s.vy > 0) s.vy = 0;
  else { S.ev.push({ e: 'miss', k: s.k, x: s.x, y: s.y }); return true; }
  const p = S.players.find(p => !p.dead && (p.id !== s.owner || s.vy < 0) && Math.abs(p.x - s.x) < 1 && Math.abs(chest(p) - s.y) < 1.2);
  if (!p) return false;
  if (KINDS[s.k].lob === 'heal') { p.hp = MAX_HP; p.burn = 0; } else p.armor = MAX_ARMOR;
  S.ev.push({ e: 'boost', k: s.k, x: p.x, y: chest(p), id: p.id });
  return true;
}
function flight(S, s) {
  const K = KINDS[s.k], [n, len] = stride(K.speed);
  for (let i = 0; i < n; i++) {
    const bounces = s.bounces, wall = fly(s, len);
    if (bounces !== s.bounces) S.ev.push({ e: 'bounce', k: s.k, x: s.x, y: s.y });
    const p = S.players.find(p => !p.dead && p.id !== s.owner && !s.cut.includes(p.id) && Math.abs(p.x - s.x) < HW + 0.4 && s.y > p.y - 0.3 && s.y < p.y + TALL + 0.3);
    if (p && K.pierce) { s.cut.push(p.id); S.ev.push({ e: 'slash', k: s.k, x: p.x, y: chest(p) }); strike(S, p, s, K.dmg); }
    else if (p || wall) { burst(S, s, p); return true; }
  }
  return false;
}

// Landed slugs stroll about, turn at edges and walls, and step apart instead of standing in each other.
function wander(S, d, dt) {
  d.turn = (d.turn ?? 0) - dt; d.shy = (d.shy ?? 0) - dt;
  if (d.turn <= 0) { d.turn = rand(1.5, 4); d.vx = (Math.random() < 0.5 ? -1 : 1) * rand(0.7, 1.5); }
  const crowd = d.shy <= 0 && S.drops.find(o => o !== d && o.down && Math.abs(o.y - d.y) < 0.5 && Math.abs(o.x - d.x) < 1.6 && (o.x - d.x || o.id - d.id) * d.vx > 0);
  const nx = d.x + d.vx * dt, toe = nx + Math.sign(d.vx) * 0.6;
  const stuck = Math.abs(toe) > HALF_W - 0.5 || !boxAt(toe, d.y - 0.2, toe, d.y - 0.1) || boxAt(toe, d.y + 0.1, toe, d.y + 1);
  if (crowd || stuck) { d.vx = -d.vx; d.shy = 0.6; d.turn = Math.max(d.turn, 1); } else d.x = nx;
}

export function step(S) {
  const dt = DT;
  S.time -= dt;
  if (S.phase === 'over') {
    if (S.time <= 0) {
      Object.assign(S, { phase: 'play', time: MATCH_TIME, drops: [], shots: [], patches: [] });
      S.players.forEach(p => { p.kills = p.deaths = 0; spawn(S, p); });
    }
    return;
  }
  if (S.time <= 0) return endMatch(S);

  S.dropIn -= dt;
  if (S.dropIn <= 0 && S.drops.length < 26) {
    S.dropIn = rand(0.3, 0.65); // slugs are the only ammo, so they fall often
    S.drops.push({ id: S.uid++, k: Math.floor(Math.random() * KINDS.length), x: rand(-HALF_W + 3, HALF_W - 3), y: CEIL + 2, down: false, life: 18 });
  }
  for (const d of S.drops) {
    if (d.down) { d.life -= dt; wander(S, d, dt); }
    else {
      d.y -= 3.6 * dt;
      const b = boxAt(d.x, d.y, d.x, d.y + 0.2);
      if (b) { d.y = b[1]; d.down = true; }
    }
    const p = S.players.find(p => !p.dead && !p.dummy && hasRoom(p, d.k) && Math.abs(p.x - d.x) < 1 && Math.abs(chest(p) - d.y - 0.3) < 1.4);
    if (p) { bagFor(p, d.k).push(d.k); d.life = 0; S.ev.push({ e: 'catch', k: d.k, x: d.x, y: d.y, id: p.id }); }
  }
  S.drops = S.drops.filter(d => d.life > 0);

  for (const p of S.players) {
    if (p.dead) { p.dead -= dt; if (p.dead <= 0) spawn(S, p); continue; }
    if (p.bot) think(S, p, dt);
    p.safe -= dt; p.grace -= dt; p.blind -= dt; p.drunk -= dt;
    if (p.hold > 0 && (p.hold -= dt) <= 0) { free(S, p); p.grace = 1; } // a moment to escape before being caught again
    if (p.burn > 0) { hurt(S, p, 6 * dt, p.burnBy); p.burn -= dt; }
    if (p.punch && (p.punch.t -= dt) <= 0) {
      const { by } = p.punch; p.punch.t = 0.13;
      S.ev.push({ e: 'punch', x: p.x + rand(-0.5, 0.5), y: chest(p) + rand(-0.4, 0.6) });
      if (--p.punch.n <= 0) p.punch = null;
      hurt(S, p, KINDS[3].dmg, by);
    }
    if (p.dead) continue;
    movePlayer(p, dt);
    act(S, p, dt);
  }

  S.shots = S.shots.filter(s => {
    s.age += dt;
    if (KINDS[s.k].lob) return !lobbed(S, s);
    return !flight(S, s) && s.age < (KINDS[s.k].life ?? 2.5);
  });

  for (const t of S.patches) {
    t.life -= dt;
    const host = t.on && S.players.find(p => p.id === t.on); // vines on a player go where they go, so they are weaker than a patch you can walk out of
    if (host?.dead || (t.on && !host)) { t.on = 0; t.life = Math.min(t.life, 0.6); }
    else if (host) { t.x = host.x; t.y = chest(host); hurt(S, host, 8 * dt, t.owner); }
    else for (const p of S.players) if (t.life > 0.6 && p.id !== t.owner && Math.hypot(p.x - t.x, p.y + 0.4 - t.y) < 2.4) hurt(S, p, 16 * dt, t.owner);
  }
  S.patches = S.patches.filter(t => t.life > 0);
}

// Bots: re-plan a few times a second (goal + target), steer and aim every tick.
function think(S, p, dt) {
  const ai = p.ai, i = p.inp, L = LEVELS[S.level];
  if (p.dummy) { i.l = p.x > DUMMY_X + 0.4; i.r = p.x < DUMMY_X - 0.4; i.a = S.players.some(o => o !== p && o.x > p.x) ? 0 : Math.PI; return; }
  ai.wait = (ai.wait ?? 0) - dt;
  if (ai.wait <= 0) {
    ai.wait = L.wait * rand(0.7, 1.3);
    ai.err = rand(-L.err, L.err);
    ai.strafe = rand(-5, 5);
    const dist = o => Math.hypot(o.x - p.x, o.y - p.y);
    const foe = S.players.filter(o => o !== p && !o.dead).sort((a, b) => dist(a) - dist(b))[0];
    const drop = [...S.drops].filter(d => d.y < CEIL - 4 && hasRoom(p, d.k)).sort((a, b) => dist(a) - dist(b))[0];
    ai.foe = foe?.id;
    ai.sees = !!foe && p.blind <= 0 && dist(foe) < 19 && clearLine(p.x, chest(p), foe.x, chest(foe));
    const aimed = p.sup.findIndex(k => !KINDS[k].lob), armed = p.atk.length > 0 || aimed >= 0;
    const wantDrop = drop && (!armed || !foe || dist(drop) < dist(foe) + 6 || p.hp < 40);
    if (wantDrop) ai.goal = { x: drop.x, y: drop.y };
    else if (foe) ai.goal = { x: foe.x + (ai.sees ? Math.sign(p.x - foe.x || 1) * 7 + ai.strafe : 0), y: foe.y + (ai.sees ? 1.5 : 0) };
    else ai.goal = { x: 0, y: 14 };
    const mend = p.sup.findIndex(k => KINDS[k].lob === 'heal' ? p.hp < 55 : KINDS[k].lob && p.armor <= 0);
    ai.use = '';
    if (mend >= 0 && p.ground && !(ai.stay > 0)) { ai.use = 'g'; i.z = mend; ai.stay = 1.8; } // wait underneath for it
    else if (armed && ai.sees && Math.random() < L.fire) {
      if (aimed >= 0 && (!p.atk.length || Math.random() < 0.4)) { ai.use = 'g'; i.z = aimed; }
      else { ai.use = 'f'; i.s = Math.floor(Math.random() * p.atk.length); }
    }
  }
  let { x: gx, y: gy } = ai.goal;
  const over = BOXES.find(([x, top, w, h]) => Math.abs(p.x - x) < w / 2 + 0.6 && top - h > p.y + 1 && top <= gy + 0.5 && top - h - p.y < 9);
  const under = p.ground && gy < p.y - 1.5 && BOXES.find(([x, top, w]) => top === p.y && Math.abs(p.x - x) < w / 2 + HW);
  const block = over || under;
  if (block) gx = block[0] + (Math.sign(p.x - block[0]) || 1) * (block[2] / 2 + 1.5); // go round the ledge
  gx = clamp(gx, -HALF_W + 1, HALF_W - 1);
  i.r = gx > p.x + 0.4; i.l = gx < p.x - 0.4;
  const wall = (i.r || i.l) && boxAt(p.x - HW - 0.4, p.y + 0.1, p.x + HW + 0.4, p.y + TALL);
  if (p.fuel < 0.05) ai.rest = true; else if (p.fuel > 0.6 || p.ground) ai.rest = false;
  i.u = !ai.rest && (!!wall || (gy > p.y + 0.6 && p.vy < 8 && !(over && Math.abs(gx - p.x) > 1)));

  const foe = S.players.find(o => o.id === ai.foe && !o.dead);
  if (foe) {
    const speed = KINDS[ai.use === 'g' ? p.sup[i.z] : loaded(p)]?.speed ?? 30;
    const t = Math.hypot(foe.x - p.x, foe.y - p.y) / speed;
    const want = Math.atan2(chest(foe) + foe.vy * t * 0.5 - chest(p), foe.x + foe.vx * t * 0.7 - p.x) + ai.err;
    i.a += Math.atan2(Math.sin(want - i.a), Math.cos(want - i.a)) * Math.min(1, L.turn * dt);
  }
  if ((ai.stay = (ai.stay ?? 0) - dt) > 0) i.l = i.r = i.u = false;
  i.f = ai.use === 'f'; i.g = ai.use === 'g';
  if (ai.use && p.cd <= dt) ai.use = ''; // one slug per plan
}
