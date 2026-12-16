// てくてく：ジャンプできないキャラで小さな箱庭を歩き回るゲーム本体
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
// 版（更新のたびに上げる）。index.html が毎回あたらしい ?v= をつけて読みこむので、ブラウザの古いキャッシュが残らない
const VERSION = '20261216p';
const V = new URL(import.meta.url).search;
const { COURSES } = await import('./courses.js' + V);
const { buildScenery, buildCliffs } = await import('./scenery.js' + V);

const $ = (id) => document.getElementById(id);
const STEP = 0.55;      // 登れる段差（半ブロック=0.5まで）
const R = 0.25;         // キャラの半径
const SPEED = 2.3;
const CLIMB = 1.6;       // はしごをのぼる速さ
const SLIDE_SPEED = 4.2; // すべり台の坂で流される速さ（歩くより速いのでのぼれない）
const MODELS = ['block-grass', 'block-grass-low', 'block-snow', 'block-snow-low', 'tree', 'tree-pine', 'tree-snow',
  'tree-pine-snow', 'rocks', 'flowers', 'grass', 'sign', 'crate', 'jewel', 'key', 'lock', 'flag', 'star',
  'button-round', 'block-moving', 'spike-block', 'platform-fortified', 'stones', 'plant', 'mushrooms', 'hedge',
  'fence-low-straight', 'barrel', 'flowers-tall', 'conveyor-belt', 'saw', 'pipe', 'block-moving-blue',
  'block-grass-large-slope-narrow', 'block-grass-large-slope-steep-narrow', 'block-snow-large-slope-narrow', 'block-snow-large-slope-steep-narrow', 'ladder', 'ladder-long'];
const GROUP_COLOR = { a: 0xff6b6b, b: 0x5aa0ff, c: 0xffd23f };
const GROUP_NAME = { a: '赤', b: '青', c: '黄' };
const CRUMBLE = new THREE.Color(0xd9a35f);
function tint(o, g) { // 色グループの色にそめる（マテリアルは複製）
  o.traverse((m) => { if (m.isMesh) { m.material = m.material.clone(); m.material.color.set(g === 'crumble' ? CRUMBLE : GROUP_COLOR[g]).lerp(new THREE.Color(0xffffff), 0.25); } });
  return o;
}
const pillarGeo = new THREE.BoxGeometry(0.96, 1, 0.96).translate(0, 0.5, 0);
const pillarMat = new THREE.MeshLambertMaterial({ color: 0x6f7a8c });
const plateGeo = new THREE.BoxGeometry(0.66, 0.04, 0.66);
const plateRingGeo = new THREE.RingGeometry(0.14, 0.22, 20).rotateX(-Math.PI / 2);
const plateMat = { a: new THREE.MeshLambertMaterial({ color: GROUP_COLOR.a }), b: new THREE.MeshLambertMaterial({ color: GROUP_COLOR.b }),
  c: new THREE.MeshLambertMaterial({ color: GROUP_COLOR.c }), dark: new THREE.MeshBasicMaterial({ color: 0xffffff }) };
const warpHoleGeo = new THREE.CircleGeometry(0.36, 20).rotateX(-Math.PI / 2);
const warpHoleMat = new THREE.MeshBasicMaterial({ color: 0x1b1430 });
const warpLidGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.06, 20);
const warpSwirlGeo = new THREE.RingGeometry(0.12, 0.3, 20, 1, 0, Math.PI * 1.4).rotateX(-Math.PI / 2);
const warpSwirlMat = new THREE.MeshBasicMaterial({ color: 0xbfa6ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
const wheelMat = new THREE.MeshLambertMaterial({ color: 0xf2f2f2 });
const wheelHubMat = new THREE.MeshLambertMaterial({ color: 0xe85d5d });
const logBarkMat = new THREE.MeshLambertMaterial({ color: 0x8a5a2b }), logCutMat = new THREE.MeshLambertMaterial({ color: 0xe8c690 });
const logGeo = new THREE.CylinderGeometry(0.34, 0.34, 1.5, 12, 1).rotateZ(Math.PI / 2); // x 方向に長い丸太
const logRingGeo = new THREE.TorusGeometry(0.2, 0.025, 4, 14).rotateY(Math.PI / 2);
const ripGeo = new THREE.RingGeometry(0.42, 0.52, 20).rotateX(-Math.PI / 2), ripMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.45, depthWrite: false });
const plankMat = new THREE.MeshLambertMaterial({ color: 0xb98a55 }), ropeMat = new THREE.MeshLambertMaterial({ color: 0xe6d3a3 }), postMat = new THREE.MeshLambertMaterial({ color: 0x7a4a1e });
const liftHW = (l) => l.log ? (l.log.ax ? [0.78, 0.45] : [0.45, 0.78]) : l.wheel ? [0.7, 0.7] : [0.5, 0.5]; // 床の半分の幅（丸太は流れる向きに長い）
const slideMat = new THREE.MeshLambertMaterial({ color: 0x9fdcff, emissive: 0x1d4a66 });
const DIRS = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
const CONV_YAW = 0, CONV_SPEED = 1.5;
const BLOCKING = new Set(['tree', 'pine', 'rocks', 'crate']);
const THEME = {
  grass: { block: 'block-grass', low: 'block-grass-low', tree: 'tree', pine: 'tree-pine', slope: 'block-grass-large-slope-narrow', steep: 'block-grass-large-slope-steep-narrow' },
  snow: { block: 'block-snow', low: 'block-snow-low', tree: 'tree-snow', pine: 'tree-pine-snow', slope: 'block-snow-large-slope-narrow', steep: 'block-snow-large-slope-steep-narrow' },
};

// ---------- three 基本 ----------
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
scene.add(new THREE.HemisphereLight(0xffffff, 0xb8c4d8, 1.55));
const sun = new THREE.DirectionalLight(0xfff2d8, 1.5);
sun.position.set(-4, 9, 5);
scene.add(sun);

// ---------- 読み込み ----------
const models = {};
const matCache = new Map();
function toLambert(m) {
  if (!matCache.has(m)) matCache.set(m, new THREE.MeshLambertMaterial({ map: m.map, side: THREE.DoubleSide }));
  return matCache.get(m);
}
let heroGLTF = null;
async function loadModels() {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  // 主人公（tools/blender/hero.py で作った GLB）。失敗しても仮キャラで遊べるようにする
  const heroP = loader.loadAsync('assets/models/hero.glb').then((g) => { heroGLTF = g; }).catch((e) => console.warn('hero.glb', e));
  await heroP;
  await Promise.all(MODELS.map((n) => new Promise((res, rej) => loader.load(`assets/models/${n}.glb`, (g) => {
    g.scene.traverse((o) => { if (o.isMesh) o.material = toLambert(o.material); });
    g.scene.updateMatrixWorld(true);
    models[n] = g.scene; res();
  }, undefined, rej))));
}

