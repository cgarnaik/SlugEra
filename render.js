// Draws a match state: painted slugs, beasts and scenery from sprites/, everything else built from code.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BOXES, HEROES, KINDS, MAX_ARMOR, MODS, DODGE_WAIT, loaded, aimOf } from './sim.js';

export const TEAM = [0xff7a59, 0x2fa7a0, 0xf2b632, 0x8a6fd1, 0xe85d8a, 0x5a8fe0, 0x8fae3c, 0xf5efe0];
const UP = new THREE.Vector3(0, 1, 0);
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const hash = (x, y = 0, z = 0) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };

const ramp = new THREE.DataTexture(new Uint8Array([105, 165, 225, 255]), 4, 1, THREE.RedFormat);
ramp.needsUpdate = true;
const toon = (color, extra) => new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...extra });
const ink = new THREE.MeshBasicMaterial({ color: 0x3a2438, side: THREE.BackSide });
ink.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed += normal * 0.035;'); };

function part(parent, geo, mat, pos = [0, 0, 0], outline = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...pos);
  m.castShadow = true;
  if (outline) m.add(new THREE.Mesh(geo, ink));
  parent.add(m);
  return m;
}
const ball = (r, s = 18) => new THREE.SphereGeometry(r, s, 12);
const G = {
  tank: new THREE.CapsuleGeometry(0.14, 0.36, 5, 12), nozzle: new THREE.CylinderGeometry(0.08, 0.15, 0.16, 12), flame: new THREE.ConeGeometry(0.12, 0.8, 10).rotateX(Math.PI).translate(0, -0.4, 0),
  thread: new THREE.CylinderGeometry(0.012, 0.012, 1, 4).translate(0, 0.5, 0), tuft: ball(0.05, 6),
};
const M = { suit: toon(0x3f4258), flame: new THREE.MeshBasicMaterial({ color: 0xff9a3d }), core: new THREE.MeshBasicMaterial({ color: 0xfff3c0 }), white: toon(0xfffaf0) };

// ---------- slugs and their transformed beasts ----------
const SLUG_TRIM = [0xffa24d, 0xffe86b, 0xff7a3d, 0xffd9a0, 0xe8485f, 0x4fb8a8, 0x3d6f8f, 0xf27fb0, 0xfff3b0, 0xf2fbff, 0xd9c8f0, 0xff9d3d, 0x7fe0d2, 0xf2b632, 0xb5652a];
// trail shape per kind: 0 dot, 1 flame, 2 spark, 3 shard, 4 leaf, 5 curl
const TRAIL = [1, 2, 1, 5, 2, 5, 3, 4, 5, 3, 2, 2, 5, 3, 1];
// Joins a model into one mesh per kind of surface, so dozens of parasols stay cheap to draw.
const PAINT = toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), GLOW = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
function bake(model) {
  const lists = [[], [], []], out = new THREE.Group();
  model.updateMatrixWorld(true);
  model.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), n = g.attributes.position.count, c = o.material.color;
    for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
    g.applyMatrix4(o.matrixWorld);
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => [c.r, c.g, c.b][i % 3]), 3));
    lists[o.material === ink ? 2 : o.material.isMeshBasicMaterial ? 1 : 0].push(g);
  });
  lists.forEach((l, i) => { if (l.length) { const m = new THREE.Mesh(mergeGeometries(l), [PAINT, GLOW, ink][i]); m.castShadow = i === 0; out.add(m); } });
  return out;
}
// The dandelion parasol a falling slug hangs from.
const PARASOL = (() => {
  const g = new THREE.Group();
  part(g, G.thread, M.white, [0, 1.05, 0], false).scale.y = 0.9;
  for (let i = 0; i < 14; i++) {
    const t = part(g, G.thread, M.white, [0, 1.95, 0], false), d = V(Math.cos(i * 2.4), 0.25 + (i % 4) * 0.3, Math.sin(i * 2.4)).normalize();
    t.quaternion.setFromUnitVectors(UP, d); t.scale.y = 0.7;
    part(g, G.tuft, M.white, V(0, 1.95, 0).addScaledVector(d, 0.7).toArray(), false).scale.setScalar(1.6);
  }
  const out = bake(g); out.name = 'parasol'; return out;
})(), parasol = pip => pip.getObjectByName('parasol');
const art = (kind, k) => `sprites/${kind}${k}.webp`;
function painted(kind, k, height) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, fog: false, depthWrite: false })); // no depth: overlapping cut-outs must not slice each other
  mesh.material.color.setScalar(1.2); // lifts the dark slugs off the busy background
  mesh.material.map = new THREE.TextureLoader().load(art(kind, k), t => mesh.geometry.scale(height * t.image.width / t.image.height, height, 1).translate(0, kind === 'form' ? 0 : height / 2, 0));
  mesh.material.map.colorSpace = THREE.SRGBColorSpace; mesh.castShadow = true;
  return mesh;
}
const PIPS = KINDS.map((_, k) => new THREE.Group().add(painted('slug', k, 1.15), PARASOL.clone()));
const FORMS = KINDS.map((_, k) => painted('form', k, 2.05));
const makePip = k => PIPS[k].clone(); // clones share geometry, so endless drops do not fill GPU memory


// ---------- players: painted poses with a gun arm that turns to the mouse, and a jetpack in the team colour ----------
// Each sheet has 7 cells: stand, run, run, hit, win, gun arm, portrait. 124 x 104 sheet pixels a cell, CELL units a pixel.
export const heroSheet = h => `sprites/hero-${HEROES[h].toLowerCase()}.webp`;
const CELL = 0.0215, SHOULDER = [[11, 57], [-13, 37], [4, 55], [6, 46], [0, 47]]; // gun pivot from the feet, in sheet pixels
const cellGeo = (i, x, y) => { // x, y: the point of the cell that sits at the origin
  const g = new THREE.PlaneGeometry(124 * CELL, 104 * CELL).translate((62 - x) * CELL, (y - 52) * CELL, 0), uv = g.attributes.uv;
  for (let n = 0; n < 4; n++) uv.setX(n, (i + uv.getX(n)) / 7);
  return g;
};
const POSES = [0, 1, 2, 3, 4].map(i => cellGeo(i, 62, 102)), GUN = cellGeo(5, 20, 52);
const SKINS = HEROES.map((_, h) => {
  const map = new THREE.TextureLoader().load(heroSheet(h)); map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, fog: false });
});
const BUBBLE = new THREE.MeshBasicMaterial({ map: (t => { t.colorSpace = THREE.SRGBColorSpace; return t; })(new THREE.TextureLoader().load('sprites/bubble.webp')), transparent: true, depthWrite: false, fog: false });
// the fitted mod hangs on the gun
const MOD_GEO = new THREE.PlaneGeometry(0.62, 0.62), MOD_GLOW = [0, 0xffa23d, 0x5fe0ff, 0x58f0a0, 0xc070ff];
const MOD_SKINS = MODS.slice(1).map((_, i) => { const map = new THREE.TextureLoader().load(`sprites/mod${i + 1}.webp`, t => { const w = t.image.width, h = t.image.height; if (w > h) { t.repeat.y = w / h; t.offset.y = (1 - w / h) / 2; } else { t.repeat.x = h / w; t.offset.x = (1 - h / w) / 2; } }); map.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.08, side: THREE.DoubleSide, fog: false }); });
function makePlayer({ color, hero }) {
  const root = new THREE.Group(), body = new THREE.Group(), c = toon(TEAM[color]);
  root.add(body);
  const pose = new THREE.Mesh(POSES[0], SKINS[hero].clone()); // its own copy, so frost can tint one player
  pose.castShadow = true; body.add(pose);
  const pack = new THREE.Group(); pack.position.set(0.1, 0.1, -0.35); body.add(pack);
  const flames = [-0.1, 0.12].map(x => {
    part(pack, G.tank, c, [x - 0.5, 0.88, x]); part(pack, G.nozzle, M.suit, [x - 0.5, 0.52, x], false);
    const f = part(pack, G.flame, M.flame, [x - 0.5, 0.44, x], false); f.castShadow = false; part(f, G.flame, M.core, [0, 0, 0], false).scale.set(0.55, 0.6, 0.55); return f;
  });
  const arm = new THREE.Group(), gun = new THREE.Group(), [ax, ay] = SHOULDER[hero].map(v => v * CELL); arm.add(gun); root.add(arm);
  const held = new THREE.Mesh(GUN, SKINS[hero]); held.castShadow = true; gun.add(held); arm.position.set(ax, ay, 0.08);
  const shell = (geo, color, opacity) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false })); m.position.y = 0.95; m.visible = false; root.add(m); return m; };
  const guard = shell(new THREE.IcosahedronGeometry(1.3, 2), 0xffd35a, 0.22);
  const trap = hitMesh(ICE, 3, 1), blaze = hitMesh(FIRE, 0, 2.9); trap.position.z = 0.25; blaze.position.set(0, -0.2, 0.2); blaze.material.opacity = 0.8; root.add(trap, blaze);
  const mod = new THREE.Mesh(MOD_GEO, MOD_SKINS[0]); mod.visible = false; mod.position.set(0.95, -0.12, 0.04); gun.add(mod);
  const roll = new THREE.Mesh(ROLL_GEO[0], ROLLS[hero]); roll.castShadow = true; roll.visible = false; roll.position.z = 0.05; root.add(roll);
  const bubble = new THREE.Mesh(MOD_GEO, BUBBLE); bubble.position.set(0, 0.95, 0.5); bubble.visible = false; root.add(bubble);
  return { roll, bubble, mod, trap, blaze, guard, root, body, pose, ax, ay, gun, flames, arm, held: null, heldK: -1, walk: 0, up: 0, hp: 0, hurt: 0, caught: '', stuck: 0 };
}

