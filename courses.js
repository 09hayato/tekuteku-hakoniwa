// コースデータ。map の文字=高さ（36進数、1=0.5m）。'.'=何もない。座標は x=列, z=行。
// 段差は半ブロック(1段)まで登れる。lifts: 横リフト(a≠b)・エレベーター(a=b, level→level2)
function build(W, H) {
  const a = Array.from({ length: H }, () => Array(W).fill('.')), over = [], ramps = [], ropes = [];
  const set = (x, z, l) => { a[z][x] = l.toString(36); };
  return {
    set,
    rect(x0, z0, x1, z1, l) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, z, l); },
    // (x,z)から(dx,dz)方向へ n マス、1マスごとに step 段ずつ高くなる階段（幅 w）
    stairs(x, z, dx, dz, l0, n, w = 1, step = 1) {
      for (let i = 0; i < n; i++) for (let k = 0; k < w; k++) set(x + dx * i + (dz ? k : 0), z + dz * i + (dx ? k : 0), l0 + i * step);
    },
    clear(x0, z0, x1, z1) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) a[z][x] = '.'; },
    // 空中の足場（橋・トンネルの天井）。bot〜top（半段単位）。下のマスはそのまま通れる
    slab(x0, z0, x1, z1, bot, top) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) over.push({ x, z, bot, top }); },
    // 坂：(x,z) から d の向きへ rise 段（半段単位）のぼる。l は低い端の高さ
    ramp(x, z, d, l, rise = 2) { set(x, z, l); ramps.push({ x, z, d, rise }); },
    // 文字の高さマップ（36進数の1文字=高さ、'.'=水、' '=そのまま）を (x0,z0) から描く
    rows(x0, z0, rs) { rs.forEach((r, dz) => [...r.replace(/ /g, '')].forEach((ch, dx) => { a[z0 + dz][x0 + dx] = ch; })); },
    // 吊り橋：(x0,z0)→(x1,z1) のまっすぐな列に、高さ l（半段）の板をわたす。下は通れる（川・道）
    rope(x0, z0, x1, z1, l) {
      const n = Math.max(Math.abs(x1 - x0), Math.abs(z1 - z0)), dx = Math.sign(x1 - x0), dz = Math.sign(z1 - z0);
      for (let i = 0; i <= n; i++) over.push({ x: x0 + dx * i, z: z0 + dz * i, bot: l - 1, top: l, rope: true });
      ropes.push({ x0, z0, x1, z1, l });
    },
    over, ramps, ropes,
    map: () => a.map((r) => r.join('')),
  };
}

// ステージ1：ひだまり高原（14マス四方の立体箱庭）。坂・水路にかかるスイッチの橋・谷をわたるリフト
// 高さ（半段）: 地面1・下段4(2m)・中段8(4m)・上段12(6m)・てっぺん16(8m)
const c1 = build(14, 14);
c1.rows(0, 0, [
  'g g g c c c c 8 8 8 . . 8 8',
  'g g g c c c c 8 8 8 . . 8 8',
  'c c c c c c c 8 8 8 . . 8 8',
  'c c c c c c c 8 8 8 4 4 4 4',
  '8 8 8 8 8 8 8 8 8 8 4 4 4 4',
  '8 8 8 8 8 8 8 8 8 8 4 4 4 4',
  '8 8 8 8 8 8 8 8 8 8 4 4 4 4',
  '. . 8 . . . . . . . 4 4 4 4',
  '4 4 4 4 4 4 4 4 4 4 4 4 4 4',
  '4 4 4 4 4 4 4 4 4 4 4 4 4 4',
  '4 4 4 4 4 4 4 4 4 4 4 4 4 4',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '. . . . 1 1 1 1 1 1 1 1 1 1',
  '. . . . 1 1 1 1 1 1 1 1 1 1',
]);
c1.ramp(13, 11, 'N', 1);               // 地面→下段（坂のあと半段）
c1.ramp(2, 9, 'N', 4); c1.ramp(2, 8, 'N', 6); // 水路の手前で中段の高さまで
c1.ramp(12, 9, 'W', 4); c1.set(11, 9, 6);     // スイッチののった小山
c1.ramp(5, 5, 'N', 8); c1.ramp(5, 4, 'N', 10); // 中段→上段
c1.ramp(4, 1, 'W', 12); c1.ramp(3, 1, 'W', 14); // 上段→てっぺん
const C1 = {
  id: 'c1', name: 'ひだまり高原', theme: 'grass', sky: ['#bfe6ff', '#f4fbff'], rim: 0,
  hint: '坂をのぼって、ジャンプなしでてっぺんの旗へ。スイッチを踏むと水路に橋がかかる',
  map: c1.map(), ramps: c1.ramps,
  items: [
    { t: 'S', x: 11, z: 12 }, { t: 'G', x: 1, z: 0 },
    { t: 'B', x: 11, z: 9 }, { t: 'r', x: 2, z: 7 },
    { t: 'K', x: 13, z: 0 }, { t: 'L', x: 5, z: 3 },
    { t: 'c', x: 0, z: 4 }, { t: 'c', x: 13, z: 2 }, { t: 'c', x: 0, z: 2 },
  ],
  decor: [
    { t: 'tree', x: 4, z: 13 }, { t: 'flowers', x: 6, z: 12 }, { t: 'grass', x: 9, z: 13 }, { t: 'flowers', x: 0, z: 11 },
    { t: 'tree', x: 0, z: 8 }, { t: 'flowers', x: 7, z: 10 }, { t: 'grass', x: 10, z: 8 }, { t: 'rocks', x: 13, z: 7 }, { t: 'tree', x: 10, z: 3 },
    { t: 'tree', x: 9, z: 6 }, { t: 'flowers', x: 1, z: 5 }, { t: 'grass', x: 7, z: 4 }, { t: 'flowers', x: 8, z: 2 },
    { t: 'tree', x: 6, z: 0 }, { t: 'flowers', x: 2, z: 3 }, { t: 'grass', x: 6, z: 2 }, { t: 'flowers', x: 2, z: 0 },
  ],
  lifts: [{ a: [10, 1], b: [11, 1], level: 8, period: 5 }],
  enemies: [{ type: 'spike', a: [4, 10], b: [9, 10], level: 4, speed: 1.4 }],
};

// ステージ2：ゆきのからくり山（14マス四方）。山の中のほら穴・たて穴のエレベーター・高い谷にかかる橋
// 高さ（半段）: 地面1・下段6(3m)・中段12(6m)・上段16(8m)・山頂20(10m)
const c2 = build(14, 14);
c2.rows(0, 0, [
  'k k i i g k c c c c c . c c',
  'k k g g g k c c c c c c c c',
  'g g g g g k c c c c c . c c',
  'g g g g g k c c c c c . a 6',
  'k k 1 1 1 c c c c c c 6 8 6',
  'c c 1 1 1 c c c c c c 6 6 6',
  '6 6 6 1 6 6 6 6 6 6 6 6 6 6',
  '6 6 6 1 6 6 6 6 6 6 6 6 6 6',
  '6 6 6 1 6 6 6 6 6 6 6 6 6 6',
  '1 1 1 1 1 1 1 1 1 3 6 1 1 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 . . . . 1 1',
  '1 1 1 1 1 1 1 1 . . . . 1 1',
]);
c2.ramp(8, 9, 'E', 1); c2.ramp(9, 9, 'E', 3);                       // 地面→下段（がけにそった坂）
c2.ramp(12, 5, 'N', 6); c2.ramp(12, 4, 'N', 8); c2.ramp(12, 3, 'N', 10); // 下段→東の見はり台
c2.ramp(3, 1, 'N', 16); c2.ramp(2, 0, 'W', 18);                     // 上段→おどり場→山頂
for (const [x, z, t] of [[3, 4, 20], [4, 4, 20], [2, 5, 12], [3, 5, 12], [4, 5, 12]]) c2.slab(x, z, x, z, 4, t); // ほら穴の天井（奥は岩のうね）
for (let z = 6; z <= 8; z++) c2.slab(3, z, 3, z, 4, 6);             // ほら穴へのトンネル
const C2 = {
  id: 'c2', name: 'ゆきのからくり山', theme: 'snow', sky: ['#a9c8f0', '#eef4ff'], rim: 0,
  hint: 'ほら穴のスイッチで、高い谷に橋がかかる。中段の穴からほら穴へもどれるよ',
  map: c2.map(), ramps: c2.ramps, over: c2.over,
  items: [
    { t: 'S', x: 12, z: 11 }, { t: 'G', x: 0, z: 1 },
    { t: 'B', x: 4, z: 5 }, { t: 'r', x: 11, z: 1 },
    { t: 'K', x: 6, z: 0 }, { t: 'L', x: 1, z: 0 },
    { t: 'c', x: 4, z: 4 }, { t: 'c', x: 13, z: 0 }, { t: 'c', x: 0, z: 5 },
  ],
  decor: [
    { t: 'pine', x: 0, z: 13 }, { t: 'pine', x: 6, z: 12 }, { t: 'rocks', x: 13, z: 13 }, { t: 'flowers', x: 2, z: 11 }, { t: 'grass', x: 10, z: 10 },
    { t: 'pine', x: 0, z: 6 }, { t: 'rocks', x: 6, z: 7 }, { t: 'pine', x: 9, z: 6 }, { t: 'grass', x: 13, z: 8 },
    { t: 'pine', x: 10, z: 4 }, { t: 'rocks', x: 7, z: 4 }, { t: 'flowers', x: 8, z: 1 }, { t: 'pine', x: 5, z: 5 },
    { t: 'flowers', x: 1, z: 2 }, { t: 'pine', x: 4, z: 3 }, { t: 'rocks', x: 13, z: 2 },
  ],
  lifts: [{ a: [2, 4], b: [2, 4], level: 1, level2: 16, period: 9 }],
  enemies: [{ type: 'spike', a: [6, 2], b: [10, 2], level: 12, speed: 1.4 }],
};

