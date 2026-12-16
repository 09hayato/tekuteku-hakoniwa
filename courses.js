// コースデータ。map の文字=高さ（36進数、1=0.5m）。'.'=何もない。座標は x=列, z=行。
// 段差は半ブロック(1段)まで登れる。lifts: 横リフト(a≠b)・エレベーター(a=b, level→level2)
function build(W, H) {
  const a = Array.from({ length: H }, () => Array(W).fill('.')), over = [], ramps = [];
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
    over, ramps,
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
    { type: 'saw', a: [6, 5], b: [6, 8], level: 12, speed: 1.2 },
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
];