// ---------- painted hit effects: art/effects/cut.py makes the sheet, 5 frames in each of 8 rows ----------
const HITS = new THREE.TextureLoader().load('sprites/effects.webp'); HITS.colorSpace = THREE.SRGBColorSpace;
const FIRE = 0, SHOCK = 1, WIND = 2, BLAST = 3, PUNCH = 4, SLASH = 5, THORN = 6, ICE = 6, WEB = 7, GROUND = [FIRE, WIND, THORN]; // these stand on their lower edge
const FRAMES = Array.from({ length: 8 }, (_, row) => Array.from({ length: 5 }, (_, i) => {
  const g = new THREE.PlaneGeometry(1, 1).translate(0, GROUND.includes(row) ? 0.5 : 0, 0), uv = g.attributes.uv;
  for (let n = 0; n < 4; n++) uv.setXY(n, (i + uv.getX(n)) / 5, (7 - row + uv.getY(n)) / 8);
  return g;
}));
const hitMesh = (row, frame, size) => { const m = new THREE.Mesh(FRAMES[row][frame], new THREE.MeshBasicMaterial({ map: HITS, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })); m.scale.setScalar(size); return m; };
const VINE_MAP = new THREE.TextureLoader().load('sprites/vines.webp'); VINE_MAP.colorSpace = THREE.SRGBColorSpace;
const VINES = [0, 1, 2, 3, 4].map(i => { const g = new THREE.PlaneGeometry(1, 1), uv = g.attributes.uv; for (let n = 0; n < 4; n++) uv.setX(n, (i + uv.getX(n)) / 5); return g; }); // sprout, growth, tangle, torn, leaves
const vineMesh = () => { const m = hitMesh(THORN, 0, 4.6); m.geometry = VINES[0]; m.material.map = VINE_MAP; return m; };
// slug: row, frames, size, seconds. The two mixed rows are thorn 0-1 and ice 2-4.
const BURSTS = { 0: [FIRE, [0, 1, 4], 5.5, 0.55], 1: [SHOCK, [0, 1], 4, 0.3], 2: [BLAST, [0, 1, 2, 3, 4], 6, 0.6], 5: [WIND, [0, 1, 2, 4], 5, 0.5], 7: [THORN, [0, 1], 4, 0.3], 9: [ICE, [2], 2.6, 0.25], 10: [WEB, [0, 1], 3, 0.3] };
// what a caught player wears: row, frames, frames a second, size, height
const CAUGHT = { shock: [SHOCK, [1, 2, 3, 2], 12, 3.3, 0.95], spin: [WIND, [0, 1, 2, 3], 12, 3.5, -0.2] };
// ice and web close in two steps: [frame, height] for the first second, then for the rest. 
const WRAP = { ice: [ICE, [2, -0.3], [3, -0.3]], web: [WEB, [1, 0.95], [3, 0.95]] };
// Dodging: painted frames from art/dodge/cut.py, 4 of a ground slide and then 5 of a twist in the air. [frame, seconds since the start it lasts until]
const ROLLS = HEROES.map(name => { const map = new THREE.TextureLoader().load(`sprites/dodge-${name.toLowerCase()}.webp`); map.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.04, side: THREE.DoubleSide, depthWrite: false, fog: false }); });
const ROLL_GEO = Array.from({ length: 9 }, (_, i) => { const g = new THREE.PlaneGeometry(3.41, 2.6).translate(0, i < 4 ? 1.12 : 1, 0), uv = g.attributes.uv; for (let n = 0; n < 4; n++) uv.setX(n, (i + uv.getX(n)) / 9); return g; });
const SLIDE = [[0, 0.07], [1, 0.14], [2, 0.22], [3, 0.42]], TWIST = [[4, 0.05], [5, 0.11], [6, 0.18], [7, 0.27], [8, 0.38]];
const rollFrame = p => { // undefined when the dodge has played out, or the player fires, is caught or takes off
  const age = DODGE_WAIT - p.dodge, slide = Math.abs(p.roll) === 2;
  if (p.dodge <= 0 || p.hold > 0 || (p.cd > 0.4 && age > 0.05) || (slide && age > 0.24 && (!p.ground || Math.abs(p.vx) > 9.5))) return undefined;
  return (slide ? SLIDE : TWIST).find(([, until]) => age < until)?.[0];
};
// A burnt player: chars, then crumbles from the head down with a glowing edge. `char` and `gone` run from 0 to 1.
function ashSkin(hero) {
  const m = SKINS[hero].clone(), u = m.userData.u = { char: { value: 0 }, gone: { value: 0 } };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = 'uniform float char,gone;\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float grain=fract(sin(dot(floor(vMapUv*vec2(434.,52.)),vec2(12.9898,78.233)))*43758.5453), edge=1.12-gone*1.3-(vMapUv.y+(grain-.5)*.2);
      if(edge<0.)discard;
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.33))*.3+.02+grain*.03),char);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.32,.04),step(.001,gone)*smoothstep(.09,.0,edge));`);
  };
  return m;
}

// ---------- landscape ----------
const NOISE = `
float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n2(p);p=p*2.03+7.;a*=.5;}return s;}`;
const time = { value: 0 };
const load = (name, done) => { const t = new THREE.TextureLoader().load(`sprites/${name}.webp`, done); t.colorSpace = THREE.SRGBColorSpace; return t; };

// A painted layer, mirrored sideways so its edges always meet.
function backdrop(name, z, width, bottom) {
  const map = new THREE.TextureLoader().load(`sprites/${name}.webp`), height = width * 9 / 16;
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = THREE.MirroredRepeatWrapping; map.repeat.x = 3; map.offset.x = 1;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(width * 3, height), new THREE.MeshBasicMaterial({ map, transparent: name !== 'sky', opacity: name === 'mountains' ? 0.78 : 1, fog: false, depthWrite: false }));
  m.renderOrder = z / 100; // always behind trails and effects
  m.position.set(0, bottom + height / 2, z);
  return m;
}

// One picture behind a whole level. It slides against the camera, so it reads as far away.
const FAR = -60, VISTA = 78;
function vista(name) {
  const map = load(`level-${name}`, t => m.geometry.scale(t.image.width / t.image.height, 1, 1));
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping; map.repeat.set(3, 3); map.offset.set(1, 1);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(VISTA * 3, VISTA * 3), new THREE.MeshBasicMaterial({ map, color: 0xd0d0d0, fog: false, depthWrite: false }));
  m.renderOrder = -2; m.position.z = FAR; return m;
}

const hill = (x, z) => { const d = Math.max(0, -z - 5); return Math.min(1, d / 14) * (1.6 * Math.sin(x * 0.09 + d * 0.05) + 1.1 * Math.sin(x * 0.043 - d * 0.11 + 2)) + d * 0.035 - Math.min(0.6, d * 0.2); };

function meadow() {
  const g = new THREE.PlaneGeometry(260, 43, 130, 22).rotateX(-Math.PI / 2).translate(0, 0, -26), p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); p.setY(i, hill(x, z));
    const c = new THREE.Color(0x8fae45).lerp(new THREE.Color(0xe0b95a), 0.5 + 0.5 * Math.sin(x * 0.12 + z * 0.17)).lerp(new THREE.Color(0xc9b558), Math.min(0.7, -z / 60));
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, toon(0xffffff, { vertexColors: true })); m.receiveShadow = true;
  return m;
}

// Ledges: rounded, rocky blocks with painted fronts and tops, laid from Wang tiles by art/levels/floors.py and joined into two meshes. A front covers 40 x 5 metres, a top 40 x 6.5.
// Blocks that stand on the ground sit back from its front face: two faces in one plane would flicker.
const FRONT = 2, stands = ([, top, , h]) => top > 0 && top - h <= 0, frontOf = b => stands(b) ? FRONT - 0.85 : FRONT;
const EDGE = { metal: 0.12, temple: 0.24 }; // how round the rims are; the other floors are rock
const lump = (x, y, z) => Math.sin(x * 2.1 + z * 1.3 + Math.sin(y * 1.9) * 2) * 0.55 + Math.sin(x * 4.7 + y * 3.1 + z * 3.7) * 0.45;
const stops = (lo, hi, r, step) => { const n = Math.max(1, Math.ceil((hi - lo - 2 * r) / step)); return [lo, lo + r * 0.6, ...Array.from({ length: n + 1 }, (_, i) => lo + r + (hi - lo - 2 * r) * i / n), hi - r * 0.6, hi]; };
function ledges(scene, name, tint = 0xffffff) {
  const rough = !EDGE[name], r = EDGE[name] ?? 0.45, fronts = [], tops = [], feet = BOXES.filter(stands);
  for (const box of BOXES) {
    // the rim starts r / 2 outside the box, so the flat part still reaches almost to where a player steps off
    const [x, top, w0, h] = box, w = w0 + r, front = frontOf(box) + r / 2, floats = top - h > 0;
    const at = [stops(x - w / 2, x + w / 2, r, rough ? 0.5 : 1), stops(top - h, top, r, 0.5), stops(-4.5, front, r, rough ? 0.5 : 1)], n = at.map(a => a.length - 1);
    const g = new THREE.BoxGeometry(1, 1, 1, ...n), p = g.attributes.position, face = g.attributes.normal, uv = g.attributes.uv, col = [], v = V(), core = V(), sums = new Map();
    for (let i = 0; i < p.count; i++) {
      const [px, y, z] = [p.getX(i), p.getY(i), p.getZ(i)].map((c, k) => at[k][Math.round((c + 0.5) * n[k])]), under = face.getY(i) < -0.5;
      const foot = stands(box) ? Math.max(0, 0.5 - y) * 0.8 : 0, near = top === 0 && face.getY(i) > 0.5 ? Math.min(...feet.map(b => Math.hypot(Math.max(0, Math.abs(px - b[0]) - b[2] / 2), Math.max(0, z - frontOf(b))))) : 9; // metres to the nearest block standing on the ground
      const dark = under ? 0.7 : 1 - Math.min(0.65, Math.max(0, (top - y - 1) / 3.5) + foot) - 0.35 * Math.max(0, 1 - near / 1.6); // the shade is part of the ground: a layer of its own could flicker
      col.push(dark, dark, dark);
      if (face.getY(i) > 0.5) uv.setXY(i, px / 40, 1 - (z + 4.5) / 6.5);
      else uv.setXY(i, (Math.abs(face.getX(i)) > 0.5 ? x + z : px) / 40, 1 - (under ? 2.5 + z * 0.3 : top - y) / 5);
      core.set(Math.min(x + w / 2 - r, Math.max(x - w / 2 + r, px)), Math.min(top - r, floats ? Math.max(top - h + r, y) : y), Math.min(front - r, z)); // the back and a foot on the ground stay square
      v.set(px, y, z).sub(core);
      if (v.lengthSq() > 0) { v.normalize(); core.addScaledVector(v, r + (rough ? lump(px, y, z) * 0.17 * (1 - Math.max(0, v.y)) : 0)); }
      if (rough && floats && y === at[1][0]) core.y -= 0.25 + lump(px, 0, z) * 0.25; // ragged underside
      p.setXYZ(i, ...core);
    }
    g.computeVertexNormals(); // then share them across the box's six faces, so light rolls over the rims
    const key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(c => c.toFixed(3)).join();
    for (let i = 0; i < p.count; i++) { const k = key(i); if (!sums.has(k)) sums.set(k, V()); sums.get(k).add(v.fromBufferAttribute(g.attributes.normal, i)); }
    for (let i = 0; i < p.count; i++) g.attributes.normal.setXYZ(i, ...v.copy(sums.get(key(i))).normalize());
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const { start, count } = g.groups[2], all = [...g.index.array], t = g.clone(); g.clearGroups(); t.clearGroups();
    t.setIndex(all.splice(start, count)); g.setIndex(all); tops.push(t); fronts.push(g);
  }
  for (const [geos, part] of [[fronts, 'front'], [tops, 'top']]) {
    const map = load(`floor-${name}-${part}`); map.wrapS = THREE.RepeatWrapping; map.anisotropy = 8;
    const m = new THREE.Mesh(mergeGeometries(geos), toon(tint, { map, vertexColors: true })); m.receiveShadow = true; scene.add(m);
  }
}

const heroes = { value: Array.from({ length: 8 }, () => V(0, -99, 0)) };
function grass({ haze, blades, meadow }, low) {
  const spots = [];
  for (const box of BOXES) for (let i = 0, [x, top, w] = box; i < w * (low ? 30 : 85); i++) {
    const front = Math.random() < 0.22, bx = x + (Math.random() - 0.5) * w;
    spots.push([bx, top, front ? frontOf(box) - Math.random() * 0.95 : -0.5 - Math.random() * 3.9, front ? 0.28 : 0.42 + Math.random() * 0.38]);
  }
  if (meadow) for (let i = 0; i < (low ? 3500 : 15000); i++) { const z = -4.5 - Math.pow(Math.random(), 1.6) * 42, x = (Math.random() - 0.5) * (90 - z * 1.6); spots.push([x, hill(x, z) - 0.05, z, 0.6 + Math.random() * 0.6]); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.06, 0, 0, 0.06, 0, 0, -0.045, 0.5, 0, 0.045, 0.5, 0, 0, 1, 0], 3)); geo.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4]);
  const inst = new THREE.InstancedBufferGeometry().copy(geo); inst.instanceCount = spots.length;
  inst.setAttribute('spot', new THREE.InstancedBufferAttribute(new Float32Array(spots.flat()), 4));
  const m = new THREE.Mesh(inst, new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { time, heroes, haze: { value: new THREE.Color(haze) }, tint: { value: new THREE.Color(blades) } },
    vertexShader: NOISE + `attribute vec4 spot;uniform float time;uniform vec3 heroes[8];varying float t,tone,far;void main(){
      t=position.y; float r=h2(spot.xz); vec3 p=vec3(position.x,position.y*spot.w,0.);
      float a=(r-.5)*1.6; p=vec3(p.x*cos(a),p.y,p.x*sin(a));
      float gust=n2(vec2(spot.x*.16-time*1.1,spot.z*.2)); float bend=t*t*spot.w*(.15+gust*.95+sin(time*3.+r*6.)*.07);
      for(int i=0;i<8;i++){vec2 d=spot.xy-heroes[i].xy; bend+=t*sign(d.x)*.5*(1.-smoothstep(.2,1.1,length(d)))*step(-2.,spot.z);}
      p.x+=bend; p.y-=abs(bend)*.35; p+=spot.xyz;
      far=smoothstep(4.,85.,-spot.z); tone=n2(spot.xz*.22)*.75+gust*.35+r*.12;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying float t,tone,far;uniform vec3 haze,tint;void main(){
      vec3 lo=vec3(.17,.29,.08),hi=mix(vec3(.46,.60,.14),vec3(.95,.68,.22),smoothstep(.35,.85,tone));
      vec3 c=mix(lo,hi,.25+.75*t)*tint; c+=vec3(.25,.18,.05)*smoothstep(.8,1.,t)*tone;
      gl_FragColor=vec4(mix(c,haze,far),1.);
      #include <colorspace_fragment>
    }` }));
  m.frustumCulled = false;
  return m;
}

// Pictures in sprites/weather.webp, six to a row: wind 0-5, snow 6-11, lightning 12-17, rain 18-23, then leaves 24, hail 25, fog 26, sunbeams 27, sparkles 28.
const SKY_W = 372 / 134, CELLS = Array.from({ length: 30 }, (_, c) => { const g = new THREE.PlaneGeometry(SKY_W, 1), uv = g.attributes.uv; for (let n = 0; n < 4; n++) uv.setXY(n, (c % 6 + uv.getX(n)) / 6, (4 - Math.floor(c / 6) + uv.getY(n)) / 5); return g; });
// fall: [picture, how many, height, sideways speed, falling speed, opacity]
// pops: pictures played in turn; every: seconds between them; at: air, ground, back or beam
const FOG = { cells: [26], every: 1.6, size: 4, life: 9, at: 'back', vx: 0.6, show: 0.4 }, SPLASH = { cells: [20, 21, 22], every: 0.16, size: 0.75, life: 0.35, at: 'ground', show: 0.9 }, TWINKLE = { cells: [28], every: 0.45, size: 1.1, life: 1.5, at: 'air', show: 0.9 }, BEAM = { cells: [27], every: 3, size: 15, life: 8, at: 'beam', show: 0.35 };
const LOOKS = [ // same order as MAPS in sim.js
  { file: 'cavern', haze: 0x1b5563, sky: 0xa8f0f4, soil: 0x5a4a8a, light: 2.2, sun: 0xc9f6ff, shine: 1.7, floor: 'crystal', trees: ['crystal', 'lantern-willow'], rock: 0x2f5563, mote: 0x8ff5e6, rise: 0.3, pops: [TWINKLE, FOG, { ...SPLASH, every: 0.7 }] },
  { file: 'magma', haze: 0x5a1d12, sky: 0xffc9a0, soil: 0xff6a2a, light: 2, sun: 0xffc48a, shine: 1.7, floor: 'lava', trees: ['emberwood'], rock: 0x4a2b2b, mote: 0xff8a3d, rise: 2.6, pops: [{ cells: [17], every: 0.9, size: 3, life: 3.2, at: 'back', vy: 1.1, show: 0.55 }, { cells: [16], every: 0.5, size: 1.5, life: 0.9, at: 'ground', vy: 1.2, show: 0.9 }] },
  { file: 'frost', haze: 0x5f93b4, sky: 0xe6f6ff, soil: 0x6f9cc4, light: 2, sun: 0xeaf6ff, shine: 1.5, floor: 'ice', trees: ['frost-spire', 'snow-cedar'], rock: 0x6c9fc0, mote: 0xffffff, rise: -0.8, fall: [6, 40, 1.7, -1.2, -2.4, 0.85], pops: [{ cells: [7, 11], every: 1.3, size: 2.4, life: 2.4, at: 'air', vx: 5, show: 0.7 }, { cells: [10], every: 0.8, size: 0.8, life: 0.5, at: 'ground', show: 0.9 }] },
  { file: 'jungle', haze: 0x2f6244, sky: 0xd4ffc9, soil: 0x4a7a4a, light: 1.9, sun: 0xeaffc0, shine: 1.7, floor: 'grass', tint: 0xb4d0a4, blades: 0x7fc07a, trees: ['jungle', 'banyan', 'bramble'], rock: 0x4c6a45, mote: 0xb8ff7a, rise: 0.4, fall: [18, 22, 2.2, -7.5, -21, 0.5], pops: [SPLASH, FOG, TWINKLE, BEAM] },
  { file: 'ridge', haze: 0x24364f, sky: 0xb9d6ff, soil: 0x4a5a86, light: 2.1, sun: 0xcfe2ff, shine: 1.7, floor: 'metal', trees: ['crystal'], rock: 0x3d4b63, mote: 0x9fdcff, rise: 0.5, fall: [18, 26, 2.2, -7.5, -21, 0.5], pops: [{ cells: [12, 13, 14, 15, 16], every: 2.6, size: 8, life: 0.55, at: 'back', show: 1, flash: true }, { ...SPLASH, every: 0.22 }, { cells: [4, 5], every: 2, size: 2, life: 2, at: 'air', vx: -5, show: 0.5 }] },
  { file: 'citadel', haze: 0x33203f, sky: 0xd9b8ff, soil: 0x8a2f4a, light: 2.1, sun: 0xf0c8ff, shine: 1.6, floor: 'temple', tint: 0xb9a6cc, trees: ['bramble'], rock: 0x43334f, mote: 0xff5a6e, rise: 1.4, pops: [{ ...FOG, every: 1 }, { cells: [23], every: 0.7, size: 1.6, life: 1.6, at: 'air', vx: 2, show: 0.7 }, { cells: [17], every: 2.4, size: 3, life: 3, at: 'back', vy: 0.8, show: 0.5 }] },
  { file: '', meadow: true, haze: 0xf6cfae, sky: 0xbfe3ea, soil: 0xc98a72, light: 1.5, sun: 0xffdfb0, shine: 2.6, floor: 'grass', blades: 0xffffff, trees: ['golden', 'birch', 'oak'], rock: 0xb98468, mote: 0xfff0c4, rise: 0.3, pops: [{ cells: [3, 24], every: 1.5, size: 1.9, life: 2.6, at: 'air', vx: 4, show: 0.9 }, { cells: [0, 1, 5], pick: true, every: 2.2, size: 1.8, life: 1.8, at: 'air', vx: 6, show: 0.5 }, BEAM] },
];

function props(scene, look) {
  const petal = [toon(0xfff1d0), toon(0xe85d8a), toon(0x8a6fd1)], trees = [], kinds = look.trees.map(name => { const m = painted('tree-', name, 5); m.castShadow = false; m.material.color.set(0xfff0dc); m.material.fog = true; return m; });
  const tree = (x, y, z, s, kind) => {
    const t = kinds[kind % kinds.length].clone(); t.position.set(x, y, z); t.scale.set(hash(x, z) < 0.5 ? -s : s, s, 1); scene.add(t); trees.push(t);
  };
  BOXES.slice(1).forEach(([x, top, w], i) => {
    tree(x + (i % 2 ? -1 : 1) * w * 0.3, top - 0.12, -3.1 - i * 0.03, 0.8 + hash(i) * 0.3, i);
    if (look.blades) for (let j = 0; j < 7; j++) part(scene, ball(0.1, 7), petal[(i + j) % 3], [x + (hash(i, j) - 0.5) * w, top + 0.42 + hash(j, i) * 0.2, -0.9 - hash(j) * 2], false);
  });
  if (look.meadow) for (let i = 0; i < 16; i++) { const x = (hash(i, 3) - 0.5) * 130, z = -12 - hash(i, 5) * 26; tree(x, hill(x, z) - 0.2, z, 1.2 + hash(i, 7) * 1.4, i); }
  else for (let i = 0; i < 7; i++) tree(-33 + i * 11 + hash(i, 2) * 4, -0.12, -3.9 - i * 0.03, 1 + hash(i, 4) * 0.4, i);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) part(scene, new THREE.DodecahedronGeometry(3.4 - i * 0.35, 0), toon(new THREE.Color(look.rock).multiplyScalar(i % 2 ? 0.8 : 1)), [s * (39.6 + hash(i) * 1.2), 1 + i * 3.1, -1.5 - hash(i, 2) * 2], false).rotation.set(i, i * 1.7, 0);
  return t => {
    trees.forEach((c, i) => { c.rotation.z = Math.sin(t * 1.1 + i) * 0.018; }); // sways from the roots
  };
}

function weather(scene, { fall, pops }, low) {
  const map = load('weather'), paint = opacity => new THREE.MeshBasicMaterial({ map, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, fog: false }), live = [], spot = new THREE.Object3D(), W = 48, H = 28;
  let sheet;
  if (fall) { sheet = new THREE.InstancedMesh(CELLS[fall[0]].clone(), paint(fall[5]), low ? fall[1] >> 1 : fall[1]); sheet.frustumCulled = false; scene.add(sheet); }
  const wrap = (v, size) => ((v % size) + size) % size - size / 2;
  return (t, dt, focus) => { // true when lightning strikes
    let flash = false;
    if (sheet) {
      const [, , size, vx, vy] = fall;
      for (let i = 0; i < sheet.count; i++) { // a box of falling pictures that wraps round the camera
        const pace = 0.8 + hash(i, 3) * 0.4; spot.scale.setScalar(size * (0.7 + hash(i, 4) * 0.6));
        spot.position.set(focus.x + wrap(hash(i) * W + vx * pace * t - focus.x, W), focus.y + wrap(hash(i, 2) * H + vy * pace * t - focus.y, H), -3.5 + hash(i, 5) * 5); spot.updateMatrix(); sheet.setMatrixAt(i, spot.matrix);
      }
      sheet.instanceMatrix.needsUpdate = true;
    }
    for (const w of pops) {
      if (live.length > 24 || Math.random() > dt / w.every / (low ? 2 : 1)) continue;
      const cells = w.pick ? [w.cells[Math.floor(Math.random() * w.cells.length)]] : w.cells, m = new THREE.Mesh(CELLS[cells[0]], paint(0)); let x = focus.x + (Math.random() - 0.5) * 40, y = focus.y + (Math.random() - 0.4) * 18, z = -2 + Math.random() * 2.4;
      if (w.at === 'ground') { const near = BOXES.filter(b => Math.abs(b[0] - focus.x) < 20 + b[2] / 2 && Math.abs(b[1] - focus.y) < 12), b = near[Math.floor(Math.random() * near.length)]; if (!b) continue; x = b[0] === 0 && b[2] > 80 ? x : b[0] + (Math.random() - 0.5) * (b[2] - 1.5); y = b[1] + w.size * 0.42; z = -2.5 + Math.random() * 3; }
      if (w.at === 'back') z = -4.2; if (w.at === 'beam') { y = focus.y + 5; z = -4.4; }
      m.position.set(x, y, z); m.scale.setScalar(w.size * (0.8 + Math.random() * 0.4)); if (w.vx < 0 || (!w.vx && Math.random() < 0.5)) m.scale.x *= -1;
      scene.add(m); live.push({ m, w, cells, age: 0 }); flash ||= !!w.flash;
    }
    for (const p of [...live]) {
      p.age += dt; const { m, w, cells } = p, f = p.age / w.life;
      if (f >= 1) { scene.remove(m); m.material.dispose(); live.splice(live.indexOf(p), 1); continue; }
      m.geometry = CELLS[cells[Math.floor(f * cells.length)]]; m.position.x += (w.vx ?? 0) * dt; m.position.y += (w.vy ?? 0) * dt;
      m.material.opacity = w.show * (w.life < 0.6 ? Math.min(1, (1 - f) * 3) : Math.min(1, f * 4, (1 - f) * 3));
    }
    return flash;
  };
}

// ---------- particles ----------
function particles() {
  const N = 900, pos = new Float32Array(N * 3).fill(-999), col = new Float32Array(N * 3), size = new Float32Array(N), look = new Float32Array(N * 2), list = Array.from({ length: N }, () => ({ life: 0 }));
  const g = new THREE.BufferGeometry(), c = new THREE.Color(); let next = 0;
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('size', new THREE.BufferAttribute(size, 1)); g.setAttribute('look', new THREE.BufferAttribute(look, 2)); // shape, spin
  const mesh = new THREE.Points(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { px: { value: 1 } },
    vertexShader: 'attribute vec3 color;attribute float size;attribute vec2 look;uniform float px;varying vec3 c;varying vec2 k;void main(){c=color;k=look;vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=size*px/-m.z;}',
    fragmentShader: `varying vec3 c;varying vec2 k;void main(){
      vec2 p=(gl_PointCoord-.5)*2.; float s=sin(k.y),o=cos(k.y); p=vec2(p.x*o-p.y*s,p.x*s+p.y*o); float r=length(p),d=r;
      if(k.x>4.5)d=abs(r-.68)*3.6+step(2.2,atan(p.y,p.x));        // 5 wind curl
      else if(k.x>3.5)d=abs(p.x)*2.4+p.y*p.y;                     // 4 leaf
      else if(k.x>2.5)d=abs(p.x)*2.+abs(p.y);                     // 3 shard
      else if(k.x>1.5)d=sqrt(abs(p.x))+sqrt(abs(p.y));            // 2 spark
      else if(k.x>.5)d=length(vec2(p.x*(1.7-p.y*.9),p.y*1.02));   // 1 flame, tip up
      if(d>1.)discard; float core=smoothstep(.95,.15,d);
      gl_FragColor=vec4(mix(c*.8,min(c*1.25+.22,vec3(1.)),core),.6+.4*core);
      #include <colorspace_fragment>
    }` }));
  mesh.frustumCulled = false;
  return {
    mesh,
    add(x, y, z, vx, vy, vz, color, s, life, grav = 0, shape = 0) {
      const i = next = (next + 1) % N; c.set(color).toArray(col, i * 3); look[i * 2] = shape; look[i * 2 + 1] = shape === 1 ? (Math.random() - 0.5) * 0.7 : Math.random() * 6.283;
      Object.assign(list[i], { x, y, z, vx, vy, vz, s, life, max: life, grav });
    },
    update(dt) {
      list.forEach((p, i) => {
        if (p.life <= 0) { size[i] = 0; return; }
        p.life -= dt; p.vy -= p.grav * dt; const drag = Math.exp(-2.2 * dt); p.vx *= drag; p.vz *= drag; if (!p.grav) p.vy *= drag;
        p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; pos.set([p.x, p.y, p.z], i * 3); size[i] = p.s * Math.sqrt(Math.max(0, p.life / p.max));
      });
      for (const a of ['position', 'color', 'size', 'look']) g.attributes[a].needsUpdate = true;
    },
  };
}

// ---------- scene ----------
export function createView(canvas, low) { // low: phones and tablets get no shadows and less grass and weather
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, alpha: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = !low;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(40, 1, 0.5, 900), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hemi = new THREE.HemisphereLight(0xbfe3ea, 0xc98a72, 1.5), sun = new THREE.DirectionalLight(0xffdfb0, 2.6);
  sun.position.set(-22, 48, 34); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = 0.06;
  Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 34, bottom: -34, near: 1, far: 130 });

  const portraits = KINDS.map((_, k) => art('slug', k)), formPics = KINDS.map((_, k) => art('form', k)); // HUD and menu cards

  scene.fog = new THREE.Fog(0, 40, 190); scene.add(hemi, sun);
  const fx = particles(); scene.add(fx.mesh);
  let level = null, frames = 0, spent = 0, sharp = Math.min(devicePixelRatio, 1.5);
  function build(map) {
    if (level) { scene.remove(level.set); level.set.traverse(o => { if (!o.isMesh || o.material === ink) return; if (!CELLS.includes(o.geometry)) o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); }); }
    const look = LOOKS[map] ?? LOOKS[0], set = new THREE.Group(); let far = null;
    scene.fog.color.set(look.haze); hemi.color.set(look.sky); hemi.groundColor.set(look.soil); hemi.intensity = look.light; sun.color.set(look.sun); sun.intensity = look.shine;
    if (look.meadow) set.add(backdrop('sky', -260, 480, -60), backdrop('mountains', -140, 230, -24), backdrop('hills', -50, 108, -9), meadow()); else set.add(far = vista(look.file));
    ledges(set, look.floor, look.tint); if (look.blades) set.add(grass(look, low));
    level = { map, look, set, far, flash: 0, animate: props(set, look), weather: weather(set, look, low) }; scene.add(set); frames = -120; spent = 0;
  }
  const resize = () => {
    renderer.setPixelRatio(sharp); renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    fx.mesh.material.uniforms.px.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  };
  addEventListener('resize', resize); resize();

  const pools = { players: new Map(), drops: new Map(), shots: new Map(), patches: new Map() };
  const booms = [], clips = [], ashes = [], tip = V(0, 0, 0), focus = V(0, 12, 0), ray = new THREE.Raycaster(), plane = new THREE.Plane(V(0, 0, 1), 0); let shake = 0;
  function sync(kind, items, make, update) {
    const pool = pools[kind], seen = new Set();
    for (const it of items) {
      seen.add(it.id);
      let v = pool.get(it.id);
      if (!v) { v = make(it); pool.set(it.id, v); scene.add(v.root ?? v); }
      update(v, it);
    }
    for (const [id, v] of pool) if (!seen.has(id)) { scene.remove(v.root ?? v); pool.delete(id); }
  }
  const spray = (n, x, y, color, speed, size, life, grav, shape) => { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = speed * (0.3 + Math.random() * 0.7); fx.add(x, y, (Math.random() - 0.5) * 0.8, Math.cos(a) * s, Math.sin(a) * s, (Math.random() - 0.5) * s * 0.6, color, size * (0.5 + Math.random()), life * (0.6 + Math.random() * 0.6), grav, shape); } };

  const boomGeo = new THREE.IcosahedronGeometry(1, 2);
  const boom = (x, y, color, size, life, opacity) => { const m = new THREE.Mesh(boomGeo, new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false })); m.position.set(x, y, 0.4); scene.add(m); booms.push({ m, size, life, left: life, opacity }); };
  const clip = ([row, frames, size, life, grow = 0], x, y) => { // plays once where the slug hits
    const m = hitMesh(row, frames[0], size); m.position.set(x, y - (GROUND.includes(row) ? size * 0.4 : 0), 0.35); if (Math.random() < 0.5) m.scale.x = -size;
    scene.add(m); clips.push({ m, row, frames, life, left: life, grow, w: m.scale.x, h: size });
  };
  const zap = (x, y) => { let px = x - 0.7, py = y + Math.random() * 1.6; for (let i = 0; i < 9; i++) { px += 0.17; py += (Math.random() - 0.5) * 0.5; fx.add(px, py, 0.8, 0, 0, 0, 0xfffbd0, 0.2, 0.12); } };
  // the sniper's aim line: one stretched beam per leg
  const beams = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.07, 0.07), new THREE.MeshBasicMaterial({ color: 0xff4d5e, transparent: true, opacity: 0.75 })); m.visible = false; scene.add(m); return m; });
  return {
    renderer, portraits, formPics, camera,
    reset() { for (const pool of Object.values(pools)) { for (const v of pool.values()) scene.remove(v.root ?? v); pool.clear(); } },
    event(e, near) {
      if (e.e === 'fire') spray(14, e.x, e.y, KINDS[e.k].color, 5, 0.3, 0.2);
      if (e.e === 'dodge') for (let i = 0; i < 14; i++) fx.add(e.x, e.y + (Math.random() - 0.5) * 1.6, -0.2, (e.left ? 1 : -1) * (2 + Math.random() * 6), 0, 0, i % 3 ? 0x7ff0ff : 0xffffff, 0.45, 0.4, 0, 2);
      if (e.e === 'catch') spray(12, e.x, e.y + 0.6, 0xfffaf0, 4, 0.22, 0.7, -2);
      if (e.e === 'free' && e.held === 'ice') { // the cube bursts: big pieces, falling shards and frost
        clip([ICE, [4], 3.2, 0.55, 0.5], e.x, e.y); spray(34, e.x, e.y, 0xbfeaff, 11, 0.55, 0.9, 20, 3); spray(16, e.x, e.y, 0xffffff, 7, 0.4, 0.8, 16, 3); spray(14, e.x, e.y, 0xe6f8ff, 3, 1, 0.6); shake += near * 0.3;
      }
      if (e.e === 'free' && e.held === 'web') { // the cocoon tears open
        clip([WEB, [2, 1], 3.2, 0.45, 0.7], e.x, e.y); spray(26, e.x, e.y, 0xf4eefc, 9, 0.6, 0.9, 7, 3); spray(12, e.x, e.y, 0xffffff, 5, 0.35, 1.1, 4, 5); shake += near * 0.15;
      }
      if (e.e === 'ko' && e.ash) { // burnt to ash: at once by fire, or when the shock or the blast has played out
        const m = new THREE.Mesh(POSES[e.ash === 'fire' ? 0 : 3], ashSkin(e.hero)); m.position.set(e.x, e.y - 0.95, 0.1); m.scale.x = e.left ? -1 : 1; scene.add(m); ashes.push({ m, age: { shock: -0.7, blast: -0.55 }[e.ash] ?? 0, shock: e.ash === 'shock', x: e.x });
        if (e.ash === 'shock') clip([SHOCK, [1, 2, 3, 2, 1, 3], 3.6, 0.7], e.x, e.y); else spray(12, e.x, e.y, 0xff8a3d, 5, 0.45, 0.5, -3, 1); shake += near * 0.3;
      } else if (e.e === 'ko') { spray(34, e.x, e.y, TEAM[e.c], 11, 0.5, 0.9, 9); spray(14, e.x, e.y, 0xfffaf0, 6, 0.6, 0.7); shake += near * 0.5; }
      if (e.e === 'burst') {
        const c = KINDS[e.k].color, r = KINDS[e.k].r;
        if (e.k === 7 && e.air) { spray(16, e.x, e.y, 0xb8ff7a, 9, 0.5, 0.35, 0, 2); spray(12, e.x, e.y, c, 6, 0.45, 0.9, 3, 4); } // the vines themselves are drawn as the patch
        else if (BURSTS[e.k]) { clip(BURSTS[e.k], e.x, e.y); spray(10, e.x, e.y, c, r * 4.5, 0.5, 0.5, 0, TRAIL[e.k]); }
        else { spray(40, e.x, e.y, c, r * 4.5, 0.95, 0.6, 0, TRAIL[e.k]); spray(16, e.x, e.y, SLUG_TRIM[e.k], r * 3.5, 0.9, 0.6, 0, TRAIL[e.k]); spray(16, e.x, e.y, 0xfff4d6, r * 2.5, 0.9, 0.35); }
        for (let i = 0; i < 26; i++) fx.add(e.x, e.y, 0.3, Math.cos(i * 0.2417) * r * 3.4, Math.sin(i * 0.2417) * r * 3.4, 0, 0xfffaf0, 0.3, 0.45); // ring marks the blast radius
        shake += near * 0.55;
      }
      if (e.e === 'burst' && e.k === 2) { // the blast slug throws embers too
        shake += near;
        for (let i = 0; i < 20; i++) { const a = Math.random() * 6.283; fx.add(e.x, e.y, 0.5, Math.cos(a) * 7, Math.abs(Math.sin(a)) * 8, 0, i % 3 ? 0xff8a3d : 0x4a3a50, 0.5, 0.8, 14, i % 3 ? 1 : 0); }
      }
      if (e.e === 'burst' && e.k === 11) boom(e.x, e.y, 0xffffff, 4, 0.4, 0.95);
      if (e.e === 'punch') { clip([PUNCH, [0, 1, 2, 3, 4], 3, 0.35], e.x, e.y); spray(12, e.x, e.y, 0xfff3c0, 11, 0.32, 0.25); shake += near * 0.25; }
      if (e.e === 'slash') { clip([SLASH, [0, 1, 2, 3, 4], 3.8, 0.4], e.x, e.y); spray(18, e.x, e.y, 0xf2fbff, 13, 0.3, 0.25); shake += near * 0.2; }
      if (e.e === 'bounce') spray(10, e.x, e.y, KINDS[e.k].color, 7, 0.35, 0.3);
      if (e.e === 'pop') { spray(30, e.x, e.y, 0xbfeaff, 9, 0.4, 0.5, 9); spray(14, e.x, e.y, 0xffffff, 5, 0.3, 0.4); }
      if (e.e === 'miss') spray(14, e.x, e.y, KINDS[e.k].color, 4, 0.35, 0.6, -2);
      if (e.e === 'boost') { spray(34, e.x, e.y, KINDS[e.k].color, 6, 0.42, 0.9, -5); boom(e.x, e.y, KINDS[e.k].color, 2, 0.4, 0.5); }
    },
    aimPoint(nx, ny) { ray.setFromCamera(new THREE.Vector2(nx, ny), camera); return ray.ray.intersectPlane(plane, V(0, 0, 0)); },
    project(x, y) { const p = V(x, y, 0).project(camera); return [(p.x + 1) / 2 * innerWidth, (1 - p.y) / 2 * innerHeight]; },
    aimLine(path) {
      beams.forEach((b, i) => {
        b.visible = !!path && i < path.length - 1; if (!b.visible) return;
        const [[x, y], [x2, y2]] = [i ? path[i] : [tip.x, tip.y], path[i + 1]]; // the first leg starts at the gun
        b.position.set((x + x2) / 2, (y + y2) / 2, 0.1); b.scale.x = Math.hypot(x2 - x, y2 - y) || 0.01; b.rotation.z = Math.atan2(y2 - y, x2 - x); b.material.opacity = 0.8 - i * 0.17;
      });
    },
    draw(S, me, dt) {
      if (level?.map !== S.map) build(S.map);
      if (++frames > 0) spent += dt; // too slow for a second and a half: draw fewer pixels
      if (frames >= 90) { if (spent / frames > 0.021 && sharp > 0.75) { sharp = Math.max(0.75, sharp * 0.85); resize(); } frames = spent = 0; }
      const t = time.value += dt, { look } = level;
      heroes.value.forEach((h, i) => { const p = S.players[i]; h.set(p?.x ?? 0, p && !p.dead ? p.y : -99, 0); });
      const best = [...S.players].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths)[0];
      sync('players', S.players, makePlayer, (v, p) => {
        v.root.visible = !p.dead && !(p.safe > 0 && Math.sin(t * 24) > 0.5); v.root.position.set(p.x, p.y, p.color * 0.03);
        const aim = aimOf(p), right = Math.cos(aim) >= 0, side = right ? 1 : -1, vx = p.vx, caught = p.hold > 0 ? p.held : '', won = S.phase === 'over' && p === best;
        v.hurt = p.hp < v.hp - 4 ? 0.25 : v.hurt - dt; v.hp = p.hp;
        v.walk += Math.abs(vx) * dt * 0.55; const running = p.ground && Math.abs(vx) > 1, step = Math.floor(v.walk) % 4;
        const pose = won ? 4 : WRAP[caught] ? 0 : caught || v.hurt > 0 ? 3 : !p.ground ? 1 : running && step % 2 === 0 ? 1 + step / 2 : 0;
        v.pose.geometry = POSES[pose]; v.body.scale.x = side; v.body.rotation.z = -vx * 0.012;
        v.body.position.y = running ? Math.abs(Math.sin(v.walk * Math.PI)) * 0.1 : 0;
        const rolling = won ? undefined : rollFrame(p); v.roll.visible = rolling !== undefined; v.body.visible = !v.roll.visible;
        if (v.roll.visible) { v.roll.geometry = ROLL_GEO[rolling]; v.roll.scale.x = Math.sign(p.roll); }
        v.arm.visible = pose < 3 && !WRAP[caught] && !v.roll.visible; v.arm.position.x = v.ax * side; const raised = p.toss >= 0 && (p.raise > 0 || p.cd > 0.2); v.up += ((raised ? 1 : 0) - v.up) * (1 - Math.exp(-(raised ? 24 : 12) * dt)); // the hand goes up for a lobbed slug, then back to the aim
        v.arm.rotation.z = aim + Math.atan2(Math.sin(Math.PI / 2 - aim), Math.cos(Math.PI / 2 - aim)) * v.up; v.arm.scale.y = side; v.arm.position.x += side * 0.3 * v.up; v.arm.position.y = v.ay + 0.25 * v.up; // clear of the face // mirrored so the gun is never upside down
        v.mod.visible = !!MOD_GLOW[p.inp.m]; if (v.mod.visible) v.mod.material = MOD_SKINS[p.inp.m - 1];
        v.gun.position.x = -Math.max(0, p.cd - 0.36) * 2; // recoil
        v.flames.forEach(f => { f.visible = p.jet; f.scale.set(1, 0.75 + Math.random() * 0.5, 1); });
        const worn = CAUGHT[caught], wrap = WRAP[caught]; v.trap.visible = !!(worn || wrap);
        if (caught !== v.caught) { v.caught = caught; v.stuck = 0; v.pose.material.color.set(caught === 'ice' ? 0x9fdcff : 0xffffff); }
        const before = v.stuck; v.stuck += dt;
        if (wrap) { // ice: crystals, then a solid cube. web: an opening web, then a cocoon
          const solid = v.stuck > 1, [frame, y] = wrap[solid ? 2 : 1], since = solid ? v.stuck - 1 : v.stuck, ice = caught === 'ice';
          const grow = solid ? 1 + 0.25 * Math.exp(-since * 9) : Math.min(1, since * 3) * (1 + 0.2 * Math.exp(-since * 5)), strain = p.hold < 0.7 ? 0.07 : ice ? 0 : 0.025; // it shakes before it breaks
          v.trap.geometry = FRAMES[wrap[0]][frame]; v.trap.scale.setScalar((ice ? 3.2 : 3.6) * grow); v.trap.position.set((Math.random() - 0.5) * strain, y, 0.25); v.trap.rotation.z = ice ? 0 : solid ? Math.sin(t * 11) * 0.05 : (1 - Math.min(1, since * 3)) * 2;
          v.trap.material.opacity = ice ? solid ? 0.82 : 0.92 : 1;
          if (before <= 1 && solid && !p.dead) { spray(20, p.x, p.y + 1, ice ? 0xdff6ff : 0xf4eefc, 7, 0.4, 0.5, 0, 3); spray(8, p.x, p.y + 1, 0xffffff, 3, 0.9, 0.35); }
        } else { v.trap.rotation.z = 0; v.trap.position.x = 0; }
        if (worn) {
          const [row, frames, fps, size, y] = worn, ending = p.hold < 0.35; // near the end the trap fades
          v.trap.geometry = FRAMES[row][frames[Math.floor(t * fps) % frames.length]]; v.trap.scale.setScalar(size); v.trap.position.y = y;
          v.trap.material.opacity = 0.95 * (ending ? 0.3 + p.hold * 2 : 1);
        }
        v.blaze.visible = p.burn > 0; v.blaze.geometry = FRAMES[FIRE][Math.floor(t * 10) % 2]; v.blaze.scale.x = Math.floor(t * 5) % 2 ? 2.9 : -2.9;
        v.bubble.visible = p.bubble > 0 && (p.bubble > 3 || Math.sin(t * 16) > -0.4); // flickers before it pops
        if (v.bubble.visible) { const grow = 5.6 * Math.min(1, (20 - p.bubble) * 5 + 0.1), sway = Math.sin(t * 3.2) * 0.035; v.bubble.scale.set(grow * (1 + sway), grow * (1 - sway), 1); }
        v.guard.visible = p.armor > 0; v.guard.material.opacity = 0.1 + 0.2 * p.armor / MAX_ARMOR; v.guard.rotation.y = t;
        v.body.rotation.y = caught === 'spin' ? t * 14 : 0;
        if (p.dead) return;
        if (p === me) { v.root.updateMatrixWorld(); v.gun.localToWorld(tip.set(1.1, 0.22, 0)); }
        const puff = (rate, color, vy, size) => { if (Math.random() < dt * rate) fx.add(p.x + (Math.random() - 0.5) * 1.3, p.y + Math.random() * 1.8, 0.6, (Math.random() - 0.5) * 3, vy, 0, color, size, 0.35); };
        if (caught === 'shock') { v.root.position.x += (Math.random() - 0.5) * 0.14; v.arm.rotation.z += (Math.random() - 0.5) * 0.5; puff(130, Math.random() < 0.5 ? 0xffe86b : 0xd9b8ff, 0, 0.28); if (Math.random() < dt * 9) zap(p.x, p.y); }
        if (caught === 'ice') { puff(16, 0xffffff, -1.2, 0.22); if (v.stuck < 1) puff(60, 0xbfeaff, 2.5, 0.35); }
        if (caught === 'web') puff(v.stuck < 1 ? 50 : 9, 0xf4eefc, v.stuck < 1 ? 1 : -2, 0.26);
        if (caught === 'spin') puff(70, 0xe6fff4, 5, 0.4);
        if (p.blind > 0) puff(30, 0xffffff, 1, 0.4);
        if (p.drunk > 0) puff(22, Math.random() < 0.5 ? 0xd267c8 : 0x7fe0d2, 2.5, 0.32);
        if (p.jet && Math.random() < dt * 70) fx.add(p.x - (right ? 0.5 : -0.5), p.y + 0.8, 0.3, (Math.random() - 0.5) * 2, -7, 0, Math.random() < 0.5 ? 0xffb35a : 0xfffaf0, 0.3, 0.4);
        if (p.burn > 0 && Math.random() < dt * 40) fx.add(p.x + Math.random() - 0.5, p.y + Math.random() * 1.5, 0.5, 0, 3, 0, 0xff8a3d, 0.35, 0.4);
        const k = p.raise > 0 ? p.toss : loaded(p) ?? -1; // the hand shows what it is about to fire
        if (k !== v.heldK) { v.gun.remove(v.held); v.heldK = k; v.held = null; if (k >= 0) { v.held = makePip(k); parasol(v.held).visible = false; v.held.scale.setScalar(0.44); v.held.position.set(0.55, 0.3, 0.05); v.gun.add(v.held); } }
      });
      sync('drops', S.drops, d => makePip(d.k), (v, d) => {
        parasol(v).visible = !d.down && !d.pull; if (d.pull && Math.random() < dt * 45) fx.add(d.x, d.y + 0.6, 0.2, 0, 0, 0, 0x58f0a0, 0.4, 0.45, 0, 2);
        const beat = t * 7 + d.id, inch = d.down ? Math.sin(beat * 2) * 0.06 : 0, go = Math.min(1, d.life * 2) * 1.6; // landed slugs hop along, and shrink away at the end
        const face = d.down && d.vx < 0 ? -1 : 1;
        v.position.set(d.x, d.y + (d.down ? Math.abs(Math.sin(beat)) * 0.14 : 0), -0.12 - (d.id % 12) * 0.04); // each at its own depth, behind the players
        v.scale.set(go * (1 + inch) * face, go * (1 - inch), go); v.rotation.z = d.down ? Math.sin(beat) * 0.06 : Math.sin(t * 1.7 + d.id) * 0.22;
      });
      sync('shots', S.shots, s => { const g = new THREE.Group(), slug = makePip(s.k); parasol(slug).visible = false; g.add(slug, FORMS[s.k].clone()); return g; }, (v, s) => {
        const { age } = s, { lob, speed } = KINDS[s.k], [slug, beast] = v.children, grown = lob ? s.vy < 0 : age > 0.09, side = !lob && s.vx < 0 ? -1 : 1;
        if (grown && !v.userData.grown) { v.userData.grown = age; spray(26, s.x, s.y, KINDS[s.k].color, 9, 0.8, 0.4, 0, TRAIL[s.k]); spray(8, s.x, s.y, 0xffffff, 4, 0.9, 0.2); }
        slug.visible = !grown; beast.visible = grown;
        const pop = Math.min(1, Math.max(0, age - (v.userData.grown || 0)) * 9 + 0.05), size = 1.2 * (pop + Math.sin(pop * Math.PI) * 0.35);
        beast.scale.set(size * (1 + Math.sin(t * 26) * 0.05), size * side, size); beast.rotation.x = s.k === 6 ? age * 22 * side : Math.sin(t * 13) * 0.25 - 0.3 * side; // the cutter twists around its line of flight
        slug.scale.set(1.2, side, 1); slug.position.y = -0.45 * side; v.position.set(s.x, s.y, 0.2); v.rotation.z = lob ? grown ? -Math.PI / 2 * Math.min(1, (age - v.userData.grown) * 5) : 0 : Math.atan2(s.vy, s.vx); // lobbed slugs rise head up, then the beast dives face down
        if (s.m && Math.random() < dt * 55) fx.add(s.x, s.y, -0.2, -s.vx * 0.05, -s.vy * 0.05, 0, MOD_GLOW[s.m], s.m === 2 ? 1.5 : 0.8, 0.45, 0, s.m === 2 ? 5 : 2); // the mod colours the trail
        for (let i = 0; i < (speed > 60 ? 6 : 4); i++) if (Math.random() < dt * 70) fx.add(s.x + (Math.random() - 0.5) * 0.9, s.y + (Math.random() - 0.5) * 0.9, -0.3, -s.vx * 0.1, -s.vy * 0.1, 0, i % 2 ? KINDS[s.k].color : SLUG_TRIM[s.k], 0.5 + Math.random() * 0.6, 0.5, 0, TRAIL[s.k]);
      });
      sync('patches', S.patches, p => p.air ? vineMesh() : hitMesh(THORN, 0, 4), (v, p) => {
        if (p.air) { // hit a player or something in mid-air: vines tangle there, then blow away as leaves
          const host = S.players.find(q => q.id === p.on && !q.dead), x = host?.x ?? p.x, y = host ? host.y + 0.95 : p.y, age = t - (v.userData.born ??= t), frame = p.life < 0.3 ? 4 : p.life < 0.65 ? 3 : age < 0.14 ? 0 : age < 0.4 ? 1 : 2;
          if (v.geometry !== VINES[frame]) { v.geometry = VINES[frame]; v.userData.at = t; if (frame === 3) spray(18, x, y, KINDS[7].color, 6, 0.5, 1, 3, 4); }
          v.position.set(x, y, 0.4); v.scale.setScalar(4.6 * (frame > 2 ? 1 + (0.65 - p.life) * 0.6 : 1 - 0.25 * Math.exp(-(t - v.userData.at) * 14) + Math.sin(t * 3) * 0.015));
          v.rotation.z = Math.sin(t * 1.6) * 0.06; v.material.opacity = frame > 2 ? Math.min(1, p.life * 3) : 0.92; return;
        }
        const floor = Math.max(...BOXES.filter(([x, top, w]) => Math.abs(p.x - x) < w / 2 && top < p.y + 0.4).map(b => b[1])); // the soil stands on the ground if that is near
        v.geometry = FRAMES[THORN][6 - p.life < 0.25 ? 0 : 1]; v.position.set(p.x, p.y - floor < 2 ? floor - 0.1 : p.y - 1.6, 0.3); v.scale.set(4, 4 * Math.min(1, (6 - p.life) * 5, p.life * 2), 1); v.rotation.z = Math.sin(t * 2) * 0.03;
      });
      for (const c of [...clips]) {
        c.left -= dt; const f = 1 - c.left / c.life; c.m.material.opacity = Math.min(1, (1 - f) * 4); c.m.scale.set(c.w * (1 + c.grow * f), c.h * (1 + c.grow * f), 1);
        if (c.left <= 0) { scene.remove(c.m); c.m.material.dispose(); clips.splice(clips.indexOf(c), 1); } else c.m.geometry = FRAMES[c.row][c.frames[Math.min(c.frames.length - 1, Math.floor(f * c.frames.length))]];
      }
      for (const a of [...ashes]) { // 0.4 s to char, 1.2 s to crumble, and a smouldering heap if there is ground below
        const { char, gone } = a.m.material.userData.u, { x, y } = a.m.position, was = a.age; a.age += dt; char.value = Math.min(1, Math.max(0, a.age / 0.4));
        a.m.position.x = a.x + (a.shock && a.age < 0 ? (Math.random() - 0.5) * 0.16 : 0); if (a.shock && a.age < 0 && Math.random() < dt * 14) zap(x, y - 0.95); if (was < 0 && a.age >= 0) a.m.geometry = POSES[0]; gone.value = Math.max(0, (a.age - 0.4) / 1.2);
        for (let i = 0; i < 3; i++) if (gone.value > 0 && Math.random() < dt * 60) fx.add(x + (Math.random() - 0.5) * 1.1, y + (1 - gone.value) * 2.1, 0.3, 1 + Math.random() * 2, 0.5 + Math.random() * 1.5, 0, i ? [0x8b8589, 0x5b5559][i - 1] : 0xff7a2d, i ? 0.3 : 0.16, 1.3, i ? 0.6 : -1, i ? 3 : 0); // flakes and sparks
        if (was < 0.9 && a.age >= 0.9) { const floor = Math.max(-99, ...BOXES.filter(([bx, top, w]) => Math.abs(x - bx) < w / 2 && top < y + 0.4).map(b => b[1])); if (y - floor < 0.6) clip([FIRE, [4], 2, 2.4], x, floor + 0.7); }
        if (gone.value >= 1) { scene.remove(a.m); a.m.material.dispose(); ashes.splice(ashes.indexOf(a), 1); }
      }
      for (const b of [...booms]) { b.left -= dt; const f = 1 - b.left / b.life; b.m.scale.setScalar(b.size * (1 - (1 - f) ** 3) + 0.01); b.m.material.opacity = b.opacity * (1 - f); if (b.left <= 0) { scene.remove(b.m); b.m.material.dispose(); booms.splice(booms.indexOf(b), 1); } }
      if (Math.random() < dt * 14) fx.add(focus.x + (Math.random() - 0.5) * 40, focus.y + (Math.random() - 0.3) * 20, 2 - Math.random() * 9, 1.6, look.rise, 0, look.mote, 0.13, 6); // drifting pollen, embers or frost
      fx.update(dt); level.animate(t);
      if (level.weather(t, dt, focus) && !calm) level.flash = 1;
      level.flash *= Math.exp(-6 * dt); hemi.intensity = look.light * (1 + level.flash * 1.2);

      const portrait = Math.max(1, 1.25 / camera.aspect), dist = (me ? 25 : 40) * Math.min(1.7, portrait);
      const half = Math.tan(camera.fov * Math.PI / 360) * dist * camera.aspect, room = Math.max(0, 38 - half);
      const fxTo = me ? me.x + Math.cos(me.inp.a) * 2.5 : Math.sin(t * 0.12) * 10, fyTo = me ? me.y + 2 + Math.sin(me.inp.a) * 1.5 : 12;
      const ease = 1 - Math.exp(-6 * dt);
      focus.x += (Math.max(-room, Math.min(room, fxTo)) - focus.x) * ease; focus.y += (Math.max(5.5, fyTo) - focus.y) * ease;
      shake = Math.min(1, shake) * Math.exp(-7 * dt); const k = calm ? 0 : shake * 0.6;
      camera.position.set(focus.x + (Math.random() - 0.5) * k, focus.y + 3.2 + (Math.random() - 0.5) * k, dist); camera.lookAt(focus.x, focus.y, 0);
      if (level.far) { // show the foot of the picture down low and its top up high
        const tall = (dist - FAR) * 2 * Math.tan(camera.fov * Math.PI / 360), size = Math.max(1, tall * 1.15 / VISTA), slack = VISTA * size - tall;
        level.far.scale.setScalar(size); level.far.position.set(focus.x * 0.6, focus.y + 3.2 * FAR / dist + slack * (0.5 - Math.min(1, Math.max(0, focus.y - 5.5) / 27)), FAR);
      }
      renderer.render(scene, camera);
    },
  };
}
