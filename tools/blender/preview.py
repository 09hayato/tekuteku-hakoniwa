# GLB を読み込んで確認用の画像を描く（Cycles）
# blender -b -P tools/blender/preview.py -- in.glb out.png camx camy camz tx ty tz [アクション名 フレーム] [解像度]
# 座標は Blender の Z 上向き（正面は -Y）
import sys, math, bpy
from mathutils import Vector
a = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=a[0])
sc = bpy.context.scene
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); sc.collection.objects.link(cam)
cam.location = tuple(map(float, a[2:5]))
cam.rotation_euler = (Vector(tuple(map(float, a[5:8]))) - cam.location).to_track_quat("-Z", "Y").to_euler()
cam.data.lens = 50; sc.camera = cam
sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN")); sc.collection.objects.link(sun)
sun.rotation_euler = (math.radians(45), 0, math.radians(-30)); sun.data.energy = 3.2
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
w.node_tree.nodes["Background"].inputs[0].default_value = (.62, .8, .95, 1)
w.node_tree.nodes["Background"].inputs[1].default_value = 1.0
bpy.ops.mesh.primitive_plane_add(size=10)
if len(a) > 8 and a[8] != "-":
    for o in sc.objects:
        if o.type == "ARMATURE":
            o.animation_data.action = next(x for x in bpy.data.actions if x.name.startswith(a[8]))
    sc.frame_set(int(a[9]))
res = int(a[10]) if len(a) > 10 else 480
sc.render.engine = "CYCLES"; sc.cycles.samples = 32; sc.cycles.device = "CPU"
sc.render.resolution_x = res; sc.render.resolution_y = res
sc.view_settings.view_transform = "AgX"
sc.render.filepath = a[1]
bpy.ops.render.render(write_still=True)
