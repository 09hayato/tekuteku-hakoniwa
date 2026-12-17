// コースの到達可能性チェック。使い方: node tools/validate.mjs [コースid]
// 状態 = (x, z, 高さ, スイッチの色ごとのON/OFF, カギ, ドア)。エレベーターは同じマスの2つの高さを行き来できるものとして扱う。
// 報告: ゴール・ジェムに届くか / 詰む状態の数 / 最短手数 / 最短でスイッチを踏む回数
import { COURSES } from '../courses.js';
const BLOCK = new Set(['tree', 'pine', 'rocks', 'crate']);
const only = process.argv[2];
for (const c of COURSES) {
  if (only && c.id !== only) continue;
  const H = c.map.length, W = c.map[0].length;
  const lvl = (x, z) => (x < 0 || z < 0 || x >= W || z >= H || c.map[z][x] === '.') ? null : parseInt(c.map[z][x], 36);
  const at = (t) => c.items.filter((i) => i.t === t);
  const blocked = new Set(c.decor.filter((d) => BLOCK.has(d.t)).map((d) => d.x + ',' + d.z));
  const groups = [...new Set(c.items.filter((i) => 'BrRxXP'.includes(i.t) || ((i.t === 'W' || i.t === 'H') && i.g)).map((i) => i.g || 'a'))];
  const bit = (g) => 1 << groups.indexOf(g);
  const cellItem = new Map(); for (const i of c.items) if ('BrRxXLKPW'.includes(i.t)) cellItem.set(i.x + ',' + i.z, i);
  const keysI = at('K'), locks = at('L'); // 色つきのカギ（kc）: 同じ色のカギ穴だけ開く。kc なしは金のカギ
  const overs = new Map(); for (const o of c.over || []) { const k = o.x + ',' + o.z; if (!overs.has(k)) overs.set(k, []); overs.get(k).push(o); }
  const itemLv = (i) => i.l ?? lvl(i.x, i.z);
  const DIR = { N: [0, -1], S: [0, 1], E: [1, 0], W: [-1, 0] };
  const ramps = new Map(); for (const r of c.ramps || []) ramps.set(r.x + ',' + r.z, { d: DIR[r.d], rise: r.rise || 2, slide: !!r.slide });
  const liftLv = new Map(), links = [];
  for (const w of c.wheels || []) { // 観覧車：下・上・左右の4か所で乗り降りできるエレベーターとして扱う
    const r2 = w.r * 2, ax = w.axis === 'z' ? [0, 1] : [1, 0];
    const stops = [[w.x, w.z, w.y - r2], [w.x, w.z, w.y + r2], [w.x - ax[0] * w.r, w.z - ax[1] * w.r, w.y], [w.x + ax[0] * w.r, w.z + ax[1] * w.r, w.y]];
    for (const [x, z, lv] of stops) { const k = x + ',' + z; liftLv.set(k, [...new Set([...(liftLv.get(k) || []), lv])]); }
    for (const p of stops) for (const q of stops) if (p !== q) links.push([p.join(','), q.join(',')]);
  }
  for (const h of c.items.filter((i) => i.t === 'H')) { // はしご：下のマス ↔ 壁の上
    const [dx, dz] = DIR[h.d], wx = h.x + dx, wz = h.z + dz, top = h.top ?? lvl(wx, wz);
    links.push([`${h.x},${h.z},${lvl(h.x, h.z)}`, `${wx},${wz},${top}`, h.g], [`${wx},${wz},${top}`, `${h.x},${h.z},${lvl(h.x, h.z)}`, h.g]);
  }
  const logNext = new Map(); // 流れる丸太：川のマス i から下流のマス j へ運ばれる（上流へは行けない）
  for (const lg of c.logs || []) {
    const cells = [];
    for (let i = 1; i < lg.p.length; i++) { const [ax, az] = lg.p[i - 1], [bx, bz] = lg.p[i], n = Math.max(Math.abs(bx - ax), Math.abs(bz - az));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) cells.push([ax + Math.sign(bx - ax) * k, az + Math.sign(bz - az) * k]); }
    const lv = lg.level ?? 1, use = cells.slice(2, -1); // 上流のはし（浮かぶ所）と下流のはし（沈む所）では乗り降りしない
    use.forEach(([x, z], i) => {
      const k = x + ',' + z; liftLv.set(k, [...new Set([...(liftLv.get(k) || []), lv])]); logNext.set(k, true);
      for (const [x2, z2] of use.slice(i + 1)) links.push([`${x},${z},${lv}`, `${x2},${z2},${lv}`]);
    });
  }
  for (const l of c.lifts) {
    const lv = [l.level, l.level2 ?? l.level], cells = [l.a, l.b].map((p) => p[0] + ',' + p[1]);
    for (const k of cells) liftLv.set(k, [...new Set([...(liftLv.get(k) || []), ...lv])]);
    for (const k1 of cells) for (const k2 of cells) for (const a of lv) for (const b of lv) if (k1 + a !== k2 + b) links.push([k1 + ',' + a, k2 + ',' + b]);
  }
  // st = { m: スイッチのビット, k: カギ, d: ドア }
  const levelsOf = (x, z, st) => {
    const k = x + ',' + z, it = cellItem.get(k);
    if (blocked.has(k)) return [];
    if (liftLv.has(k)) return liftLv.get(k);
    if (it) {
      const on = !!(st.m & bit(it.g || 'a'));
      if (it.t === 'L' && !(st.d & (1 << locks.indexOf(it)))) return [];
      if (it.t === 'r' && !on) return []; if (it.t === 'R' && on) return [];
      if (it.t === 'x' && !on) return []; if (it.t === 'X' && on) return [];
      if (it.t === 'P') return [lvl(x, z) + (on !== !!it.inv ? (it.up || 2) : 0)];
    }
    const l = lvl(x, z); if (l === null) return [];
    const rp = ramps.get(k); return rp ? [l, l + rp.rise] : [l];
  };
  const enter = (x, z, st, nl) => { // マスに入った時の変化（アイテムと同じ高さの時だけ）
    let { m, k, d, u } = st; let it = cellItem.get(x + ',' + z);
    if (it && 'BK'.includes(it.t) && nl !== itemLv(it)) it = null;
    if (it && it.t === 'B') { if (it.tog) m ^= bit(it.g || 'a'); else m |= bit(it.g || 'a'); }
    if (it && it.t === 'K') { const b = 1 << keysI.indexOf(it); if (!((k | u) & b)) k |= b; }
    locks.forEach((lk, li) => {
      if (d & (1 << li) || Math.abs(lk.x - x) + Math.abs(lk.z - z) !== 1 || nl !== itemLv(lk)) return;
      const ki = keysI.findIndex((kk, i) => (k & (1 << i)) && (kk.kc || '') === (lk.kc || ''));
      if (ki >= 0) { d |= 1 << li; k &= ~(1 << ki); u |= 1 << ki; }
    });
    return { m, k, d, u };
  };
  const key = (x, z, l, st) => `${x},${z},${l},${st.m},${st.k},${st.d},${st.u}`;
  // 1歩で行ける状態の一覧: [x, z, 高さ, 状態, スイッチを踏んだか]
  // 1歩ぶんの移動：(x,z,l) から (dx,dz) へ。結果は [x, z, 高さ, 状態, スイッチを踏んだか] の配列
  const step = (x, z, l, st, dx, dz, depth = 0) => {
    const out = [], nx = x + dx, nz = z + dz;
    if (logNext.has(x + ',' + z) && logNext.has(nx + ',' + nz)) return out; // 丸太から丸太へは歩いて行けない（流れにまかせる）
    const sp = overs.get(nx + ',' + nz) || [];
    if (sp.some((o) => o.bot <= l + 1 && o.top >= l + 2)) return out; // 空中の足場に体がぶつかる
    let cand = [...levelsOf(nx, nz, st), ...sp.map((o) => o.top)].filter((v) => v - l <= 1)
      .filter((v) => !sp.some((o) => o.top > v && o.bot < v + 2)); // 天井が低すぎる所には立てない
    cand = cand.filter((v) => !sp.some((o) => o.top <= l + 1 && v < o.bot)); // 上の足場から下へはすりぬけない
    const rp = ramps.get(nx + ',' + nz);
    if (rp && rp.d[0] === dx && rp.d[1] === dz) cand = rp.slide ? [] : cand.filter((v) => v === lvl(nx, nz)); // 坂を下から（すべり台はのぼれない）
    else if (rp && rp.d[0] === -dx && rp.d[1] === -dz) cand = cand.filter((v) => v === lvl(nx, nz) + rp.rise); // 坂を上から
    else if (rp) cand = l >= lvl(nx, nz) + rp.rise - 1 ? [lvl(nx, nz) + rp.rise] : [];             // 坂の横からは高い方からだけ
    else if (!liftLv.has(nx + ',' + nz) && cand.length) cand = [Math.max(...cand)]; // 落ちる時はいちばん上の床に着く
    for (const nl of cand) {
      const ns = enter(nx, nz, st, nl); const it0 = cellItem.get(nx + ',' + nz);
      const it = it0 && (it0.t !== 'W' || nl === itemLv(it0)) ? it0 : null;
      if (rp && rp.slide && depth < 20) { // すべり台：下の端までずるずる流されて、下のマスに出る
        out.push(...step(nx, nz, lvl(nx, nz), ns, -rp.d[0], -rp.d[1], depth + 1));
      } else if (it && it.t === 'W' && (!it.g || (ns.m & bit(it.g)))) { // ワープ土管：相手の土管へ
        const to = c.items.find((o) => o.t === 'W' && o.id === it.id && o !== it);
        out.push([to.x, to.z, lvl(to.x, to.z), ns, 0]);
      } else out.push([nx, nz, nl, ns, it && it.t === 'B' && nl === itemLv(it) ? 1 : 0]);
    }
    return out;
  };
  const moves = (x, z, l, st) => {
    const out = [];
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) out.push(...step(x, z, l, st, dx, dz));
    for (const [a, b, lg] of links) if (a === `${x},${z},${l}` && (!lg || (st.m & bit(lg)))) { const [bx, bz, bl] = b.split(',').map(Number); out.push([bx, bz, bl, st, 0]); }
    const rp = ramps.get(x + ',' + z); if (rp && !rp.slide) { const b0 = lvl(x, z), nl = l === b0 ? b0 + rp.rise : b0; out.push([x, z, nl, enter(x, z, st, nl), 0]); } // 坂をのぼる・くだる
    return out;
  };
  const flood = (start) => { // 返り値: Map(状態キー -> {距離, スイッチ回数})
    const seen = new Map([[key(...start), { n: 0, sw: 0 }]]); const q = [start]; let qi = 0;
    while (qi < q.length) {
      const [x, z, l, st] = q[qi++]; const cur = seen.get(key(x, z, l, st));
      const push = (nx, nz, nl, ns, sw) => { const k = key(nx, nz, nl, ns); if (!seen.has(k)) { seen.set(k, { n: cur.n + 1, sw: cur.sw + sw, prev: key(x, z, l, st) }); q.push([nx, nz, nl, ns]); } };
      for (const [nx, nz, nl, ns, sw] of moves(x, z, l, st)) push(nx, nz, nl, ns, sw);
    }
    return seen;
  };
  const S = at('S')[0], G = at('G')[0];
  const st0 = { m: 0, k: 0, d: 0, u: 0 };
  const all = flood([S.x, S.z, lvl(S.x, S.z), st0]);
  const reach = (p) => { let best = null; for (const [k, v] of all) { const [x, z, l] = k.split(',').map(Number); if (x === p.x && z === p.z && l === itemLv(p) && (!best || v.n < best.n)) best = v; } return best; };
  const rep = [];
  const g = reach(G);
  if (process.env.PATH_OUT && g) { // 最短ルートを JSON で出す（自動操縦の確認用）
    let k = [...all.entries()].filter(([kk]) => { const [x, z] = kk.split(',').map(Number); return x === G.x && z === G.z; }).sort((a, b) => a[1].n - b[1].n)[0][0];
    const path = []; while (k) { path.unshift(k.split(',').slice(0, 3).map(Number)); k = all.get(k).prev; }
    console.error(JSON.stringify(path));
  }
  rep.push(g ? `goal ok（最短${g.n}マス・スイッチ${g.sw}回）` : 'goal NG');
  for (const gm of at('c')) rep.push(`gem(${gm.x},${gm.z}) ${reach(gm) ? 'ok' : 'NG'}`);
  // 詰み: 到達できる全状態からゴールへ行けるか（逆向きに調べる）
  const goalKeys = new Set([...all.keys()].filter((k) => { const [x, z] = k.split(',').map(Number); return x === G.x && z === G.z; }));
  const rev = new Map(); // 状態 -> 前の状態たち
  for (const k of all.keys()) {
    const [x, z, l, m, kk, d, u] = k.split(',').map(Number); const st = { m, k: kk, d, u };
    const nexts = moves(x, z, l, st).map(([nx, nz, nl, ns]) => key(nx, nz, nl, ns));
    for (const n of nexts) { if (!rev.has(n)) rev.set(n, []); rev.get(n).push(k); }
  }
  const good = new Set(goalKeys); const q = [...goalKeys];
  while (q.length) { const k = q.pop(); for (const p of rev.get(k) || []) if (!good.has(p)) { good.add(p); q.push(p); } }
  const stuck = [...all.keys()].filter((k) => !good.has(k));
  rep.push('stuck-states ' + stuck.length + (stuck.length ? ' 例:' + stuck.slice(0, 3).join(' / ') : ''));
  rep.push('states ' + all.size);
  console.log(c.id, `${W}x${H}`, rep.join(' | '));
}
