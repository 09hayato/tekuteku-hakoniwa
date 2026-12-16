// コースデータ。map の文字=高さ（36進数、1=0.5m）。'.'=何もない。座標は x=列, z=行。
// 段差は半ブロック(1段)まで登れる。lifts: 横リフト(a≠b)・エレベーター(a=b, level→level2)
function build(W, H) {
  const a = Array.from({ length: H }, () => Array(W).fill('.'));
  const set = (x, z, l) => { a[z][x] = l.toString(36); };
  return {
    set,
    rect(x0, z0, x1, z1, l) { for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) set(x, z, l); },
    // (x,z)から(dx,dz)方向へ n マス、1マスごとに step 段ずつ高くなる階段（幅 w）
    stairs(x, z, dx, dz, l0, n, w = 1, step = 1) {
      for (let i = 0; i < n; i++) for (let k = 0; k < w; k++) set(x + dx * i + (dz ? k : 0), z + dz * i + (dx ? k : 0), l0 + i * step);
    },
    map: () => a.map((r) => r.join('')),
  };
}

const c1 = build(24, 24);
c1.rect(1, 18, 6, 22, 2);        // 野原（スタート）
c1.rect(7, 20, 15, 21, 2);       // 東への道
c1.stairs(14, 19, 0, -1, 3, 9, 2); // 北へ高い階段 3〜11段
c1.rect(11, 5, 18, 10, 12);      // 高台B（6m）
c1.rect(16, 15, 18, 17, 6);      // 階段わきの小部屋（ジェム）
c1.rect(1, 5, 6, 10, 12);        // 空中庭園（リフトで渡る）
c1.rect(12, 0, 18, 2, 14);       // 塔の足元C
c1.set(15, 4, 13); c1.set(15, 3, 13); // 橋（ボタンで出現）
c1.stairs(19, 1, 1, 0, 15, 5);   // 東へのぼる階段
c1.set(23, 2, 20); c1.set(23, 3, 20); c1.set(23, 4, 20);
c1.rect(22, 5, 23, 6, 20);       // 頂上の部屋

const c2 = build(26, 26);
c2.rect(1, 21, 6, 24, 2);        // ふもと（スタート）
c2.rect(7, 22, 12, 23, 2);
c2.rect(14, 19, 18, 22, 12);     // 第1テラス（エレベーターで6m上）
c2.stairs(15, 18, 0, -1, 13, 8, 2); // 北への階段 13〜20段
c2.rect(17, 13, 19, 15, 17);     // 階段わきの小部屋（ジェム）
c2.rect(12, 6, 19, 10, 21);      // 第2テラス
c2.rect(2, 5, 6, 11, 21);        // 西の庭（リフトで渡る・ボタン）
c2.set(16, 5, 21); c2.set(16, 4, 21); c2.set(16, 3, 21); // 橋
c2.rect(13, 0, 17, 2, 22);       // 山頂の入口
c2.set(18, 1, 22); c2.set(19, 1, 22); // ドア→エレベーター2
c2.rect(21, 0, 24, 3, 32);       // 山頂（16m）

const c3 = build(30, 28);
c3.rect(1, 23, 5, 26, 2);          // ふもとの広場（スタート）
c3.rect(6, 24, 13, 25, 2);         // 東への道（まん中はコンベアが逆流）
c3.stairs(13, 23, 0, -1, 3, 8, 2); // 北への階段 3〜10段
c3.rect(15, 19, 17, 21, 6);        // 階段わきの小部屋（ジェム）
c3.rect(10, 10, 17, 15, 11);       // 第1高台
c3.stairs(9, 13, -1, 0, 10, 7, 2, -1); // 西へくだる階段（10→4段）
c3.rect(1, 12, 3, 16, 4);          // 西の庭（ボタン・ジェム）
c3.rect(13, 7, 13, 9, 11);         // 北へのコンベア通路
c3.rect(9, 1, 18, 5, 21);          // 第2高台（10m）
c3.set(19, 3, 21); c3.set(20, 3, 21); c3.set(21, 3, 21); // 橋
c3.rect(22, 1, 24, 5, 22);         // 東の塔
c3.set(25, 3, 22); c3.set(26, 3, 22); // ドア→エレベーター2
c3.rect(28, 1, 29, 5, 34);         // 山頂（17m）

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

