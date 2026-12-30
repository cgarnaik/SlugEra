# Skysprout Skirmish

Catch slugs that fall from the sky and shoot them at bots or friends. Slugs are the only ammo: you hold 5 attack and 3 support slugs, and each transforms into a beast when fired.

- **Play:** `npm start`, then open http://localhost:5173 (needs internet for three.js and PeerJS)
- **Friends on your Wi-Fi:** they open `http://<your computer's IP>:5173`, you host, they type the room code
- **Friends elsewhere:** upload this folder to any static host (itch.io, Netlify, GitHub Pages) and share that link
- **Test:** `npm test` plays full bot matches without graphics

**Levels:** seven to pick from (`MAPS` in `sim.js`, their looks in `LOOKS` in `render.js`). They share the same ledges and differ in background, floor, trees and weather. `uv run art/levels/cut.py` makes their pictures from the sheets in `art/levels/`.

**Phones and tablets:** touch controls show by themselves, sized to the screen. Settings (the gear) can show or hide them, and move or resize each one. `pad.js` does this; `art/controls/cut.py` cuts the buttons. Touch devices also get less grass and weather and no shadows.

`sim.js` holds the rules, arena, slugs, difficulty levels and bots. `render.js` draws it. `main.js` has input, HUD, sound and online rooms.

`sprites/` holds the painted art the game loads. `art/` keeps the full-size originals and the scripts that made them; `art/sheets/` holds the cut-outs from the generated transformation sheets, which replace the older pictures of the same name. `art/characters/` has the five character sheets; `pack.py` there lists the pose and gun cut lines. Characters only change how a player looks. `art/effects/` has the hit effects sheet; `uv run art/effects/cut.py` turns it into `sprites/effects.webp`. `cut_vines.py` does the same for the mid-air thorn vines. `art/trees/` keeps 17 cut-out trees for other levels; list the ones a level uses in its `trees` in `LOOKS` in `render.js` and save them as `sprites/tree-<name>.webp`. Choosing 0 bots starts practice against a dummy.
# SlugEra