// ---------- 仮キャラ（hero.glb が読めなかった時だけ使う） ----------
function makeHero() {
  const g = new THREE.Group();
  const mats = [];
  const lam = (c) => { const m = new THREE.MeshLambertMaterial({ color: c }); mats.push(m); return m; };
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.2, 14, 10), lam(0xffe9c4));
  body.scale.set(1, 1.1, 1); body.position.y = 0.3; g.add(body);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.235, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), lam(0xa0652d));
  cap.position.y = 0.37; g.add(cap);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.03, 0.09, 6), lam(0x6b3f18));
  stem.position.y = 0.62; g.add(stem);
  const eyeM = lam(0x2b2118);
  for (const sx of [-1, 1]) {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), eyeM);
    e.position.set(sx * 0.07, 0.31, 0.18); g.add(e);
  }
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.1), lam(0x4fae6a));
  pack.position.set(0, 0.28, -0.2); g.add(pack);
  const feet = [];
  for (const sx of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), lam(0x7a4a1e));
    f.scale.set(1, 0.7, 1.4); f.position.set(sx * 0.1, 0.05, 0.02); g.add(f); feet.push(f);
  }
  g.userData.feet = feet; g.userData.body = body;
  // ダメージ時にあたまの上を回る星
  const stars = new THREE.Group(); stars.visible = false;
  const sm = new THREE.MeshBasicMaterial({ color: 0xffd23f });
  for (let i = 0; i < 3; i++) { const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.05), sm); o.userData.a = i * 2.094; stars.add(o); }
  stars.position.y = 0.72; g.add(stars);
  g.userData.stars = stars;
  const root = new THREE.Group(); root.add(g); root.userData.inner = g; root.userData.mats = mats;
  return root;
}
const hero = makeHero();
// 壁にかくれた時のシルエット（奥にある時だけ半透明で重ねて描く）
const ghost = makeHero();
const ghostMat = new THREE.MeshBasicMaterial({ color: 0x3b2a1a, transparent: true, opacity: 0.45, depthFunc: THREE.GreaterDepth, depthWrite: false });
ghost.traverse((o) => { if (o.isMesh) { o.material = ghostMat; o.renderOrder = 10; } });
// Blender で作った「どんぐり隊員 ころん」に差し替え。Idle/Walk/Hurt/Cheer をミキサーで切り替える
const HERO_SCALE = 0.62; // 全高 約1.08 → 約0.67（ブロック1個の2/3くらい）
let anim = null;
function useHeroModel(g) {
  const prep = (root, matFn) => { root.scale.setScalar(HERO_SCALE); root.traverse((o) => { if (o.isMesh) { o.material = matFn(o.material); o.frustumCulled = false; } }); return root; };
  const mats = [];
  const lam = (m) => { const l = new THREE.MeshLambertMaterial({ color: m.color, map: m.map, vertexColors: m.vertexColors }); mats.push(l); return l; };
  const model = prep(g.scene, lam);
  const gmodel = prep(cloneSkinned(g.scene), () => ghostMat);
  gmodel.traverse((o) => { if (o.isMesh) o.renderOrder = 10; });
  for (const [root, m] of [[hero, model], [ghost, gmodel]]) {
    const inner = root.userData.inner;
    for (const c of [...inner.children]) if (c !== inner.userData.stars) inner.remove(c);
    inner.add(m); inner.userData.feet = null;
  }
  hero.userData.mats = mats;
  hero.userData.inner.userData.stars.position.y = 0.78;
  const mixers = [new THREE.AnimationMixer(model), new THREE.AnimationMixer(gmodel)];
  const acts = {};
  for (const clip of g.animations) acts[clip.name] = mixers.map((mx) => mx.clipAction(clip));
  for (const n of ['Hurt', 'Cheer']) for (const a of acts[n] || []) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; }
  let cur = null;
  anim = {
    play(name, fade = 0.18) {
      if (name === cur || !acts[name]) return;
      const prev = cur && acts[cur]; cur = name;
      acts[name].forEach((a, i) => { a.reset().play(); if (prev) a.crossFadeFrom(prev[i], fade, false); });
    },
    speed(name, k) { if (acts[name]) for (const a of acts[name]) a.timeScale = k; },
    update(dt) { for (const mx of mixers) mx.update(dt); },
  };
  anim.play('Idle', 0);
}
// みずしぶき（湖に落ちた時）
const splash = new THREE.Group(); splash.visible = false;
const splashRing = new THREE.Mesh(new THREE.RingGeometry(0.3, 0.45, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
splash.add(splashRing);
const drops = [];
for (let i = 0; i < 12; i++) { const d = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial({ color: 0xd8f3ff })); splash.add(d); drops.push(d); }
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.22, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
blob.rotation.x = -Math.PI / 2;

// ---------- 音（WebAudio の短いビープ。ファイル不要） ----------
let actx = null;
function beep(f = 660, d = 0.12, type = 'triangle', vol = 0.12, f2) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(f, actx.currentTime);
    if (f2) o.frequency.linearRampToValueAtTime(f2, actx.currentTime + d);
    g.gain.setValueAtTime(vol, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + d);
    o.connect(g).connect(actx.destination); o.start(); o.stop(actx.currentTime + d);
  } catch (e) { /* 音が出なくても遊べる */ }
}

// ---------- セーブ ----------
const SAVE_KEY = 'tekuteku_v1';
const save = (() => { try { return JSON.parse(localStorage.getItem(SAVE_KEY)) || {}; } catch (e) { return {}; } })();
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch (e) { /* 保存できない環境 */ } };

// ---------- コース構築 ----------
let C = null; // 現在のコース状態
function disposeCourse() {
  if (!C) return;
  scene.remove(C.group);
  if (C.scenery) C.scenery.dispose();
  C.group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); });
  if (C.cliffs) C.cliffs.userData.dispose();
  C = null;
}