const c4 = build(24, 24), c4i = [], c4alt = [];
// 地上の迷路（壁は1m、のぼれない）：赤スイッチ（踏むたびに切替）。x=ONで開く扉、X=ONで閉まる扉
paint(c4, 0, 13, [
  '#################',
  '#K....#c#.......#',
  '#.##.##.#.#####.#',
  '#....#..#.#...#..',
  '#.##...##.#.#.###',
  '#....#..#...#...#',
  '#x###########X###',
  '#...#.....#.....#',
  '#.#.#.###.#.###.#',
  '#S#...#A....#...#',
  '#################',
], {
  '#': { l: 4, alt: true }, '.': { l: 2 }, S: { l: 2, item: { t: 'S' } }, K: { l: 2, item: { t: 'K' } }, c: { l: 2, item: { t: 'c' } },
  A: { l: 2, item: { t: 'B', g: 'a', tog: true } }, x: { l: 2, item: { t: 'x', g: 'a' } }, X: { l: 2, item: { t: 'X', g: 'a' } },
}, c4i, c4alt);
c4.stairs(17, 16, 1, 0, 3, 6);    // 迷路の出口から東の高台へ
// 東の高台（4m）：青スイッチ。エレベーター乗り場は青ONで開く扉の奥、ジェムは青ONで閉まる扉の奥
paint(c4, 18, 8, [
  '#...X.',
  'by....',
  '#.....',
  '......',
  '.vvvv.',
  '...Q..',
  '......',
  '......',
], {
  '#': { l: 12, alt: true }, '.': { l: 8 }, b: { l: 8 }, y: { l: 8, item: { t: 'x', g: 'b' } }, X: { l: 8, item: { t: 'X', g: 'b' } },
  Q: { l: 8, item: { t: 'B', g: 'b', tog: true } }, v: { l: 8, item: { t: 'V', d: 'N' } },
}, c4i, c4alt);
c4.set(23, 8, 8); c4i.push({ t: 'c', x: 23, z: 8 }); c4.set(23, 9, 12); c4alt.push('23,9'); // ジェムの小部屋
// 中央の塔の上（7m）：黄スイッチ。x=ONで開く、X=ONで閉まる、r=ONで出る橋
paint(c4, 10, 3, [
  '...x...',
  '...#...',
  '####Xr#',
  '.......',
  '.#####.',
  '.C...#.',
  '#####..',
], {
  '#': { l: 18, alt: true }, '.': { l: 14 }, x: { l: 14, item: { t: 'x', g: 'c' } }, X: { l: 14, item: { t: 'X', g: 'c' } },
  r: { l: 14, item: { t: 'r', g: 'c' } }, C: { l: 14, item: { t: 'B', g: 'c', tog: true } },
}, c4i, c4alt);
c4.set(9, 3, 14); c4.set(8, 3, 14); c4i.push({ t: 'L', x: 9, z: 3 }); // ドア→エレベーター2
c4.rect(2, 1, 6, 5, 22);           // 頂上（11m）
c4i.push({ t: 'G', x: 3, z: 3 }, { t: 'c', x: 2, z: 1 });

