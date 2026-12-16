# 主人公「どんぐり隊員 ころん」：パーツを1つずつモデリングし、ボーンに割り当ててアニメを付け、GLB に書き出す
# 実行: blender -b -P tools/blender/hero.py -- assets/models/hero.glb
# 向き: Blender の -Y が正面（glTF では +Z が正面になり、game.js の向きと合う）。全高は約 1.08（ゲームで縮める）
import sys, math
import bpy, bmesh
from mathutils import Matrix, Vector

OUT = sys.argv[sys.argv.index("--") + 1]
bpy.ops.wm.read_factory_settings(use_empty=True)
TAU = math.tau

# ---------- 共通ヘルパー ----------
def srgb2lin(c):
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c)

def hexrgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))

def mix(a, b, t):
    a, b, t = hexrgb(a), hexrgb(b), max(0.0, min(1.0, t))
    return tuple(x + (y - x) * t for x, y in zip(a, b))

def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)

_mats = {}
def mat(name, color, rough=0.7, vcol=False):
    """Principled BSDF。vcol=True なら頂点カラー（COLOR_0）を基本色にする"""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*srgb2lin(hexrgb(color)), 1)
    b.inputs["Roughness"].default_value = rough
    if vcol:
        n = m.node_tree.nodes.new("ShaderNodeVertexColor"); n.layer_name = "Col"
        m.node_tree.links.new(n.outputs["Color"], b.inputs["Base Color"])
    _mats[name] = m
    return m