// ステージ3：ゆうやけ工房（14マス四方）。吹きぬけの上で2本のベルトコンベア橋が十字に重なる
// 高さ（半段）: 地面1・下段6(3m)・中段12(6m)・塔18(9m)
const c3 = build(14, 14);
c3.rows(0, 0, [
  'i i i i i c c c c c c c c c',
  'i i i i c c c c c c c c c c',
  'i i i i i c c c c c c c c c',
  'c c c c c c c c c c c c c c',
  'c c c c c c c c c c c c c c',
  '6 a 6 6 6 1 1 1 1 6 6 6 6 6',
  '6 8 6 6 6 1 1 1 1 6 6 6 6 6',
  '6 6 6 6 6 1 1 1 1 6 6 6 6 6',
  '6 6 6 6 6 1 1 1 1 6 6 6 6 6',
  '6 6 6 6 6 c 1 c c 6 6 6 6 6',
  '6 6 6 6 6 c 1 c c 6 6 6 6 6',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '. . . . 1 1 1 1 1 1 1 1 1 1',
  '. . . . 1 1 1 1 1 1 1 1 1 1',
]);
c3.ramp(1, 7, 'N', 6); c3.ramp(1, 6, 'N', 8); c3.ramp(1, 5, 'N', 10); // 西の坂（下段→中段）
for (let x = 5; x <= 8; x++) c3.slab(x, 6, x, 6, 4, 6);    // 下段の高さのコンベア橋（東西）
for (let z = 5; z <= 8; z++) c3.slab(6, z, 6, z, 10, 12);  // 中段の高さの橋（南北）。下の橋と十字に重なる
c3.slab(6, 9, 6, 10, 4, 12);                               // 見はり塔の下のトンネル
const C3 = {
  id: 'c3', name: 'ゆうやけ工房', theme: 'grass', sky: ['#ffb27e', '#ffe6c4'], rim: 0,
  hint: 'コンベアは逆向きに流れる。ノコギリのすきをついて、橋の上下を行き来しよう',
  map: c3.map(), ramps: c3.ramps, over: c3.over,
  items: [
    { t: 'S', x: 9, z: 12 }, { t: 'G', x: 1, z: 1 },
    { t: 'K', x: 8, z: 10 }, { t: 'L', x: 5, z: 1 },
    { t: 'c', x: 5, z: 5 }, { t: 'c', x: 5, z: 10 }, { t: 'c', x: 13, z: 0 },
    ...[5, 6, 7, 8].map((x) => ({ t: 'V', x, z: 6, d: 'E', l: 6 })),
    { t: 'V', x: 6, z: 7, d: 'S', l: 12 }, { t: 'V', x: 6, z: 8, d: 'S', l: 12 },
  ],
  decor: [
    { t: 'tree', x: 4, z: 13 }, { t: 'barrel', x: 12, z: 11 }, { t: 'flowers', x: 7, z: 12 }, { t: 'crate', x: 13, z: 13 },
    { t: 'tree', x: 0, z: 10 }, { t: 'barrel', x: 3, z: 8 }, { t: 'flowers', x: 2, z: 9 }, { t: 'crate', x: 0, z: 5 },
    { t: 'tree', x: 13, z: 9 }, { t: 'barrel', x: 11, z: 6 }, { t: 'grass', x: 12, z: 8 },
    { t: 'crate', x: 10, z: 0 }, { t: 'barrel', x: 8, z: 2 }, { t: 'tree', x: 12, z: 3 }, { t: 'flowers', x: 2, z: 3 },
    { t: 'flowers', x: 7, z: 9 }, { t: 'tree', x: 3, z: 0 },
  ],
  lifts: [
    { a: [8, 8], b: [8, 8], level: 1, level2: 6, period: 6 },
    { a: [4, 1], b: [4, 1], level: 12, level2: 18, period: 7 },
  ],
  enemies: [
    { type: 'saw', a: [0, 4], b: [4, 4], level: 12, speed: 1.2 }, // 1マス幅の橋の上には置かない（よけられないため）
    { type: 'saw', a: [9, 3], b: [13, 3], level: 12, speed: 1.6 },
  ],
};

// 文字の絵からマスと仕掛けを置く。legend: 文字 -> { l: 高さ, item: {...} }（' '=何も置かない）
function paint(g, x0, z0, rows, legend, items, alt) {
  rows.forEach((r, dz) => [...r].forEach((ch, dx) => {
    const e = legend[ch]; if (!e) return;
    const x = x0 + dx, z = z0 + dz;
    g.set(x, z, e.l);
    if (e.item) items.push({ ...e.item, x, z });
    if (e.alt && alt) alt.push(x + ',' + z); // 壁など、見た目を別のブロックにするマス
  }));
}

// ステージ4：からくり迷宮庭園（14マス四方）。池の上で、色スイッチで出る橋と動かない空の橋が重なる。
// 赤・青のスイッチは踏むたびに切りかわり、扉（x=ONで開く／X=ONで閉まる）と橋が連動する
// 高さ（半段）: 地面1・下の庭4(2m)・上の庭10(5m)・塔16(8m)・てっぺん20(10m)
const c4 = build(14, 14);
c4.rows(0, 0, [
  'k k g g g a a a a e a a a a',
  'k k i g g e e a a e a a a a',
  'g g g g g d a a a a a a a a',
  'g g g g g e e a a e a a a a',
  'g g g g g a a a a e a a a a',
  '4 4 4 4 4 . . . . 4 4 4 4 4',
  '4 4 4 4 4 4 4 4 4 4 4 4 4 4',
  '4 4 4 4 4 . . . . 4 4 4 4 4',
  '4 4 4 4 4 . . . . 4 4 4 4 4',
  '1 1 1 1 1 a a a a a 7 4 4 4',
  '1 1 1 1 1 a a a a 4 4 4 4 4',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '. . . 1 1 1 1 1 1 1 1 1 1 1',
  '. . . 1 1 1 1 1 1 1 1 1 1 1',
]);
c4.ramp(3, 9, 'N', 1, 3);                                 // 地面→下の庭
c4.ramp(11, 9, 'W', 4, 3); c4.ramp(10, 9, 'W', 7, 3);     // 東の庭→門の前
c4.ramp(6, 2, 'W', 10, 3); c4.ramp(5, 2, 'W', 13, 3);     // 上の庭→塔（両わきは岩の壁）
c4.ramp(3, 1, 'W', 16); c4.ramp(2, 1, 'W', 18);           // 塔→てっぺん
for (let z = 5; z <= 8; z++) c4.slab(7, z, 7, z, 8, 10);  // 池の上の空の橋（下を赤い橋がくぐる）
const C4 = {
  id: 'c4', name: 'からくり迷宮庭園', theme: 'grass', sky: ['#9fb4ff', '#ffe1f0'], rim: 0,
  hint: '赤と青のスイッチは踏むたびに切りかわる。どの扉と橋が動くか、上下の庭を行き来してたしかめよう',
  map: c4.map(), ramps: c4.ramps, over: c4.over,
  alt: ['5,1', '6,1', '5,3', '6,3', '9,0', '9,1', '9,3', '9,4'],
  items: [
    { t: 'S', x: 1, z: 11 }, { t: 'G', x: 0, z: 0 },
    { t: 'B', g: 'a', tog: true, x: 0, z: 6 }, ...[5, 6, 7, 8].map((x) => ({ t: 'r', g: 'a', x, z: 6 })),
    { t: 'B', g: 'b', tog: true, x: 13, z: 5 }, { t: 'x', g: 'b', x: 9, z: 9 },
    { t: 'B', g: 'a', tog: true, x: 5, z: 4 }, { t: 'B', g: 'b', tog: true, x: 8, z: 0 },
    { t: 'X', g: 'b', x: 9, z: 2 }, { t: 'X', g: 'a', x: 7, z: 2 },
    { t: 'K', x: 13, z: 0 }, { t: 'L', x: 4, z: 2 },
    { t: 'c', x: 13, z: 4 }, { t: 'c', x: 5, z: 9 }, { t: 'c', x: 0, z: 3 },
    { t: 'V', x: 7, z: 7, d: 'S', l: 10 }, { t: 'V', x: 7, z: 8, d: 'S', l: 10 },
  ],
  decor: [
    { t: 'tree', x: 4, z: 13 }, { t: 'flowers', x: 6, z: 12 }, { t: 'grass', x: 10, z: 13 }, { t: 'tree', x: 13, z: 11 }, { t: 'flowers', x: 0, z: 10 },
    { t: 'tree', x: 0, z: 8 }, { t: 'flowers', x: 2, z: 5 }, { t: 'hedge', x: 4, z: 8 },
    { t: 'tree', x: 13, z: 8 }, { t: 'flowers', x: 11, z: 6 }, { t: 'hedge', x: 9, z: 5 },
    { t: 'flowers', x: 8, z: 10 }, { t: 'grass', x: 6, z: 10 },
    { t: 'tree', x: 11, z: 3 }, { t: 'flowers', x: 12, z: 1 }, { t: 'flowers', x: 6, z: 0 }, { t: 'grass', x: 8, z: 4 },
    { t: 'tree', x: 1, z: 4 }, { t: 'flowers', x: 3, z: 3 }, { t: 'flowers', x: 1, z: 0 },
  ],
  lifts: [],
  enemies: [{ type: 'spike', a: [9, 7], b: [13, 7], level: 4, speed: 1.4 }, { type: 'saw', a: [10, 1], b: [10, 4], level: 10, speed: 1.2 }],
};