function buildCourse(def) {
  disposeCourse();
  const th = THEME[def.theme];
  const H = def.map.length, W = def.map[0].length;
  const group = new THREE.Group(); scene.add(group);
  const cells = [];
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const ch = def.map[z][x];
    cells.push({ h: ch === '.' ? -Infinity : parseInt(ch, 36) * 0.5, hidden: false, blocked: false, over: [] });
  }
  // 空中の足場（橋・アーチ・トンネルの天井）：同じマスの上に別の床。bot〜top（半段単位）
  for (const o of def.over || []) cells[o.z * W + o.x].over.push({ bot: o.bot * 0.5, top: o.top * 0.5 });
  // 坂：d の向きに rise 段（半段単位）のぼる。マスの低い端が map の高さ
  for (const r of def.ramps || []) { const [dx, dz] = DIRS[r.d]; cells[r.z * W + r.x].slope = { dx, dz, rise: (r.rise || 2) * 0.5, slide: !!r.slide }; }
  const cellAt = (x, z) => (x < 0 || z < 0 || x >= W || z >= H) ? null : cells[z * W + x];
  const topOf = (x, z) => { const c = cellAt(x, z); return c ? c.h : -Infinity; };
  const st = { def, W, H, group, cells, cellAt, topOf, gems: 0, gemTotal: 0, keys: {}, locks: [], btnOn: false, done: false,
    time: 0, conv: new Map(), groups: {}, buttons: [], gates: [], things: [], bridges: [], pillars: [], warps: [], ladders: [], crumbles: [], lifts: [], logs: [], ropes: [], enemies: [], lock: null, goal: null, start: null };

  // 設置物をまとめて InstancedMesh にする（描画呼び出しを最小に）
  const buckets = {};
  const place = (name, x, y, z, ry = 0, s = 1) => {
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
    (buckets[name] = buckets[name] || []).push(m);
  };
  const altSet = new Set(def.alt || []);
  const isBridge = new Set(def.items.filter((i) => i.t === 'r' || i.t === 'R' || i.t === 'P' || i.t === 'F').map((i) => i.x + ',' + i.z)); // 橋・昇降柱は固定ブロックを置かない
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    const h = cells[z * W + x].h;
    if (h === -Infinity || isBridge.has(x + ',' + z)) continue;
    const n = Math.round(h * 2);
    // 最上段だけ本物のブロック、その下の土台は色つきの箱1個にして三角形を減らす
    const y0 = n % 2 ? (n - 1) / 2 : n / 2 - 1;
    const t = altSet.has(x + ',' + z) ? THEME[def.theme === 'snow' ? 'grass' : 'snow'] : th; // 迷路の壁などは別の色のブロック
    if (n % 2) place(t.low, x, y0, z, 0); else place(t.block, x, y0, z, 0);
  }
  for (const o of def.over || []) { // 空中の足場の上面
    if (o.rope) continue;
    const t = altSet.has(o.x + ',' + o.z) ? THEME[def.theme === 'snow' ? 'grass' : 'snow'] : th;
    if (o.top % 2) place(t.low, o.x, (o.top - 1) / 2, o.z, 0); else place(t.block, o.x, o.top / 2 - 1, o.z, 0);
  }
  const rnd = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
  for (const d of def.decor) {
    const name = th[d.t] || d.t;
    place(name, d.x, topOf(d.x, d.z), d.z, rnd(d.x, d.z) * Math.PI * 2, d.t === 'tree' || d.t === 'pine' ? 1 : 1.3);
    if (BLOCKING.has(d.t)) cellAt(d.x, d.z).blocked = true;
  }
  const slides = [];
  // 坂：Kenney の坂ブロックを1マスに合わせてのばして置く（地形と同じ質感）
  const RAMP_YAW = { N: 0, E: -Math.PI / 2, S: Math.PI, W: Math.PI / 2 };
  for (const r of def.ramps || []) {
    const rise = (r.rise || 2) * 0.5, steep = rise > 1.01, base = parseInt(def.map[r.z][r.x], 36) * 0.5;
    const name = r.slide ? 'slide' : steep ? th.steep : th.slope;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(r.x, base, r.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), RAMP_YAW[r.d]),
      steep ? new THREE.Vector3(0.93, rise / 1.24, 1 / 1.86) : new THREE.Vector3(0.93, rise / 0.77, 0.5));
    if (r.slide) slides.push({ m, steep }); else (buckets[name] = buckets[name] || []).push(m);
  }
  const cliffs = buildCliffs(def, def.theme, (x, z) => isBridge.has(x + ',' + z));
  group.add(cliffs); st.cliffs = cliffs;
  if (slides.length) { // すべり台の坂：氷のように青白くつやのある坂
    for (const steep of [false, true]) {
      const ms = slides.filter((s) => s.steep === steep); if (!ms.length) continue;
      models[steep ? th.steep : th.slope].traverse((o) => {
        if (!o.isMesh) return;
        const im = new THREE.InstancedMesh(o.geometry, slideMat, ms.length);
        ms.forEach((s, i) => im.setMatrixAt(i, s.m.clone().multiply(o.matrixWorld)));
        im.frustumCulled = false; group.add(im);
      });
    }
  }
  for (const [name, mats] of Object.entries(buckets)) {
    models[name].traverse((o) => {
      if (!o.isMesh) return;
      const im = new THREE.InstancedMesh(o.geometry, o.material, mats.length);
      mats.forEach((m, i) => im.setMatrixAt(i, m.clone().multiply(o.matrixWorld)));
      im.frustumCulled = false; group.add(im);
    });
  }

  // 動くもの・仕掛け
  const add = (name, s = 1) => { const o = models[name].clone(true); o.scale.setScalar(s); group.add(o); return o; };
  for (const it of def.items) {
    const y = it.l != null ? it.l * 0.5 : topOf(it.x, it.z); // l があれば空中の足場の上
    if (it.t === 'S') st.start = { x: it.x, z: it.z, y };
    else if (it.t === 'G') {
      const flag = add('flag', 1.6); flag.position.set(it.x, y, it.z);
      const star = add('star', 1.5); star.position.set(it.x, y + 1.6, it.z);
      st.goal = { x: it.x, z: it.z, y, star };
    } else if (it.t === 'c') {
      const o = add('jewel', 1.6); o.position.set(it.x, y + 0.35, it.z);
      st.things.push({ kind: 'gem', o, x: it.x, z: it.z, y, taken: false }); st.gemTotal++;
    } else if (it.t === 'K') {
      const o = add('key', 1.8); o.position.set(it.x, y + 0.4, it.z); if (it.kc) tint(o, it.kc); // kc=カギの色（同じ色のカギ穴だけ開く）
      st.things.push({ kind: 'key', kc: it.kc || '', o, x: it.x, z: it.z, y, taken: false });
    } else if (it.t === 'L') {
      const o = add('lock', 2.4); o.position.set(it.x, y, it.z); if (it.kc) tint(o, it.kc);
      cellAt(it.x, it.z).blocked = true; st.locks.push({ o, kc: it.kc || '', x: it.x, z: it.z, y, open: 0 });
    } else if (it.t === 'B') { // スイッチ：g=色グループ、tog=踏むたびに切りかえ（ないものは1回だけ）
      const o = tint(add('button-round', 1.4), it.g || 'a'); o.position.set(it.x, y, it.z);
      st.buttons.push({ o, x: it.x, z: it.z, y, g: it.g || 'a', tog: !!it.tog, onIt: false, used: false });
    } else if (it.t === 'x' || it.t === 'X') { // 色の扉：x=スイッチONで開く、X=ONで閉まる
      const o = tint(add('crate', 2), it.g || 'a'); o.position.set(it.x, y, it.z);
      const c = cellAt(it.x, it.z), inv = it.t === 'X';
      c.blocked = !inv; st.gates.push({ o, x: it.x, z: it.z, y, g: it.g || 'a', inv, cell: c, t: inv ? 0 : 1 });
      o.position.y = y - (inv ? 1 : 0); o.visible = !inv;
    } else if (it.t === 'V') { // ベルトコンベア：のっているとゆっくり流される
      const o = add('conveyor-belt', 1); o.position.set(it.x, y - 0.3, it.z);
      const [dx, dz] = DIRS[it.d]; o.rotation.y = Math.atan2(-dz, dx) + CONV_YAW;
      st.conv.set(it.x + ',' + it.z, { dx, dz, y });
    } else if (it.t === 'r' || it.t === 'R') { // 橋：r=スイッチONで出る、R=ONで消える
      const c = cellAt(it.x, it.z), inv = it.t === 'R'; c.hidden = !inv;
      const o = add('platform-fortified', 1.0); o.position.set(it.x, c.h - 0.21, it.z);
      if (it.g || inv) tint(o, it.g || 'a');
      o.scale.set(1, inv ? 1 : 0.01, 1); o.visible = inv;
      st.bridges.push({ o, x: it.x, z: it.z, y: c.h, t: inv ? 1 : 0, cell: c, g: it.g || 'a', inv });
    } else if (it.t === 'P') { // 昇降柱：スイッチ ON で up 段ぶん上がる（inv=ON で下がる）
      const c = cellAt(it.x, it.z), inv = !!it.inv, up = (it.up || 2) * 0.5, base = c.h;
      const o = new THREE.Group(); group.add(o);
      const top = add('block-moving-blue', 1); o.add(top);
      const plate = new THREE.Mesh(plateGeo, plateMat[it.g || 'a']); plate.position.y = 0.5; top.add(plate); // 上面に色の板
      if (inv) { const ring = new THREE.Mesh(plateRingGeo, plateMat.dark); ring.position.y = 0.52; top.add(ring); } // ON で下がる柱は白い輪じるし
      const col = new THREE.Mesh(pillarGeo, pillarMat); o.add(col);
      o.position.set(it.x, 0, it.z);
      c.h = base + (inv ? up : 0); c.moving = true;
      st.pillars.push({ top, col, cell: c, base, up, inv, g: it.g || 'a', t: inv ? 1 : 0 });
    } else if (it.t === 'H') { // はしご：d の向きの壁にかかる。壁の上（top 半段、省略時は壁のマスの高さ）までのぼれる
      const [dx, dz] = DIRS[it.d], c = cellAt(it.x, it.z), wc = cellAt(it.x + dx, it.z + dz);
      const base = c.h, top = it.top != null ? it.top * 0.5 : wc.h, hgt = top - base;
      const n = Math.max(1, Math.round(hgt)), seg = hgt / n;
      const lg = new THREE.Group(); lg.position.set(it.x + dx * 0.42, base, it.z + dz * 0.42); group.add(lg);
      for (let k = 0; k < n; k++) {
        const o = add('ladder', 1); lg.add(o); o.scale.set(1.1, seg, 1);
        o.position.set(0, k * seg, 0); o.rotation.y = dx ? Math.PI / 2 : 0;
        if (it.g) tint(o, it.g);
      }
      c.moving = true; // はしごの下は復帰先にしない
      st.ladders.push({ x: it.x, z: it.z, dx, dz, base, top, g: it.g || null, o: lg, t: it.g ? 0 : 1 }); // g つきは色のスイッチ ON の時だけ下りてくる
    } else if (it.t === 'F') { // くずれる床：乗ると少しして落ち、しばらくすると戻る
      const c = cellAt(it.x, it.z), o = add(th.low, 1); tint(o, 'crumble'); c.moving = true;
      o.position.set(it.x, c.h - 0.5, it.z);
      st.crumbles.push({ o, cell: c, x: it.x, z: it.z, y: c.h, t: 0, down: 0, state: 'idle' });
    } else if (it.t === 'W') { // ワープ土管：同じ id の土管へ移動。g があればその色が ON の時だけ通れる
      const c = cellAt(it.x, it.z); c.moving = true; // 土管の上は復帰先にしない
      const o = add('pipe', 1); o.position.set(it.x, c.h - 0.5, it.z); if (it.g) tint(o, it.g);
      const hole = new THREE.Mesh(warpHoleGeo, warpHoleMat); hole.position.set(it.x, c.h + 0.03, it.z); group.add(hole);
      const lid = new THREE.Mesh(warpLidGeo, new THREE.MeshLambertMaterial({ color: it.g ? GROUP_COLOR[it.g] : 0x8a8a8a }));
      lid.position.set(it.x, c.h + 0.08, it.z); group.add(lid);
      const swirl = new THREE.Mesh(warpSwirlGeo, warpSwirlMat); swirl.position.set(it.x, c.h + 0.05, it.z); group.add(swirl);
      st.warps.push({ id: it.id, g: it.g || null, x: it.x, z: it.z, y: c.h, lid, swirl, on: true });
    }
  }
  for (const l of def.lifts) {
    const o = add('block-moving', 1); group.add(o);
    st.lifts.push({ o, a: l.a, b: l.b, la: l.level * 0.5, lb: (l.level2 ?? l.level) * 0.5, top: l.level * 0.5, period: l.period,
      x: l.a[0], z: l.a[1], dx: 0, dz: 0, o2: null });
  }
  // 観覧車：中心 (x,z)・高さ y（半段）・半径 r マス。axis='x' なら東西の面で回る。ゴンドラは水平のまま
  for (const w of def.wheels || []) {
    const hub = new THREE.Group(); hub.position.set(w.x, w.y * 0.5, w.z); if (w.axis === 'z') hub.rotation.y = Math.PI / 2; group.add(hub);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(w.r, 0.07, 6, 40), wheelMat); hub.add(rim);
    const rim2 = rim.clone(); rim.position.z = 0.45; rim2.position.z = -0.45; hub.add(rim2);
    for (let i = 0; i < 8; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(w.r * 2, 0.06, 0.06), wheelMat); sp.rotation.z = i * Math.PI / 8; sp.position.z = (i % 2 ? 0.45 : -0.45); hub.add(sp); }
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.2, 10).rotateX(Math.PI / 2), wheelHubMat); hub.add(axle);
    const n = w.n || 4;
    for (let i = 0; i < n; i++) {
      const o = add('block-moving', 1); tint(o, w.g || 'c'); o.scale.set(1.4, 1, 1.4); // ゴンドラは少し大きめで乗りやすく
      st.lifts.push({ o, wheel: w, hub, phase: i / n, x: w.x, z: w.z, top: w.y * 0.5, dx: 0, dz: 0 });
    }
  }
  // 流れる丸太：川の道すじ p（マスの点の列）を上流→下流へ speed マス/秒で流れる。下流のはしで沈み、上流からまた出てくる
  for (const lg of def.logs || []) {
    const pts = lg.p, segs = []; let total = 0;
    for (let i = 1; i < pts.length; i++) { const len = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); segs.push({ a: pts[i - 1], b: pts[i], len, s0: total }); total += len; }
    const n = lg.n || 3;
    for (let i = 0; i < n; i++) {
      const o = new THREE.Group(); group.add(o);
      const body = new THREE.Mesh(logGeo, logBarkMat); o.add(body);
      for (const sx of [-1, 1]) { const cap = new THREE.Mesh(new THREE.CircleGeometry(0.33, 12).rotateY(sx * Math.PI / 2), logCutMat); cap.position.x = sx * 0.751; o.add(cap); const ring = new THREE.Mesh(logRingGeo, logBarkMat); ring.position.x = sx * 0.755; o.add(ring); }
      const rip = new THREE.Mesh(ripGeo, ripMat.clone()); rip.scale.set(2.1, 1, 1.1); group.add(rip);
      const L = { o, rip, log: { segs, total, speed: lg.speed || 0.9, off: total * i / n, ax: true }, top: (lg.level ?? 1) * 0.5, base: (lg.level ?? 1) * 0.5, x: pts[0][0], z: pts[0][1], dx: 0, dz: 0 };
      st.lifts.push(L); st.logs.push(L);
    }
  }
  // 吊り橋：板（上面＝高さ l）とロープの手すり、両はしの柱
  for (const r of def.ropes || []) {
    const n = Math.max(Math.abs(r.x1 - r.x0), Math.abs(r.z1 - r.z0)), dx = Math.sign(r.x1 - r.x0), dz = Math.sign(r.z1 - r.z0), y = r.l * 0.5;
    const along = dx ? 'x' : 'z', planks = [];
    for (let i = 0; i <= n; i++) for (let k = 0; k < 3; k++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(dx ? 0.28 : 0.96, 0.08, dx ? 0.96 : 0.28), plankMat);
      const t = (i + (k - 1) * 0.33) ; p.position.set(r.x0 + dx * t, y - 0.04, r.z0 + dz * t); group.add(p);
      planks.push({ p, u: (t + 0.5) / (n + 1) });
    }
    const side = [dz ? 1 : 0, dx ? 1 : 0]; // 横の向き
    const ends = [[r.x0 - dx * 0.5, r.z0 - dz * 0.5], [r.x1 + dx * 0.5, r.z1 + dz * 0.5]];
    const ropes = [];
    for (const sgn of [-1, 1]) {
      for (const [ex, ez] of ends) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.0, 8), postMat); post.position.set(ex + side[0] * sgn * 0.46, y + 0.4, ez + side[1] * sgn * 0.46); group.add(post); }
      const len = n + 1, segN = 10;
      for (let j = 0; j < segN; j++) { // 手すりのロープ（たるんだ曲線）
        const u0 = j / segN, u1 = (j + 1) / segN, sag = (u) => 0.82 - Math.sin(Math.PI * u) * 0.18;
        const a = new THREE.Vector3(ends[0][0] + dx * len * u0 + side[0] * sgn * 0.46, y + sag(u0), ends[0][1] + dz * len * u0 + side[1] * sgn * 0.46);
        const b = new THREE.Vector3(ends[0][0] + dx * len * u1 + side[0] * sgn * 0.46, y + sag(u1), ends[0][1] + dz * len * u1 + side[1] * sgn * 0.46);
        const m = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, a.distanceTo(b), 5), ropeMat);
        m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()); group.add(m); ropes.push(m);
      }
      for (let i = 0; i <= n; i++) { // 板と手すりをつなぐ細いロープ
        const v = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.72, 4), ropeMat);
        v.position.set(r.x0 + dx * i + side[0] * sgn * 0.46, y + 0.36, r.z0 + dz * i + side[1] * sgn * 0.46); group.add(v);
      }
    }
    st.ropes.push({ r, planks, y, dx, dz, n, sway: 0 });
  }
  for (const e of def.enemies) {
    let o, disc = null;
    if (e.type === 'saw') { // 丸ノコ：進行方向にそって立てて回す
      o = new THREE.Group(); disc = models.saw.clone(true); disc.scale.setScalar(1.5); disc.position.y = 0.6; o.add(disc); group.add(o);
      o.rotation.y = Math.atan2(-(e.b[1] - e.a[1]), e.b[0] - e.a[0]);
    } else o = add('spike-block', 1);
    st.enemies.push({ o, disc, a: e.a, b: e.b, y: e.level * 0.5, speed: e.speed, p: 0, dir: 1, x: e.a[0], z: e.a[1],
      len: Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]) });
  }
  st.center = new THREE.Vector3((W - 1) / 2, 1, (H - 1) / 2);
  st.size = Math.max(W, H);
  st.scenery = buildScenery(scene, def.theme, W, H, +def.id.slice(1) || 1, models, def.rim ?? 7);
  C = st;
  group.add(hero, blob, ghost, splash);
  return st;
}

