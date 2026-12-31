# SlugEra: Skysprout Skirmish

A 2D arena shooter for the browser. Slugs fall from the sky, you catch them, and they are your only ammo. Fire one and it transforms into a beast in mid-air. Play against bots, or with friends using a room code.

# How to play

## Start the game

You need Node.js, Python 3 and an internet connection (three.js and PeerJS load from a CDN).

```
npm start
```

Then open http://localhost:5173.

- **Alone:** choose 1 to 7 bots and Easy, Medium or Hard. Choose 0 bots to practise on a dummy.
- **Quick match:** joins an open game with other people on the same site, or opens one with your bots until someone arrives.
- **Friends on your Wi-Fi:** they open `http://<your computer's IP>:5173`. You press **Host for friends** and they type your 5-character room code.
- **Friends elsewhere:** upload this folder to any static host (GitHub Pages, Netlify, itch.io) and share the link.

## Goal

The first to 12 knockouts wins, or whoever leads after 4 minutes. A match holds up to 8 players. You come back 3 seconds after a knockout, without your slugs and safe for the first 2 seconds.

## Controls

| Action | Keyboard and mouse | Phone or tablet |
|---|---|---|
| Move | A and D, or left and right arrows | Stick |
| Jump and fly | Hold W or up arrow | Push the stick up, or the jetpack button |
| Aim | Mouse, in any direction | Drag the Fire button |
| Fire an attack slug | Left click | Let go of Fire |
| Use a support slug | Space or right click | Green slug button |
| Choose a slug | 1 to 5 attack, 6 to 8 support, Q, E or the mouse wheel | Tap the slug |
| Dodge | Shift | Dodge button |
| Mute | M | |

Touch controls appear by themselves on touch screens. The gear opens the settings, where you can show or hide them, and move or resize each button.

Your first match teaches these one at a time with small picture hints, and an arrow points at the slug to catch and the foe to hit. The settings can show them again.

## Tips

- You carry 5 attack slugs and 3 support slugs. Each one is a single shot.
- **Jetpack:** a full tank flies for about 6 seconds. It refills in about 1 second on the ground, or 4.5 seconds in the air.
- **Dodge:** nothing can hit you for 0.2 seconds, then you wait until 1.5 seconds have passed.
- Bubble, armour and healing slugs fly straight up and come back down. Stay underneath to catch them, or someone else might.
- Boomgill's blast can hurt you too.

## Attack slugs

Tap a slug's card in the menu to watch it transform, hit the ground and hit a dummy.

Everyone has 100 health. Damage is for a direct hit with the standard blaster.

| Slug | Name | Beast | Beast name | What it does | Damage |
|---|---|---|---|---|---|
| <img src="sprites/slug0.webp" width="64" alt=""> | **Cinderfrill** | <img src="sprites/form0.webp" width="110" alt=""> | Blazeray | Fire: burns foes for 3 seconds | 40 |
| <img src="sprites/slug1.webp" width="64" alt=""> | **Voltplume** | <img src="sprites/form1.webp" width="110" alt=""> | Stormcoil | Electric: shocks foes still for 2 seconds | 30 |
| <img src="sprites/slug2.webp" width="64" alt=""> | **Boomgill** | <img src="sprites/form2.webp" width="110" alt=""> | Magmaroar | Blast: a huge explosion | 60 |
| <img src="sprites/slug3.webp" width="64" alt=""> | **Knucklefin** | <img src="sprites/form3.webp" width="110" alt=""> | Ironclaw | Punch: 5 to 8 hits, more when closer | 11 a hit |
| <img src="sprites/slug4.webp" width="64" alt=""> | **Longsight** | <img src="sprites/form4.webp" width="110" alt=""> | Needlejet | Sniper: aim line, bounces off 3 walls | 62 |
| <img src="sprites/slug5.webp" width="64" alt=""> | **Gustmantle** | <img src="sprites/form5.webp" width="110" alt=""> | Galewhorl | Tornado: spins foes for 2 seconds | 24 |
| <img src="sprites/slug6.webp" width="64" alt=""> | **Razorfrond** | <img src="sprites/form6.webp" width="110" alt=""> | Scythewing | Cutter: slices through every foe | 44 |
| <img src="sprites/slug7.webp" width="64" alt=""> | **Thornfoot** | <img src="sprites/form7.webp" width="110" alt=""> | Bramblehide | Thorn: leaves a thorn patch | 42 |

