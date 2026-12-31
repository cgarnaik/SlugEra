// First-match hints: one at a time, each gone for good once the player has done it.
import { KINDS } from './sim.js';
export const TIPS = ['move', 'fly', 'fire', 'goal', 'dodge', 'support'];

export function createLessons(saved) {
  const done = new Set(Array.isArray(saved) ? saved.filter(t => TIPS.includes(t)) : []), held = { move: 0, fly: 0, goal: 0 };
  let atk = 0, sup = 0;
  const near = (list, p) => list.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0];
  return {
    done,
    reset() { done.clear(); held.move = held.fly = held.goal = 0; },
    // Looks at what the player is doing. Returns the tip to show, '' for none, and what to point at.
    watch(p, S, dt) {
      const fired = p.cd > 0.4;
      if ((p.inp.l || p.inp.r) && (held.move += dt) > 0.4) done.add('move');
      if (p.jet && (held.fly += dt) > 0.4) done.add('fly');
      if (fired && p.atk.length < atk) done.add('fire');
      if (fired && p.sup.length < sup) done.add('support');
      if (p.dodge > 1) done.add('dodge');
      atk = p.atk.length; sup = p.sup.length;
      if (p.dead) return { tip: '' };
      const tip = TIPS.find(t => !done.has(t) && (t !== 'support' || sup)) ?? '';
      if (tip === 'goal' && (held.goal += dt) > 4) done.add('goal'); // only this one is read, not done
      if (tip !== 'fire') return { tip };
      return atk ? { tip, target: near(S.players.filter(o => o !== p && o.id !== p.id && !o.dead), p), up: 3.7 }
        : { tip: 'catch', target: near(S.drops.filter(d => !KINDS[d.k].support && d.y < p.y + 14), p), up: 2.4 };
    },
  };
}