def from_bm(name, bm, material, smooth_shade=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    ca = me.color_attributes.new("Col", "FLOAT_COLOR", "CORNER")
    for d in ca.data: d.color = (1, 1, 1, 1)
    for p in me.polygons: p.use_smooth = smooth_shade
    o = bpy.data.objects.new(name, me)
    o.data.materials.append(material)
    bpy.context.scene.collection.objects.link(o)
    return o

def prim(kind, name, material, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth_shade=True, **kw):
    bm = bmesh.new()
    if kind == "uv":
        bmesh.ops.create_uvsphere(bm, u_segments=kw.get("u", 16), v_segments=kw.get("v", 10), radius=1)
    elif kind == "cone":
        bmesh.ops.create_cone(bm, cap_ends=True, segments=kw.get("seg", 14), radius1=kw.get("r1", 1), radius2=kw.get("r2", 0), depth=kw.get("d", 1))
    elif kind == "cube":
        bmesh.ops.create_cube(bm, size=1)
    elif kind == "torus":
        R, r, U, V = kw.get("R", 1), kw.get("r", .2), kw.get("U", 24), kw.get("V", 8)
        rows = [[bm.verts.new(((R + r * math.cos(j / V * TAU)) * math.cos(i / U * TAU),
                               (R + r * math.cos(j / V * TAU)) * math.sin(i / U * TAU), r * math.sin(j / V * TAU)))
                 for j in range(V)] for i in range(U)]
        for i in range(U):
            for j in range(V):
                bm.faces.new((rows[i][j], rows[(i + 1) % U][j], rows[(i + 1) % U][(j + 1) % V], rows[i][(j + 1) % V]))
    o = from_bm(name, bm, material, smooth_shade)
    o.location, o.rotation_euler, o.scale = loc, rot, scale
    return o

def lathe(name, prof, material, segs=40):
    """(半径, 高さ) の輪郭を Z 軸まわりに回した回転体"""
    bm = bmesh.new()
    vs = [bm.verts.new((r, 0, z)) for r, z in prof]
    es = [bm.edges.new((vs[i], vs[i + 1])) for i in range(len(vs) - 1)]
    bmesh.ops.spin(bm, geom=vs + es, cent=(0, 0, 0), axis=(0, 0, 1), angle=TAU, steps=segs, use_duplicate=False)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return from_bm(name, bm, material)

def surf(name, U, V, pos, material, colfn=None):
    """角度方向 U・縦方向 V の格子で面を張る（角度方向はつながる）。pos(a, t)→(x,y,z)、colfn(a, t)→sRGB"""
    bm = bmesh.new()
    grid = [[bm.verts.new(pos(i / U * TAU, j / V)) for j in range(V + 1)] for i in range(U)]
    for i in range(U):
        for j in range(V):
            bm.faces.new((grid[i][j], grid[i][j + 1], grid[(i + 1) % U][j + 1], grid[(i + 1) % U][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = from_bm(name, bm, material)
    if colfn:  # 頂点ごとの色（格子の順に並んでいる）
        cols = [colfn(i / U * TAU, j / V) for i in range(U) for j in range(V + 1)]
        ca = o.data.color_attributes["Col"]
        for lp in o.data.loops:
            ca.data[lp.index].color = (*srgb2lin(cols[lp.vertex_index]), 1)
    return o

def tint(o, fn):
    """面ごとの色。fn(面の中心) → sRGB"""
    ca = o.data.color_attributes["Col"]
    for p in o.data.polygons:
        c = fn(o.matrix_world @ p.center)
        for li in p.loop_indices: ca.data[li].color = (*srgb2lin(c), 1)
    return o

def apply(o):
    """モディファイアと変形をメッシュへ焼き込む"""
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear(); o.data = me
    me.transform(o.matrix_basis); o.matrix_basis = Matrix.Identity(4)
    return o

def solidify(o, th):
    m = o.modifiers.new("sol", "SOLIDIFY"); m.thickness = th; m.offset = 0
    return apply(o)

def bevel(o, w, seg=3):
    m = o.modifiers.new("bev", "BEVEL"); m.width, m.segments = w, seg
    return apply(o)

def cut(o, keep):
    """keep(頂点座標) が False の頂点を消す（半球などを作る）"""
    apply(o)
    bm = bmesh.new(); bm.from_mesh(o.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not keep(v.co)], context="VERTS")
    bm.to_mesh(o.data); bm.free()
    return o

# ---------- マテリアル ----------
NUT = "#d9a05b"
m_nut = mat("nut", NUT, .38, vcol=True)          # 頭（どんぐりの実）。つや少し
m_cap = mat("cap", "#8a5a34", .85, vcol=True)    # どんぐり帽子（殻斗）
m_leaf = mat("leaf", "#6fae4f", .7, vcol=True)   # 樫の葉のケープと芽
m_tunic = mat("tunic", "#fff1d8", .8)
m_skin = mat("skin", "#e7b574", .55)             # 腕・手・脚（実より少し明るい）
m_boot = mat("boot", "#6b4228", .6)
m_sole = mat("sole", "#3f2616", .8)
m_stem = mat("stem", "#5a3a20", .8)
m_eye = mat("eye", "#2a1a12", .2)
m_hi = mat("eye_hi", "#ffffff", .3)
m_cheek = mat("cheek", "#ff9f8f", .7)
m_bag = mat("bag", "#a8673a", .7)
m_bagD = mat("bag_flap", "#7d4826", .7)

parts = []  # (オブジェクト, ボーン名)
def P(o, bone):
    parts.append((apply(o), bone)); return o

# ---------- 頭：どんぐりの実 ----------
nut = lathe("nut", [(0, .44), (.06, .448), (.13, .47), (.19, .51), (.235, .56), (.265, .62), (.28, .68),
                    (.282, .74), (.27, .80), (.24, .86), (.18, .91), (.08, .94), (0, .945)], m_nut, 32)
# 実のすじ（縦に薄い明暗）と、帽子の下の陰
tint(nut, lambda c: mix(NUT, "#c98a47", .35 * (0.5 + 0.5 * math.cos(math.atan2(c.y, c.x) * 14)) * smooth(.5, .7, c.z)
                         + .55 * smooth(.70, .78, c.z)))
P(nut, "head")

# ---------- どんぐり帽子（殻斗）：うろこ模様のでこぼこ ----------
CAP = [(.0, .992), (.04, .99), (.12, .978), (.20, .955), (.265, .915), (.30, .86), (.312, .80), (.306, .765)]
def cap_prof(t):
    """t=0 がてっぺん、t=1 がふち"""
    x = t * (len(CAP) - 1); i = min(int(x), len(CAP) - 2); f = x - i
    a, b = CAP[i], CAP[i + 1]
    return a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f
ROWS, PER = 5.0, 15
def scale_bump(a, t):
    """うろこ1枚＝下のふちが盛り上がり、上の列の下へもぐる。てっぺん近くは消す"""
    row = (1 - t) * ROWS
    fr = row - math.floor(row)
    col = a / TAU * PER + .5 * (int(math.floor(row)) % 2)
    fc = col - math.floor(col)
    return fr, (1 - fr) ** .7 * math.sin(math.pi * fc) ** .6 * smooth(.08, .3, t)
def cap_pos(a, v):
    if v <= .86:  # 外側（てっぺん→ふち）
        t = v / .86
        r, z = cap_prof(t)
        fr, bump = scale_bump(a, t)
        r += .014 * bump + .012 * smooth(.9, 1, t)   # ふちは少し外へ反らす
        z -= .006 * bump
    else:         # ふちから内側へ折り返して閉じる
        k = (v - .86) / .14
        r, z = .318 - .07 * k, .762 + .03 * k
    return r * math.cos(a), r * math.sin(a), z
def cap_col(a, v):
    if v > .86: return hexrgb("#4f3019")
    t = v / .86
    fr, bump = scale_bump(a, t)
    c = mix("#5c3a1f", "#b07a4a", .25 + .75 * bump)
    return tuple(x * (.9 + .1 * math.cos(a * 3 + 1)) for x in c)
P(surf("cap", 75, 34, cap_pos, m_cap, cap_col), "head")

# へた（小枝）と若葉
P(prim("cone", "stem", m_stem, loc=(.01, .005, 1.015), rot=(.15, .22, 0), r1=.028, r2=.018, d=.07, seg=10), "head")
P(prim("uv", "stem_tip", m_stem, loc=(.018, .01, 1.05), scale=(.02, .02, .014), u=10, v=6), "head")

def leaf_mesh(name, L, W, fold=.25, curl=.15, lobes=0):
    """先のとがった葉。中央の葉脈で少し折れ、先が反る。lobes>0 で樫の葉のギザギザ"""
    N = 18
    bm = bmesh.new()
    rows = []
    for j in range(N + 1):
        t = j / N
        w = W * math.sin(math.pi * t ** .8) ** .9
        if lobes: w *= .78 + .22 * abs(math.sin(t * math.pi * lobes))
        row = []
        for s in (-1, -.5, 0, .5, 1):
            x = t * L
            y = s * w
            z = (1 - abs(s)) * w * fold + curl * L * t * t
            row.append(bm.verts.new((x, y, z)))
        rows.append(row)
    for j in range(N):
        for k in range(4):
            bm.faces.new((rows[j][k], rows[j][k + 1], rows[j + 1][k + 1], rows[j + 1][k]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    o = from_bm(name, bm, m_leaf)
    ca = o.data.color_attributes["Col"]
    for p in o.data.polygons:
        c = o.data.vertices[p.vertices[0]].co
        g = mix("#4f8c3a", "#86c25b", min(1, abs(c.y) / (W * .6)))
        for li in p.loop_indices: ca.data[li].color = (*srgb2lin(g), 1)
    return o
lf = leaf_mesh("sprout", .13, .045, fold=.35, curl=.5)
lf.location, lf.rotation_euler = (.02, .012, 1.045), (0, -.55, .35)
P(solidify(lf, .008), "head")
lf2 = leaf_mesh("sprout2", .07, .025, fold=.35, curl=.6)
lf2.location, lf2.rotation_euler = (.015, .0, 1.05), (0, -.9, 2.6)
P(solidify(lf2, .006), "head")

# ---------- 顔 ----------
def on_nut(x, z):
    """実の表面（正面側）の y を返す"""
    pr = [(.44, 0), (.47, .13), (.51, .19), (.56, .235), (.62, .265), (.68, .28), (.74, .282), (.80, .27)]
    for (z0, r0), (z1, r1) in zip(pr, pr[1:]):
        if z0 <= z <= z1:
            r = r0 + (r1 - r0) * (z - z0) / (z1 - z0)
            return -math.sqrt(max(0, r * r - x * x))
    return -.2
for s in (1, -1):
    ex, ez = s * .104, .625
    yaw = s * math.atan2(abs(ex), -on_nut(ex, ez))
    P(prim("uv", f"eye{s}", m_eye, loc=(ex, on_nut(ex, ez) + .006, ez), rot=(0, 0, yaw), scale=(.05, .022, .07)), "head")
    P(prim("uv", f"hi{s}", m_hi, loc=(ex + .016, on_nut(ex, ez + .024) - .009, ez + .026), rot=(0, 0, yaw), scale=(.018, .009, .021)), "head")
    P(prim("uv", f"hi2{s}", m_hi, loc=(ex - .014, on_nut(ex, ez - .032) - .005, ez - .03), rot=(0, 0, yaw), scale=(.009, .006, .009)), "head")
    cx, cz = s * .182, .56
    P(prim("uv", f"cheek{s}", m_cheek, loc=(cx, on_nut(cx, cz) + .004, cz), rot=(0, 0, s * math.atan2(abs(cx), -on_nut(cx, cz))), scale=(.045, .01, .027)), "head")
# 口：小さな笑み（トーラスの下半分）
mo = prim("torus", "mouth", m_eye, loc=(0, on_nut(0, .55) - .002, .558), rot=(math.pi / 2, 0, 0), R=.022, r=.0065, U=20, V=6)
P(cut(mo, lambda co: co.z < .5585), "head")

# ---------- 体：生成りの肌着と、樫の葉のケープ ----------
P(lathe("tunic", [(0, .13), (.13, .135), (.175, .16), (.19, .21), (.185, .29), (.16, .37), (.12, .44), (.07, .48), (0, .49)], m_tunic, 32), "chest")
LOBES = 8
def cape_bottom(a):
    return .285 - .075 * abs(math.cos(a * LOBES / 2)) ** .6
def cape_pos(a, t):
    zb = cape_bottom(a)
    z = .475 + (zb - .475) * t
    r = .118 + .115 * t ** .85 + .012 * t * abs(math.cos(a * LOBES / 2)) ** 4
    return r * math.cos(a), r * math.sin(a), z
def cape_col(a, t):
    lobe = math.sin(a * LOBES / 2)
    c = mix("#5e9c40", "#7cbb55", .5 + .5 * math.cos(a * LOBES / 2) ** 2 * t)
    if abs(lobe) < .07 and t > .25: c = hexrgb("#4a8034")   # 葉脈
    if t < .12: c = hexrgb("#4f8c3a")                       # えり
    return c
cape = surf("cape", 112, 10, cape_pos, m_leaf, cape_col)
P(solidify(cape, .014), "chest")
# えりの留め具（小さなどんぐり帽子のボタン）
P(prim("uv", "button", m_cap, loc=(0, -.128, .45), scale=(.028, .016, .024)), "chest")

# 背中のかばん（隊員の荷物）
bag = prim("cube", "bag", m_bag, loc=(0, .215, .34), scale=(.17, .085, .15), smooth_shade=False)
P(bevel(bag, .03), "chest")
flap = prim("cube", "bag_flap", m_bagD, loc=(0, .232, .385), rot=(.08, 0, 0), scale=(.175, .07, .075), smooth_shade=False)
P(bevel(flap, .02), "chest")

# ---------- 腕と手 ----------
for s, side in ((1, "L"), (-1, "R")):
    P(prim("uv", f"arm{side}", m_skin, loc=(s * .222, -.005, .33), rot=(0, s * .52, 0), scale=(.044, .044, .1)), f"arm.{side}")
    P(prim("uv", f"hand{side}", m_skin, loc=(s * .268, -.008, .24), scale=(.05, .048, .052)), f"arm.{side}")

# ---------- 脚とブーツ ----------
for s, side in ((1, "L"), (-1, "R")):
    P(prim("cone", f"leg{side}", m_skin, loc=(s * .072, 0, .1), r1=.042, r2=.048, d=.11, seg=12), f"leg.{side}")
    P(prim("uv", f"boot{side}", m_boot, loc=(s * .075, -.025, .048), scale=(.068, .092, .052)), f"leg.{side}")
    P(prim("torus", f"bootrim{side}", m_boot, loc=(s * .073, -.004, .082), R=.046, r=.014, U=16, V=6), f"leg.{side}")
    so = prim("cube", f"sole{side}", m_sole, loc=(s * .075, -.025, .01), scale=(.12, .17, .02), smooth_shade=False)
    P(bevel(so, .008, 2), f"leg.{side}")

# ---------- 骨組み ----------
arm = bpy.data.armatures.new("rig")
rig = bpy.data.objects.new("Hero", arm); bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode="EDIT")
def bone(n, hd, tl, parent=None):
    e = arm.edit_bones.new(n); e.head, e.tail, e.roll = hd, tl, 0
    if parent: e.parent = arm.edit_bones[parent]
bone("hips", (0, 0, .14), (0, 0, .3))
bone("chest", (0, 0, .3), (0, 0, .46), "hips")
bone("head", (0, 0, .47), (0, 0, .95), "chest")
for s, side in ((1, "L"), (-1, "R")):
    bone(f"arm.{side}", (s * .175, 0, .41), (s * .27, 0, .23), "chest")
    bone(f"leg.{side}", (s * .072, 0, .16), (s * .072, 0, .02), "hips")
bpy.ops.object.mode_set(mode="OBJECT")

# パーツごとに重みを付けて1つのメッシュへ（肌着とケープは上を胸、下を腰に分ける）
for o, bn in parts:
    vg = o.vertex_groups.new(name=bn)
    vg.add([v.index for v in o.data.vertices], 1.0, "REPLACE")
    if o.name in ("tunic", "cape"):
        vh = o.vertex_groups.new(name="hips")
        for v in o.data.vertices:
            t = smooth(.22, .36, v.co.z)
            vg.add([v.index], t, "REPLACE"); vh.add([v.index], 1 - t, "REPLACE")
ctx = bpy.context
for o in ctx.scene.objects: o.select_set(False)
for o, _ in parts: o.select_set(True)
ctx.view_layer.objects.active = parts[0][0]
bpy.ops.object.join()
body = parts[0][0]; body.name = body.data.name = "HeroMesh"
body.parent = rig
md = body.modifiers.new("rig", "ARMATURE"); md.object = rig

# ---------- アニメーション ----------
pb = rig.pose.bones
for p in pb: p.rotation_mode = "XYZ"
# 脚を前へ振る回転の符号を実測で決める（-Y が正面）
pb["leg.L"].rotation_euler.x = .5; ctx.view_layer.update()
FWD = -1 if (rig.matrix_world @ pb["leg.L"].tail).y > 0 else 1
pb["leg.L"].rotation_euler.x = 0
D = math.radians

def action(name, keys):
    """keys: {フレーム: {ボーン: (前後, ひねり, 横, 上下)}}"""
    act = bpy.data.actions.new(name); act.use_fake_user = True
    rig.animation_data_create(); rig.animation_data.action = act
    for f, pose in keys.items():
        for p in pb:
            rx, ry, rz, up = pose.get(p.name, (0, 0, 0, 0))
            p.rotation_euler = (FWD * D(rx), D(ry), D(rz))
            p.location = (0, up, 0)
            p.keyframe_insert("rotation_euler", frame=f)
            p.keyframe_insert("location", frame=f)
    return act

def cyc(n, fn, step=None):
    step = step or max(1, n // 12)
    return {f: fn(f / n * TAU) for f in range(0, n + 1, step)}
sin, cos = math.sin, math.cos

# 待機：重い頭がゆっくりかしぐ。息で上下
action("Idle", cyc(72, lambda t: {
    "hips": (0, 0, 0, .006 * sin(2 * t)),
    "chest": (1.5 * sin(t), 0, 0, 0),
    "head": (-2 * sin(2 * t), 0, 6 * sin(t), 0),
    "arm.L": (3 * sin(t), 0, 8 + 2 * sin(2 * t), 0), "arm.R": (-3 * sin(t), 0, -8 - 2 * sin(2 * t), 0)}))
# 歩く：小さな歩幅で、左右に「よちよち」ゆれる。頭は少し遅れてゆれる
action("Walk", cyc(20, lambda t: {
    "hips": (0, 5 * sin(t), 6 * sin(t), .03 * abs(cos(t))),
    "chest": (5, -6 * sin(t), -3 * sin(t), 0),
    "head": (-4 + 2 * cos(2 * t), 3 * sin(t), -5 * sin(t - .7), 0),
    "leg.L": (30 * sin(t), 0, -6 * sin(t), 0), "leg.R": (-30 * sin(t), 0, -6 * sin(t), 0),
    "arm.L": (-34 * sin(t), 0, 12, 0), "arm.R": (34 * sin(t), 0, -12, 0)}, step=2))
# ダメージ：手足をばたばた（のけぞり・星・点滅はゲーム側）
action("Hurt", cyc(12, lambda t: {
    "hips": (0, 0, 0, 0), "chest": (-8, 0, 0, 0), "head": (-14, 0, 10 * sin(t), 0),
    "leg.L": (25 + 15 * sin(t), 0, 12, 0), "leg.R": (-10 - 15 * sin(t), 0, -12, 0),
    "arm.L": (120 + 25 * sin(t), 0, 40, 0), "arm.R": (120 - 25 * sin(t), 0, -40, 0)}, step=1))
# クリア：ぴょんぴょん跳ねてばんざい
def cheer(t):
    h = max(0, sin(t)); w = sin(2 * t)
    return {"hips": (0, 0, 0, .09 * h), "chest": (-6, 0, 0, 0), "head": (-12 + 6 * h, 0, 8 * w, 0),
            "arm.L": (160, 0, 28 + 18 * w, 0), "arm.R": (160, 0, -28 + 18 * w, 0),
            "leg.L": (10 * h, 0, 6 * h, 0), "leg.R": (-10 * h, 0, -6 * h, 0)}
action("Cheer", cyc(36, cheer, step=3))
rig.animation_data.action = bpy.data.actions["Idle"]

bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", export_animation_mode="ACTIONS",
                          export_yup=True, export_apply=False, export_skins=True)
print("exported", OUT, "verts", len(body.data.vertices))
