// Input, HUD, sound, bots game and online rooms (the host runs the match, guests send input).
import { HEROES, MAPS, MODS, DODGE_WAIT, createGame, addPlayer, addDummy, step, movePlayer, aimPath, KINDS, DT, MAX_HP, MAX_ARMOR, MAX_ATTACK, MAX_SUPPORT, GOAL } from './sim.js';
import { createView, heroSheet, TEAM } from './render.js';
import { createPad } from './pad.js';
import { createShop } from './shop.js';
import { createDemo } from './demo.js';
import { createLessons } from './learn.js';

const tags = new Map();
const $ = id => document.getElementById(id), css = c => '#' + c.toString(16).padStart(6, '0');
const ROOM = 'skysprout-skirmish-', touch = matchMedia('(pointer: coarse)').matches;
const view = createView($('view'), touch);
let S = createGame(5), mode = 'menu', meId = null, peer = null, link = null, guests = [], snaps = [], lag = 0, tickNo = 0;
let events = [], mine = null;
const playing = () => mode !== 'menu' && mode !== 'demo';
const me = () => S.players.find(p => p.id === meId);
const inp = { l: false, r: false, u: false, f: false, g: false, d: false, a: 0, s: 0, z: 0, m: 0 }, mouse = { x: 0.5, y: 0, on: !touch };

// ---------- sound: tiny synth ----------
let ac, muted = false;
function blip(from, to, len, vol, type = 'triangle') {
  if (!ac || muted || vol < 0.004) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g).connect(ac.destination); o.start(); o.stop(t + len);
}
const blasterFile = fetch('sounds/blaster.mp3').then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).catch(() => null);
let blaster;
function shot(vol) {
  if (!ac || !blaster || muted || vol < 0.004) return;
  const s = ac.createBufferSource(), g = ac.createGain();
  s.buffer = blaster; g.gain.value = vol; s.connect(g).connect(ac.destination); s.start(0, 0.085); // the recording opens with 0.085 s of silence
}
function sound(e, v) {
  if (e.e === 'fire') shot(0.6 * v);
  if (e.e === 'burst') { const big = e.k === 2 ? 2 : 1; blip(170 / big, 38 / big, 0.45 * big, 0.3 * v, 'sawtooth'); blip(260 + e.k * 130, 90, 0.3, 0.12 * v); }
  if (e.e === 'punch') blip(190, 55, 0.11, 0.3 * v, 'square');
  if (e.e === 'slash') blip(2400, 500, 0.15, 0.1 * v, 'sawtooth');
  if (e.e === 'bounce') blip(330, 760, 0.12, 0.14 * v, 'sine');
  if (e.e === 'dodge') blip(700, 180, 0.16, 0.12 * v, 'sine');
  if (e.e === 'pop') blip(900, 200, 0.09, 0.2 * v, 'sine');
  if (e.e === 'boost') blip(420, 1050, 0.35, 0.14 * v, 'sine');
  if (e.e === 'catch' && e.id === meId) [523, 659, 880].forEach((f, i) => setTimeout(blip, i * 60, f, f, 0.14, 0.1));
  if (e.e === 'free' && e.held === 'ice') [2600, 1900, 3100, 1400].forEach((f, i) => setTimeout(blip, i * 45, f, f * 0.6, 0.12, 0.1 * v, 'square')); // glassy cracks
  if (e.e === 'free' && e.held === 'web') blip(900, 120, 0.22, 0.12 * v, 'sawtooth');
  if (e.e === 'ko' && e.ash) blip(140, 40, 1.1, 0.16 * v, 'sawtooth');
  else if (e.e === 'ko') blip(520, 70, 0.5, 0.2 * v, 'square');
}

