// コースのまわりの景色：湖・川・山・丘・森・雲・舞う花びら/雪。通れない部分をかざる（軽量：個別メッシュは使わず InstancedMesh にまとめる）
import * as THREE from 'three';

function rng(seed) { // 同じコースは毎回同じ景色になるよう固定乱数
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const PAL = {
  grass: { land: 0x9fd36b, shore: 0xead9a0, water: ['#4fb0ea', '#8fd6ff'], mount: [0x7f9a86, 0x8ca88f, 0x6f8a80, 0x93a58f], cap: 0xffffff, hill: [0x86c25a, 0x93cc66, 0x79b552],
    trees: ['tree', 'tree-pine'], petal: 0xffb7c5, fog: 0xf4fbff },
  snow: { land: 0xeaf2fb, shore: 0xcfe0ef, water: ['#6fb7d6', '#b5e6f5'], mount: [0x8d9bb0, 0x7f8fa8, 0x9aa8bd, 0x8696ad], cap: 0xffffff, hill: [0xf4f8fd, 0xe3edf8, 0xeaf1fa],
    trees: ['tree-snow', 'tree-pine-snow'], petal: 0xffffff, fog: 0xeef4ff },
};

function waterTexture(c0, c1, repeat) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  g.fillStyle = c0; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = c1; g.globalAlpha = 0.55; g.lineWidth = 2; g.lineCap = 'round';
  const r = rng(7);
  for (let i = 0; i < 14; i++) { // 波のすじ（端でつながるよう左右にもうつす）
    const x = r() * 128, y = r() * 128, w = 14 + r() * 18;
    for (const ox of [-128, 0, 128]) { g.beginPath(); g.moveTo(x + ox, y); g.quadraticCurveTo(x + ox + w / 2, y - 5, x + ox + w, y); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// 中心(cx,cz)・半径R のゆらぎのある円形（湖・岸）
function blobGeo(cx, cz, R, phase) {
  const g = new THREE.CircleGeometry(1, 72); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), d = Math.hypot(x, z);
    const k = R * (1 + 0.1 * Math.sin(3 * a + phase) + 0.06 * Math.sin(5 * a + phase * 2));
    p.setXYZ(i, cx + Math.cos(a) * d * k, 0, cz + Math.sin(a) * d * k);
  }
  g.computeVertexNormals();
  return g;
}

function ribbon(points, w0, w1) { // 点列にそった川の帯
  const pos = [], idx = [], uv = [];
  points.forEach((p, i) => {
    const q = points[Math.min(i + 1, points.length - 1)], o = points[Math.max(i - 1, 0)];
    let dx = q[0] - o[0], dz = q[1] - o[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const w = (w0 + (w1 - w0) * i / (points.length - 1)) / 2;
    pos.push(p[0] - dz * w, 0, p[1] + dx * w, p[0] + dz * w, 0, p[1] - dx * w);
    uv.push(0, i * 0.5, 1, i * 0.5);
    if (i) { const a = (i - 1) * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function buildScenery(scene, theme, center, size, models, seed = 1) {
  const P = PAL[theme], rand = rng(seed * 977 + 13);
  const group = new THREE.Group(); scene.add(group);
  const cx = center.x, cz = center.z, R = size * 0.95 + 5;
  const lam = (c, o = {}) => new THREE.MeshLambertMaterial({ color: c, ...o });

  // 地面・岸・湖
  const land = new THREE.Mesh(new THREE.PlaneGeometry(500, 500).rotateX(-Math.PI / 2), lam(P.land));
  land.position.set(cx, -0.08, cz); group.add(land);
  const shore = new THREE.Mesh(blobGeo(cx, cz, R + 1.6, 1.3), lam(P.shore)); shore.position.y = -0.04; group.add(shore);
  const tex = waterTexture(P.water[0], P.water[1], R / 1.6);
  const waterMat = new THREE.MeshLambertMaterial({ map: tex, transparent: true, opacity: 0.95 });
  const lake = new THREE.Mesh(blobGeo(cx, cz, R, 1.3), waterMat); lake.position.y = 0.02; group.add(lake);

  // 川：山から湖へ流れこむ
  const rivers = [];
  const riverTex = waterTexture(P.water[0], P.water[1], 1); riverTex.repeat.set(1, 6);
  const riverMat = new THREE.MeshLambertMaterial({ map: riverTex });
  for (let k = 0; k < 2; k++) {
    const a0 = rand() * Math.PI * 2 + k * Math.PI, pts = [];
    for (let i = 0; i <= 14; i++) {
      const r = R - 2 + i * 6, a = a0 + Math.sin(i * 0.7 + k) * 0.12;
      pts.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]);
    }
    const m = new THREE.Mesh(ribbon(pts, 4.2, 2.2), riverMat); m.position.y = 0.03; group.add(m);
    rivers.push(pts);
  }
  const nearRiver = (x, z) => rivers.some((pts) => pts.some((p) => Math.hypot(p[0] - x, p[1] - z) < 4));

  // 山（円すい＋雪のぼうし）・丘（半球）
  const cone = new THREE.ConeGeometry(1, 1, 7, 1); cone.translate(0, 0.5, 0);
  const capG = new THREE.ConeGeometry(0.4, 0.4, 7, 1); capG.translate(0, 0.8, 0); // 山の上40%
  const NM = 18;
  const mt = new THREE.InstancedMesh(cone, lam(0xffffff), NM), cap = new THREE.InstancedMesh(capG, lam(P.cap), NM);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
  for (let i = 0; i < NM; i++) {
    const a = (i / NM) * Math.PI * 2 + rand() * 0.25, r = R + 22 + rand() * 55;
    const rad = 9 + rand() * 12, h = 14 + rand() * 20;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6);
    m4.compose(new THREE.Vector3(cx + Math.cos(a) * r, -0.1, cz + Math.sin(a) * r), q, new THREE.Vector3(rad, h, rad));
    mt.setMatrixAt(i, m4); cap.setMatrixAt(i, m4);
    mt.setColorAt(i, col.setHex(P.mount[i % P.mount.length]));
  }
  mt.frustumCulled = cap.frustumCulled = false; group.add(mt, cap);

  const hill = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const NH = 14, hl = new THREE.InstancedMesh(hill, lam(0xffffff), NH);
  for (let i = 0; i < NH; i++) {
    const a = rand() * Math.PI * 2, r = R + 8 + rand() * 40;
    if (nearRiver(cx + Math.cos(a) * r, cz + Math.sin(a) * r)) { m4.makeScale(0.001, 0.001, 0.001); hl.setMatrixAt(i, m4); continue; }
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6);
    m4.compose(new THREE.Vector3(cx + Math.cos(a) * r, -0.1, cz + Math.sin(a) * r), q, new THREE.Vector3(5 + rand() * 7, 2.5 + rand() * 4, 5 + rand() * 7));
    hl.setMatrixAt(i, m4); hl.setColorAt(i, col.setHex(P.hill[i % P.hill.length]));
  }
  hl.frustumCulled = false; group.add(hl);

  // 湖に浮かぶ岩の島（遠くから見て変化をつける）
  const NI = 7, isl = new THREE.InstancedMesh(cone, lam(0x8b8f99), NI);
  for (let i = 0; i < NI; i++) {
    const a = (i / NI) * Math.PI * 2 + 0.4, r = R * (0.8 + rand() * 0.15);
    const s = 1.2 + rand() * 1.8;
    m4.compose(new THREE.Vector3(cx + Math.cos(a) * r, -0.1, cz + Math.sin(a) * r), q.identity(), new THREE.Vector3(s, 2 + rand() * 4, s));
    isl.setMatrixAt(i, m4);
  }
  isl.frustumCulled = false; group.add(isl);

  // 森（Kenney の木を岸べにまとめて置く）
  const buckets = {};
  for (let i = 0; i < 90; i++) {
    const a = rand() * Math.PI * 2, r = R + 3 + Math.pow(rand(), 0.7) * 48;
    const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (nearRiver(x, z)) continue;
    const name = P.trees[rand() < 0.6 ? 1 : 0], s = 2 + rand() * 1.8;
    m4.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6), new THREE.Vector3(s, s, s));
    (buckets[name] = buckets[name] || []).push(m4.clone());
  }
  for (const [name, mats] of Object.entries(buckets)) {
    models[name].traverse((o) => {
      if (!o.isMesh) return;
      const im = new THREE.InstancedMesh(o.geometry, o.material, mats.length);
      mats.forEach((m, i) => im.setMatrixAt(i, m.clone().multiply(o.matrixWorld)));
      im.frustumCulled = false; group.add(im);
    });
  }

  // 雲（コースのまわりをゆっくり回る）
  const clouds = new THREE.Group(); group.add(clouds);
  const sph = new THREE.SphereGeometry(1, 8, 6);
  const cm = new THREE.InstancedMesh(sph, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92 }), 70);
  let n = 0;
  for (let i = 0; i < 18; i++) {
    const a = rand() * Math.PI * 2, r = size * 0.9 + 6 + rand() * 40, y = 3 + rand() * 20;
    const bx = Math.cos(a) * r, bz = Math.sin(a) * r;
    for (let j = 0; j < 4 && n < 70; j++, n++) {
      const s = 1.6 + rand() * 1.8;
      m4.compose(new THREE.Vector3(bx + (j - 1.5) * 2.1, y + rand() * 0.8, bz + (rand() - 0.5) * 2), q.identity(), new THREE.Vector3(s * 1.5, s * 0.8, s));
      cm.setMatrixAt(n, m4);
    }
  }
  cm.count = n; cm.frustumCulled = false; clouds.add(cm); clouds.position.set(cx, 0, cz);

  // 舞う花びら（草原）/ 雪（雪山）
  const NP = 240, pp = new Float32Array(NP * 3);
  const box = size * 1.4;
  for (let i = 0; i < NP; i++) { pp[i * 3] = cx + (rand() - 0.5) * box; pp[i * 3 + 1] = rand() * 22; pp[i * 3 + 2] = cz + (rand() - 0.5) * box; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: P.petal, size: theme === 'snow' ? 0.16 : 0.2, transparent: true, opacity: 0.9 }));
  pts.frustumCulled = false; group.add(pts);

  scene.fog = new THREE.Fog(P.fog, 55, 170);

  return {
    group,
    update(dt, time) {
      tex.offset.x = (time * 0.012) % 1; tex.offset.y = (time * 0.008) % 1;
      riverTex.offset.y = (-time * 0.25) % 1;
      clouds.rotation.y = time * 0.006;
      const sp = theme === 'snow' ? 1.1 : 0.45, sw = theme === 'snow' ? 0.3 : 0.9;
      const a = pg.attributes.position.array;
      for (let i = 0; i < NP; i++) {
        a[i * 3 + 1] -= sp * dt;
        a[i * 3] += Math.sin(time * 0.8 + i) * sw * dt;
        a[i * 3 + 2] += Math.cos(time * 0.6 + i * 1.7) * sw * dt;
        if (a[i * 3 + 1] < 0) a[i * 3 + 1] = 22;
      }
      pg.attributes.position.needsUpdate = true;
    },
    dispose() {
      scene.remove(group); scene.fog = null;
      group.traverse((o) => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.isInstancedMesh) o.geometry.dispose(); });
      tex.dispose(); riverTex.dispose();
    },
  };
}