## Support slugs

| Slug | Name | Beast | Beast name | What it does | Damage |
|---|---|---|---|---|---|
| <img src="sprites/slug8.webp" width="64" alt=""> | **Springbell** | <img src="sprites/form8.webp" width="110" alt=""> | Boingbell | Bubble: slugs bounce off you for 20 seconds. Stay under it | – |
| <img src="sprites/slug9.webp" width="64" alt=""> | **Rimeback** | <img src="sprites/form9.webp" width="110" alt=""> | Glacierhorn | Ice: freezes a foe for 5 seconds | 8 |
| <img src="sprites/slug10.webp" width="64" alt=""> | **Silkfoot** | <img src="sprites/form10.webp" width="110" alt=""> | Loomstrider | Spider: webs a foe for 5 seconds | 6 |
| <img src="sprites/slug11.webp" width="64" alt=""> | **Glimmergill** | <img src="sprites/form11.webp" width="110" alt=""> | Flarelantern | Blind: white screen for 3 seconds | 4 |
| <img src="sprites/slug12.webp" width="64" alt=""> | **Dizzybell** | <img src="sprites/form12.webp" width="110" alt=""> | Swirlcap | Dizzy: drunk controls for 8 seconds | 4 |
| <img src="sprites/slug13.webp" width="64" alt=""> | **Shellback** | <img src="sprites/form13.webp" width="110" alt=""> | Bulwark | Armour: extra health bar. Stay under it | – |
| <img src="sprites/slug14.webp" width="64" alt=""> | **Honeygill** | <img src="sprites/form14.webp" width="110" alt=""> | Sunshell | Healer: full health. Stay under it | – |

## Coins and blaster mods

A knockout earns 100 coins (the dummy gives 10). Coins and mods are saved in your browser. A mod is yours for good, and you can fit one at a time.

| | Mod | Effect | Price |
|---|---|---|---|
| <img src="sprites/mod1.webp" width="56" alt=""> | **Twin Barrel** | One slug fires as two, side by side. Each does 65% damage | 1200 |
| <img src="sprites/mod2.webp" width="56" alt=""> | **Accelerator** | Slugs fly 60% faster and hit 15% harder | 800 |
| <img src="sprites/mod3.webp" width="56" alt=""> | **Slug Magnet** | Pulls in slugs near you that you have room for | 500 |
| <img src="sprites/mod4.webp" width="56" alt=""> | **Seeking Chip** | Fired slugs curve towards the nearest foe | 1500 |

## Characters and levels

There are five characters: Marksman, Juggernaut, Outlaw, Engineer and Warrior. They look different but play the same.

There are seven levels: Glowing Cavern, Magma Forge, Frostbite Cavern, Bramble Jungle, Lightning Ridge, Underworld Citadel and Golden Orchard. They share the same platforms and differ in background, floor, trees and weather.

# How I built it