// ステージ5：ゆきの昇降とりで（14マス四方の立体箱庭）。トンネル・中庭・かくれ階段・空の橋
// 高さ（半段）: 地面1・中段6(3m)・上段12(6m)・塔18(9m)
const c5 = build(14, 14), c5i = [];
c5.rect(0, 11, 13, 13, 1);            // 手前の地面
c5.clear(4, 11, 9, 12);               // 池
c5.rect(6, 12, 7, 12, 6);             // 池の小島（3m の柱）
c5.slab(7, 11, 7, 11, 4, 6);          // 中段から小島へわたる橋（下は水）
c5.rect(0, 0, 13, 10, 6);             // 中段
for (let z = 7; z <= 10; z++) { c5.set(12, z, 1); c5.slab(12, z, 12, z, 3, 6); } // トンネル（上は中段の床）
c5.rect(10, 4, 12, 6, 1);             // 中庭（まわりは3mの壁）
[[11, 6, 1], [10, 6, 2], [10, 5, 3], [10, 4, 4]].forEach(([x, z, up]) => c5i.push({ t: 'P', g: 'a', up, x, z })); // 赤ONで中庭から出る階段
c5.rect(1, 0, 5, 5, 12);              // 上段
[[0, 5, 7], [0, 4, 8], [0, 1, 11], [0, 0, 12]].forEach(([x, z, l]) => c5.set(x, z, l)); // 西の面（裏側）のかくれ階段
[[0, 3, 2], [0, 2, 3]].forEach(([x, z, up]) => { c5.set(x, z, 7); c5i.push({ t: 'P', g: 'b', up, x, z }); }); // そのうち2段は青ONで出る柱（下がっても1段で戻れる）
for (let z = 0; z <= 5; z++) c5i.push({ t: 'P', g: 'a', up: 3, x: 3, z });             // 上段をしきる赤い柱の壁（赤ONで上がる）
c5.slab(6, 1, 8, 1, 10, 12);          // 上段から塔へかかる空の橋（下の中段は歩ける）
c5.rect(10, 0, 12, 2, 18);            // 塔のてっぺん（9m）
c5i.push(
  { t: 'S', x: 1, z: 12 }, { t: 'B', g: 'a', tog: true, x: 12, z: 4 }, { t: 'B', g: 'b', tog: true, x: 7, z: 12 },
  { t: 'B', g: 'a', tog: true, x: 2, z: 4 }, { t: 'K', x: 13, z: 0 }, { t: 'L', x: 5, z: 1 }, { t: 'G', x: 11, z: 1 },
  { t: 'c', x: 6, z: 12 }, { t: 'c', x: 7, z: 1 }, { t: 'c', x: 12, z: 0 },
  { t: 'V', x: 12, z: 8, d: 'S' }, { t: 'V', x: 12, z: 9, d: 'S' },
);

// ステージ6：ゆうぐれ時計島（14マス四方の立体箱庭）。塔の中の部屋・谷・2つの塔をつなぐ空の橋。土管でワープ
// 高さ（半段）: 地面1・谷5(2.5m)・西の塔と棚10(5m)・東の塔と西のてっぺん15(7.5m)
const c6 = build(14, 14), c6i = [];
c6.rect(0, 10, 13, 13, 1);            // 手前の庭
c6.clear(6, 11, 10, 12);              // 池
c6.rect(0, 0, 4, 9, 10);              // 西の塔
c6.rect(0, 0, 3, 2, 15);              // 西のてっぺん（ゴール）
for (let z = 3; z <= 9; z++) for (let x = 1; x <= 3; x++) {
  if (z >= 6 && x !== 2) continue;    // トンネルは x=2 の1本、奥は3×3の部屋
  c6.set(x, z, 1); c6.slab(x, z, x, z, 4, 10);
}
c6.rect(5, 0, 8, 9, 5);               // 谷
[[8, 5, 6], [8, 6, 7], [8, 7, 8], [8, 8, 9]].forEach(([x, z, l]) => c6.set(x, z, l)); // 谷から棚への階段
c6.rect(9, 7, 13, 9, 10);             // 東の棚
[[10, 7, 1], [11, 7, 2], [12, 7, 3], [13, 7, 4]].forEach(([x, z, up]) => c6i.push({ t: 'P', g: 'a', up, x, z })); // 赤ONで出る階段
c6.rect(9, 0, 13, 6, 15);             // 東の塔
c6.slab(4, 2, 8, 2, 13, 15);          // 2つの塔をつなぐ空の橋（下の谷と西の塔の上は歩ける）
c6i.push(
  { t: 'S', x: 12, z: 12 }, { t: 'B', g: 'a', tog: true, x: 1, z: 4 }, { t: 'W', id: 1, x: 3, z: 3 }, { t: 'W', id: 1, x: 5, z: 0 },
  { t: 'B', g: 'b', tog: true, x: 7, z: 3 }, { t: 'W', id: 2, g: 'b', x: 6, z: 9 }, { t: 'W', id: 2, g: 'b', x: 0, z: 9 },
  { t: 'K', x: 4, z: 0 }, { t: 'X', g: 'b', x: 9, z: 8 }, { t: 'L', x: 9, z: 2 }, { t: 'G', x: 1, z: 1 },
  { t: 'c', x: 1, z: 3 }, { t: 'c', x: 6, z: 2 }, { t: 'c', x: 13, z: 0 },
);

// ステージ7：すべり台の渓谷（14マス四方）。新ギミック＝すべり台の坂（ramp の slide:true。下りるだけで、のぼれない）
// 高さ（半段）: 地面と谷1・東の台地7・北の台地10・西の高台13・てっぺん19
const c7 = build(14, 14);
c7.rows(0, 0, [
  'j j d d d d d . a a a a a a',
  'j j g d d d d . a a a a a a',
  'd d d d d d d . a a a a a a',
  'd d d d d d d d 7 7 7 7 7 7',
  'd d d d d d d d 7 7 7 7 7 7',
  'd a d d 1 1 1 1 7 7 7 7 7 7',
  'd 7 d d 1 1 1 1 7 7 7 7 7 7',
  '7 7 7 7 1 1 1 1 7 7 7 7 7 7',
  '7 7 7 7 4 1 1 1 7 7 7 7 7 7',
  '7 7 7 7 1 1 1 1 7 7 7 7 7 7',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 4',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 . . . . 1 1 1 1 1',
  '1 1 1 1 1 . . . . 1 1 1 1 1',
]);
c7.ramp(13, 11, 'N', 1, 3); c7.ramp(13, 10, 'N', 4, 3);  // 地面→東の台地
c7.ramp(10, 3, 'N', 7, 3);                               // 東→北の台地
c7.ramp(3, 1, 'W', 13, 3); c7.ramp(2, 1, 'W', 16, 3);    // 西の高台→てっぺん
c7.ramps.push({ x: 1, z: 5, d: 'N', rise: 3, slide: true }, { x: 1, z: 6, d: 'N', rise: 3, slide: true }); // 高台→かくれ庭のすべり台
c7.set(1, 5, 10); c7.set(1, 6, 7);
c7.ramps.push({ x: 4, z: 8, d: 'W', rise: 3, slide: true }, { x: 5, z: 8, d: 'W', rise: 3, slide: true }); // かくれ庭→谷のすべり台
const C7 = {
  id: 'c7', name: 'すべり台の渓谷', theme: 'grass', sky: ['#a8e0ff', '#fff6d8'], rim: 0,
  hint: '青い坂はすべり台。下りられるけど、のぼれない。どこへ流されるか考えてからすべろう',
  map: c7.map(), ramps: c7.ramps,
  items: [
    { t: 'S', x: 11, z: 12 }, { t: 'G', x: 0, z: 0 },
    { t: 'K', x: 0, z: 8 }, { t: 'L', x: 1, z: 1 },
    { t: 'B', g: 'a', tog: true, x: 2, z: 9 },
    ...[[7, 9, 1], [7, 8, 2], [7, 7, 3], [7, 6, 4], [7, 5, 5]].map(([x, z, up]) => ({ t: 'P', g: 'a', up, x, z })),
    { t: 'c', x: 13, z: 0 }, { t: 'c', x: 3, z: 9 }, { t: 'c', x: 12, z: 6 },
    ...[9, 10, 11, 12].map((x) => ({ t: 'V', x, z: 1, d: 'E' })),
  ],
  decor: [
    { t: 'tree', x: 0, z: 13 }, { t: 'flowers', x: 3, z: 11 }, { t: 'grass', x: 10, z: 13 }, { t: 'tree', x: 4, z: 12 },
    { t: 'flowers', x: 5, z: 10 }, { t: 'grass', x: 4, z: 6 }, { t: 'rocks', x: 6, z: 5 },
    { t: 'tree', x: 13, z: 3 }, { t: 'flowers', x: 9, z: 8 }, { t: 'grass', x: 11, z: 4 }, { t: 'tree', x: 8, z: 9 },
    { t: 'flowers', x: 0, z: 7 }, { t: 'grass', x: 3, z: 7 },
    { t: 'tree', x: 5, z: 0 }, { t: 'flowers', x: 4, z: 3 }, { t: 'grass', x: 2, z: 3 }, { t: 'flowers', x: 13, z: 2 },
  ],
  lifts: [{ a: [7, 1], b: [7, 1], level: 10, level2: 13, period: 6 }],
  enemies: [{ type: 'saw', a: [8, 6], b: [13, 6], level: 7, speed: 1.6 }],
};

