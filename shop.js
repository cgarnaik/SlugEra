// Coins and blaster mods. Coins come from knockouts and stay in this browser.
import { MODS } from './sim.js';
const $ = id => document.getElementById(id), KEY = 'skysprout-shop';

// Saved data can be missing or damaged, so anything odd falls back to an empty purse.
export function tidyPurse(raw) {
  const owned = Array.isArray(raw?.owned) ? [...new Set(raw.owned)].filter(n => Number.isInteger(n) && n > 0 && n < MODS.length) : [];
  return { coins: Number.isSafeInteger(raw?.coins) && raw.coins > 0 ? raw.coins : 0, owned, on: owned.includes(raw?.on) ? raw.on : 0 };
}
// One tap on a mod: buy and fit it, fit it, or take it off. Returns false when there are too few coins.
export function choose(purse, n) {
  if (purse.owned.includes(n)) { purse.on = purse.on === n ? 0 : n; return true; }
  if (!MODS[n]?.price || purse.coins < MODS[n].price) return false;
  purse.coins -= MODS[n].price; purse.owned.push(n); purse.on = n; return true;
}

// shortcut: coins live in the player's browser and can be edited there, move them to a server if they ever cost money.
export function createShop(fit, bought) {
  let purse = tidyPurse(); const dialog = $('shop'), cards = [];
  const read = () => { try { purse = tidyPurse(JSON.parse(localStorage.getItem(KEY))); } catch { /* private mode or damaged: keep what we have */ } };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(purse)); } catch { /* private mode */ } };
  function refresh() {
    for (const c of document.querySelectorAll('.coins')) c.textContent = purse.coins.toLocaleString();
    cards.forEach(({ card, price, button }, i) => {
      const n = i + 1, own = purse.owned.includes(n), on = purse.on === n, short = MODS[n].price - purse.coins;
      card.classList.toggle('on', on); price.hidden = own; button.disabled = !own && short > 0;
      button.textContent = on ? 'Take off' : own ? 'Use' : short > 0 ? `${short.toLocaleString()} more` : 'Buy';
    });
    fit(purse.on);
  }
  MODS.forEach((mod, n) => {
    if (!n) return;
    const card = document.createElement('li'), add = (tag, text) => { const e = document.createElement(tag); e.textContent = text; card.append(e); return e; };
    add('b', mod.name); const pic = new Image(); pic.src = `sprites/gun${n}.webp`; pic.alt = ''; card.append(pic); add('p', mod.info);
    const price = add('span', mod.price.toLocaleString()), button = add('button', ''); price.className = 'price';
    button.onclick = () => { read(); const had = purse.owned.length; if (choose(purse, n)) { save(); if (purse.owned.length > had) bought(); } refresh(); };
    cards.push({ card, price, button }); $('mods').append(card);
  });
  $('shopClose').onclick = () => dialog.close();
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });
  read(); refresh();
  return { dialog, open() { read(); refresh(); dialog.showModal(); }, earn(n) { read(); purse.coins += n; save(); refresh(); } }; // read first: another tab may have spent some
}