// ---------- 当たり判定 ----------
const COR = [[R, R], [R, -R], [-R, R], [-R, -R]];
const HEAD = 0.8; // 頭の高さ。これより低い天井にはぶつかる
function sample(px, pz, y) {
  const cx = Math.round(px), cz = Math.round(pz);
  const c = C.cellAt(cx, cz);
  let h = -Infinity;
  if (c && !c.hidden) h = c.blocked ? Infinity : c.h;
  if (c && c.slope && !c.blocked && !c.hidden) { // 坂：マスの中の位置で高さが変わる
    const t = Math.min(1, Math.max(0, (px - cx) * c.slope.dx + (pz - cz) * c.slope.dz + 0.5));
    h = c.h + t * c.slope.rise;
  }
  if (c && c.over.length && h <= y + STEP) for (const o of c.over) { // 空中の足場：足もとなら床、体にかかれば壁、頭より上なら無視
    if (o.top <= y + STEP) h = Math.max(h, o.top);
    else if (o.bot < y + HEAD) return Infinity;
  }
  if (h !== Infinity) for (const l of C.lifts) {
    { const [hx, hz] = liftHW(l); if (Math.abs(px - l.x) <= hx && Math.abs(pz - l.z) <= hz && !(y !== undefined && l.top - 0.3 >= y + HEAD)) h = Math.max(h, l.top); } // 頭より上を通る床は無視
  }
  return h;
}
let splashT = 0, shake = 0;
const P = { hurt: 0, hurtT: 0, kx: 0, kz: 0, drown: 0, x: 0, y: 0, z: 0, vy: 0, face: 0, lift: null, walk: 0, grounded: true, safe: null, inv: 0, safeT: 0 };
function groundAt(x, z, y) {
  let g = -Infinity, lift = null;
  for (const [dx, dz] of COR) {
    const h = sample(x + dx, z + dz, y);
    if (h <= y + STEP && h > g) g = h;
  }
  for (const l of C.lifts) {
    { const [hx, hz] = liftHW(l); if (Math.abs(x - l.x) <= hx + R * 0.5 && Math.abs(z - l.z) <= hz + R * 0.5 && Math.abs(l.top - g) < 1e-6) lift = l; }
  }
  return { g, lift };
}
const canStand = (x, z, y) => COR.every(([dx, dz]) => sample(x + dx, z + dz, y) <= y + STEP);