// ステージ8：観覧車の丘（14マス四方）。新ギミック＝観覧車（wheels）。下・左右・てっぺんの4か所で乗り降りできる
// 高さ（半段）: 地面1・桟橋4・西と東の台地10・塔16・塔の壁19
const c8 = build(14, 14);
c8.rows(0, 0, [
  'a a j g g g g g g g g a a a',
  'a a j g g g g g g g g a a a',
  'j a a g g g g g g g g a a a',
  'a a a g g g g g g g g a a a',
  'a a a a j j j g j j j a a a',
  'a a a a g g g g g g g a a a',
  'a a a a . . . . . . . a a a',
  'a a a a . . 4 4 4 . . a a a',
  'a a a a . . . 4 . . . a a a',
  '1 7 1 1 1 1 1 1 1 1 1 1 7 1',
  '1 4 1 1 1 1 1 1 1 1 1 1 4 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1',
]);
c8.ramp(7, 9, 'N', 1, 3);                                  // 地面→桟橋
for (const x of [1, 12]) [[9, 7], [10, 4], [11, 1]].forEach(([z, l]) => { c8.set(x, z, l); c8.ramps.push({ x, z, d: 'N', rise: 3, slide: true }); }); // 台地→地面のすべり台
const C8 = {
  id: 'c8', name: '観覧車の丘', theme: 'grass', sky: ['#7b6cc4', '#ffc49a'], rim: 0,
  hint: '観覧車は下・左右・てっぺんで乗り降りできる。どこで降りるかが大事。台地からはすべり台で下へもどれる',
  map: c8.map(), ramps: c8.ramps,
  alt: ['2,0', '2,1', '0,2', '4,4', '5,4', '6,4', '8,4', '9,4', '10,4'],
  wheels: [{ x: 7, z: 6, y: 10, r: 3, axis: 'x', n: 4, period: 20 }],
  items: [
    { t: 'S', x: 10, z: 12 }, { t: 'G', x: 7, z: 1 },
    { t: 'K', x: 0, z: 0 }, { t: 'L', x: 7, z: 4 },
    { t: 'B', g: 'a', tog: true, x: 13, z: 3 }, { t: 'x', g: 'a', x: 1, z: 2 },
    { t: 'c', x: 1, z: 0 }, { t: 'c', x: 13, z: 0 }, { t: 'c', x: 4, z: 0 },
  ],
  decor: [
    { t: 'tree', x: 0, z: 13 }, { t: 'flowers', x: 4, z: 11 }, { t: 'grass', x: 9, z: 13 }, { t: 'tree', x: 13, z: 13 }, { t: 'flowers', x: 6, z: 12 },
    { t: 'tree', x: 0, z: 4 }, { t: 'flowers', x: 2, z: 6 }, { t: 'grass', x: 1, z: 7 },
    { t: 'tree', x: 13, z: 8 }, { t: 'flowers', x: 11, z: 1 }, { t: 'grass', x: 12, z: 7 },
    { t: 'flowers', x: 5, z: 1 }, { t: 'flowers', x: 9, z: 1 }, { t: 'grass', x: 10, z: 3 },
  ],
  lifts: [],
  enemies: [{ type: 'saw', a: [11, 4], b: [13, 4], level: 10, speed: 1.3 }, { type: 'spike', a: [5, 2], b: [9, 2], level: 16, speed: 1.3 }],
};

// ステージ9：こおりの神殿（14マス四方）。新ギミック＝くずれる床（F：乗ると少しして落ち、3秒ほどで戻る）
// すべり台・ワープ土管・昇降柱も使う。高さ（半段）: 湖のほとり1・南の神殿6・北西の神殿12・北東の神殿18
const c9 = build(14, 14);
c9.rows(0, 0, [
  'c c c c c c c c c i i i i i',
  'c c c c c 6 6 6 6 g i i i i',
  'c c c c c 6 6 6 6 i i i i i',
  'c c c c c 9 6 6 6 i i i i i',
  'c c c c c 6 6 6 6 i i i i i',
  'c c c c c . 6 . . . . . . .',
  '6 6 6 6 6 . 6 . . 6 6 6 6 6',
  '6 6 6 6 6 . 6 . . 6 6 6 6 6',
  '6 6 6 6 6 6 6 6 6 6 6 6 6 6',
  '6 6 6 6 6 . . . . 6 6 6 6 6',
  '6 6 4 6 6 . . . . 6 6 6 6 6',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 . . . . 1 1 1 1 1',
  '1 1 1 1 1 . . . . 1 1 1 1 1',
]);
c9.ramp(2, 11, 'N', 1, 3); c9.ramp(2, 10, 'N', 4, 2);    // ほとり→南西の神殿
c9.ramp(9, 1, 'E', 16, 2);                               // 柱の階段→北東の神殿
c9.ramps.push({ x: 5, z: 3, d: 'W', rise: 3, slide: true }, { x: 6, z: 3, d: 'W', rise: 3, slide: true }); // 北西→中庭のすべり台
const C9 = {
  id: 'c9', name: 'こおりの神殿', theme: 'snow', sky: ['#7fa6dc', '#eaf4ff'], rim: 0,
  hint: 'オレンジの床は乗ると少しして落ちる。止まらずにわたろう。落ちてもしばらくすると戻ってくる',
  map: c9.map(), ramps: c9.ramps,
  items: [
    { t: 'S', x: 11, z: 12 }, { t: 'G', x: 12, z: 2 },
    ...[[6, 5], [6, 6], [6, 7], [5, 8], [6, 8], [7, 8], [8, 8]].map(([x, z]) => ({ t: 'F', x, z })),
    { t: 'W', id: 1, x: 12, z: 7 }, { t: 'W', id: 1, x: 1, z: 1 },
    { t: 'B', g: 'a', tog: true, x: 3, z: 4 },
    ...[[5, 7], [6, 8], [7, 9], [8, 10]].map(([x, up]) => ({ t: 'P', g: 'a', up, x, z: 1 })),
    { t: 'K', x: 8, z: 3 }, { t: 'L', x: 10, z: 1 },
    { t: 'c', x: 5, z: 0 }, { t: 'c', x: 13, z: 10 }, { t: 'c', x: 13, z: 4 },
  ],
  decor: [
    { t: 'pine', x: 0, z: 13 }, { t: 'rocks', x: 4, z: 12 }, { t: 'pine', x: 13, z: 13 }, { t: 'flowers', x: 9, z: 11 },
    { t: 'pine', x: 0, z: 6 }, { t: 'rocks', x: 4, z: 9 }, { t: 'grass', x: 1, z: 8 },
    { t: 'pine', x: 13, z: 6 }, { t: 'rocks', x: 9, z: 10 }, { t: 'grass', x: 11, z: 9 },
    { t: 'pine', x: 0, z: 5 }, { t: 'rocks', x: 4, z: 0 }, { t: 'grass', x: 2, z: 2 },
    { t: 'pine', x: 13, z: 0 }, { t: 'rocks', x: 11, z: 4 },
  ],
  lifts: [],
  enemies: [{ type: 'spike', a: [5, 2], b: [8, 2], level: 6, speed: 1.2 }, { type: 'saw', a: [9, 9], b: [13, 9], level: 6, speed: 1.5 }],
};

// ステージ10：からくり天空城（16マス四方・最終ステージ）。坂・すべり台・観覧車・くずれる床・昇降柱・ワープ土管・
// 色の扉・空の橋・コンベア・エレベーター・カギを全部つかう
// 高さ（半段）: 地面1・東西の翼6・小塔と北の中庭12・時計塔と城18・てっぺん24
const c10 = build(16, 16);
c10.rows(0, 0, [
  'c c c c c k o o o o k c c c c c',
  'c c c c c k o o i o k c c c c c',
  'c c c c c k i o i i k c c c c c',
  'c c c c c k i i i i k c c c c c',
  'c c c c c k i i i i k c c c c c',
  'c c c c c c c k c k c c c c c c',
  'c c c c c c c k c k c c c c c c',
  '6 6 6 6 6 . . i i i . 6 6 6 6 6',
  '6 6 6 6 6 . . i i i . 6 6 6 6 6',
  '6 6 c c c . . i i i . 6 k 9 k 6',
  '6 6 c c c . . . . . . . c c k 6',
  '6 6 6 6 6 . . . . . . 6 k k k 6',
  '4 6 6 6 6 6 6 6 6 6 6 6 6 6 6 6',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 . . . 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 . . . 1 1 1 1 1 1 1 1 1 1 1',
]);
c10.ramp(0, 13, 'N', 1, 3); c10.ramp(4, 8, 'N', 6, 3); c10.ramp(4, 7, 'N', 9, 3); // 西の翼→西の中庭（寄り道）
 c10.ramp(0, 12, 'N', 4, 2);                  // 地面→西の翼
