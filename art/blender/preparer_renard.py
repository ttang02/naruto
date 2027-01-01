"""Construit renard-base.blend a partir de renard-actuel.glb.
ATTENTION : relancer ce script remplace renard-base.blend.
blender --background --factory-startup --python preparer_renard.py"""
import bpy, os
from mathutils import Vector
from mathutils.bvhtree import BVHTree
ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.join(ICI, 'renard-base.blend')
VOXEL_CORPS, VOXEL_QUEUE = 0.014, 0.014

bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
bpy.ops.import_scene.gltf(filepath=os.path.join(ICI, 'renard-actuel.glb'))
scene = bpy.context.scene

def coll(nom):
    c = bpy.data.collections.new(nom); scene.collection.children.link(c); return c
def ranger(o, c):
    for k in list(o.users_collection): k.objects.unlink(o)
    c.objects.link(o)
def seul(*objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
def couleur_plate(o):
    """Couleur de chaque face (lineaire), lue dans la matiere ou les sommets."""
    me = o.data; attr = me.color_attributes[0] if len(me.color_attributes) else None
    sortie = []
    for p in me.polygons:
        if attr:
            idx = p.loop_indices if attr.domain == 'CORNER' else p.vertices
            cs = [attr.data[i].color[:] for i in idx]
            sortie.append(tuple(sum(c[k] for c in cs) / len(cs) for k in range(3)))
        else:
            m = me.materials[p.material_index]
            n = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
            sortie.append(tuple(n.inputs['Base Color'].default_value)[:3])
    return sortie

CORPS, DETAILS, QUEUES, REF = coll('1_Corps'), coll('2_Details'), coll('3_Queues'), coll('Reference_modele_actuel')
meshes = [o for o in scene.objects if o.type == 'MESH']
for o in meshes:
    mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
for o in [o for o in scene.objects if o.type != 'MESH']: bpy.data.objects.remove(o)
# copie de reference, avant toute modification
for o in meshes:
    r = o.copy(); r.data = o.data.copy(); r.name = 'Ref_' + o.name; REF.objects.link(r); r.hide_select = True; r.hide_render = True

mat = bpy.data.materials.new('Renard_peint'); mat.use_nodes = True
nt = mat.node_tree; bsdf = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
vc = nt.nodes.new('ShaderNodeVertexColor'); vc.layer_name = 'Couleur'
nt.links.new(vc.outputs['Color'], bsdf.inputs['Base Color']); bsdf.inputs['Roughness'].default_value = 1

def souder(o):
    seul(o); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=1e-4); bpy.ops.mesh.fill_holes(sides=0)
    bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
def remailler(o, voxel, lisse):
    verts = [v.co.copy() for v in o.data.vertices]; polys = [tuple(p.vertices) for p in o.data.polygons]
    cols = couleur_plate(o); arbre = BVHTree.FromPolygons(verts, polys)
    seul(o); o.data.remesh_voxel_size = voxel; o.data.remesh_voxel_adaptivity = 0
    bpy.ops.object.voxel_remesh()
    me = o.data
    vus = [cols[arbre.find_nearest(v.co)[2]] for v in me.vertices]
    if lisse:
        md = o.modifiers.new('Lissage', 'SMOOTH'); md.factor = .5; md.iterations = lisse
        bpy.ops.object.modifier_apply(modifier='Lissage')
    for a in list(me.color_attributes): me.color_attributes.remove(a)
    a = me.color_attributes.new('Couleur', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(vus): a.data[i].color = (*c, 1)
    me.color_attributes.active_color = a
    me.materials.clear(); me.materials.append(mat); me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.update()

pieces = []
for o in meshes:
    if o.name.startswith('Queue'): continue
    souder(o); seul(o); bpy.ops.mesh.separate(type='LOOSE'); pieces += list(bpy.context.selected_objects)
corps, details = [], []
for o in pieces:
    d = sorted(o.dimensions); lueur = o.data.materials[0].name.startswith('Lueur')
    (corps if d[0] > .085 and d[2] > .15 and not lueur else details).append(o)
print('PIECES corps', len(corps), 'details', len(details))
seul(*corps); bpy.ops.object.join(); c = bpy.context.view_layer.objects.active; c.name = c.data.name = 'Renard_Corps'
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
remailler(c, VOXEL_CORPS, 5); ranger(c, CORPS)
yeux = [o for o in details if o.data.materials[0].name.startswith('Lueur')]
autres = [o for o in details if o not in yeux]
for groupe, nom in ((yeux, 'Renard_Yeux'), (autres, 'Renard_Griffes_Crocs_Traits')):
    seul(*groupe)
    if len(groupe) > 1: bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = o.data.name = nom
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); ranger(o, DETAILS)
queues = sorted((o for o in scene.objects if o.name.startswith('Queue')), key=lambda o: int(o.name.split('_')[1]))
for o in queues:
    souder(o); remailler(o, VOXEL_QUEUE, 8); o.data.name = o.name; ranger(o, QUEUES)
for o in scene.objects:
    if o.type == 'MESH' and not o.name.startswith('Ref_'): print('OBJ', o.name, len(o.data.polygons), [round(x, 2) for x in o.location])
c.data.use_mirror_x = True

# lumiere et camera pour un apercu, rangees a part
S = coll('Apercu')
def viser(o, cible): o.rotation_euler = (Vector(cible) - o.location).to_track_quat('-Z', 'Y').to_euler()
cam = bpy.data.objects.new('Camera', bpy.data.cameras.new('Camera')); S.objects.link(cam); cam.location = (2.6, -4.4, 1.5); viser(cam, (0, .1, .25)); scene.camera = cam
sol = bpy.data.objects.new('Soleil', bpy.data.lights.new('Soleil', 'SUN')); S.objects.link(sol); sol.data.energy = 3; sol.location = (3, -3, 5); viser(sol, (0, 0, 0))
scene.world = scene.world or bpy.data.worlds.new('Monde'); scene.world.color = (.35, .4, .45)
def cacher(lc):
    if lc.name == 'Reference_modele_actuel': lc.hide_viewport = True
    for k in lc.children: cacher(k)
cacher(bpy.context.view_layer.layer_collection)
for ecran in bpy.data.screens:
    for zone in ecran.areas:
        if zone.type == 'VIEW_3D':
            zone.spaces[0].shading.type = 'SOLID'; zone.spaces[0].shading.color_type = 'VERTEX'
seul(c)
bpy.ops.wm.save_as_mainfile(filepath=SORTIE, compress=True)
