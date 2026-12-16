# てくてく

ジャンプできないキャラで、箱庭サイズのコースを歩いてゴールの旗をめざす3Dゲーム。

- 起動: `index.html`（three.js を CDN から読み込み。GitHub Pages なら リポジトリ直下）
- 操作: スマホは画面左半分をなぞって移動・右半分をなぞってカメラ回転・2本指で拡大縮小。PCは WASD/矢印で移動、ドラッグ/Q・E で回転、ホイールで拡大縮小
- ルール: 段差は半ブロック(0.5)まで登れる。ジャンプなし。トゲに当たるとのけぞって直前の足場へ、湖に落ちると「ざぶん」で直前の足場へ戻る
- コース: `courses.js`（文字=高さ、36進数で1=0.5m）。仕掛け: 階段・エレベーター・リフト・橋・カギとドア・ベルトコンベア・丸ノコ・色スイッチ（B g/tog）・色の扉（x=ONで開く/X=ONで閉まる）・色の橋（r/R）・昇降柱（P g up inv: ON で up 段上がる、inv は ON で下がる）・ワープ土管（W id g: 同じ id の土管へ、g があればその色 ON の時だけ）。くずれる床（F: 乗ると揺れて落ち、しばらくすると戻る）・すべり台（ramps に slide: true、のぼれず下まで流される）・観覧車リフト（wheels: {x,z,y,r,axis,n,period}、下・左右・てっぺんで乗り降り）。流れる丸太（logs: [{p: 川の道すじの点, level, speed, n}]、のると下流へ運ばれ下流のはしで沈む）・吊り橋（`rope(x0,z0,x1,z1,l)`、ゆれる板とロープ、下は通れる）・色つきのカギ（K kc: 'a'|'b'|'c'＝赤・青・黄。同じ色のカギ穴 L kc だけ開く。kc なしは金のカギ）・はしご（H d: d の向きの壁の上までのぼれる。g つきはその色 ON の時だけ下りてくる、top で高さ指定）。`ramp(x,z,d,l,rise)` で坂（d の向きに rise 半段のぼる。横からは入れない）、`rows()` で高さの文字マップ。`slab()` で空中の足場（橋・トンネルの天井、over: {x,z,bot,top}）を置ける。アイテムは l で高さ指定。コースに rim: 0 でコース自体が雲に浮かぶ箱庭になる。`paint()` で文字の絵から迷路を描ける。追加後は `node tools/validate.mjs` で到達・詰み・最短手数とスイッチ回数を確認（PATH_OUT=1 で最短ルートを出力）
- 主人公「どんぐり隊員 ころん」は `tools/blender/hero.py` で作った `assets/models/hero.glb`（Idle/Walk/Hurt/Cheer）。
  作り直し: `blender -b -P tools/blender/hero.py -- hero.glb` → `gltf-transform weld / quantize / meshopt` で圧縮（約150KB）→ `assets/models/hero.glb`。
  確認は `tools/hero_preview.html`。読めない時は `makeHero()` の仮キャラで動く
- 素材: Kenney "Platformer Kit" (CC0)。使用分のみ `assets/models/` に同梱（ライセンス: `assets/KENNEY_LICENSE.txt`）