c10.ramps.push({ x: 13, z: 9, d: 'S', rise: 3, slide: true }, { x: 13, z: 8, d: 'S', rise: 3, slide: true }); // 東の小塔→東の翼
c10.set(13, 8, 6);
c10.slab(8, 5, 8, 6, 14, 18);                                            // 時計塔→城への空の橋（下は中庭）
const C10 = {
  id: 'c10', name: 'からくり天空城', theme: 'grass', sky: ['#5f7fd8', '#ffd59a'], rim: 0,
  hint: 'これまでの仕掛けが全部。観覧車でどこへ行くか、赤と青のスイッチをいつ踏むか、順番を考えよう',
  map: c10.map(), ramps: c10.ramps, over: c10.over,
  alt: ['8,0', '9,0', '9,1', '7,2'],
  wheels: [{ x: 8, z: 10, y: 12, r: 3, axis: 'x', n: 4, period: 20 }],
  items: [
    { t: 'S', x: 6, z: 14 }, { t: 'G', x: 6, z: 0 },
    { t: 'B', g: 'a', tog: true, x: 0, z: 8 }, { t: 'B', g: 'a', tog: true, x: 7, z: 7 },
    ...[[1, 12, 1], [2, 12, 2], [3, 12, 3], [4, 12, 4], [4, 11, 5]].map(([x, z, up]) => ({ t: 'P', g: 'a', up, x, z })),
    ...[5, 6, 7, 8, 9, 10].map((x) => ({ t: 'F', x, z: 12 })),
    { t: 'B', g: 'b', tog: true, x: 13, z: 10 }, { t: 'W', id: 1, g: 'b', x: 15, z: 8 }, { t: 'W', id: 1, g: 'b', x: 15, z: 1 },
    { t: 'X', g: 'a', x: 8, z: 4 }, { t: 'K', x: 13, z: 1 }, { t: 'L', x: 8, z: 2 },
    { t: 'V', x: 8, z: 5, d: 'S', l: 18 }, { t: 'V', x: 8, z: 6, d: 'S', l: 18 },
    { t: 'c', x: 1, z: 1 }, { t: 'c', x: 15, z: 12 }, { t: 'c', x: 7, z: 0 },
  ],
  decor: [
    { t: 'tree', x: 15, z: 15 }, { t: 'flowers', x: 8, z: 15 }, { t: 'grass', x: 10, z: 15 }, { t: 'tree', x: 12, z: 14 },
    { t: 'tree', x: 0, z: 7 }, { t: 'flowers', x: 3, z: 8 }, { t: 'grass', x: 1, z: 10 },
    { t: 'tree', x: 15, z: 7 }, { t: 'flowers', x: 11, z: 8 }, { t: 'grass', x: 14, z: 12 },
    { t: 'tree', x: 0, z: 0 }, { t: 'flowers', x: 3, z: 3 }, { t: 'grass', x: 12, z: 3 }, { t: 'tree', x: 15, z: 6 }, { t: 'flowers', x: 4, z: 6 },
    { t: 'flowers', x: 9, z: 3 }, { t: 'grass', x: 6, z: 4 },
  ],
  lifts: [{ a: [8, 1], b: [8, 1], level: 18, level2: 24, period: 7 }],
  enemies: [{ type: 'spike', a: [1, 8], b: [4, 8], level: 6, speed: 1.3 }, { type: 'saw', a: [10, 5], b: [15, 5], level: 12, speed: 1.6 }],
};

// ステージ11：はしごの石切り場（16マス四方）。はしご・色のはしご・赤と青の色つきのカギ・地下トンネル・坂・すべり台・
// カギのおり（色の扉）・コンベア・丸ノコ・くずれる橋。高さ（半段）: 地面1・底2・西の段6・東の段8・上の段14・城壁20・塔22・てっぺん28
const c11 = build(16, 16);
c11.rows(0, 0, [
  'k k k k k q m s s s k k k k k k',
  'k k k k k k m m m m k k k k k k',
  'e e e e e e m m m m k k e k k k',
  'e e e e e e . . . . e e e e e e',
  'e e e e e e e e e e e e e e e e',
  'e e e e e e . . . . e e e e e e',
  '6 6 6 6 6 2 2 e 2 2 2 e e e e e',
  '6 1 1 1 6 2 e 2 e 2 2 e e e e e',
  '6 1 1 1 6 2 2 2 2 2 2 8 8 e 8 e',
  '6 1 6 6 6 2 2 2 2 2 2 8 8 8 8 8',
  '6 1 6 6 6 2 2 2 2 2 2 8 8 8 8 8',
  '6 1 6 6 6 2 2 2 2 2 2 8 8 8 8 8',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 . . . 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 . . . 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
]);
c11.slab(1, 7, 3, 8, 4, 6); c11.slab(1, 9, 1, 11, 4, 6);         // 西の段の下の地下トンネルとかくし部屋
c11.ramp(12, 3, 'N', 14, 3); c11.ramp(12, 2, 'N', 17, 3);         // 上の段→東の城壁
c11.ramps.push({ x: 11, z: 6, d: 'N', rise: 3, slide: true }, { x: 11, z: 7, d: 'N', rise: 3, slide: true }); // 上の段→東の段のすべり台
c11.set(11, 6, 11); c11.set(11, 7, 8);
c11.ramp(6, 1, 'E', 20, 2);                                       // 城壁→塔
const C11 = {
  id: 'c11', name: 'はしごの石切り場', theme: 'grass', sky: ['#7aa7e0', '#ffe1b0'], rim: 0,
  hint: 'カギは色ごとに開くとびらがちがう。西の段の下にはかくしトンネル。赤いはしごは赤のスイッチ ON で下りてくる',
  map: c11.map(), ramps: c11.ramps, over: c11.over,
  items: [
    { t: 'S', x: 2, z: 15 }, { t: 'G', x: 9, z: 0 },
    { t: 'K', kc: 'b', x: 3, z: 7 },                                  // 青のカギ（地下のかくし部屋）
    { t: 'H', x: 5, z: 9, d: 'W' },                                   // 石切り場→西の段
    { t: 'B', g: 'a', tog: true, x: 4, z: 6 },                        // 赤のスイッチ
    { t: 'x', g: 'a', x: 7, z: 8 }, { t: 'K', kc: 'a', x: 7, z: 7 },  // 赤のカギのおり（赤 ON で開く）
    { t: 'H', g: 'a', x: 13, z: 12, d: 'N' },                         // 赤のはしご：地面→東の段
    { t: 'L', kc: 'a', x: 14, z: 9 }, { t: 'H', x: 14, z: 8, d: 'N' }, // 赤のカギ穴の先のはしご→上の段
    ...[10, 11, 12].map((x) => ({ t: 'V', x, z: 4, d: 'E', l: 14 })),  // 西へ行くほど押しもどすコンベア
    ...[6, 7, 8, 9].map((x) => ({ t: 'F', x, z: 4 })),                // くずれる橋
    { t: 'B', g: 'b', tog: true, x: 14, z: 1 },                       // 青のスイッチ（坂の上の東の城壁）
    { t: 'H', x: 2, z: 2, d: 'N' },                                   // 上の段→城壁
    { t: 'L', kc: 'b', x: 5, z: 1 },                                  // 青のカギ穴
    { t: 'H', g: 'b', x: 8, z: 1, d: 'N' },                           // 青のはしご：塔→てっぺん
    { t: 'c', x: 0, z: 0 }, { t: 'c', x: 9, z: 6 }, { t: 'c', x: 0, z: 5 },
  ],
  decor: [
    { t: 'tree', x: 0, z: 15 }, { t: 'flowers', x: 4, z: 13 }, { t: 'grass', x: 11, z: 14 }, { t: 'tree', x: 15, z: 15 },
    { t: 'rocks', x: 9, z: 11 }, { t: 'rocks', x: 5, z: 6 }, { t: 'grass', x: 9, z: 9 },
    { t: 'tree', x: 0, z: 10 }, { t: 'flowers', x: 3, z: 10 }, { t: 'grass', x: 2, z: 6 },
    { t: 'tree', x: 15, z: 11 }, { t: 'flowers', x: 12, z: 10 },
    { t: 'rocks', x: 15, z: 3 }, { t: 'flowers', x: 13, z: 6 }, { t: 'tree', x: 0, z: 3 }, { t: 'grass', x: 4, z: 5 },
    { t: 'flowers', x: 1, z: 0 }, { t: 'grass', x: 14, z: 1 },
  ],
  lifts: [],
  enemies: [{ type: 'saw', a: [10, 5], b: [15, 5], level: 14, speed: 1.4 }, { type: 'spike', a: [3, 15], b: [12, 15], level: 1, speed: 1.3 },
    { type: 'spike', a: [0, 1], b: [4, 1], level: 20, speed: 1.1 }],
};

// ステージ12：雪のはしご大塔（16マス四方）。段々の大塔をはしごで一段ずつのぼる。赤の橋・赤の扉・くずれる床・
// コンベア・丸ノコ・カギ・9m の青い長ばしご。高さ（半段）: 地面1・東西の岸8・塔の一段目14・二段目20・てっぺん26
const c12 = build(16, 16);
c12.rows(0, 0, [
  '8 8 8 . . . . . . . . q q q q q',
  '8 8 8 . . . . . . . . q q q q q',
  '8 8 8 . . . . . . . . k k 8 k k',
  '8 8 8 . . . . . . . . 8 8 8 8 8',
  '8 8 8 . . e e e e e e 8 8 8 8 8',
  '8 8 8 8 8 e k k k k e k k 8 k k',
  'k k 8 . . e k q q k e 8 8 8 8 8',
  '8 8 8 . . e k q q k e 8 8 8 8 8',
  '8 8 8 . . e k k k k e 8 8 8 8 8',
  '8 8 8 . . 1 1 1 1 1 1 8 8 8 8 8',
  '8 8 8 1 1 1 1 1 1 1 1 8 8 8 8 8',
  '8 8 8 1 1 1 1 1 1 1 1 8 8 8 8 8',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 . . . . . 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
]);
c12.slab(5, 9, 10, 9, 4, 14); c12.slab(13, 5, 13, 5, 11, 20); // 東の岸の石垣をくぐるトンネル
                                     // 塔の一段目の下をぬける地下トンネル
