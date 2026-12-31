// The scene behind a slug card in the menu: one slug, shown with the real rules on the ledge in the middle and the ground beside it.
import { KINDS, DT, createGame, addPlayer, step } from './sim.js';

const HERO = { x: 3, y: 2 }, CHEST = 0.95, at = (x, y) => Math.atan2(y - HERO.y - CHEST, x - HERO.x);
const CLEAN = { vx: 0, vy: 0, hp: 100, armor: 0, cd: 0, dead: 0, safe: 0, dodge: 0, bubble: 0, burn: 0, held: '', hold: 0, grace: 0, blind: 0, drunk: 0, punch: null, raise: 0, toss: -1 };
const ASH = ['It burns the foe to ash', 'The shock leaves only ash', 'The blast leaves only ash'];

// Each part: what it says, how long it lasts, where the foe stands, where to aim. `keep` carries the last part's effect over.
export function partsOf(k) {
  const K = KINDS[k], lasts = Math.max(K.secs ?? 0, K.burn ?? 0, K.blind ?? 0, K.drunk ? 4 : 0, 1.5) + 1.5;
  if (K.lob) return [
    { say: 'Step away and it hits the ground', secs: 3, foe: 10, walk: true },
    { say: { heal: 'Stay under it: full health', armor: 'Stay under it: an extra health bar', bubble: 'Stay under it: you are inside a bubble' }[K.lob], secs: 3.2, foe: 10, hp: 25 },
    ...K.lob === 'heal' ? [] : [{ say: K.lob === 'bubble' ? 'Slugs bounce back at whoever fired them' : 'The armour takes the hit', secs: 3.5, foe: 10, back: true, keep: true }],
  ];
  return [
    { say: 'It transforms and hits the ground', secs: K.patch ? 4 : 2.2, foe: 17, aim: at(8.5, 0) },
    ...K.bounces ? [{ say: 'It bounces off walls', secs: 2.6, foe: 16, aim: 0.7 }] : [],
    { say: K.info, secs: lasts, foe: 10, aim: at(10, CHEST) },
    ...ASH[k] ? [{ say: ASH[k], secs: 3.4, foe: 10, aim: at(10, CHEST), left: k ? 5 : 44 }] : [],
  ];
}

export function createDemo(k, map, hero) {
  const S = createGame(0, 'medium', map), me = addPlayer(S, 'You', hero), foe = addPlayer(S, 'Dummy', (hero + 1) % 5), parts = partsOf(k), bag = KINDS[k].support ? 'sup' : 'atk', key = KINDS[k].support ? 'g' : 'f';
  let n = -1, t = 0, part;
  S.dropIn = Infinity; // nothing else falls in
  function next() {
    n = (n + 1) % parts.length; part = parts[n]; t = 0; S.shots = []; S.patches = [];
    if (!part.keep) Object.assign(me, CLEAN, HERO, { hp: part.hp ?? 100 });
    Object.assign(foe, CLEAN, { x: part.foe, y: 0, hp: part.left ?? 100 });
    me.atk = []; me.sup = []; foe.atk = part.back ? [1] : []; if (!part.back) me[bag] = [k];
    me.inp.a = part.aim ?? 0; foe.inp.a = Math.atan2(HERO.y, HERO.x - part.foe);
  }
  next();
  return {
    S, me, foe, get part() { return part; }, get n() { return n; },
    tick() {
      if ((t += DT) > part.secs) next();
      const fire = t > 0.6 && t < 0.7; // a moment to read the line first
      me.inp[key] = fire && !part.back; foe.inp.f = fire && !!part.back; me.inp.l = !!part.walk && t > 0.8 && t < 1.15;
      S.time = 99; step(S);
    },
  };
}
