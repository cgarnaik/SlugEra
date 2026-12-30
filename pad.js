// On-screen controls: sized to the screen, shown when the device needs them, movable and resizable from Settings.
const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.min(Math.max(a, b), Math.max(a, v));
export const ORDER = ['stick', 'fire', 'fly', 'sup', 'dodge'];

// Where each control goes on a w x h screen: { stick: [centre x, centre y, width], ... }.
// `saved` holds the player's own places as fractions of the screen and a size multiplier. `edge` is the notch margin: [top, right, bottom, left].
export function layout(w, h, saved = {}, edge = [0, 0, 0, 0]) {
  const base = Math.min(clamp(Math.min(w, h) * 0.36, 104, 180), (w - edge[1] - edge[3] - 48) / 2.3), size = { stick: base, fire: base * 0.74, fly: base * 0.56, sup: base * 0.54, dodge: base * 0.54 };
  const m = 12, right = w - edge[1] - m, low = h - edge[2] - m, spots = {
    stick: [edge[3] + m + base / 2, low - base / 2], fire: [right - size.fire / 2, low - size.fire / 2],
    fly: [right - size.fire - 8 - size.fly / 2, low - size.fly / 2], sup: [right - size.sup / 2, low - size.fire - 8 - size.sup / 2],
    dodge: [right - size.fire - 8 - size.fly / 2, low - size.fly - 8 - size.dodge / 2],
  };
  return Object.fromEntries(ORDER.map(id => {
    const own = saved[id], d = clamp(size[id] * (own?.[2] ?? 1), 44, Math.min(w, h) * 0.8), [x, y] = own ? [own[0] * w, own[1] * h] : spots[id];
    return [id, [clamp(x, d / 2, w - d / 2), clamp(y, d / 2, h - d / 2), d]]; // always whole on the screen
  }));
}
// Saved settings come from storage, so anything odd falls back to the default.
export function tidy(raw) {
  const out = { mode: ['auto', 'on', 'off'].includes(raw?.mode) ? raw.mode : 'auto', wide: {}, tall: {} };
  for (const way of ['wide', 'tall']) for (const id of ORDER) { const v = raw?.[way]?.[id]; if (Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)) out[way][id] = [clamp(v[0], 0, 1), clamp(v[1], 0, 1), clamp(v[2], 0.5, 2.2)]; }
  return out;
}

// `press(id, event, centre)` runs when a control is touched, `change()` when the controls appear, hide or stop being edited.
export function createPad(press, change) {
  const pad = $('pad'), parts = Object.fromEntries(ORDER.map(id => [id, $('pad-' + id)])), knob = $('knob');
  let set = tidy(), touched = matchMedia('(pointer: coarse)').matches, spots = {}, hold = null; // auto: the main pointer decides first, then whatever is used last
  try { set = tidy(JSON.parse(localStorage.getItem('skysprout-pad'))); } catch { /* private mode or damaged */ }
  const save = () => { try { localStorage.setItem('skysprout-pad', JSON.stringify(set)); } catch { /* private mode */ } };
  const way = () => innerWidth >= innerHeight ? 'wide' : 'tall', shown = () => set.mode === 'on' || (set.mode === 'auto' && touched);
  function place() {
    const css = getComputedStyle(pad), edge = ['Top', 'Right', 'Bottom', 'Left'].map(s => parseFloat(css['padding' + s]) || 0);
    spots = layout(innerWidth, innerHeight, set[way()], edge);
    const usual = layout(innerWidth, innerHeight, {}, edge), from = usual.stick[0] + usual.stick[2] / 2 + 8, to = usual.fly[0] - usual.fly[2] / 2 - 8; // the slug bars fill the gap between the thumbs
    document.body.style.setProperty('--kit', Math.min(380, to - from) + 'px'); document.body.style.setProperty('--mid', (from + to) / 2 - edge[3] + 'px');
    for (const id of ORDER) { const [x, y, d] = spots[id]; Object.assign(parts[id].style, { width: d + 'px', height: d + 'px', transform: `translate(${x - d / 2}px,${y - d / 2}px)` }); }
  }
  function refresh() { document.body.classList.toggle('touch', shown()); $('padMode').value = set.mode; $('padNow').textContent = set.mode === 'auto' ? (touched ? 'Touch screen found: shown' : 'Mouse and keyboard found: hidden') : ''; place(); change(); }
  const saw = touch => { if (touched !== touch) { touched = touch; refresh(); } };
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch') saw(true); }, true);
  addEventListener('keydown', e => { if (/^(Key[AWDQE]|Arrow)/.test(e.code) && document.body.dataset.mode !== 'menu') saw(false); });
  addEventListener('resize', place);

  for (const id of ORDER) parts[id].addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation(); parts[id].setPointerCapture(e.pointerId);
    const [x, y, d] = spots[id];
    if (!pad.classList.contains('edit')) return press(id, e, [x, y]);
    pad.append(parts[id]); // the one you touch comes to the front, so its corner is never covered
    if (!hold) hold = { id, pointer: e.pointerId, grip: e.target.matches('.grip'), dx: x - e.clientX, dy: y - e.clientY, far: Math.hypot(e.clientX - x, e.clientY - y) || 1, d, k: set[way()][id]?.[2] ?? 1 };
  });
  addEventListener('pointermove', e => {
    if (hold?.pointer !== e.pointerId) return;
    const [x, y, d] = spots[hold.id], w = innerWidth, h = innerHeight;
    set[way()][hold.id] = hold.grip ? [x / w, y / h, clamp(hold.k * Math.hypot(e.clientX - x, e.clientY - y) / hold.far, 0.5, 2.2)]
      : [clamp(e.clientX + hold.dx, d / 2, w - d / 2) / w, clamp(e.clientY + hold.dy, d / 2, h - d / 2) / h, hold.k];
    place();
  });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (hold?.pointer === e.pointerId) { hold = null; save(); } });

  const edit = on => { pad.classList.toggle('edit', on); document.body.classList.toggle('editing', on); hold = null; change(); };
  $('padMode').onchange = () => { set.mode = $('padMode').value; save(); refresh(); };
  $('padEdit').onclick = () => { $('settings').close(); edit(true); };
  $('padDone').onclick = () => edit(false);
  $('padReset').onclick = () => { set[way()] = {}; save(); place(); };
  refresh();
  return {
    shown, get editing() { return pad.classList.contains('edit'); },
    knob(dx, dy) { const r = (spots.stick?.[2] ?? 0) * 0.3, n = Math.hypot(dx, dy), k = n > r ? r / n : 1; knob.style.transform = `translate(${dx * k}px,${dy * k}px)`; },
    state(id, name) { parts[id].dataset.now = name; }, // '', 'aim' or 'on': picks the picture
  };
}