const C12 = {
  id: 'c12', name: '雪のはしご大塔', theme: 'snow', sky: ['#6f8fd0', '#e8f0ff'], rim: 0,
  hint: '黄のカギは塔の下のトンネル、赤のカギは塔のてっぺん。赤のスイッチは2つ。ふむ順番を考えよう',
  map: c12.map(), ramps: c12.ramps, over: c12.over,
  items: [
    { t: 'S', x: 7, z: 15 }, { t: 'G', x: 15, z: 0 },
    { t: 'H', x: 1, z: 12, d: 'N' },                                   // 地面→西の岸
    { t: 'B', g: 'a', tog: true, x: 0, z: 5 },                         // 赤のスイッチ（西の岸）
    { t: 'K', kc: 'c', x: 6, z: 9 },                                   // 黄のカギ（塔の下のトンネル）
    { t: 'L', kc: 'c', x: 2, z: 6 },                                   // 黄のカギ穴（西の岸）
    { t: 'r', g: 'a', x: 3, z: 5 }, { t: 'r', g: 'a', x: 4, z: 5 },    // 赤の橋
    { t: 'H', x: 4, z: 5, d: 'E' },                                    // 橋→塔の一段目
    { t: 'X', g: 'a', x: 5, z: 4 },                                    // 赤の扉（ON で閉まる）
    { t: 'B', g: 'a', tog: true, x: 8, z: 9, l: 14 },                         // 赤のスイッチ（塔の南）
    ...[5, 6, 7, 8].map((z) => ({ t: 'V', x: 10, z, d: 'S', l: 14 })),  // 塔の東：押しもどすコンベア
    { t: 'H', x: 7, z: 4, d: 'S' },                                    // 一段目→二段目
    { t: 'F', x: 8, z: 5 }, { t: 'F', x: 9, z: 5 }, { t: 'F', x: 9, z: 6 },
    { t: 'H', x: 9, z: 7, d: 'W' },                                    // 二段目→てっぺん
    { t: 'K', kc: 'a', x: 7, z: 6 },                                   // 赤のカギ（てっぺん）
    { t: 'B', g: 'b', tog: true, x: 1, z: 0 }, { t: 'H', x: 14, z: 12, d: 'N' }, // 青のスイッチは西の岸の北のはし
    { t: 'V', x: 13, z: 5, d: 'S' },                                   // トンネルの中は押しもどすコンベア
    { t: 'L', kc: 'a', x: 13, z: 3 },
    { t: 'H', g: 'b', x: 13, z: 2, d: 'N' },                           // 青の長ばしご→ゴールの見はり台
    { t: 'c', x: 0, z: 2 }, { t: 'c', x: 7, z: 7 }, { t: 'c', x: 15, z: 11 },
  ],
  decor: [
    { t: 'pine', x: 0, z: 15 }, { t: 'rocks', x: 4, z: 14 }, { t: 'pine', x: 15, z: 15 }, { t: 'grass', x: 11, z: 13 },
    { t: 'pine', x: 0, z: 9 }, { t: 'rocks', x: 2, z: 2 }, { t: 'flowers', x: 1, z: 4 },
    { t: 'pine', x: 15, z: 4 }, { t: 'rocks', x: 12, z: 9 }, { t: 'pine', x: 14, z: 7 }, { t: 'grass', x: 12, z: 5 },
    { t: 'rocks', x: 4, z: 11 }, { t: 'grass', x: 9, z: 10 }, { t: 'pine', x: 11, z: 0 }, { t: 'flowers', x: 12, z: 1 },
  ],
  lifts: [],
  enemies: [{ type: 'saw', a: [3, 15], b: [12, 15], level: 1, speed: 1.3 }, { type: 'spike', a: [11, 10], b: [15, 10], level: 8, speed: 1.2 }, // 塔の一段目は1マス幅なので丸ノコは地面へ
    { type: 'spike', a: [0, 2], b: [0, 10], level: 8, speed: 1.0 }],
};

// ステージ13：丸太の川くだり（18マス四方）。川を流れる丸太にのって下流へ。高いところは吊り橋。
// 地下トンネル・赤のスイッチと扉・赤と青のカギ・はしご・坂・くずれる床。高さ（半段）: 地面と川岸1・台地8・丘と見はり台12・上の段14・ゴール18
const c13 = build(18, 18);
c13.rows(0, 0, [
  '8 8 8 8 8 8 8 8 8 k k k k e e e i i',
  '8 8 8 8 8 8 8 8 8 k k k k e e e i i',
  '8 8 8 8 8 8 8 8 8 8 8 8 8 e e e e e',
  '8 8 8 8 8 8 8 8 8 k k k 8 e e e e e',
  '. . . . . . . . . . 8 8 8 e e e e e',
  '1 1 1 1 1 1 1 1 . . 8 8 8 e 8 e 8 8',
  'c c c 1 c c c c . . 8 c c 8 8 8 8 8',
  'c c c 1 c c c c . . 8 c c 8 8 8 8 8',
  'c c c 1 c c c c . . 8 c c 8 8 8 8 8',
  'c c c 1 c c c c . . 8 8 8 8 8 8 8 8',
  'c c c 1 c c c c . . 8 8 8 8 8 8 8 8',
  '1 1 1 1 1 1 1 1 . . 8 8 8 8 8 8 1 8',
  '1 1 1 1 1 1 1 1 . . . . . . . . . .',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
]);
c13.slab(3, 6, 3, 10, 4, 12);                                     // 丘の下をぬけるトンネル
c13.rope(8, 7, 10, 7, 12);                                        // 丘⇔見はり台の吊り橋（川の上）
c13.ramp(16, 10, 'N', 1, 3); c13.ramp(16, 9, 'N', 4, 3);          // 川岸→東の台地
c13.ramp(14, 1, 'E', 14, 2); c13.ramp(15, 1, 'E', 16, 2);          // 上の段→ゴール
const C13 = {
  id: 'c13', name: '丸太の川くだり', theme: 'grass', sky: ['#6fb2ea', '#e9fbff'], rim: 0,
  hint: '丸太は下流へ流れていく。のったら降りる場所をさがそう。高い丘へは吊り橋で',
  map: c13.map(), ramps: c13.ramps, over: c13.over, ropes: c13.ropes,
  logs: [{ p: [[0, 4], [8, 4], [8, 12], [17, 12]], level: 1, speed: 0.9, n: 6 }],
  items: [
    { t: 'S', x: 4, z: 16 }, { t: 'G', x: 17, z: 0 },
    { t: 'B', g: 'a', tog: true, x: 3, z: 8, l: 1 },                  // トンネルの中の赤のスイッチ
    { t: 'x', g: 'a', x: 10, z: 2 },                                  // 赤の扉（ON で開く）
    { t: 'F', x: 11, z: 2 }, { t: 'F', x: 12, z: 2 },
    { t: 'K', kc: 'a', x: 1, z: 1 },                                  // 赤のカギ（北西の台地）
    { t: 'H', x: 13, z: 7, d: 'W' },                                  // 台地→見はり台
    { t: 'K', kc: 'b', x: 1, z: 8 },                                  // 青のカギ（吊り橋の先の丘）
    { t: 'L', kc: 'a', x: 14, z: 6 }, { t: 'H', x: 14, z: 5, d: 'N' }, // 赤のカギ穴→上の段
    { t: 'L', kc: 'b', x: 16, z: 1 },                                 // 青のカギ穴→ゴール
    { t: 'c', x: 7, z: 5 }, { t: 'c', x: 6, z: 1 }, { t: 'c', x: 6, z: 9 },
  ],
  decor: [
    { t: 'tree', x: 0, z: 17 }, { t: 'flowers', x: 2, z: 14 }, { t: 'tree', x: 17, z: 17 }, { t: 'grass', x: 10, z: 15 },
    { t: 'tree', x: 13, z: 16 }, { t: 'flowers', x: 7, z: 13 }, { t: 'rocks', x: 0, z: 11 },
    { t: 'tree', x: 0, z: 6 }, { t: 'flowers', x: 5, z: 7 }, { t: 'grass', x: 6, z: 10 },
    { t: 'tree', x: 17, z: 9 }, { t: 'flowers', x: 11, z: 10 }, { t: 'grass', x: 15, z: 8 },
    { t: 'tree', x: 0, z: 0 }, { t: 'flowers', x: 4, z: 2 }, { t: 'grass', x: 7, z: 3 }, { t: 'rocks', x: 13, z: 3 },
    { t: 'flowers', x: 13, z: 1 },
  ],
  lifts: [],
  enemies: [{ type: 'spike', a: [9, 15], b: [16, 15], level: 1, speed: 1.3 }, { type: 'spike', a: [2, 3], b: [7, 3], level: 8, speed: 1.2 },
    { type: 'saw', a: [10, 9], b: [15, 9], level: 8, speed: 1.4 }],
};

