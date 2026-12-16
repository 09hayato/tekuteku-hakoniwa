// 箱庭ジオラマ：コースを四角い土台の上にのせ、湖・川・山・丘・森・家を土台の中に組み込む。
// 土台・地形は「見える面だけ」を1つのメッシュにまとめ、木や家は InstancedMesh にして軽くしている。
import * as THREE from 'three';

function rng(seed) { // 同じコースは毎回同じ景色になるよう固定乱数
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hash2 = (i, j, s = 0) => { const v = Math.sin(i * 127.1 + j * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const smooth = (a, b, t) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };

const PAL = {
  grass: {
    grass: [0x86c25a, 0x7fbb54, 0x8fcb62], lip: 0x6aa844, sand: 0xe9d9a0, earth: 0x9c6a43, rock: [0x8d8a84, 0x7f7c78], snow: 0xffffff,
    water: ['#4fb0ea', '#9bdcff'], waterSide: 0x3d86bd, leaf: [0x4fae5a, 0x3f9b52, 0x5cbc62], trunk: 0x7a4a1e,
    cliff: ['#c98f5e', '#b8804f', '#d09a68', '#a8724a'], moss: 0x7ab648, petal: 0xffb7c5, roof: [0xd9534f, 0xe8883a, 0x4f86c9], wall: 0xf6e7c8,
  },
  snow: {
    grass: [0xf4f8fd, 0xe6eef8, 0xeef4fb], lip: 0xffffff, sand: 0xd6e4f0, earth: 0x8a7468, rock: [0x8b97ab, 0x7d8aa0], snow: 0xffffff,
    water: ['#6fb7d6', '#c4eefa'], waterSide: 0x4b93b4, leaf: [0x4f8f78, 0x3f7f6e, 0x5a9a82], trunk: 0x6b4a33,
    cliff: ['#b3a398', '#a29389', '#bfb0a4', '#968880'], moss: 0xf2f8ff, petal: 0xffffff, roof: [0x8a4f3a, 0x4f6fa8, 0xb8483c], wall: 0xe9dcc6,
  },
};

function canvasTex(w, h, draw, rx = 1, ry = 1) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const waterTexture = (c0, c1, repeat) => canvasTex(128, 128, (g) => {
  g.fillStyle = c0; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = c1; g.globalAlpha = 0.55; g.lineWidth = 2; g.lineCap = 'round';
  const r = rng(7);
  for (let i = 0; i < 14; i++) {
    const x = r() * 128, y = r() * 128, w = 14 + r() * 18;
    for (const ox of [-128, 0, 128]) { g.beginPath(); g.moveTo(x + ox, y); g.quadraticCurveTo(x + ox + w / 2, y - 5, x + ox + w, y); g.stroke(); }
  }
}, repeat, repeat);

// 岩の地層：2×2マスぶんの絵。横に並べても縦に積んでもつながる
function rockTexture(colors, seed) {
  return canvasTex(128, 128, (g, w, h) => {
    const r = rng(seed), rows = 4, rh = h / rows;
    for (let row = 0; row < rows; row++) {
      const cuts = [0]; const n = 2 + Math.floor(r() * 2);
      for (let k = 0; k < n; k++) cuts.push(8 + r() * (w - 16));
      cuts.sort((a, b) => a - b); cuts.push(w);
      for (let k = 0; k < cuts.length - 1; k++) {
        g.fillStyle = colors[Math.floor(r() * colors.length)];
        g.fillRect(cuts[k], row * rh, cuts[k + 1] - cuts[k], rh);
        for (let s = 0; s < 14; s++) { // こまかい粒
          g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(60,30,10,0.14)';
          g.fillRect(cuts[k] + r() * (cuts[k + 1] - cuts[k]), row * rh + r() * rh, 2 + r() * 3, 1 + r() * 2);
        }
        g.fillStyle = 'rgba(70,40,20,0.55)'; g.fillRect(cuts[k], row * rh, 2, rh); // 縦の割れ目
      }
      g.fillStyle = 'rgba(70,40,20,0.6)'; g.fillRect(0, row * rh, w, 2);          // 地層のすじ
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(0, row * rh + 2, w, 2);
    }
  }, 1, 1);
}
const strataTexture = (base) => canvasTex(16, 128, (g, w, h) => {
  const r = rng(31);
  for (let y = 0; y < h; y += 8) {
    const k = 0.75 + r() * 0.35; const c = new THREE.Color(base).multiplyScalar(k);
    g.fillStyle = `rgb(${c.r * 255 | 0},${c.g * 255 | 0},${c.b * 255 | 0})`; g.fillRect(0, y, w, 8);
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, y, w, 1);
  }
});

// ---- 足場（柱）の下の岩肌：見える壁だけを1つのメッシュにする ----
export function buildCliffs(def, theme, isHidden) {
  const P = PAL[theme], H = def.map.length, W = def.map[0].length;
  const topAt = (x, z) => (x < 0 || z < 0 || x >= W || z >= H || def.map[z][x] === '.' || isHidden(x, z)) ? -Infinity : parseInt(def.map[z][x], 36) * 0.5;
  const pos = [], col = [], uv = [], idx = [];
  const moss = new THREE.Color(P.moss), c = new THREE.Color();
  const vtx = (x, y, z, u, ytop) => { // 色：水ぎわほど暗く、てっぺんは苔（雪）をまとう
    c.setRGB(1, 1, 1).multiplyScalar(0.55 + 0.45 * smooth(-0.4, 5, y));
    c.lerp(moss, smooth(ytop - 0.45, ytop, y) * 0.85);
    pos.push(x, y, z); col.push(c.r, c.g, c.b); uv.push(u * 0.5, y * 0.5);
  };
  const wall = (axis, fixed, u0, u1, yb, ytop) => {
    const ys = new Set([yb, ytop]);
    for (let y = Math.ceil(yb + 1e-6); y < ytop - 0.01; y++) ys.add(y);
    if (ytop - 0.45 > yb + 0.01) ys.add(ytop - 0.45);
    const sorted = [...ys].sort((p, q) => p - q);
    for (let i = 0; i < sorted.length - 1; i++) {
      const s = pos.length / 3;
      for (const y of [sorted[i], sorted[i + 1]]) {
        if (axis === 'z') { vtx(u0, y, fixed, u0, ytop); vtx(u1, y, fixed, u1, ytop); } else { vtx(fixed, y, u0, u0, ytop); vtx(fixed, y, u1, u1, ytop); }
      }
      idx.push(s, s + 1, s + 2, s + 1, s + 3, s + 2);
    }
  };
  for (let z = 0; z < H; z++) for (let x = 0; x < W; x++) {
    if (def.map[z][x] === '.' || isHidden(x, z)) continue;
    const n = parseInt(def.map[z][x], 36), y0 = n % 2 ? (n - 1) / 2 : n / 2 - 1;
    if (y0 <= 0) continue;
    const e = 0.49;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const hn = topAt(x + dx, z + dz);
      if (hn >= y0) continue;
      const yb = Math.max(hn, -0.4);
      if (dx) wall('x', x + dx * e, z - e, z + e, yb, y0); else wall('z', z + dz * e, x - e, x + e, yb, y0);
    }
  }
  // 空中の足場：側面（となりに同じ高さの足場がなければ）と裏面
  const overAt = new Map(); for (const o of def.over || []) overAt.set(o.x + ',' + o.z + ',' + o.bot + ',' + o.top, o);
  for (const o of def.over || []) {
    if (o.rope) continue; // 吊り橋は game.js が板とロープで描く
    const y0 = o.top % 2 ? (o.top - 1) / 2 : o.top / 2 - 1, yb = o.bot * 0.5, e = 0.49;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      if (overAt.has((o.x + dx) + ',' + (o.z + dz) + ',' + o.bot + ',' + o.top)) continue;
      const hn = topAt(o.x + dx, o.z + dz); if (hn >= y0) continue;
      const b = Math.max(yb, hn);
      if (y0 > b + 0.01) { if (dx) wall('x', o.x + dx * e, o.z - e, o.z + e, b, y0); else wall('z', o.z + dz * e, o.x - e, o.x + e, b, y0); }
    }
    if (y0 > yb + 0.01) { // 裏面
      const s0 = pos.length / 3;
      for (const [ux, uz] of [[-e, -e], [e, -e], [-e, e], [e, e]]) vtx(o.x + ux, yb, o.z + uz, ux, y0);
      idx.push(s0, s0 + 1, s0 + 2, s0 + 1, s0 + 3, s0 + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  const tex = rockTexture(P.cliff, 11);
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex, vertexColors: true, side: THREE.DoubleSide }));
  mesh.frustumCulled = false;
  mesh.userData.dispose = () => { g.dispose(); tex.dispose(); mesh.material.dispose(); };
  return mesh;
}