// ---------- input ----------
const KEYS = { KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', KeyW: 'u', ArrowUp: 'u', Space: 'g', ShiftLeft: 'd', ShiftRight: 'd' };
function release() { for (const k of 'lrufgd') inp[k] = false; }
addEventListener('keydown', e => {
  if (mode === 'demo' && e.code === 'Escape') return closeDemo();
  if (!playing() || settings.open || shop.dialog.open || pad.editing || e.target.matches('input')) return;
  if (e.code === 'KeyM' && !e.repeat) muted = !muted;
  if (/^Digit[1-8]$/.test(e.code)) { const n = e.code[5] - 1; n < MAX_ATTACK ? pick('atk', n) : pick('sup', n - MAX_ATTACK); }
  if (e.code === 'KeyQ' && !e.repeat) cycle('atk', 1);
  if (e.code === 'KeyE' && !e.repeat) cycle('sup', 1);
  if (KEYS[e.code]) { inp[KEYS[e.code]] = true; e.preventDefault(); }
});
// choose which carried slug fires next
const slot = { atk: 's', sup: 'z' };
const pick = (bag, i) => { if (i < (me()?.[bag].length ?? 0)) inp[slot[bag]] = i; };
const cycle = (bag, d) => { const n = me()?.[bag].length; if (n) inp[slot[bag]] = (Math.min(inp[slot[bag]], n - 1) + d + n) % n; };
let wheelAt = 0;
addEventListener('wheel', e => { if (mode !== 'menu' && e.deltaY && performance.now() - wheelAt > 120) { wheelAt = performance.now(); cycle('atk', Math.sign(e.deltaY)); } });
for (const bag of ['atk', 'sup']) $(bag).addEventListener('pointerdown', e => { const s = e.target.closest('.slot'); if (s) pick(bag, [...$(bag).children].indexOf(s)); });
addEventListener('keyup', e => { if (KEYS[e.code]) inp[KEYS[e.code]] = false; });
addEventListener('blur', release);
addEventListener('contextmenu', e => { if (mode !== 'menu') e.preventDefault(); });
const canvas = $('view'), sticks = new Map(), up = { stick: false, fly: false }; // sticks: what each finger holds
const aiming = () => [...sticks.values()].some(s => s.aimed);
const pad = createPad((kind, e, [x, y]) => { // a control was touched
  if (e.pointerType === 'mouse') mouse.on = false;
  const s = { kind, x: kind === 'stick' ? x : e.clientX, y: kind === 'stick' ? y : e.clientY }; sticks.set(e.pointerId, s); drag(s, e);
  if (kind === 'dodge') inp.d = true; // the picture shows the wait, see hud()
  else if (kind === 'fly') { up.fly = inp.u = true; pad.state('fly', 'on'); } else if (kind !== 'stick') pad.state(kind, 'aim');
}, release);
canvas.addEventListener('pointerdown', e => {
  canvas.setPointerCapture(e.pointerId);
  if (e.pointerType === 'mouse') inp[e.button === 2 ? 'g' : 'f'] = true;
  else { mouse.on = false; sticks.set(e.pointerId, { kind: e.clientX < innerWidth / 2 ? 'stick' : 'open', x: e.clientX, y: e.clientY }); } // bare screen works too: left half moves, right half aims
});
function drag(s, e) {
  const dx = e.clientX - s.x, dy = s.y - e.clientY;
  if (s.kind === 'stick') {
    inp.l = dx < -14; inp.r = dx > 14; up.stick = dy > 18 && dy > Math.abs(dx) * 0.4; inp.u = up.stick || up.fly; pad.knob(dx, -dy); // walking is not flying
    if ((inp.l || inp.r) && !aiming() && Math.cos(inp.a) * dx < 0) inp.a = Math.PI - inp.a; // face the way you walk
  } else if (s.kind !== 'fly' && s.kind !== 'dodge' && Math.hypot(dx, dy) > 14) { inp.a = Math.atan2(dy, dx); s.aimed = true; }
}
addEventListener('pointermove', e => { // on the window, so aim keeps tracking over the HUD
  const s = sticks.get(e.pointerId); if (s) return drag(s, e);
  if (e.pointerType === 'mouse') { mouse.on = true; mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = 1 - e.clientY / innerHeight * 2; }
});
function shoot(key, kind) { // held until the blaster is ready, so a quick second tap is not lost
  inp[key] = true; pad.state(kind, 'on');
  setTimeout(() => { inp[key] = false; pad.state(kind, ''); }, 90 + Math.max(0, me()?.cd ?? 0) * 1000);
}
function lift(e) {
  const s = sticks.get(e.pointerId); sticks.delete(e.pointerId);
  if (!s) { if (e.pointerType === 'mouse') inp.f = inp.g = false; return; }
  if (s.kind === 'stick') { inp.l = inp.r = up.stick = false; inp.u = up.fly; pad.knob(0, 0); return; }
  if (s.kind === 'dodge') { setTimeout(() => { inp.d = false; }, 90); return; } // long enough for a quick tap to reach the host
  if (s.kind === 'fly') { up.fly = false; inp.u = up.stick; pad.state('fly', ''); return; }
  const kind = s.kind === 'open' ? 'fire' : s.kind; pad.state(kind, '');
  if (e.type === 'pointerup' && (s.aimed || s.kind !== 'open')) shoot(kind === 'sup' ? 'g' : 'f', kind); // lift the aiming thumb to fire; a plain tap fires where you already aim
}
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);