function respawn(toStart = false) {
  const s = (!toStart && P.safe) ? P.safe : C.start;
  P.x = s.x; P.z = s.z; P.y = s.y; P.vy = 0; P.lift = null; P.warp = null; P.warpLock = null; P.inv = 1.5; P.hurt = 0; P.drown = 0; splash.visible = false;
}

// ---------- 入力 ----------
const keys = {};
addEventListener('keydown', (e) => { keys[e.code] = true; if (e.code === 'Escape' || e.code === 'KeyP') togglePause(); });
addEventListener('keyup', (e) => { keys[e.code] = false; });
const cam = { yaw: 0.6, pitch: 0.95, zoom: 1.0, tyaw: 0.6 };
const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
const drag = new Map();
let pinch0 = 0;
canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  const left = e.pointerType === 'touch' && e.clientX < innerWidth * 0.5 && stick.id === null;
  drag.set(e.pointerId, { x: e.clientX, y: e.clientY, stick: left });
  if (left) {
    stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0;
    const s = $('stick'); s.style.display = 'block'; s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px';
    s.firstElementChild.style.transform = 'translate(0,0)';
  }
  const others = [...drag.values()].filter((d) => !d.stick);
  if (others.length === 2) pinch0 = Math.hypot(others[0].x - others[1].x, others[0].y - others[1].y);
});
canvas.addEventListener('pointermove', (e) => {
  const d = drag.get(e.pointerId); if (!d) return;
  if (d.stick) {
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy;
    const len = Math.hypot(dx, dy), max = 50;
    if (len > max) { dx = dx / len * max; dy = dy / len * max; }
    stick.x = dx / max; stick.y = dy / max;
    $('stick').firstElementChild.style.transform = `translate(${dx}px,${dy}px)`;
  } else {
    const dx = e.clientX - d.x, dy = e.clientY - d.y;
    d.x = e.clientX; d.y = e.clientY;
    const others = [...drag.values()].filter((o) => !o.stick);
    if (others.length === 2) {
      const dist = Math.hypot(others[0].x - others[1].x, others[0].y - others[1].y);
      cam.zoom = Math.min(3, Math.max(0.4, cam.zoom * pinch0 / dist)); pinch0 = dist;
    } else {
      cam.yaw -= dx * 0.008; cam.tyaw = cam.yaw;
      cam.pitch = Math.min(1.3, Math.max(0.55, cam.pitch + dy * 0.005));
    }
  }
});
const endPtr = (e) => {
  const d = drag.get(e.pointerId); if (!d) return;
  if (d.stick) { stick.id = null; stick.x = stick.y = 0; $('stick').style.display = 'none'; }
  drag.delete(e.pointerId);
};
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr);
canvas.addEventListener('wheel', (e) => { cam.zoom = Math.min(3, Math.max(0.4, cam.zoom * (1 + e.deltaY * 0.001))); e.preventDefault(); }, { passive: false });
$('bL').onclick = () => { cam.tyaw += Math.PI / 4; };
$('bR').onclick = () => { cam.tyaw -= Math.PI / 4; };

function moveInput() {
  let ix = stick.x, iy = -stick.y;
  if (keys.KeyA || keys.ArrowLeft) ix -= 1;
  if (keys.KeyD || keys.ArrowRight) ix += 1;
  if (keys.KeyW || keys.ArrowUp) iy += 1;
  if (keys.KeyS || keys.ArrowDown) iy -= 1;
  if (keys.KeyQ) cam.tyaw += 0.04;
  if (keys.KeyE) cam.tyaw -= 0.04;
  const len = Math.hypot(ix, iy);
  if (len < 0.12) return [0, 0];
  if (len > 1) { ix /= len; iy /= len; }
  const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
  // 画面の上 = カメラの向こう側
  return [ix * c - iy * s, -ix * s - iy * c];
}

// ---------- 進行 ----------
let mode = 'load'; // load/title/select/play/pause/clear
let courseIdx = 0;
function toast(t, ms = 1600) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), ms); }
function hudUpdate() {
  $('hudL').textContent = `◆ ${C.gems}/${C.gemTotal}` + Object.entries(C.keys).filter(([, n]) => n > 0).map(([k, n]) => '  🔑' + (GROUP_NAME[k] || '') + (n > 1 ? '×' + n : '')).join('');
}
function hint(t) { $('hint').textContent = t; }
function show(id) { for (const o of document.querySelectorAll('.ov')) o.classList.toggle('on', o.id === id); $('hud').classList.toggle('on', id === null); $('hint').classList.toggle('on', id === null); }
function fade(fn) { const f = $('fade'); f.style.opacity = 1; setTimeout(() => { fn(); f.style.opacity = 0; }, 260); }

function startCourse(i) {
  courseIdx = i; const def = COURSES[i];
  $('sky').style.background = `linear-gradient(${def.sky[0]},${def.sky[1]})`;
  buildCourse(def); P.safe = null; respawn(true);
  P.face = cam.tyaw + Math.PI;
  cam.zoom = 1.0;
  hudUpdate();
  hint(def.hint ? def.hint : def.id === 'c1' ? 'ジャンプはできない。段差は半ブロックまで。高い階段をのぼって、てっぺんの旗をめざそう' : 'エレベーターとリフトで山頂へ。カギ・ボタン・トゲに注意');
  mode = 'play'; show(null);
}
function unlocked() { return true; } // どのステージからでも遊べる
function openSelect() {
  mode = 'select';
  const box = $('selList'); box.innerHTML = '';
  COURSES.forEach((c, i) => { // 小さなカードを並べて、カード全体をタップで開始（一覧は縦にスクロール）
    const s = save[c.id];
    const d = document.createElement('div'); d.className = 'cc' + (s ? ' done' : '');
    d.innerHTML = `<span class="n">${i + 1}</span><b>${c.name}</b><p class="sub">${s ? '◆ ' + s.gems + '/3　' + s.time.toFixed(1) + '秒' : 'まだクリアしていない'}</p>`;
    let sy = 0; // スクロールのつもりで指が動いた時は開始しない
    d.addEventListener('pointerdown', (e) => { sy = e.clientY; });
    d.addEventListener('click', (e) => { if (Math.abs(e.clientY - sy) > 10) return; beep(700, 0.1); fade(() => startCourse(i)); });
    box.appendChild(d);
  });
  show('ovSel');
}
function togglePause() {
  if (mode === 'play') { mode = 'pause'; show('ovPause'); } else if (mode === 'pause') { mode = 'play'; show(null); }
}
function clearCourse() {
  mode = 'clear'; C.done = true;
  const id = C.def.id, prev = save[id];
  const rec = { gems: Math.max(C.gems, prev ? prev.gems : 0), time: prev ? Math.min(prev.time, C.time) : C.time };
  save[id] = rec; persist();
  beep(880, 0.5, 'triangle', 0.15, 1320);
  $('clrInfo').textContent = `◆ ${C.gems}/${C.gemTotal}　タイム ${C.time.toFixed(1)}秒`;
  $('bNext').style.display = courseIdx + 1 < COURSES.length ? '' : 'none';
  setTimeout(() => { if (mode === 'clear') show('ovClear'); }, 700);
}
$('bStart').onclick = () => { beep(600); openSelect(); };
$('bResume').onclick = togglePause; $('bP').onclick = togglePause;
$('bRetry').onclick = () => fade(() => startCourse(courseIdx));
$('bAgain').onclick = () => fade(() => startCourse(courseIdx));
$('bNext').onclick = () => fade(() => startCourse(courseIdx + 1));
$('bSel').onclick = openSelect; $('bSelBack').onclick = () => { beep(500); mode = 'title'; show('ovTitle'); }; $('bSel2').onclick = openSelect;

