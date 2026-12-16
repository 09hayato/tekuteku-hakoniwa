// コースの到達可能性チェック。使い方: node tools/validate.mjs
// 状態=(x,z,高さ)。エレベーターは同じマスの2つの高さを行き来できるものとして扱う。
import { COURSES } from '../courses.js';
const BLOCK = new Set(['tree', 'pine', 'rocks', 'crate']);
for (const c of COURSES) {
  const H = c.map.length, W = c.map[0].length;
  const lvl = (x, z) => (x < 0 || z < 0 || x >= W || z >= H || c.map[z][x] === '.') ? null : parseInt(c.map[z][x], 36);
  const at = (t) => c.items.filter((i) => i.t === t);
  const blocked = new Set(c.decor.filter((d) => BLOCK.has(d.t)).map((d) => d.x + ',' + d.z));
  const lock = at('L')[0];
  const bridges = new Set(at('r').map((i) => i.x + ',' + i.z));
  const liftLv = new Map(); // マス -> 高さの一覧
  const links = []; // リフト内の移動（状態同士のつながり）
  for (const l of c.lifts) {
    const lv = [l.level, l.level2 ?? l.level];
    const cells = [l.a, l.b].map((p) => p[0] + ',' + p[1]);
    for (const k of cells) liftLv.set(k, [...new Set([...(liftLv.get(k) || []), ...lv])]);
    for (const k1 of cells) for (const k2 of cells) for (const a of lv) for (const b of lv) links.push([k1 + ',' + a, k2 + ',' + b]);
  }
  const levelsOf = (x, z, st) => {
    const k = x + ',' + z;
    if (blocked.has(k)) return [];
    if (lock && k === lock.x + ',' + lock.z && !st.door) return [];
    if (liftLv.has(k)) return liftLv.get(k);
    if (bridges.has(k) && !st.bridge) return [];
    const l = lvl(x, z); return l === null ? [] : [l];
  };
  const flood = (sx, sz, sl, st) => {
    const seen = new Set([sx + ',' + sz + ',' + sl]); const q = [[sx, sz, sl]];
    while (q.length) {
      const [x, z, l] = q.pop();
      const push = (nx, nz, nl) => { const k = nx + ',' + nz + ',' + nl; if (!seen.has(k)) { seen.add(k); q.push([nx, nz, nl]); } };
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]])
        for (const nl of levelsOf(x + dx, z + dz, st)) if (nl - l <= 1) push(x + dx, z + dz, nl);
      for (const [a, b] of links) if (a === x + ',' + z + ',' + l) { const [bx, bz, bl] = b.split(',').map(Number); push(bx, bz, bl); }
    }
    return seen;
  };
  const cellsOf = (set) => new Set([...set].map((k) => k.split(',').slice(0, 2).join(',')));
  const S = at('S')[0], G = at('G')[0], K = at('K')[0], B = at('B')[0];
  const has = (r, p) => r.has(p.x + ',' + p.z);
  const sl = lvl(S.x, S.z);
  const s0 = cellsOf(flood(S.x, S.z, sl, { door: false, bridge: false }));
  const s1 = cellsOf(flood(S.x, S.z, sl, { door: false, bridge: !!B && has(s0, B) }));
  const s2 = cellsOf(flood(S.x, S.z, sl, { door: !K || has(s1, K), bridge: true }));
  const rep = [];
  if (K) rep.push('key ' + has(s1, K));
  if (B) rep.push('button ' + has(s0, B));
  rep.push('goal ' + has(s2, G));
  for (const g of at('c')) rep.push(`gem(${g.x},${g.z}) ${has(s2, g)}`);
  // 詰み: 到達できる全マス（全高さ）からゴールへ戻れるか
  const all = flood(S.x, S.z, sl, { door: true, bridge: true });
  let stuck = 0;
  for (const k of all) { const [x, z, l] = k.split(',').map(Number);
    if (!has(cellsOf(flood(x, z, l, { door: true, bridge: true })), G)) stuck++; }
  rep.push('stuck-states ' + stuck);
  console.log(c.id, `${W}x${H}`, rep.join(' | '));
}