// ---------- settings ----------
const settings = $('settings'), paused = () => mode === 'solo' && (settings.open || shop.dialog.open || pad.editing); // online matches cannot stop for one player
const shop = createShop(n => { inp.m = n; }, () => [659, 880, 1319].forEach((f, i) => setTimeout(blip, i * 70, f, f, 0.18, 0.12)));
$('shopButton').onclick = () => { release(); shop.open(); };
$('gear').onclick = () => { release(); $('sound').checked = !muted; settings.showModal(); };
$('sound').onchange = () => { muted = !$('sound').checked; };
$('settingsDone').onclick = () => settings.close();
settings.addEventListener('click', e => { if (e.target === settings) settings.close(); }); // outside the card

// ---------- match flow ----------
const playerName = () => $('name').value.trim().slice(0, 14) || 'Warden';
const picked = name => Number(document.querySelector(`[name=${name}]:checked`)?.value ?? 0), myHero = () => picked('hero'), demo = () => createGame(5, 'medium', picked('map')); // the match behind the menu
function say(text) { $('status').textContent = text; }
function show(next) {
  mode = next; document.body.dataset.mode = next; release();
  inp.s = inp.z = 0; view.reset(); view.aimLine(null); gifted = false; tags.forEach(t => t.remove()); tags.clear(); // ids start again in every match
  if (next !== 'menu') document.activeElement?.blur();
}
function leave(message = '') {
  peer?.destroy(); peer = link = mine = null; guests = []; snaps = []; meId = null;
  S = demo(); $('room').textContent = ''; $('feed').replaceChildren(); show('menu'); say(message);
}
function begin(next, bots) {
  S = createGame(bots, $('level').value, picked('map')); meId = addPlayer(S, playerName(), myHero()).id; show(next);
}
function listen() { // browsers allow sound only after a click
  if (!ac) { ac = new AudioContext(); blasterFile.then(b => b && ac.decodeAudioData(b)).then(b => { blaster = b; }).catch(() => {}); }
  ac.resume();
}
function wake() {
  listen();
  if (touch) document.documentElement.requestFullscreen?.().then(() => screen.orientation.lock('landscape')).catch(() => {}); // phones play sideways and full screen where they allow it
  try { localStorage.setItem('skysprout-name', $('name').value); localStorage.setItem('skysprout-hero', myHero()); localStorage.setItem('skysprout-map', picked('map')); } catch { /* private mode */ }
}
const bots = () => Number($('bots').value);
$('solo').onclick = () => { wake(); peer?.destroy(); peer = null; begin('solo', bots()); if (!bots()) { Object.assign(me(), { x: 6, y: 0 }); addDummy(S); } }; // no bots: practice on a dummy
$('bots').onchange = () => { $('solo').textContent = bots() ? 'Play with bots' : 'Practice on a dummy'; };
addEventListener('pageshow', () => $('bots').onchange()); // the browser may bring back an earlier choice
$('leave').onclick = () => { settings.close(); leave(); };