// ステージ5：ゆきの昇降とりで。昇降柱（P: スイッチ ON で up 段上がる、inv は ON で下がる）で階段や壁ができる
const c5 = build(24, 24), c5i = [], c5alt = [];
const P5 = (g, up, inv, l = 2) => ({ l, item: { t: 'P', g, up, inv } });
// 地上（1m）：赤スイッチ2つ。v=赤ONで下がる壁、w=赤ONでせり上がる壁
paint(c5, 0, 10, [
  '############',
  '#Kc.########',
  '#...########',
  '##v#####.A..',
  '#...A###.###',
  '#...w..#.###',
  '#.####.#.###',
  '#.##.#.#.###',
  '#.#..#.....#',
  '#.#.####.#.#',
  '#S..#..#.#.#',
  '#......#...#',
  '############',
], {
  '#': { l: 4, alt: true }, '.': { l: 2 }, S: { l: 2, item: { t: 'S' } }, K: { l: 2, item: { t: 'K' } }, c: { l: 2, item: { t: 'c' } },
  A: { l: 2, item: { t: 'B', g: 'a', tog: true } }, w: P5('a', 3), v: P5('a', 3, true),
}, c5i, c5alt);
// 東の階段（地上→テラス）：赤ONの時だけ出る
for (let i = 0; i < 5; i++) { c5.set(12 + i, 13, 2); c5i.push({ t: 'P', g: 'a', up: 1 + i, x: 12 + i, z: 13 }); }
// テラス（4m）：北の通路の赤スイッチは踏むたびに切りかわる。南の青スイッチへは赤OFFでないと行けない
paint(c5, 17, 9, [
  '##.####',
  '##.#c.#',
  '##A##X#',
  '##.#..#',
  '.......',
  '###.###',
  '#...#.#',
  '#.###.#',
  '#..w..#',
  '#####.#',
  '#..Q..#',
  '#######',
], {
  '#': { l: 10, alt: true }, '.': { l: 8 }, c: { l: 8, item: { t: 'c' } }, A: { l: 8, item: { t: 'B', g: 'a', tog: true } },
  X: { l: 8, item: { t: 'X', g: 'b' } }, w: P5('a', 3, false, 8), Q: { l: 8, item: { t: 'B', g: 'b', tog: true } },
}, c5i, c5alt);
// テラス→塔：赤と青が両方 ON の時だけそろう階段
[['a', 1], ['b', 2], ['a', 3], ['b', 4], ['a', 5]].forEach(([g, up], i) => { c5.set(19, 8 - i, 8); c5i.push({ t: 'P', g, up, x: 19, z: 8 - i }); });
// 塔の上（7m）：赤ONで上がる柱 w と、青ONで上がる柱 b。両方のスイッチを OFF にもどして西のカギの扉へ
paint(c5, 7, 0, [
  '##############',
  'L..b...#.Q...#',
  '##.#.#.w.###.#',
  '#..b.#.#..A..#',
  '############',
], {
  '#': { l: 16, alt: true }, '.': { l: 14 }, L: { l: 14, item: { t: 'L' } }, w: P5('a', 3, false, 14), b: P5('b', 3, false, 14),
  A: { l: 14, item: { t: 'B', g: 'a', tog: true } }, Q: { l: 14, item: { t: 'B', g: 'b', tog: true } },
}, c5i, c5alt);
for (let z = 4; z <= 9; z++) c5.set(20, z, 8); // 階段わきの通路：柱のすきまに落ちても戻れる
c5alt.splice(c5alt.indexOf('20,9'), 1);
c5.set(6, 1, 14);                    // エレベーター乗り場
c5.rect(0, 0, 5, 4, 22);             // 頂上（11m）
c5i.push({ t: 'G', x: 2, z: 2 }, { t: 'c', x: 0, z: 4 });

// ステージ6：ゆうぐれ時計島。島どうしはワープ土管（W: 同じ id の土管へ。g があればその色が ON の時だけ通れる）でつながる
const c6 = build(26, 26), c6i = [], c6alt = [];
const island = (x0, z0, l, rows, extra = {}) => paint(c6, x0, z0, rows, {
  '#': { l: l + 2, alt: true }, '.': { l }, S: { l, item: { t: 'S' } }, K: { l, item: { t: 'K' } }, c: { l, item: { t: 'c' } },
  L: { l, item: { t: 'L' } }, A: { l, item: { t: 'B', g: 'a', tog: true } }, Q: { l, item: { t: 'B', g: 'b', tog: true } },
  1: { l, item: { t: 'W', id: 1 } }, 2: { l, item: { t: 'W', id: 2, g: 'a' } }, 3: { l, item: { t: 'W', id: 3, g: 'b' } },
  4: { l, item: { t: 'W', id: 4 } }, 5: { l, item: { t: 'W', id: 5, g: 'b' } }, 6: { l, item: { t: 'W', id: 6 } }, 7: { l, item: { t: 'W', id: 7, g: 'a' } },
  ...extra,
}, c6i, c6alt);
island(1, 18, 2, [   // はじまりの島（1m）：赤スイッチ
  '#######',
  '#1.#.4#',
  '#.#..##',
  '#...#A#',
  '##.#..#',
  '#S...##',
  '#######',
]);
island(9, 18, 6, [   // 水車の島（3m）
  '#######',
  '#1..#3#',
  '#.#.#.#',
  '#.#...#',
  '#..#.##',
  '##..2.#',
  '#######',
]);
island(18, 16, 10, [ // 青スイッチの島（5m）
  '#######',
  '#2..#5#',
  '#.#.#.#',
  '#.#Q..#',
  '#...#.#',
  '##.##.#',
  '#4..c.#',
  '#######',
]);
island(17, 5, 14, [  // 歯車の島（7m）：青ONで上がる柱 b のむこうに土管6
  '########',
  '#5..b.6#',
  '#.##.###',
  '#..#.#.#',
  '##.#Q..#',
  '#..#.#.#',
  '#.##.#.#',
  '#7.....#',
  '########',
], { b: { l: 14, item: { t: 'P', g: 'b', up: 3 } } });
island(0, 7, 12, [   // 西の島（6m）：カギ
  '#######',
  '#3..#K#',
  '#.#.#.#',
  '#.#...#',
  '#..#.##',
  '##.c.7#',
  '#######',
]);
island(8, 5, 18, [   // 時計塔（9m）：赤ONで上がる柱 w、ベルトコンベア、カギの扉
  '##L#####',
  '#..#.6.#',
  '#.##.#.#',
  '#..w...#',
  '##.#.#A#',
  '#..#.#.#',
  '#.##...#',
  '#c.....#',
  '########',
], { w: { l: 18, item: { t: 'P', g: 'a', up: 3 } } });
c6.set(10, 4, 18);                   // エレベーター乗り場
c6.rect(3, 0, 10, 3, 26);            // 頂上（13m）
c6i.push({ t: 'G', x: 5, z: 1 }, { t: 'V', x: 12, z: 11, d: 'W' }, { t: 'V', x: 13, z: 11, d: 'W' }, { t: 'V', x: 14, z: 11, d: 'W' });