// ---- ジオラマ本体 ----
export function buildScenery(scene, theme, W, H, seed, models, M = 7) { // M=コースのまわりの景色の幅（0=コースそのものが箱庭）
  const P = PAL[theme], rand = rng(seed * 977 + 13);
  const S = Math.max(W, H) + M * 2;     // 一辺 S マスの四角い土台
  const ox = (W - S) / 2, oz = (H - S) / 2;     // 土台の左上マスのワールド座標
  const group = new THREE.Group(); scene.add(group);
  const cx = (W - 1) / 2, cz = (H - 1) / 2;
  const wx = (i) => ox + i, wz = (j) => oz + j;

  // --- 地形マップ（0=水、1以上=陸の高さ。1段=0.5m） ---
  const hgt = Array.from({ length: S }, () => new Array(S).fill(1));
  const lakeR = 1.6;
  for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
    const x = wx(i), z = wz(j);
    if (x >= -lakeR && x <= W - 1 + lakeR && z >= -lakeR && z <= H - 1 + lakeR) hgt[i][j] = 0;
  }
  for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) { // 湖のふちをゆらがせる
    const x = wx(i), z = wz(j), d = Math.max(Math.abs(x - cx) - (W - 1) / 2, Math.abs(z - cz) - (H - 1) / 2);
    if (d > lakeR && d < lakeR + 1.6 && hash2(i, j, seed) < 0.35 * (1.6 - (d - lakeR))) hgt[i][j] = 0;
  }
  const sides = [0, 1, 2, 3].sort(() => rand() - 0.5).slice(0, 2); // 川：湖から土台のふちまで蛇行
  for (const sd of sides) {
    const horiz = sd < 2, dir = sd % 2 ? 1 : -1, lat0 = Math.round((rand() - 0.5) * S * 0.4), ph = rand() * 6, mid = Math.floor((S - 1) / 2);
    for (let t = 0; t < S; t++) {
      const lat = mid + lat0 + Math.round(Math.sin(t * 0.55 + ph) * 1.6), main = dir > 0 ? t : S - 1 - t;
      for (let w = -1; w <= 0; w++) {
        const a = Math.min(S - 1, Math.max(0, lat + w));
        if (horiz) hgt[main][a] = 0; else hgt[a][main] = 0;
      }
    }
  }
  const isWater = (i, j) => (i < 0 || j < 0 || i >= S || j >= S) ? false : hgt[i][j] === 0;
  const nearWater = (i, j, r = 1) => { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (isWater(i + a, j + b)) return true; return false; };
  const bumps = []; // 山・丘
  const corners = [[2.5, 2.5], [S - 3.5, 2.5], [2.5, S - 3.5], [S - 3.5, S - 3.5]].sort(() => rand() - 0.5);
  corners.slice(0, 3).forEach(([bi, bj], n) => bumps.push({ i: bi + rand() * 1.5, j: bj + rand() * 1.5, r: 4.4 + rand() * 1.6, a: n === 0 ? 17 : 11 + rand() * 4 }));
  for (let n = 0; n < 14; n++) bumps.push({ i: rand() * S, j: rand() * S, r: 1.6 + rand() * 1.6, a: 2 + rand() * 2.5 });
  for (const b of bumps) for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
    if (hgt[i][j] === 0) continue;
    const d = Math.hypot(i - b.i, j - b.j); if (d >= b.r) continue;
    const add = Math.round(b.a * Math.pow(1 - d / b.r, 1.15) + (b.a > 5 && hash2(i, j, 3) < 0.25 ? 1 : 0));
    hgt[i][j] = Math.max(hgt[i][j], 1 + add);
  }
  for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) if (hgt[i][j] > 0 && nearWater(i, j, 1)) hgt[i][j] = Math.min(hgt[i][j], 1);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);

  // --- 水・土台 ---
  const wt = waterTexture(P.water[0], P.water[1], S / 4);
  const sideM = new THREE.MeshLambertMaterial({ color: P.waterSide }), topM = new THREE.MeshLambertMaterial({ map: wt });
  const water = new THREE.Mesh(new THREE.BoxGeometry(S - 0.02, 0.5, S - 0.02), [sideM, sideM, topM, sideM, sideM, sideM]);
  water.position.set(cx, -0.25, cz); group.add(water);
  const st = strataTexture(0x8a5a38), stM = new THREE.MeshLambertMaterial({ map: st });
  const baseBox = new THREE.Mesh(new THREE.BoxGeometry(S - 0.04, 3.5, S - 0.04), [stM, stM, new THREE.MeshLambertMaterial({ color: 0x5a3b26 }), new THREE.MeshLambertMaterial({ color: 0x3b2718 }), stM, stM]);
  baseBox.position.set(cx, -0.5 - 1.75, cz); group.add(baseBox);

  // --- 地形：zip の Kenney ブロックを積む（見える段だけ）。置いた物は InstancedMesh にまとめる ---
  const buckets = {};
  const put = (name, x, y, z, ry = 0, s = 1) => {
    m4.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(UP, ry), new THREE.Vector3(s, s, s));
    (buckets[name] = buckets[name] || []).push(m4.clone());
  };
  const topY = (i, j) => (i < 0 || j < 0 || i >= S || j >= S) ? -Infinity : hgt[i][j] * 0.5;
  const kind = theme === 'snow' ? 'snow' : 'grass';
  for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
    const n = hgt[i][j]; if (!n) continue;
    const x = wx(i), z = wz(j), full = Math.floor(n / 2);
    const nbMin = Math.min(topY(i + 1, j), topY(i - 1, j), topY(i, j + 1), topY(i, j - 1));
    const name = (y, low) => `block-${y >= 5 ? 'snow' : kind}${low ? '-low' : ''}`; // 高いところは雪のぼうし
    for (let k = 0; k < full; k++) if ((k === full - 1 && n % 2 === 0) || nbMin < k + 1) put(name(k), x, k, z);
    if (n % 2) put(name(full, true), x, full, z);
    if (i === 0 || j === 0 || i === S - 1 || j === S - 1) put(`block-${kind}`, x, -1, z); // 土台のふちは水面まで
  }

  // --- かざり（木・岩・花・柵など）。すべて zip のモデル ---
  const TREES = theme === 'snow' ? ['tree-snow', 'tree-pine-snow'] : ['tree', 'tree-pine'];
  const SMALL = theme === 'snow' ? ['rocks', 'stones', 'plant'] : ['flowers', 'flowers-tall', 'grass', 'plant', 'mushrooms', 'rocks', 'stones'];
  const used = new Set();
  for (let i = 1; i < S - 1; i++) for (let j = 1; j < S - 1; j++) {
    const h = hgt[i][j]; if (!h || h > 8 || nearWater(i, j, 1)) continue;
    const forest = hash2(Math.floor(i / 3), Math.floor(j / 3), seed) < 0.55, r = hash2(i, j, 21);
    const x = wx(i) + (hash2(i, j, 22) - 0.5) * 0.3, z = wz(j) + (hash2(i, j, 23) - 0.5) * 0.3, y = h * 0.5, ry = hash2(i, j, 24) * 6.28;
    if (r < (forest ? 0.42 : 0.04)) { put(TREES[hash2(i, j, 25) < 0.45 ? 0 : 1], x, y, z, ry, 1.0 + hash2(i, j, 26) * 0.5); used.add(i + ',' + j); }
    else if (r > 0.80 && r < 0.9) put(SMALL[Math.floor(hash2(i, j, 27) * SMALL.length)], x, y, z, ry, 1.0 + hash2(i, j, 28) * 0.6);
  }
  // 野営地（木箱・たる・看板）と柵：平らな場所に数か所
  let camps = 0;
  for (let i = 2; i < S - 2 && camps < 4; i++) for (let j = 2; j < S - 2 && camps < 4; j++) {
    if (hgt[i][j] !== 1 || nearWater(i, j, 2) || used.has(i + ',' + j) || hash2(i, j, 51) > 0.012) continue;
    camps++;
    const x = wx(i), z = wz(j);
    put('crate', x, 0.5, z, 0.4, 1.4); put('barrel', x + 0.7, 0.5, z + 0.2, 1, 1.5); put('sign', x - 0.6, 0.5, z + 0.5, 0.3, 1.5);
    for (let k = -1; k <= 1; k++) put('fence-low-straight', x + k, 0.5, z - 1.4, 0, 1.0);
  }
  for (const [name, mats] of Object.entries(buckets)) {
    if (!models[name]) continue;
    models[name].traverse((o) => {
      if (!o.isMesh) return;
      const im = new THREE.InstancedMesh(o.geometry, o.material, mats.length);
      mats.forEach((m, k) => im.setMatrixAt(k, m.clone().multiply(o.matrixWorld)));
      im.frustumCulled = false; group.add(im);
    });
  }

  // --- 雲（土台のまわりをゆっくり回る） ---
  const clouds = new THREE.Group(); group.add(clouds);
  const cm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.93 }), 72);
  let n = 0;
  for (let i = 0; i < 18; i++) {
    const ang = rand() * Math.PI * 2, r = Math.max(S * 0.78, S / 2 + 12) + rand() * 14, y = M ? -3 + rand() * 24 : -9 + rand() * 12; // 小さい箱庭は雲の上にうかぶ
    const bx = Math.cos(ang) * r, bz = Math.sin(ang) * r;
    for (let j = 0; j < 4 && n < 72; j++, n++) {
      const s = 1.5 + rand() * 1.8;
      m4.compose(new THREE.Vector3(bx + (j - 1.5) * 2.0, y + rand() * 0.7, bz + (rand() - 0.5) * 2), q.identity(), new THREE.Vector3(s * 1.5, s * 0.75, s));
      cm.setMatrixAt(n, m4);
    }
  }
  cm.count = n; cm.frustumCulled = false; clouds.add(cm); clouds.position.set(cx, 0, cz);

  // --- 舞う花びら（草原）/ 雪（雪山） ---
  const NP = 240, pp = new Float32Array(NP * 3);
  for (let i = 0; i < NP; i++) { pp[i * 3] = cx + (rand() - 0.5) * S; pp[i * 3 + 1] = rand() * 22; pp[i * 3 + 2] = cz + (rand() - 0.5) * S; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: P.petal, size: theme === 'snow' ? 0.16 : 0.2, transparent: true, opacity: 0.9 }));
  pts.frustumCulled = false; group.add(pts);

  scene.fog = null;
  const sp = theme === 'snow' ? 1.1 : 0.45, sw = theme === 'snow' ? 0.3 : 0.9;
  return {
    group, size: S,
    update(dt, time) {
      wt.offset.x = (time * 0.012) % 1; wt.offset.y = (time * 0.008) % 1;
      clouds.rotation.y = time * 0.006;
      const arr = pg.attributes.position.array;
      for (let i = 0; i < NP; i++) {
        arr[i * 3 + 1] -= sp * dt;
        arr[i * 3] += Math.sin(time * 0.8 + i) * sw * dt;
        arr[i * 3 + 2] += Math.cos(time * 0.6 + i * 1.7) * sw * dt;
        if (arr[i * 3 + 1] < 0) arr[i * 3 + 1] = 22;
      }
      pg.attributes.position.needsUpdate = true;
    },
    dispose() {
      scene.remove(group);
      group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); });
      wt.dispose(); st.dispose();
    },
  };
}