// ステージ14：吊り橋の大渓谷（20マス四方）。北へ流れる川の丸太・高さのちがう2本の吊り橋・地下トンネル・
// 赤のスイッチとカギのおり・赤と青のカギ・はしご・坂・すべり台・コンベア・くずれる床。高さ（半段）: 地面1・中の段8・北の段16・塔24
const c14 = build(20, 20);
c14.rows(0, 0, [
  'g g g g g g g g g . g g g g g g o o o o',
  'g g g g g g g g 1 . g g g g g g o o o o',
  'g g g g g g g g 1 . g g g g g g o o o o',
  'g g g g g g g . . . . . g g g g k g k g',
  'g g g g g g g g g . g g g g g g g g g g',
  'g g g g g g g g g . g g g g g g g g g g',
  '8 8 8 8 k 8 k 8 8 . 8 8 8 8 8 8 8 8 8 8',
  '8 8 8 8 8 8 8 8 8 . 8 8 8 8 8 8 8 8 8 8',
  '8 8 8 8 1 8 8 8 8 . 8 8 8 8 8 8 8 k 8 8',
  '8 8 8 8 1 8 8 8 8 . 8 8 8 8 8 8 k 8 k 8',
  '8 8 8 8 1 8 8 8 8 . 8 8 8 8 8 8 8 8 8 8',
  '8 8 8 8 1 8 8 . . . . . 8 8 8 8 8 8 8 8',
  '8 8 8 8 1 8 8 8 8 . 8 8 8 8 8 8 8 8 8 8',
  '8 8 8 8 1 8 8 8 8 . 8 8 8 8 8 8 8 8 8 8',
  '1 1 1 1 1 1 1 1 1 . 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 . k 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 . k 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 . k 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 . k 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 . k 1 1 1 1 1 1 1 1 1',
]);
c14.slab(4, 8, 4, 13, 4, 8);                                      // 西の中の段の下のトンネル
c14.rope(7, 11, 11, 11, 8);                                       // 中の段どうしの吊り橋
c14.rope(7, 3, 11, 3, 16);                                        // 北の段どうしの高い吊り橋
c14.ramp(15, 14, 'N', 1, 3); c14.ramp(15, 13, 'N', 4, 3);         // 東の川岸→中の段
c14.ramps.push({ x: 12, z: 6, d: 'N', rise: 3, slide: true }, { x: 12, z: 7, d: 'N', rise: 3, slide: true }); // 北の段→中の段のすべり台
c14.set(12, 6, 13); c14.set(12, 7, 10);
const C14 = {
  id: 'c14', name: '吊り橋の大渓谷', theme: 'grass', sky: ['#5f86d6', '#ffd0a0'], rim: 0,
  hint: '川は北へ流れる。黄のカギは川の終点。丸太で東の岸へ、吊り橋で西へもどり、高い吊り橋でまた東へ',
  map: c14.map(), ramps: c14.ramps, over: c14.over, ropes: c14.ropes,
  logs: [{ p: [[9, 19], [9, 0]], level: 1, speed: 1.0, n: 6 }],
  items: [
    { t: 'S', x: 2, z: 18 }, { t: 'G', x: 18, z: 1 },
    { t: 'B', g: 'a', tog: true, x: 1, z: 15 },                       // 赤のスイッチ
    { t: 'K', kc: 'b', x: 4, z: 8 },                                  // 青のカギ（トンネルのおく）
    { t: 'L', kc: 'c', x: 4, z: 13 },                                 // トンネルの入口は黄のカギ穴
    { t: 'K', kc: 'c', x: 8, z: 2 }, { t: 'W', id: 1, x: 8, z: 1 }, { t: 'W', id: 1, x: 18, z: 17 }, // 川の終点の小さな岸：黄のカギと、東の川岸へ出る土管
    { t: 'x', g: 'a', x: 17, z: 10 }, { t: 'K', kc: 'a', x: 17, z: 9 }, // 赤のカギのおり
    ...[13, 14].map((x) => ({ t: 'V', x, z: 12, d: 'E' })),           // 吊り橋の手前のコンベア
    { t: 'L', kc: 'a', x: 5, z: 7 }, { t: 'H', x: 5, z: 6, d: 'N' },  // 赤のカギ穴→北の段へのはしご
    ...[[6, 3], [7, 4], [8, 4], [7, 2]].map(([x, z]) => ({ t: 'F', x, z })), // 高い吊り橋の手前はくずれる床
    { t: 'L', kc: 'b', x: 17, z: 4 }, { t: 'H', x: 17, z: 3, d: 'N' }, // 青のカギ穴→塔へのはしご
    { t: 'c', x: 0, z: 19 }, { t: 'c', x: 19, z: 13 }, { t: 'c', x: 0, z: 0 },
  ],
  decor: [
    { t: 'tree', x: 0, z: 14 }, { t: 'flowers', x: 6, z: 17 }, { t: 'grass', x: 3, z: 16 },
    { t: 'tree', x: 19, z: 19 }, { t: 'flowers', x: 13, z: 17 }, { t: 'rocks', x: 17, z: 15 }, { t: 'grass', x: 12, z: 18 },
    { t: 'tree', x: 0, z: 8 }, { t: 'flowers', x: 2, z: 11 }, { t: 'grass', x: 7, z: 9 },
    { t: 'tree', x: 19, z: 7 }, { t: 'flowers', x: 14, z: 9 }, { t: 'grass', x: 11, z: 7 },
    { t: 'tree', x: 1, z: 2 }, { t: 'flowers', x: 3, z: 4 }, { t: 'grass', x: 13, z: 1 }, { t: 'rocks', x: 14, z: 4 },
  ],
  lifts: [],
  enemies: [{ type: 'spike', a: [1, 17], b: [7, 17], level: 1, speed: 1.2 }, { type: 'saw', a: [11, 9], b: [15, 9], level: 8, speed: 1.4 },
    { type: 'spike', a: [11, 1], b: [15, 1], level: 16, speed: 1.2 }, { type: 'spike', a: [1, 9], b: [3, 9], level: 8, speed: 1.0 }],
};

// ステージ15：雪どけ川の村（18マス四方）。川を流れる丸太・吊り橋・はしご・赤のはしご・すべり台・ワープ土管・
// 黄と青のカギ・赤の扉・地下トンネル・コンベア・くずれる床・坂。高さ（半段）: 地面1・岸2・中の段8・北の段14・塔20
const c15 = build(18, 18);
c15.rows(0, 0, [
  'e e e e e e e e k e e e k k k k k k',
  '8 e e e e e e e e e e e e e h k k k',
  '8 e e e e e e e k e e e k e e k k k',
  '8 8 8 e e e e e k e e e k e e e e e',
  'e e 8 e e e e e k e e e k e e e e e',
  'e e 8 e e e e e k e e e k e e e e e',
  '8 8 8 8 8 8 8 8 . . 8 8 8 8 8 8 8 8',
  '8 8 8 8 8 8 8 8 . . 8 8 8 8 8 8 8 8',
  '8 8 8 8 8 8 8 8 . . 8 8 8 8 8 8 8 k',
  '8 8 8 8 8 8 8 8 . . 8 8 8 8 5 8 8 8',
  '8 8 8 8 8 8 8 8 . . 8 8 8 8 2 8 8 8',
  '. . . . . . . . . . . . . 2 2 2 2 .',
  '. . . . . . . . . . . . . . . . . .',
  '1 1 1 1 1 8 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 5 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 2 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
]);
c15.slab(2, 3, 2, 5, 10, 14); c15.slab(0, 3, 1, 3, 10, 14); c15.slab(0, 1, 0, 2, 10, 14);                                     // 北の段の下のトンネル（青のカギ）
c15.rope(5, 12, 5, 11, 8);                                        // 南の丘→西の中の段の吊り橋（川の上）
c15.ramp(5, 15, 'N', 2, 3); c15.ramp(5, 14, 'N', 5, 3);           // 地面→南の丘
c15.ramp(13, 1, 'E', 14, 3); c15.ramp(14, 1, 'E', 17, 3);         // 北の段→塔
c15.ramps.push({ x: 14, z: 10, d: 'N', rise: 3, slide: true }, { x: 14, z: 9, d: 'N', rise: 3, slide: true }); // 東の中の段→岸のすべり台
const C15 = {
  id: 'c15', name: '雪どけ川の村', theme: 'snow', sky: ['#7ea6e0', '#f4f8ff'], rim: 0,
  hint: '青のスイッチは地面の東のはし。丸太で東の岸へ。黄のカギで丘の門をあけて吊り橋へ。赤のはしごと赤の扉は同じスイッチの色',
  map: c15.map(), ramps: c15.ramps, over: c15.over, ropes: c15.ropes,
  logs: [{ p: [[0, 12], [17, 12]], level: 1, speed: 0.9, n: 6 }],
  items: [
    { t: 'S', x: 2, z: 16 }, { t: 'G', x: 17, z: 0 },
    { t: 'W', id: 1, x: 13, z: 11 }, { t: 'W', id: 1, x: 9, z: 16 },  // 岸⇔地面の土管
    { t: 'H', x: 16, z: 11, d: 'N' },                                  // 岸→東の中の段
    { t: 'K', kc: 'c', x: 17, z: 9 }, { t: 'x', g: 'b', x: 16, z: 9 }, // 黄のカギのおり（青 ON で開く）
    { t: 'B', g: 'b', x: 17, z: 14 },                                  // 青のスイッチ（地面の東のはし）
    ...[11, 12, 13].map((x) => ({ t: 'F', x, z: 7 })),                 // くずれる床
    { t: 'B', g: 'a', tog: true, x: 16, z: 6 },                        // 赤のスイッチ（東）
    { t: 'L', kc: 'c', x: 5, z: 16 },                                  // 黄のカギ穴：丘の門
    { t: 'K', kc: 'b', x: 0, z: 1 },                                   // 青のカギ（まがったトンネルのおく）
    { t: 'H', g: 'a', x: 6, z: 6, d: 'N' },                            // 赤のはしご：西の中の段→北の段
    { t: 'B', g: 'a', tog: true, x: 4, z: 0 },                         // 赤のスイッチ（北）
    { t: 'X', g: 'a', x: 8, z: 1 },                                    // 赤の扉（ON で閉まる）
    ...[0, 1, 2].map((z) => ({ t: 'V', x: 10, z, d: 'S' })),           // 押し流すコンベア
    { t: 'L', kc: 'b', x: 12, z: 1 },                                  // 青のカギ穴→塔
    { t: 'c', x: 0, z: 17 }, { t: 'c', x: 0, z: 10 }, { t: 'c', x: 17, z: 6 },
  ],
  decor: [
    { t: 'rocks', x: 4, z: 15 }, { t: 'rocks', x: 6, z: 15 },
    { t: 'pine', x: 17, z: 17 }, { t: 'pine', x: 0, z: 14 }, { t: 'flowers', x: 12, z: 17 }, { t: 'grass', x: 3, z: 13 },
    { t: 'pine', x: 0, z: 6 }, { t: 'grass', x: 4, z: 9 }, { t: 'rocks', x: 7, z: 10 },
    { t: 'pine', x: 17, z: 10 }, { t: 'grass', x: 11, z: 9 },
    { t: 'rocks', x: 6, z: 3 }, { t: 'grass', x: 11, z: 5 }, { t: 'flowers', x: 14, z: 4 },
  ],
  lifts: [],
  enemies: [{ type: 'spike', a: [7, 15], b: [15, 15], level: 1, speed: 1.3 }, { type: 'saw', a: [3, 4], b: [7, 4], level: 14, speed: 1.3 },
    { type: 'spike', a: [10, 10], b: [13, 10], level: 8, speed: 1.1 }, { type: 'spike', a: [0, 8], b: [4, 8], level: 8, speed: 1.0 }],
};