The game is plain JavaScript modules with no build step. [three.js](https://threejs.org) draws it and [PeerJS](https://peerjs.com) connects players.

| File | What it does |
|---|---|
| `sim.js` | Rules, physics, slugs and bots. No graphics, so tests can run whole matches |
| `render.js` | Draws everything: levels, characters, effects, weather, camera |
| `main.js` | Input, on-screen bars, sound, game clock, online rooms |
| `demo.js` | The short scenes that open from the slug cards in the menu |
| `learn.js` | First-match hints |
| `pad.js` | Touch controls |
| `shop.js` | Coins, buying and fitting mods |
| `index.html` | The page and its styles |
| `serve.py` | Small local web server |
| `test.mjs` | Rules tests and full bot matches |
| `sprites/`, `sounds/` | The files the game loads |
| `art/` | Original picture sheets and the Python scripts that cut them |

## Physics

I wrote the physics myself; there is no physics engine. One unit is one metre.

- **Fixed steps:** the rules always advance 1/60 of a second at a time, so the game plays the same at any frame rate.
- **Collisions:** players and platforms are upright boxes (AABB). Sideways movement is solved first, then up and down, so you slide along walls and land cleanly.
- **Movement:** you speed up quickly on the ground (80 m/s²) and slower in the air (42 m/s²), up to 9 m/s. Anything faster, such as a knockback, fades slowly.
- **Gravity and jetpack:** gravity is 26 m/s² and falling tops out at 22 m/s. The jetpack pushes up at 50 m/s², up to 10.5 m/s, and burns fuel.
- **Fast slugs:** each slug moves in small sub-steps of at most 0.35 m, so it can't pass through a wall or a player between frames.
- **Bounces:** Longsight flips its sideways or upward speed at each wall. Its aim line uses the same code as the shot, so the line is always right.
- **Bubble:** a slug that hits the bubble flies straight back at whoever fired it, and then belongs to the player inside.
- **Blasts:** hits push players away. In large blasts the damage falls by up to half towards the edge.
- **Knucklefin:** the number of punches depends on how far the slug was fired: 8 up close, 5 from about 8.5 m.
- **Seeking Chip:** turns a slug by a limited angle each step, towards the nearest foe that is ahead and in view.

## Bots

- A bot re-plans a few times a second: fetch a slug, chase a foe, or heal.
- It checks for a clear line of sight before firing, and aims where the target will be.
- Difficulty changes its aim error, turning speed, planning time and how often it fires.
- Hard bots predict which slugs will hit them, dodge about 6 in 10 of those, and carry a random blaster mod.

## Online play

- **The host decides:** one player's browser runs the real match. The others send only their buttons and aim, about 30 times a second, and the host checks everything it receives.
- **Quick match:** six shared room names for each site. The game tries to open the first. If someone already runs it, you join them; if it is full, it tries the next.
- **Snapshots:** the host sends the state of the match 20 times a second, and each guest's screen blends between the last two.
- **Prediction:** a guest moves their own character at once with the same movement code, then eases towards the host's position. This hides the delay.
- **Background tabs:** the clock runs in a Web Worker, so the match keeps going when the host switches tabs.
- PeerJS's public server introduces the players, then they connect directly over WebRTC. A strict network can block this.

## Graphics

- **2.5D:** painted cut-outs stand in a 3D scene with a perspective camera. The play itself is flat.
- **Parallax:** each background moves more slowly than the platforms, so it looks far away. Golden Orchard uses separate sky, mountain and hill layers.
- **Platforms:** each block is a 3D box reshaped by code. Rims are rounded, and overlapping sine waves make the rock uneven. Brick and metal get only a small bevel.
- **No flicker:** blocks on the ground sit behind its front face, because two surfaces in one plane blink (z-fighting). Their shade is painted into the ground's own colours instead of being a layer on top.
- **Lighting:** toon shading with four light steps, coloured fog for each level, and real shadows from characters and slugs.
- **Grass:** thousands of blades drawn in one call (instancing). A shader bends them in the wind and around players.
- **Particles:** one pool of 900 points. A shader draws each as a dot, flame, spark, shard, leaf or wind curl.
- **Burning to ash:** a shader chars the character, then dissolves it from the head down with a glowing edge.
- **Speed:** if frames get slow, the game lowers its drawing resolution. Touch devices also get no shadows, and less grass and weather.

## Wang tiles

A floor made of one repeated picture shows its repeats, and mirroring it makes butterfly patterns. The floors use Wang tiles instead. `art/levels/floors.py` builds them:

1. **Matching edges:** every tile edge has one of 3 "colours", and each colour is one strip of the painting. Two tiles that share a colour always join.
2. **Hidden seams (image quilting):** where two pieces overlap, the script finds the path where they differ least and cuts there.
3. **Best of many:** it tries 120 random middles for each pair of edges and keeps two good ones.
4. **An endless row:** it lays tiles side by side, avoids repeating a pair straight away, and joins the end to the start.
5. **Depth:** more rows of rock go below the top edge, each shifted sideways and joined the same way.
6. **Recolouring:** ice, lava and crystal share one plain rock, repainted in three colours by brightness.

Each result is saved as one picture 40 m long. The metal floor is a regular grid, so its plates are placed side by side without cutting.

## Sprites

The paintings were made with AI image generators, as single pictures and as sheets. The scripts in `art/` cut them out, clean them and save them as WebP. The whole `sprites/` folder is about 7 MB.

| Files in `sprites/` | What they are |
|---|---|
| `slug0` to `slug14` | The 15 slugs, in the order of the tables above |
| `form0` to `form14` | The beast each slug turns into |
| `hero-<name>` | One strip for each character: stand, two running poses, hit, win, gun arm, portrait |
| `dodge-<name>` | 9 frames for each character: 4 of a ground slide, 5 of a twist in the air |
| `effects` | Hit effects, 8 rows of 5 frames: fire, shock, wind, blast, punch, slash, thorn and ice, web |
| `vines` | 5 frames of the thorn vines that wrap a player |
| `bubble` | The bubble shield |
| `mod1` to `mod4` | Blaster mods on the gun |
| `gun1` to `gun4` | Blaster pictures in the shop |
| `coin`, `shop` | Shop pictures |
| `level-<name>` | Backgrounds: cavern, magma, frost, jungle, ridge, citadel |
| `sky`, `mountains`, `hills` | The three layers behind Golden Orchard |
| `levels` | Small level pictures for the menu |
| `floor-<name>-front`, `floor-<name>-top` | Wang tile floors: grass, lava, ice, crystal, metal, temple |
| `tree-<name>` | Trees: banyan, birch, bramble, crystal, emberwood, frost-spire, golden, jungle, lantern-willow, oak, snow-cedar |
| `weather` | 29 weather pictures: wind, snow, lightning, rain, leaves, hail, fog, sunbeams and sparkles |
| `ui-<name>` | Touch buttons, the gear and the shop button |

**How they are cut**

- **Background removal:** the rembg tool (isnet model) for most pictures, colour keys for flat backgrounds, and hand-traced outlines where neither worked.
- **Sprite sheets:** animation frames share one picture, and the game shows one cell at a time.
- **The gun arm** is its own cell on a pivot, so it can turn to the mouse in any direction.
- **Ice and web** close in two steps, then break open with their own frame and flying shards.

To cut a set again, use [uv](https://docs.astral.sh/uv/), for example:

```
uv run art/levels/floors.py lava
uv run art/dodge/cut.py
```

This works for `art/levels`, `art/dodge`, `art/effects`, `art/controls`, `art/shop` and `art/trees`. The scripts in `art/sheets` and `art/characters` are kept as a record of how those were cut, and need their paths changed to run again.

## Sound

The blaster is a recording (`sounds/blaster.mp3`). All other sounds are made live in the browser with Web Audio.

## Tests

```
npm test
```

This checks each slug, dodging, fuel, mods and bots, then plays full bot matches without graphics. It takes about 10 seconds.

## Adding things

- **A level:** add its name to `MAPS` in `sim.js` and its look to `LOOKS` in `render.js`.
- **A mod:** add it to `MODS` in `sim.js`, with its picture as the next `sprites/mod<number>.webp`.
- **A tree:** save it as `sprites/tree-<name>.webp` and list it in a level's `trees`. `art/trees/` holds 17 to choose from.
