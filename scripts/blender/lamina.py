"""Lámina de revisión: GLB vistos desde arriba, todos a la misma escala y sin rótulos, en 4 columnas.

... -- <salida.png> <a.glb,b.glb,...>   (celdas de 340 x 130 mm, o 180 x 90 con `cerca` al final)
"""
import math
import sys

import bpy

args = sys.argv[sys.argv.index('--') + 1:]
salida, rutas = args[0], args[1].split(',')
cerca = 'cerca' in args
ancho, alto = (0.19, 0.09) if cerca else (0.35, 0.14)
columnas = 3 if cerca else 4
filas = math.ceil(len(rutas) / columnas)

bpy.ops.wm.read_factory_settings(use_empty=True)
escena = bpy.context.scene
for i, ruta in enumerate(rutas):
    antes = set(escena.collection.all_objects)
    bpy.ops.import_scene.gltf(filepath=ruta)
    nuevos = [o for o in escena.collection.all_objects if o not in antes]
    for o in nuevos:
        if o.parent is None:
            o.location.x += (i % columnas) * ancho
            o.location.y -= (i // columnas) * alto

mundo = bpy.data.worlds.new('m')
escena.world = mundo
mundo.use_nodes = True
fondo = mundo.node_tree.nodes['Background']
fondo.inputs['Color'].default_value = (0.55, 0.57, 0.6, 1)
fondo.inputs['Strength'].default_value = 0.9
for giro, fuerza in (((0.5, -0.6, 0), 2.5), ((-0.7, 0.5, 0), 1.0)):
    sol = bpy.data.lights.new('sol', 'SUN')
    sol.energy = fuerza
    ob = bpy.data.objects.new('sol', sol)
    ob.rotation_euler = giro
    escena.collection.objects.link(ob)
# Paño verde debajo, como en la mesa.
bpy.ops.mesh.primitive_plane_add(size=6, location=(0, 0, -0.025))
m = bpy.data.materials.new('pano')
m.use_nodes = True
b = m.node_tree.nodes['Principled BSDF']
b.inputs['Base Color'].default_value = (0.02, 0.09, 0.08, 1)
b.inputs['Roughness'].default_value = 0.95
bpy.context.object.data.materials.append(m)

camara = bpy.data.cameras.new('c')
camara.type = 'ORTHO'
camara.ortho_scale = max(columnas * ancho, filas * alto)
cam = bpy.data.objects.new('c', camara)
cam.location = ((columnas - 1) * ancho / 2, -(filas - 1) * alto / 2, 2)
escena.collection.objects.link(cam)
escena.camera = cam
r = escena.render
r.engine = 'CYCLES'   # en CPU: Eevee se comía la memoria del PC
escena.cycles.samples = 24
escena.cycles.use_denoising = False
r.resolution_x = 1800
r.resolution_y = max(2, round(1800 * filas * alto / (columnas * ancho)))
if r.resolution_y > r.resolution_x:
    r.resolution_x, r.resolution_y = round(1800 * r.resolution_x / r.resolution_y), 1800
r.filepath = salida
bpy.ops.render.render(write_still=True)
print('PIEZA lamina', salida)