// ステージ16：水車の谷のからくり城（20マス四方）。西へ流れる川の丸太・観覧車・吊り橋・はしご・昇降柱・ワープ土管・
// 黄と青のカギ・赤のスイッチ2つ・赤のおりと赤の扉・地下トンネル・坂・コンベア・くずれる床・エレベーター。
// 高さ（半段）: 地面1・岸2・中の段8・北の段14・塔22
const c16 = build(20, 20);
c16.rows(0, 0, [
  'e e e e e e e e e k k e e e k e e e m m',
  'e e e e e e e e e k k e e e k e e e m m',
  'e e e e e e e e e k k e e e e e e e m m',
  'e 8 e e e e e e e k k e e e k e e e e e',
  'e 8 e e e e e e e k k e e e k e e e e e',
  'e 8 e e e e e e e k k e e e k e e e e e',
  '8 8 8 8 8 8 . . . . . . . 8 8 8 8 8 8 8',
  '8 8 8 8 8 8 . . . . . . . 8 8 8 8 8 8 8',
  '8 8 8 8 8 8 . . . . . . . 8 8 8 8 8 8 8',
  '8 8 8 8 8 8 . . . . . . . 8 8 8 8 8 8 8',
  '8 8 5 8 8 8 . . . . . . . 8 8 8 k 8 k 8',
  '8 8 2 8 8 8 . . . . . . . 8 8 8 8 k 8 8',
  '. 2 2 2 . . . . . . . . . . . . . . . .',
  '. . . . . . . . . . . . . . . . . . . .',
  'g g g g g 1 1 1 1 1 1 1 1 1 1 8 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  'k 1 k 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 k 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
  '1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1 1',
]);
c16.slab(1, 3, 1, 5, 10, 14);                                     // 北の段の下のトンネル（黄のカギ）
c16.ramp(2, 11, 'N', 2, 3); c16.ramp(2, 10, 'N', 5, 3);           // 岸→西の中の段
c16.rope(15, 13, 15, 12, 8);                                      // 南の丘⇔東の中の段の吊り橋（川の上）
const C16 = {
  id: 'c16', name: '水車の谷のからくり城', theme: 'grass', sky: ['#6a7fd4', '#ffc8a0'], rim: 0,
  hint: '丸太で西の岸へ。赤の柱で北西の段、観覧車で東へ。吊り橋は黄のカギで開く。青のカギ穴の先の土管が城への入口',
  map: c16.map(), ramps: c16.ramps, over: c16.over, ropes: c16.ropes,
  logs: [{ p: [[19, 13], [0, 13]], level: 1, speed: 0.9, n: 7 }], // 西の岸の向かいは岩の壁なので、もどりは吊り橋だけ
  wheels: [{ x: 9, z: 9, y: 8, r: 3, axis: 'x', n: 4, period: 20 }],
  items: [
    { t: 'S', x: 17, z: 18 }, { t: 'G', x: 19, z: 0 },
    { t: 'K', kc: 'c', x: 7, z: 0 },                                   // 黄のカギ（北西の段のおく）
    { t: 'B', g: 'a', tog: true, x: 0, z: 8 },                         // 赤のスイッチ（西）
    ...[1, 2, 3, 4, 5].map((x) => ({ t: 'P', g: 'a', up: x, x, z: 7 })), { t: 'P', g: 'a', up: 6, x: 5, z: 6 }, // 赤の昇降柱の階段→北西の段
    { t: 'K', kc: 'b', x: 17, z: 10 }, { t: 'x', g: 'a', x: 17, z: 9 }, // 青のカギのおり（赤 ON で開く）
    { t: 'L', kc: 'c', x: 15, z: 11 },                                 // 黄のカギ穴：吊り橋の東のはし
    { t: 'H', x: 15, z: 15, d: 'N' },                                  // 地面→南の丘
    { t: 'L', kc: 'b', x: 1, z: 16 }, { t: 'W', id: 1, x: 1, z: 17 }, { t: 'W', id: 1, x: 12, z: 2 }, // 青のカギ穴の先の土管→北東の段
    { t: 'B', g: 'a', tog: true, x: 12, z: 0 },                        // 赤のスイッチ（北東）
    { t: 'X', g: 'a', x: 14, z: 2 },                                   // 赤の扉（ON で閉まる）
    ...[3, 4, 5].map((z) => ({ t: 'V', x: 16, z, d: 'S' })), { t: 'F', x: 13, z: 1 }, { t: 'F', x: 15, z: 2 }, // エレベーター待ちの (16,2) はふつうの床
    { t: 'c', x: 0, z: 19 }, { t: 'c', x: 1, z: 3 }, { t: 'c', x: 19, z: 6 },
  ],
  decor: [
    { t: 'tree', x: 19, z: 19 }, { t: 'flowers', x: 6, z: 17 }, { t: 'grass', x: 13, z: 18 }, { t: 'tree', x: 0, z: 15 },
    { t: 'tree', x: 0, z: 11 }, { t: 'flowers', x: 4, z: 10 }, { t: 'grass', x: 4, z: 6 },
    { t: 'tree', x: 19, z: 11 }, { t: 'flowers', x: 14, z: 10 }, { t: 'grass', x: 18, z: 7 },
    { t: 'tree', x: 4, z: 1 }, { t: 'flowers', x: 7, z: 3 }, { t: 'grass', x: 12, z: 5 }, { t: 'flowers', x: 17, z: 0 },
  ],
  lifts: [{ a: [17, 2], b: [17, 2], level: 14, level2: 22, period: 7 }],
  enemies: [{ type: 'spike', a: [2, 15], b: [8, 15], level: 1, speed: 1.3 }, { type: 'saw', a: [14, 7], b: [18, 7], level: 8, speed: 1.4 },
    { type: 'spike', a: [2, 2], b: [7, 2], level: 14, speed: 1.2 }],
};

export const COURSES = [
  C1,
  C2,
  C3,
  C4,
  {
    id: 'c5', name: 'ゆきの昇降とりで', theme: 'snow', sky: ['#8fb3e8', '#f1f6ff'], rim: 0,
    hint: 'トンネルの奥、裏側の階段、橋の下。カメラを回して箱庭のすみずみを見てみよう',
    map: c5.map(), over: c5.over, items: c5i,
    decor: [
      { t: 'pine', x: 0, z: 13 }, { t: 'rocks', x: 13, z: 13 }, { t: 'flowers', x: 3, z: 11 }, { t: 'grass', x: 10, z: 13 },
      { t: 'pine', x: 0, z: 10 }, { t: 'pine', x: 9, z: 10 }, { t: 'grass', x: 4, z: 8 }, { t: 'flowers', x: 8, z: 6 },
      { t: 'pine', x: 13, z: 10 }, { t: 'rocks', x: 6, z: 3 }, { t: 'grass', x: 9, z: 7 },
      { t: 'pine', x: 1, z: 5 }, { t: 'flowers', x: 4, z: 3 }, { t: 'grass', x: 5, z: 5 },
      { t: 'flowers', x: 12, z: 2 },
    ],
    lifts: [{ a: [9, 1], b: [9, 1], level: 12, level2: 18, period: 8 }],
    enemies: [{ type: 'spike', a: [6, 9], b: [6, 4], level: 6, speed: 1.4 }],
  },
  {
    id: 'c6', name: 'ゆうぐれ時計島', theme: 'grass', sky: ['#6f5fb0', '#ffb98f'], rim: 0,
    hint: '塔の中の部屋、谷、空の橋。土管は色のスイッチが ON の時だけ通れるものもある',
    map: c6.map(), over: c6.over, items: c6i,
    decor: [
      { t: 'tree', x: 0, z: 13 }, { t: 'flowers', x: 3, z: 12 }, { t: 'grass', x: 5, z: 13 }, { t: 'tree', x: 13, z: 10 },
      { t: 'flowers', x: 11, z: 13 }, { t: 'grass', x: 0, z: 10 },
      { t: 'flowers', x: 2, z: 5 }, { t: 'grass', x: 3, z: 6 }, { t: 'tree', x: 0, z: 5 }, { t: 'flowers', x: 4, z: 7 },
      { t: 'grass', x: 5, z: 6 }, { t: 'flowers', x: 7, z: 9 }, { t: 'tree', x: 5, z: 4 },
      { t: 'tree', x: 13, z: 9 }, { t: 'flowers', x: 11, z: 9 },
      { t: 'grass', x: 11, z: 4 }, { t: 'flowers', x: 12, z: 1 }, { t: 'tree', x: 10, z: 5 },
      { t: 'flowers', x: 2, z: 0 },
    ],
    lifts: [],
    enemies: [{ type: 'saw', a: [5, 6], b: [7, 6], level: 5, speed: 1.3 }, { type: 'spike', a: [11, 5], b: [11, 1], level: 15, speed: 1.3 }],
  },
  C7,
  C8,
  C9,
  C10,
  C11,
  C12,
  C13,
  C14,
  C15,
  C16,
];