export const COURSES = [
  {
    id: 'c1', name: 'ひだまり高原', theme: 'grass', sky: ['#bfe6ff', '#f4fbff'],
    map: c1.map(),
    items: [
      { t: 'S', x: 2, z: 21 }, { t: 'G', x: 22, z: 6 },
      { t: 'c', x: 18, z: 16 }, { t: 'c', x: 2, z: 6 }, { t: 'c', x: 23, z: 5 },
      { t: 'K', x: 18, z: 5 }, { t: 'L', x: 23, z: 4 },
      { t: 'B', x: 3, z: 9 }, { t: 'r', x: 15, z: 4 }, { t: 'r', x: 15, z: 3 },
    ],
    decor: [
      { t: 'tree', x: 1, z: 18 }, { t: 'tree', x: 6, z: 18 }, { t: 'tree', x: 1, z: 22 }, { t: 'rocks', x: 6, z: 22 },
      { t: 'flowers', x: 4, z: 19 }, { t: 'flowers', x: 5, z: 21 }, { t: 'sign', x: 3, z: 21 },
      { t: 'grass', x: 8, z: 20 }, { t: 'grass', x: 10, z: 21 }, { t: 'flowers', x: 12, z: 20 },
      { t: 'tree', x: 1, z: 5 }, { t: 'tree', x: 5, z: 5 }, { t: 'tree', x: 1, z: 10 }, { t: 'rocks', x: 6, z: 10 },
      { t: 'flowers', x: 4, z: 7 }, { t: 'flowers', x: 2, z: 9 }, { t: 'grass', x: 5, z: 8 },
      { t: 'tree', x: 11, z: 5 }, { t: 'tree', x: 18, z: 10 }, { t: 'rocks', x: 11, z: 10 }, { t: 'flowers', x: 13, z: 9 },
      { t: 'tree', x: 12, z: 0 }, { t: 'flowers', x: 14, z: 2 }, { t: 'rocks', x: 18, z: 0 },
      { t: 'flowers', x: 22, z: 5 }, { t: 'grass', x: 23, z: 6 }, { t: 'tree', x: 18, z: 17 },
    ],
    lifts: [{ a: [7, 8], b: [10, 8], level: 12, period: 6 }],
    enemies: [
      { type: 'spike', a: [11, 7], b: [18, 7], level: 12, speed: 1.8 },
      { type: 'spike', a: [17, 0], b: [17, 2], level: 14, speed: 1.4 },
    ],
  },
  {
    id: 'c2', name: 'ゆきのからくり山', theme: 'snow', sky: ['#a9c8f0', '#eef4ff'],
    map: c2.map(),
    items: [
      { t: 'S', x: 2, z: 23 }, { t: 'G', x: 23, z: 1 },
      { t: 'c', x: 19, z: 14 }, { t: 'c', x: 3, z: 6 }, { t: 'c', x: 24, z: 3 },
      { t: 'K', x: 18, z: 19 }, { t: 'L', x: 18, z: 1 },
      { t: 'B', x: 3, z: 9 }, { t: 'r', x: 16, z: 5 }, { t: 'r', x: 16, z: 4 }, { t: 'r', x: 16, z: 3 },
    ],
    decor: [
      { t: 'pine', x: 1, z: 21 }, { t: 'pine', x: 1, z: 24 }, { t: 'pine', x: 6, z: 24 }, { t: 'rocks', x: 4, z: 22 }, { t: 'sign', x: 3, z: 22 },
      { t: 'pine', x: 18, z: 22 }, { t: 'pine', x: 14, z: 19 }, { t: 'rocks', x: 18, z: 21 },
      { t: 'pine', x: 12, z: 6 }, { t: 'pine', x: 19, z: 10 }, { t: 'pine', x: 12, z: 10 }, { t: 'rocks', x: 19, z: 6 },
      { t: 'pine', x: 2, z: 5 }, { t: 'pine', x: 6, z: 5 }, { t: 'pine', x: 2, z: 11 }, { t: 'tree', x: 6, z: 11 }, { t: 'rocks', x: 4, z: 7 },
      { t: 'pine', x: 13, z: 0 }, { t: 'pine', x: 17, z: 0 }, { t: 'rocks', x: 13, z: 2 },
      { t: 'pine', x: 21, z: 3 }, { t: 'pine', x: 24, z: 0 }, { t: 'rocks', x: 19, z: 15 }, { t: 'pine', x: 17, z: 13 },
    ],
    lifts: [
      { a: [13, 22], b: [13, 22], level: 2, level2: 12, period: 8 },
      { a: [11, 8], b: [7, 8], level: 21, period: 7 },
      { a: [20, 1], b: [20, 1], level: 22, level2: 32, period: 8 },
    ],
    enemies: [
      { type: 'spike', a: [14, 20], b: [18, 20], level: 12, speed: 1.8 },
      { type: 'spike', a: [13, 7], b: [19, 7], level: 21, speed: 1.8 },
    ],
  },
  {
    id: 'c3', name: 'ゆうやけ工房', theme: 'grass', sky: ['#ffb27e', '#ffe6c4'],
    hint: 'ベルトコンベアは逆流する。ノコギリの動きをよく見て、てっぺんをめざそう',
    map: c3.map(),
    items: [
      { t: 'S', x: 2, z: 25 }, { t: 'G', x: 29, z: 3 },
      { t: 'c', x: 17, z: 20 }, { t: 'c', x: 1, z: 14 }, { t: 'c', x: 29, z: 1 },
      { t: 'K', x: 17, z: 1 }, { t: 'L', x: 25, z: 3 },
      { t: 'B', x: 1, z: 12 }, { t: 'r', x: 19, z: 3 }, { t: 'r', x: 20, z: 3 }, { t: 'r', x: 21, z: 3 },
      { t: 'V', x: 9, z: 24, d: 'W' }, { t: 'V', x: 10, z: 24, d: 'W' }, { t: 'V', x: 11, z: 24, d: 'W' },
      { t: 'V', x: 9, z: 25, d: 'W' }, { t: 'V', x: 10, z: 25, d: 'W' }, { t: 'V', x: 11, z: 25, d: 'W' },
      { t: 'V', x: 13, z: 9, d: 'S' }, { t: 'V', x: 13, z: 8, d: 'S' }, { t: 'V', x: 13, z: 7, d: 'S' },
    ],
    decor: [
      { t: 'tree', x: 1, z: 23 }, { t: 'tree', x: 5, z: 26 }, { t: 'flowers', x: 3, z: 24 }, { t: 'sign', x: 3, z: 25 },
      { t: 'rocks', x: 7, z: 24 }, { t: 'grass', x: 8, z: 25 }, { t: 'flowers', x: 12, z: 24 },
      { t: 'tree', x: 17, z: 21 }, { t: 'flowers', x: 16, z: 20 },
      { t: 'tree', x: 10, z: 10 }, { t: 'tree', x: 17, z: 10 }, { t: 'rocks', x: 17, z: 15 }, { t: 'flowers', x: 11, z: 14 }, { t: 'grass', x: 15, z: 12 },
      { t: 'tree', x: 1, z: 16 }, { t: 'tree', x: 3, z: 16 }, { t: 'flowers', x: 2, z: 14 }, { t: 'flowers', x: 2, z: 13 }, { t: 'rocks', x: 1, z: 15 },
      { t: 'tree', x: 9, z: 1 }, { t: 'tree', x: 18, z: 5 }, { t: 'rocks', x: 9, z: 5 }, { t: 'flowers', x: 12, z: 2 },
      { t: 'tree', x: 22, z: 1 }, { t: 'rocks', x: 24, z: 5 }, { t: 'tree', x: 22, z: 5 }, { t: 'flowers', x: 28, z: 5 }, { t: 'grass', x: 29, z: 4 },
    ],
    lifts: [
      { a: [13, 6], b: [13, 6], level: 11, level2: 21, period: 9 },
      { a: [27, 3], b: [27, 3], level: 22, level2: 34, period: 9 },
    ],
    enemies: [
      { type: 'saw', a: [10, 12], b: [17, 12], level: 11, speed: 2.0 },
      { type: 'saw', a: [10, 3], b: [18, 3], level: 21, speed: 2.1 },
    ],
  },
  {
    id: 'c4', name: 'からくり迷宮庭園', theme: 'grass', sky: ['#9fb4ff', '#ffe1f0'],
    hint: '色のスイッチは踏むたびに切りかわる。扉や橋がどう変わるか見ながら進もう',
    map: c4.map(),
    items: c4i, alt: c4alt,
    decor: [
      { t: 'tree', x: 0, z: 13 }, { t: 'tree', x: 16, z: 13 }, { t: 'tree', x: 0, z: 23 }, { t: 'tree', x: 16, z: 23 }, { t: 'tree', x: 6, z: 13 },
      { t: 'flowers', x: 2, z: 22 }, { t: 'flowers', x: 5, z: 14 }, { t: 'grass', x: 13, z: 14 }, { t: 'flowers', x: 9, z: 20 },
      { t: 'pine', x: 18, z: 15 }, { t: 'flowers', x: 20, z: 14 }, { t: 'grass', x: 23, z: 11 },
      { t: 'flowers', x: 4, z: 2 }, { t: 'grass', x: 6, z: 5 }, { t: 'tree', x: 6, z: 1 },
    ],
    lifts: [
      { a: [17, 9], b: [17, 9], level: 8, level2: 14, period: 7 },
      { a: [7, 3], b: [7, 3], level: 14, level2: 22, period: 8 },
    ],
    enemies: [
      { type: 'saw', a: [19, 10], b: [23, 10], level: 8, speed: 1.8 },
    ],
  },
  {
    id: 'c5', name: 'ゆきの昇降とりで', theme: 'snow', sky: ['#8fb3e8', '#f1f6ff'],
    hint: 'スイッチで柱が上がったり下がったり。どの柱が階段になって、どれが壁になるか見きわめよう',
    map: c5.map(),
    items: c5i, alt: c5alt,
    decor: [
      { t: 'rocks', x: 6, z: 21 }, { t: 'grass', x: 3, z: 12 }, { t: 'flowers', x: 2, z: 15 }, { t: 'grass', x: 10, z: 20 },
      { t: 'grass', x: 18, z: 19 }, { t: 'flowers', x: 22, z: 15 },
      { t: 'pine', x: 5, z: 0 }, { t: 'flowers', x: 4, z: 3 }, { t: 'grass', x: 0, z: 1 },
    ],
    lifts: [
      { a: [6, 1], b: [6, 1], level: 14, level2: 22, period: 8 },
    ],
    enemies: [
      { type: 'spike', a: [15, 3], b: [19, 3], level: 14, speed: 1.5 },
      { type: 'spike', a: [18, 15], b: [20, 15], level: 8, speed: 1.3 },
    ],
  },
  {
    id: 'c6', name: 'ゆうぐれ時計島', theme: 'grass', sky: ['#6f5fb0', '#ffb98f'],
    hint: '土管で島から島へワープ。色つきの土管は、その色のスイッチが ON の時だけ通れる',
    map: c6.map(),
    items: c6i, alt: c6alt,
    decor: [
      { t: 'flowers', x: 4, z: 23 }, { t: 'grass', x: 2, z: 21 },
      { t: 'flowers', x: 10, z: 22 }, { t: 'grass', x: 12, z: 21 },
      { t: 'grass', x: 20, z: 20 }, { t: 'flowers', x: 23, z: 21 },
      { t: 'grass', x: 22, z: 8 }, { t: 'flowers', x: 19, z: 10 },
      { t: 'flowers', x: 3, z: 10 }, { t: 'grass', x: 1, z: 11 },
      { t: 'flowers', x: 9, z: 8 }, { t: 'grass', x: 14, z: 8 },
      { t: 'tree', x: 3, z: 3 }, { t: 'flowers', x: 8, z: 0 }, { t: 'grass', x: 7, z: 2 },
    ],
    lifts: [
      { a: [10, 4], b: [10, 4], level: 18, level2: 26, period: 8 },
    ],
    enemies: [
      { type: 'saw', a: [19, 12], b: [23, 12], level: 14, speed: 1.6 },
      { type: 'spike', a: [12, 12], b: [14, 12], level: 18, speed: 1.2 },
    ],
  },
];