// ---------- 更新 ----------
function update(dt) {
  C.time += dt; P.inv = Math.max(0, P.inv - dt);
  // 動く床・トゲ
  for (const l of C.lifts) {
    if (l.log) { // 流れる丸太
      const lg = l.log, s0 = (C.time * lg.speed + lg.off) % lg.total;
      const sg = lg.segs.find((q) => s0 < q.s0 + q.len) || lg.segs[lg.segs.length - 1], u = (s0 - sg.s0) / sg.len;
      const nx = sg.a[0] + (sg.b[0] - sg.a[0]) * u, nz = sg.a[1] + (sg.b[1] - sg.a[1]) * u;
      const fresh = Math.hypot(nx - l.x, nz - l.z) > 1; // 上流にもどった時は運ばない
      l.dx = fresh ? 0 : nx - l.x; l.dz = fresh ? 0 : nz - l.z; l.x = nx; l.z = nz;
      lg.ax = Math.abs(sg.b[0] - sg.a[0]) >= Math.abs(sg.b[1] - sg.a[1]);
      const left = lg.total - s0, sink = Math.max(0, 1 - left / 0.9), rise = Math.max(0, 1 - s0 / 0.6); // 下流のはしで沈む・上流で浮かぶ
      l.top = l.base - Math.max(sink, rise) * 0.9;
      const bob = Math.sin(C.time * 2.4 + lg.off) * 0.03;
      l.o.position.set(nx, l.top - 0.32 + bob, nz); l.o.rotation.y = lg.ax ? 0 : Math.PI / 2; l.o.rotation.x = Math.sin(C.time * 1.7 + lg.off) * 0.05;
      l.o.children[0].rotation.x = s0 * 1.2; // ころがるように少し回る
      l.rip.position.set(nx, 0.02, nz); l.rip.rotation.y = l.o.rotation.y; l.rip.material.opacity = 0.45 * (1 - Math.max(sink, rise));
      continue;
    }
    if (l.wheel) { // 観覧車のゴンドラ
      const w = l.wheel, a = (C.time / w.period + l.phase) * Math.PI * 2 * (w.dir || 1);
      const off = Math.cos(a) * w.r, nx = w.axis === 'z' ? w.x : w.x + off, nz = w.axis === 'z' ? w.z + off : w.z;
      l.dx = nx - l.x; l.dz = nz - l.z; l.x = nx; l.z = nz; l.top = w.y * 0.5 + Math.sin(a) * w.r;
      l.o.position.set(nx, l.top - 0.3, nz); l.hub.rotation.z = C.time / w.period * Math.PI * 2 * (w.dir || 1);
      continue;
    }
    const k = 0.5 - 0.5 * Math.cos(C.time * Math.PI * 2 / l.period);
    const nx = l.a[0] + (l.b[0] - l.a[0]) * k, nz = l.a[1] + (l.b[1] - l.a[1]) * k;
    l.dx = nx - l.x; l.dz = nz - l.z; l.x = nx; l.z = nz;
    l.top = l.la + (l.lb - l.la) * k;
    l.o.position.set(nx, l.top - 0.3, nz);
  }
  for (const rp of C.ropes) { // 吊り橋：乗るとゆらゆら
    const on = Math.abs(P.y - rp.y) < 0.08 && (rp.dx ? Math.abs(P.z - rp.r.z0) < 0.6 && P.x > Math.min(rp.r.x0, rp.r.x1) - 0.5 && P.x < Math.max(rp.r.x0, rp.r.x1) + 0.5
      : Math.abs(P.x - rp.r.x0) < 0.6 && P.z > Math.min(rp.r.z0, rp.r.z1) - 0.5 && P.z < Math.max(rp.r.z0, rp.r.z1) + 0.5);
    rp.sway += ((on ? 1 : 0) - rp.sway) * Math.min(1, dt * 3);
    for (const pk of rp.planks) pk.p.position.y = rp.y - 0.04 - Math.sin(Math.PI * pk.u) * (0.02 + 0.05 * rp.sway * (0.6 + 0.4 * Math.sin(C.time * 5)));
  }
  for (const e of C.enemies) {
    e.p += e.dir * e.speed * dt;
    if (e.p > e.len) { e.p = e.len; e.dir = -1; } else if (e.p < 0) { e.p = 0; e.dir = 1; }
    const k = e.len ? e.p / e.len : 0;
    e.x = e.a[0] + (e.b[0] - e.a[0]) * k; e.z = e.a[1] + (e.b[1] - e.a[1]) * k;
    e.o.position.set(e.x, e.y, e.z); if (e.disc) e.disc.rotation.z += dt * 9; else e.o.rotation.y += dt * 2;
    if (P.inv <= 0 && Math.hypot(P.x - e.x, P.z - e.z) < 0.6 && Math.abs(P.y - e.y) < 0.8) { hit(e); }
  }
  if (P.lift) { P.x += P.lift.dx; P.z += P.lift.dz; }

  // ワープ中：ちぢんで消えて、出口の土管から出てくる
  if (P.warp) {
    const w = P.warp; w.t += dt; P.walk = 0;
    if (w.t >= 0.35 && !w.done) { w.done = true; P.x = w.to.x; P.z = w.to.z; P.y = w.to.y; P.vy = 0; P.lift = null; P.warpLock = w.to; }
    if (w.t >= 0.7) P.warp = null;
    return;
  }
  // 湖に落ちた間は、しぶきの演出だけ進めて、おわったら復帰
  if (P.drown > 0) {
    P.drown -= dt; splashT += dt;
    splashRing.scale.setScalar(1 + splashT * 6); splashRing.material.opacity = Math.max(0, 0.9 - splashT * 1.4);
    for (const d of drops) { const v = d.userData.v; v.y -= 9 * dt; d.position.addScaledVector(v, dt); if (d.position.y < 0.02) d.position.y = -9; }
    if (P.drown <= 0) { splash.visible = false; respawn(); }
    return;
  }
  // ダメージ中：のけぞって（ノックバック）、星が回る。おわったらさっきの場所へ
  let [mx, mz] = moveInput();
  const hurting = P.hurt > 0;
  if (hurting) {
    P.hurt -= dt; P.hurtT += dt;
    const dec = Math.max(0, 1 - dt * 5); P.kx *= dec; P.kz *= dec;
    mx = P.kx / SPEED; mz = P.kz / SPEED;
    if (P.hurt <= 0) { respawn(); toast('もういちど！'); }
  }

  // はしご：壁の方へ押すとのぼる・反対へ押すとおりる（はしごの途中では横に動かない）
  P.climb = false;
  const lad = !hurting && C.ladders.find((l) => l.x === Math.round(P.x) && l.z === Math.round(P.z) && l.t > 0.95);
  if (lad) {
    const along = mx * lad.dx + mz * lad.dz;
    if (P.y > lad.base + 0.02 || (along > 0.3 && P.y < lad.top - 0.02)) {
      P.climb = true; P.vy = 0; P.face = Math.atan2(lad.dx, lad.dz);
      if (along > 0.3) P.y = Math.min(lad.top, P.y + CLIMB * dt);
      else if (along < -0.3) P.y = Math.max(lad.base, P.y - CLIMB * dt);
      P.walk = Math.abs(along) > 0.3 ? P.walk + dt * 11 : 0;
      const fx = lad.x + lad.dx * 0.18, fz = lad.z + lad.dz * 0.18; // はしごの前に寄せる
      if (!lad.dx) P.x += (lad.x - P.x) * Math.min(1, dt * 10); else if (!(along > 0.3 && lad.top - P.y <= 0.5)) P.x += (fx - P.x) * Math.min(1, dt * 10);
      if (!lad.dz) P.z += (lad.z - P.z) * Math.min(1, dt * 10); else if (!(along > 0.3 && lad.top - P.y <= 0.5)) P.z += (fz - P.z) * Math.min(1, dt * 10);
      if (along > 0.3 && lad.top - P.y <= 0.5) { mx = lad.dx; mz = lad.dz; } else { mx = 0; mz = 0; } // てっぺん近くでは壁の上へ歩ける
    }
  }

  // 移動（壁ずり）
  if (mx || mz) {
    const sp = SPEED * dt;
    const nx = P.x + mx * sp, nz = P.z + mz * sp;
    const ok = (x, z) => canStand(x, z, P.y) && (!hurting || groundAt(x, z, P.y).g !== -Infinity); // のけぞりで落ちない
    if (ok(nx, nz)) { P.x = nx; P.z = nz; }
    else if (ok(nx, P.z)) P.x = nx;
    else if (ok(P.x, nz)) P.z = nz;
    if (!hurting) {
      const target = Math.atan2(mx, mz);
      let d = target - P.face; d = Math.atan2(Math.sin(d), Math.cos(d));
      P.face += d * Math.min(1, dt * 14);
      P.walk += dt * 11;
    }
  } else if (!P.climb) P.walk = 0;

  // ベルトコンベア
  if (!hurting && C.conv.size) {
    const cv = C.conv.get(Math.round(P.x) + ',' + Math.round(P.z));
    if (cv && Math.abs(P.y - cv.y) < 0.06) {
      const nx = P.x + cv.dx * CONV_SPEED * dt, nz = P.z + cv.dz * CONV_SPEED * dt;
      if (canStand(nx, nz, P.y)) { P.x = nx; P.z = nz; }
    }
  }

  // すべり台の坂：下へ流される（歩いてものぼれない）
  if (!hurting) {
    const sc = C.cellAt(Math.round(P.x), Math.round(P.z));
    if (sc && sc.slope && sc.slope.slide && P.y <= groundAt(P.x, P.z, P.y).g + 0.12) { // 足もと（体の四すみでいちばん高い床）にいる時
      const nx = P.x - sc.slope.dx * SLIDE_SPEED * dt, nz = P.z - sc.slope.dz * SLIDE_SPEED * dt;
      if (canStand(nx, nz, P.y)) { P.x = nx; P.z = nz; } P.sliding = 0.25;
    }
    if (P.sliding > 0) { P.sliding -= dt; if (!(sc && sc.slope && sc.slope.slide)) { const nx = P.x - (P.slideDx || 0) * dt, nz = P.z - (P.slideDz || 0) * dt; if (canStand(nx, nz, P.y)) { P.x = nx; P.z = nz; } } else { P.slideDx = sc.slope.dx * SLIDE_SPEED * 0.6; P.slideDz = sc.slope.dz * SLIDE_SPEED * 0.6; } }
  }
  // くずれる床
  for (const f of C.crumbles) {
    const on = !f.cell.hidden && Math.abs(P.x - f.x) < 0.5 + R && Math.abs(P.z - f.z) < 0.5 + R && Math.abs(P.y - f.y) < 0.1;
    if (f.state === 'idle' && on) { f.state = 'shake'; f.t = 0; beep(200, 0.15, 'square', 0.05, 160); }
    if (f.state === 'shake') { f.t += dt; f.o.position.x = f.x + Math.sin(f.t * 60) * 0.04; if (f.t > 0.55) { f.state = 'fall'; f.t = 0; f.cell.hidden = true; } }
    else if (f.state === 'fall') { f.t += dt; f.o.position.set(f.x, f.y - 0.5 - f.t * f.t * 9, f.z); f.o.visible = f.t < 0.9; if (f.t > 3.2 && !(Math.abs(P.x - f.x) < 0.5 + R && Math.abs(P.z - f.z) < 0.5 + R && P.y < f.y + 0.9 && P.y > f.y - 1)) { f.state = 'idle'; f.cell.hidden = false; f.o.visible = true; f.o.position.set(f.x, f.y - 0.5, f.z); } }
  }
  // 重力・段差
  const { g, lift } = groundAt(P.x, P.z, P.y);
  P.lift = lift;
  if (P.climb) { P.grounded = false; }
  else if (g > P.y + 1e-4 && g !== -Infinity) { P.y = Math.min(g, P.y + 10 * dt); P.vy = 0; P.grounded = true; }
  else if (P.y > g + 1e-4) {
    P.vy -= 24 * dt; P.y += P.vy * dt;
    if (P.y <= g) { P.y = g; P.vy = 0; P.grounded = true; } else P.grounded = false;
  } else { P.y = g; P.vy = 0; P.grounded = true; }
  // 安全な足場（段差のない静止した地面で、トゲから離れている）を覚えておく。落ちた時の復帰先
  if (P.grounded && !P.lift && g !== -Infinity && !(C.cellAt(Math.round(P.x), Math.round(P.z)) || {}).moving && COR.every(([dx, dz]) => sample(P.x + dx, P.z + dz, P.y) === g)
      && C.enemies.every((e) => Math.hypot(P.x - e.x, P.z - e.z) > 2.2)) {
    P.safeT += dt;
    if (P.safeT > 0.4) P.safe = { x: P.x, y: g, z: P.z };
  } else P.safeT = 0;
  if ((g === -Infinity && P.y < 0.05) || P.y < -6) drown();

  // アイテム
  for (const t of C.things) {
    if (t.taken) { t.o.scale.multiplyScalar(0.8); continue; }
    t.o.rotation.y += dt * 2.5; t.o.position.y = t.y + 0.35 + Math.sin(C.time * 3 + t.x) * 0.06;
    if (Math.hypot(P.x - t.x, P.z - t.z) < 0.5 && Math.abs(P.y - t.y) < 0.8) {
      t.taken = true;
      if (t.kind === 'gem') { C.gems++; beep(1000, 0.15, 'triangle', 0.12, 1500); toast('ジェムをゲット！'); }
      else { C.keys[t.kc] = (C.keys[t.kc] || 0) + 1; beep(800, 0.2, 'square', 0.08, 1200); toast((GROUP_NAME[t.kc] ? GROUP_NAME[t.kc] + 'の' : '') + 'カギをひろった！'); }
      hudUpdate();
    }
  }
  for (const lk of C.locks) {
    if (lk.open === 0 && C.keys[lk.kc] > 0 && Math.hypot(P.x - lk.x, P.z - lk.z) < 1.0 && Math.abs(P.y - lk.y) < 0.6) {
      lk.open = 1; C.cellAt(lk.x, lk.z).blocked = false; beep(500, 0.3, 'square', 0.08, 900); toast('とびらがあいた！'); C.keys[lk.kc]--; hudUpdate();
    }
    if (lk.open) { lk.o.scale.multiplyScalar(0.85); if (lk.o.scale.x < 0.02) lk.o.visible = false; }
  }
  // スイッチ・色の扉・橋
  for (const b of C.buttons) {
    const d = Math.hypot(P.x - b.x, P.z - b.z), inside = d < 0.5 && Math.abs(P.y - b.y) < 0.6;
    if (inside && !b.onIt) {
      b.onIt = true;
      if (b.tog) {
        const on = C.groups[b.g] = !C.groups[b.g];
        beep(on ? 520 : 380, 0.18, 'square', 0.08, on ? 780 : 260); toast(`${GROUP_NAME[b.g]}のスイッチ ${on ? 'ON' : 'OFF'}`);
      } else if (!b.used) { b.used = true; C.groups[b.g] = true; beep(450, 0.2, 'square', 0.08, 300); toast('どこかで橋がのびた！'); }
    } else if (!inside && d > 0.65) b.onIt = false;
    b.o.scale.y = 1.4 * ((b.onIt || (!b.tog && b.used)) ? 0.4 : 1);
  }
  for (const br of C.bridges) {
    const want = (!!C.groups[br.g]) !== br.inv ? 1 : 0;
    if (br.t !== want) br.t += Math.sign(want - br.t) * Math.min(Math.abs(want - br.t), dt * 2.2);
    br.o.visible = br.t > 0.01; br.o.scale.set(1, Math.max(0.01, br.t), 1);
    br.cell.hidden = br.t < 0.8;
  }
  for (const gt of C.gates) {
    const closed = (!!C.groups[gt.g]) === gt.inv;
    // 閉まる時にキャラが重なっていたら、どくまで待つ
    const overlap = Math.abs(P.x - gt.x) < 0.5 + R && Math.abs(P.z - gt.z) < 0.5 + R && Math.abs(P.y - gt.y) < 1;
    gt.cell.blocked = closed && !(overlap && !gt.cell.blocked);
    const want = gt.cell.blocked ? 1 : 0;
    gt.t += Math.sign(want - gt.t) * Math.min(Math.abs(want - gt.t), dt * 4);
    gt.o.position.y = gt.y - (1 - gt.t); gt.o.visible = gt.t > 0.02;
  }
  for (const pl of C.pillars) {
    const want = (!!C.groups[pl.g]) !== pl.inv ? 1 : 0;
    if (pl.t !== want) pl.t += Math.sign(want - pl.t) * Math.min(Math.abs(want - pl.t), dt * 2.2 / pl.up);
    const h = pl.base + pl.up * pl.t; pl.cell.h = h;
    pl.top.position.y = h - 0.5; pl.col.position.y = -1; pl.col.scale.y = Math.max(0.01, h - 0.5 + 1);
  }
  for (const l of C.ladders) if (l.g) { // 色のはしご：ON で上からのびてくる
    const want = C.groups[l.g] ? 1 : 0; l.t += Math.sign(want - l.t) * Math.min(Math.abs(want - l.t), dt * 2.5);
    l.o.visible = l.t > 0.01; l.o.scale.y = Math.max(0.01, l.t); l.o.position.y = l.base + (l.top - l.base) * (1 - l.t);
  }
  for (const w of C.warps) {
    w.on = !w.g || !!C.groups[w.g];
    w.lid.visible = !w.on; w.swirl.visible = w.on; w.swirl.rotation.y -= dt * 4;
    if (P.warpLock === w && Math.hypot(P.x - w.x, P.z - w.z) > 0.6) P.warpLock = null;
    if (w.on && !P.warp && P.warpLock !== w && P.hurt <= 0 && Math.hypot(P.x - w.x, P.z - w.z) < 0.3 && Math.abs(P.y - w.y) < 0.1) {
      const to = C.warps.find((o) => o !== w && o.id === w.id);
      if (to) { P.warp = { to, t: 0 }; beep(300, 0.35, 'sine', 0.1, 900); }
    }
  }
  if (C.goal) {
    const G = C.goal; G.star.rotation.y += dt * 3; G.star.position.y = G.y + 1.6 + Math.sin(C.time * 3) * 0.08;
    if (!C.done && Math.hypot(P.x - G.x, P.z - G.z) < 0.6 && Math.abs(P.y - G.y) < 0.8) clearCourse();
  }
}
function hit(e) {
  let dx = P.x - e.x, dz = P.z - e.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  P.hurt = 0.9; P.hurtT = 0; P.inv = 3; P.kx = dx * 6; P.kz = dz * 6;
  P.face = Math.atan2(-dx, -dz);
  shake = 0.35; beep(220, 0.35, 'sawtooth', 0.1, 90); toast('いたっ！');
  const h = $('hurt'); h.classList.remove('on'); void h.offsetWidth; h.classList.add('on');
}
function drown() {
  P.drown = 0.9; splashT = 0; splash.position.set(P.x, 0.04, P.z); splash.visible = true;
  splashRing.scale.setScalar(1); splashRing.material.opacity = 0.9;
  for (const d of drops) { d.position.set(0, 0.05, 0); d.userData.v = new THREE.Vector3((Math.random() - 0.5) * 2.4, 2.5 + Math.random() * 2.5, (Math.random() - 0.5) * 2.4); }
  P.hurt = 0; P.lift = null; beep(420, 0.45, 'sawtooth', 0.08, 120); toast('ざぶん！ さっきの場所にもどるよ');
}