// ---------- slug demo: a card in the menu shows its slug at work ----------
let trial = null, cameFrom = null;
function openDemo(k, card) {
  listen(); cameFrom = { card, top: $('menu').scrollTop };
  trial = createDemo(k, picked('map'), myHero()); S = trial.S; meId = trial.me.id;
  $('demoPic').src = view.portraits[k]; $('demoForm').src = view.formPics[k]; $('demoName').textContent = `${KINDS[k].name} becomes ${KINDS[k].form}`;
  show('demo'); $('demoClose').focus({ focusVisible: false });
}
function closeDemo() { leave(); trial = null; $('menu').scrollTop = cameFrom.top; cameFrom.card.focus({ preventScroll: true, focusVisible: false }); }
$('demoClose').onclick = closeDemo;

// ---------- online rooms ----------
const PROBLEMS = { 'peer-unavailable': 'No room with that code. Check it with your friend.', network: 'Cannot reach the matchmaking service. Check your connection.', 'browser-incompatible': 'This browser cannot open online rooms.' };
const LOST = 'Could not connect. A strict network may be blocking it.';
const ready = () => { wake(); if (!window.Peer) say('Online play did not load. Check your connection and reload.'); return !!window.Peer; };
$('host').onclick = () => {
  if (!ready()) return;
  const code = Array.from(crypto.getRandomValues(new Uint8Array(5)), n => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[n % 31]).join('');
  say('Opening a room…'); openRoom(code, 'Room code: ' + code);
};
// Quick match: a few rooms everyone on this site knows. Open the first; if someone already runs it, join them; if it is full, go on to the next.
// Opening comes first because a taken name is refused at once, while asking for a room that does not exist takes 5 seconds.
// shortcut: a player can open room 1 while room 2 has space, list rooms on a server if that splits people up.
const OPEN = Array.from({ length: 6 }, (_, i) => `open-${location.hostname.replace(/[^a-z0-9]+/gi, '-') || 'local'}-${i + 1}`);
function quick(n = 0) {
  if (n >= OPEN.length) return leave('Every open game is full. Try again soon.');
  say('Looking for a game…');
  openRoom(OPEN[n], 'Open game: others can join', () => joinRoom(OPEN[n], 'Open game', 12000, why => quick(why === 'missing' ? n : n + 1)));
}
$('quick').onclick = () => { if (ready()) quick(); };
function openRoom(id, label, taken) { // `taken`: what to do when someone else runs it
  peer?.destroy();
  const host = peer = new Peer(ROOM + id);
  host.on('open', () => { if (peer !== host) return; if (mode === 'menu') begin('host', bots()); $('room').textContent = label; });
  host.on('error', e => { if (peer !== host || mode !== 'menu') return; host.destroy(); if (e.type === 'unavailable-id' && taken) return taken(); say(PROBLEMS[e.type] ?? 'Could not open a room. Try again.'); });
  host.on('connection', c => c.on('open', () => {
    const p = addPlayer(S, String(c.metadata?.name ?? '').trim().slice(0, 14) || 'Friend', c.metadata?.hero);
    if (!p) { c.send({ full: true }); return setTimeout(() => c.close(), 500); }
    const guest = { c, id: p.id, heard: performance.now() }; guests.push(guest);
    c.send({ you: p.id });
    c.on('data', d => {
      guest.heard = performance.now();
      const q = S.players.find(p => p.id === guest.id);
      if (!q || !d || !Number.isFinite(d.a)) return; // guests are untrusted: accept only buttons and an angle
      q.inp = { l: !!d.l, r: !!d.r, u: !!d.u, f: !!d.f, g: !!d.g, d: !!d.d, m: Number.isInteger(d.m) && MODS[d.m] ? d.m : 0, a: d.a, s: [0, 1, 2, 3, 4].includes(d.s) ? d.s : 0, z: [0, 1, 2].includes(d.z) ? d.z : 0 };
    });
    c.on('close', () => drop(guest));
  }));
};
function drop(guest) {
  guests = guests.filter(g => g !== guest); guest.c.close();
  S.players = S.players.filter(p => p.id !== guest.id);
}
$('joinForm').onsubmit = e => {
  e.preventDefault(); if (!ready()) return;
  const code = $('code').value.trim().toUpperCase(); if (code.length !== 5) return say('Room codes have 5 characters.');
  say('Joining…'); joinRoom(code, 'Room code: ' + code, 15000, why => leave(why === 'full' ? 'That room is full.' : why === 'late' ? LOST : PROBLEMS['peer-unavailable']));
};
function joinRoom(id, label, patience, none) { // `none(why)` runs when the room does not take us in: full, missing or late
  peer?.destroy(); link = null;
  const guest = peer = new Peer(), give = why => { clearTimeout(late); if (peer === guest && mode === 'menu') none(why); };
  const late = setTimeout(give, patience, 'late');
  guest.on('error', err => { if (err.type === 'peer-unavailable') return give('missing'); clearTimeout(late); if (peer === guest) leave(PROBLEMS[err.type] ?? 'The connection failed. Try again.'); });
  guest.on('open', () => {
    const c = guest.connect(ROOM + id, { metadata: { name: playerName(), hero: myHero() } });
    c.on('data', d => {
      if (peer !== guest) return;
      if (d.full) return give('full');
      if (d.you) { clearTimeout(late); link = c; meId = d.you; snaps = []; return; }
      if (!link) return;
      snaps.push(d); if (snaps.length > 2) snaps.shift(); lag = 0;
      d.ev.forEach(play);
      if (mode === 'menu') { show('guest'); $('room').textContent = label; }
    });
    c.on('close', () => { if (peer === guest && link === c) leave('The host closed the room.'); });
  });
}

