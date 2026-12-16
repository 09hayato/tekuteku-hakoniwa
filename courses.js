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
];