// ---------- 描画 ----------
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();
const look = new THREE.Vector3();
function render(dt) {
  if (C) {
    cam.yaw += (cam.tyaw - cam.yaw) * Math.min(1, dt * 8);
    hero.position.set(P.x, P.y, P.z); hero.rotation.y = P.face;
    const ws = P.warp ? Math.max(0.02, Math.abs(P.warp.t - 0.35) / 0.35) : 1; // ワープでちぢむ
    hero.scale.setScalar(ws); ghost.scale.setScalar(ws); if (P.warp) hero.rotation.y += P.warp.t * 20;
    const inner = hero.userData.inner, f = inner.userData.feet;
    const hurting = P.hurt > 0, t = P.hurtT;
    // ダメージの演技：のけぞり＋ぴょんと弾かれ＋赤く点滅＋星。そのあと無敵のあいだはチカチカ
    if (anim) { // 本番モデル：のけぞりは Hurt アニメにまかせ、ここでは小さくゆらすだけ
      anim.play(hurting || P.drown > 0 ? 'Hurt' : mode === 'clear' ? 'Cheer' : P.walk > 0 ? 'Walk' : 'Idle', hurting ? 0.08 : 0.18);
      anim.speed('Walk', 1.5);
      anim.update(dt);
      inner.rotation.z = hurting ? Math.sin(t * 38) * 0.12 * (1 - t) : 0;
    } else {
      inner.rotation.x = hurting ? -0.7 * Math.sin(Math.PI * Math.min(1, t / 0.5)) : 0;
      inner.rotation.z = hurting ? Math.sin(t * 38) * 0.25 * (1 - t) : 0;
    }
    const flash = hurting ? 0.55 + 0.45 * Math.sin(t * 50) : 0;
    for (const m of hero.userData.mats) m.emissive.setRGB(flash, flash * 0.12, flash * 0.12);
    const stars = inner.userData.stars; stars.visible = hurting;
    if (hurting) { stars.rotation.y = t * 9; stars.children.forEach((s, i) => { const a = s.userData.a; s.position.set(Math.cos(a) * 0.16, Math.sin(t * 12 + a) * 0.03, Math.sin(a) * 0.16); }); }
    const show = P.drown <= 0 && !(P.inv > 0 && !hurting && Math.floor(performance.now() / 70) % 2);
    hero.visible = show; ghost.visible = show;
    if (f) { f[0].position.z = 0.02 + Math.sin(P.walk) * 0.09; f[1].position.z = 0.02 - Math.sin(P.walk) * 0.09; }
    inner.position.y = (f ? Math.abs(Math.sin(P.walk)) * 0.03 : 0) + (hurting ? Math.sin(Math.PI * Math.min(1, t / 0.45)) * 0.3 : 0);
    blob.position.set(P.x, Math.max(0, groundAt(P.x, P.z, P.y).g) + 0.02, P.z);
    blob.visible = P.y > 0.2 && P.drown <= 0;
    const fit = Math.min(C.size, 13) * 0.55 / Math.tan(THREE.MathUtils.degToRad(20)) / Math.min(1, camera.aspect) * cam.zoom;
    look.set(0, 0, 0).addScaledVector(C.center, C.size < 16 ? 0.4 : 0.08).addScaledVector(hero.position, C.size < 16 ? 0.6 : 0.92);
    look.y = hero.position.y + 0.4;
    ghost.position.copy(hero.position); ghost.rotation.y = hero.rotation.y; ghost.userData.inner.position.y = hero.userData.inner.position.y; ghost.userData.inner.rotation.copy(hero.userData.inner.rotation);
    const cp = Math.cos(cam.pitch);
    camera.position.set(look.x + Math.sin(cam.yaw) * cp * fit, look.y + Math.sin(cam.pitch) * fit, look.z + Math.cos(cam.yaw) * cp * fit);
    if (shake > 0) { shake = Math.max(0, shake - dt); camera.position.x += (Math.random() - 0.5) * shake * 0.5; camera.position.y += (Math.random() - 0.5) * shake * 0.5; }
    camera.lookAt(look);
  }
  renderer.render(scene, camera);
}
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (C && mode === 'play') update(dt);
  if (C && C.scenery) C.scenery.update(dt, now / 1000);
  render(dt);
  requestAnimationFrame(frame);
}

// ---------- 起動 ----------
$('ver').textContent = 'ver. ' + VERSION;
loadModels().then(() => {
  if (heroGLTF) useHeroModel(heroGLTF);
  mode = 'title'; show('ovTitle');
  // 画面は暗くならない軽い背景として、タイトルでも1面を表示
  buildCourse(COURSES[0]); P.safe = null; respawn(true); cam.zoom = 1.0;
  requestAnimationFrame(frame);
}).catch((e) => { $('ovLoad').firstChild.textContent = 'よみこみに失敗しました: ' + e; });
window.__game = { sample: (x, z, y) => sample(x, z, y), P, cam, get C() { return C; }, startCourse, COURSES, update, clearCourse, get mode() { return mode; }, keys };