const round = (k, v) => typeof v === 'number' ? Math.round(v * 100) / 100 : v;
function broadcast() {
  const { players, drops, shots, patches, time, phase, map } = S;
  const snap = JSON.parse(JSON.stringify({ players: players.map(({ ai, ...p }) => p), drops, shots, patches, time, phase, map, ev: events }, round));
  for (const g of guests) if (g.c.open) g.c.send(snap);
}
function tick() {
  tickNo++;
  if (mode === 'demo') { trial.tick(); S.ev.forEach(play); S.ev = []; return; }
  if (mode === 'guest') {
    if (tickNo % 2 === 0 && link?.open) link.send(inp);
    const real = snaps.at(-1)?.players.find(p => p.id === meId);
    if (!real) return;
    if (!mine || real.dead || Math.hypot(real.x - mine.x, real.y - mine.y) > 4) mine = { ...real };
    const { x, y, vx, vy, dodge, roll } = mine;
    mine = { ...real, x, y, vx, vy, dodge, roll, ground: mine.ground, inp: { ...inp } };
    if (!real.dead) { movePlayer(mine, DT); mine.x += (real.x - mine.x) * 0.04; mine.y += (real.y - mine.y) * 0.04; } // predict, then ease to the host's truth
    return;
  }
  const p = me(); if (p) p.inp = { ...inp };
  step(S); S.ev.forEach(play); events.push(...S.ev); S.ev = [];
  if (mode === 'host' && tickNo % 3 === 0) {
    broadcast();
    for (const g of [...guests]) if (performance.now() - g.heard > 8000) drop(g);
  }
  if (tickNo % 3 === 0) events = [];
}
// A worker clock keeps the host's match running when its tab is in the background.
let last = performance.now(), owed = 0;
new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),8)']))).onmessage = () => {
  const now = performance.now(); owed = Math.min(0.2, owed + (now - last) / 1000); last = now;
  if (paused()) owed = 0;
  while (owed >= DT) { owed -= DT; tick(); }
};

