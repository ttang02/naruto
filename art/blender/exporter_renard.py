"""Allege le renard sculpte et ecrit assets/beasts/renard.glb. Le .blend n'est pas modifie.
blender --background renard-base.blend --python exporter_renard.py"""
import bpy, os
TRI_CORPS, TRI_QUEUE = 5000, 450
ICI = os.path.dirname(os.path.abspath(__file__))
SORTIE = os.path.normpath(os.path.join(ICI, '..', '..', 'assets', 'beasts', 'renard.glb'))
if bpy.context.mode != 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
bpy.ops.object.select_all(action='DESELECT')
total = 0
for nom in ('1_Corps', '2_Details', '3_Queues'):
    for o in bpy.data.collections[nom].objects:
        if o.type != 'MESH': continue
        cible = TRI_CORPS if nom == '1_Corps' else TRI_QUEUE if nom == '3_Queues' else None
        # compte apres les modificateurs (Multires, Miroir...), tels qu'ils seront exportes
        vu = o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me = vu.to_mesh()
        me.calc_loop_triangles(); n = len(me.loop_triangles); vu.to_mesh_clear()
        if cible and n > cible:
            m = o.modifiers.new('Allegement', 'DECIMATE'); m.ratio = cible / n; n = cible
        total += n; o.hide_set(False); o.select_set(True)
bpy.ops.export_scene.gltf(filepath=SORTIE, export_format='GLB', use_selection=True, export_apply=True, export_animations=False)
print('EXPORT environ', total, 'triangles')