function guestState(dt) {
  const [a, b] = [snaps[0], snaps.at(-1)]; lag += dt;
  const t = Math.min(1, lag / 0.05), mix = key => b[key].map(o => {
    const from = a[key].find(q => q.id === o.id);
    return from && Math.abs(from.x - o.x) < 5 ? { ...o, x: from.x + (o.x - from.x) * t, y: from.y + (o.y - from.y) * t } : o;
  });
  return { ...b, players: mix('players').map(p => p.id === meId && mine ? mine : p), drops: mix('drops'), shots: mix('shots') };
}

// ---------- HUD ----------
function el(tag, cls, text = '') { const n = document.createElement(tag); n.className = cls; n.textContent = text; return n; }
function play(e) {
  const p = me(), v = p ? Math.max(0, 1 - Math.hypot(e.x - p.x, e.y - p.y) / 26) : 0.3;
  view.event(e, v); if (mode !== 'menu') sound(e, v);
  if (e.e === 'ko' && e.to && e.to === meId && playing()) { shop.earn(e.coins); const pop = el('li', 'gain', '+' + e.coins + ' coins'); $('feed').append(pop); setTimeout(() => pop.remove(), 2500); }
  if (e.e === 'ko' && playing()) {
    const row = el('li', ''); row.append(e.by ? el('b', '', e.by) : '', e.by ? ' knocked out ' : '', el('b', '', e.who), e.by ? '' : ' took a tumble');
    $('feed').append(row); setTimeout(() => row.remove(), 4500); if ($('feed').children.length > 4) $('feed').firstChild.remove();
  }
}
function hud() {
  for (const p of S.players) {
    let t = tags.get(p.id);
    if (!t) { t = el('div', 'tag'); t.append(el('span', '', p.name), el('i', 'life')); t.style.setProperty('--c', css(TEAM[p.color])); $('tags').append(t); tags.set(p.id, t); }
    const [x, y] = view.project(p.x, p.y + 2.5);
    t.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`; t.hidden = p.dead > 0 || mode === 'menu'; t.lastChild.style.setProperty('--h', p.hp / MAX_HP * 100 + '%');
  }
  for (const [id, t] of tags) if (!S.players.some(p => p.id === id)) { t.remove(); tags.delete(id); }
  if (mode === 'demo') $('demoSay').textContent = trial.part.say;
  const p = me(); if (!p || !playing()) return;
  $('hp').style.setProperty('--h', p.hp / MAX_HP * 100 + '%'); $('wind').style.width = p.fuel * 100 + '%';
  const wait = Math.max(0, p.dodge); $('roll').style.width = (1 - wait / DODGE_WAIT) * 100 + '%'; pad.state('dodge', wait > 0 ? 'wait' : ''); $('dodgeWait').textContent = wait > 0 ? wait.toFixed(1) : '';
  $('armor').style.width = p.armor / MAX_ARMOR * 100 + '%'; $('armorRow').hidden = p.armor <= 0;
  for (const [bag, max, sel, empty] of [['atk', MAX_ATTACK, p.inp.s, 'No attack slugs. Catch one falling from the sky'], ['sup', MAX_SUPPORT, p.inp.z, 'No support slugs']]) {
    const at = Math.min(sel, p[bag].length - 1), v = p[bag].join() + '/' + at; if ($(bag).dataset.v === v) continue;
    $(bag).dataset.v = v;
    $(bag).replaceChildren(...Array.from({ length: max }, (_, i) => { const k = p[bag][i], s = el('div', i === at ? 'slot on' : 'slot'); if (k !== undefined) { const im = new Image(); im.src = view.portraits[k]; im.alt = KINDS[k].name; s.append(im); } return s; }));
    $(bag + 'Next').textContent = at < 0 ? empty : KINDS[p[bag][at]].info;
  }
  const held = p.hold > 0 && p.held, left = t => ' ' + Math.ceil(t);
  $('state').textContent = p.dead ? '' : held ? { ice: 'Frozen', web: 'Trapped in a web', shock: 'Shocked', spin: 'Spinning' }[held] + left(p.hold) : p.drunk > 0 ? 'Dizzy' + left(p.drunk) : p.burn > 0 ? 'Burning' + left(p.burn) : p.bubble > 0 ? 'Bubble' + left(p.bubble) : '';
  const secs = Math.max(0, Math.ceil(S.time)), over = S.phase === 'over', order = [...S.players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  $('clock').textContent = over ? '0:00' : Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
  const key = order.map(q => q.id + ':' + q.kills).join(); if ($('board').dataset.v !== key) {
    $('board').dataset.v = key;
    $('board').replaceChildren(...order.map(q => { const r = el('li', q.id === meId ? 'me' : ''); r.style.setProperty('--c', css(TEAM[q.color])); r.append(el('span', '', q.name), el('b', '', q.kills)); return r; }));
  }
  $('banner').hidden = !over && !p.dead;
  $('banner').firstElementChild.textContent = over ? (order[0].id === meId ? 'You win the skirmish' : order[0].name + ' wins the skirmish') : 'Knocked out';
  $('banner').lastElementChild.textContent = (over ? 'Next match in ' + secs : 'Back in ' + Math.ceil(p.dead)) + '…';
}

// ---------- first-match hints ----------
const LEARNED = 'skysprout-learned';
let lessons, tipOn = '', praise = 0, gifted = false;
try { lessons = createLessons(JSON.parse(localStorage.getItem(LEARNED))); } catch { lessons = createLessons(); } // private mode or damaged
const HINTS = { // keys or a picture for a keyboard, the control's own picture for touch, and as few words as will do
  move: [['A', 'D'], 'stick', 'Move'], fly: [['W'], 'fly', 'Hold to fly'], catch: [[], '', 'Catch this slug'], fire: [['mouse'], 'fire', 'Aim and click', 'Drag to aim, let go'],
  goal: [[], '', `First to ${GOAL} knockouts wins`], dodge: [['Shift'], 'dodge', 'Dodge'], support: [['Space'], 'sup', 'Use your support slug'],
};
function hint(p, dt) {
  const live = playing() && p && S.phase === 'play' && !paused(), had = lessons.done.size, { tip = '', target, up } = live ? lessons.watch(p, S, dt) : {};
  if (lessons.done.size > had) { try { localStorage.setItem(LEARNED, JSON.stringify([...lessons.done])); } catch { /* private mode */ } if (lessons.done.has(tipOn) && tipOn !== 'goal') praise = 0.6; }
  if (tip === 'catch' && !target && !gifted && mode !== 'guest') { gifted = true; S.drops.push({ id: S.uid++, k: 0, x: Math.max(-33, Math.min(33, p.x + (Math.cos(p.inp.a) < 0 ? -4 : 4))), y: p.y + 7, down: false, life: 18 }); } // nobody waits for the first slug
  praise -= dt; const box = $('hint'), now = !live ? '' : praise > 0 ? tipOn : tip, by = document.body.classList.contains('touch');
  box.classList.toggle('ok', live && praise > 0);
  if (now !== tipOn || box.dataset.by !== String(by)) {
    tipOn = now; box.dataset.by = by; document.body.dataset.tip = now;
    if (now) { const [keys, pad, text, touchText = text] = HINTS[now]; let pic; if (by && pad || now === 'catch') { pic = new Image(); pic.src = by && pad ? `sprites/ui-${pad}.webp` : view.portraits[0]; pic.alt = ''; }
      box.replaceChildren(...pic ? [pic] : keys.map(k => el(k === 'mouse' ? 'i' : 'kbd', '', k === 'mouse' ? '' : k)), el('span', '', by ? touchText : text)); }
  }
  box.hidden = !now;
  const mark = $('mark'); mark.hidden = !target || praise > 0; if (mark.hidden) return;
  if (tip === 'catch') { const pic = box.querySelector('img'), src = view.portraits[target.k]; if (pic && pic.getAttribute('src') !== src) pic.src = src; }
  const [x, y] = view.project(target.x, target.y + up), cx = Math.max(40, Math.min(innerWidth - 40, x)), cy = Math.max(130, Math.min(innerHeight * (by ? 0.56 : 0.9), y)); // off the screen, or under the thumbs: wait at the edge and point there
  mark.style.transform = `translate(${cx}px,${cy}px) rotate(${Math.hypot(x - cx, y - cy) > 30 ? Math.atan2(y - cy, x - cx) - Math.PI / 2 : 0}rad)`;
}
$('tipsAgain').onclick = () => { lessons.reset(); try { localStorage.removeItem(LEARNED); } catch { /* private mode */ } settings.close(); };

// ---------- start ----------
for (const kind of ['attack', 'support']) $(kind).replaceChildren(...KINDS.flatMap((k, i) => {
  if (!!k.support !== (kind === 'support')) return [];
  const li = el('li', ''), card = el('button', ''), art = el('span', 'art'), pics = [view.formPics[i], view.portraits[i]].map((src, n) => { const im = new Image(); im.src = src; im.alt = n ? k.name : k.form; return im; });
  art.style.setProperty('--c', css(k.color)); art.append(...pics); card.append(art, el('b', '', k.name), el('span', '', k.info)); card.onclick = () => openDemo(i, card); li.append(card); return [li];
}));
$('heroes').append(...HEROES.map((name, i) => {
  const card = el('label', ''), radio = el('input', ''), pic = el('i', ''); Object.assign(radio, { type: 'radio', name: 'hero', value: i, checked: i === 0 });
  pic.style.backgroundImage = `url(${heroSheet(i)})`; card.append(radio, pic, el('span', '', name)); return card;
}));
$('maps').append(...MAPS.map((name, i) => {
  const card = el('label', ''), radio = el('input', ''), pic = el('i', ''); Object.assign(radio, { type: 'radio', name: 'map', value: i, checked: i === 0 });
  pic.style.backgroundPosition = i / (MAPS.length - 1) * 100 + '% 0'; card.append(radio, pic, el('span', '', name)); return card;
}));
$('maps').onchange = () => { S.map = picked('map'); }; // the menu shows the level behind it
$('goal').textContent = GOAL;
try { $('name').value = localStorage.getItem('skysprout-name') ?? ''; document.querySelector(`[name=hero][value="${Number(localStorage.getItem('skysprout-hero'))}"]`).checked = true; document.querySelector(`[name=map][value="${Number(localStorage.getItem('skysprout-map'))}"]`).checked = true; } catch { /* private mode */ }
try { if (localStorage.getItem('skysprout-name') === null) $('level').value = 'easy'; } catch { /* private mode */ } // a gentle first match
S = demo();
if (window.claude) document.body.classList.add('no-online'); // artifact pages block WebRTC
show('menu');
let shown = performance.now();
view.renderer.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min(0.1, (now - shown) / 1000); shown = now;
  if (mode === 'guest' && snaps.length) S = guestState(dt);
  const p = me();
  if (p && mouse.on) { const at = view.aimPoint(mouse.x, mouse.y); if (at) inp.a = Math.atan2(at.y - p.y - 0.95, at.x - p.x); }
  const alive = mode !== 'menu' && p && !p.dead, felt = mode === 'demo' ? trial.foe : p, dizzy = alive && felt.drunk > 0; // a demo shows what the foe would see
  view.aimLine(!alive ? null : aimPath(p) ?? (aiming() ? [[p.x, p.y], [p.x + Math.cos(inp.a) * 7, p.y + 0.95 + Math.sin(inp.a) * 7]] : null)); // a finger hides the target, so touch aiming always gets a line
  $('blind').style.opacity = alive ? Math.max(0, Math.min(mode === 'demo' ? 0.6 : 1, felt.blind / 0.25)) : 0; // solid white, fading at the end
  canvas.classList.toggle('dizzy', !!dizzy);
  view.draw(S, mode === 'menu' ? null : p, dt); hud(); hint(p, dt);
});
window.game = { get state() { return S; }, get mode() { return mode; }, get me() { return me(); }, get inp() { return inp; }, view };
