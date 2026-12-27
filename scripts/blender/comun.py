"""Piezas comunes de los instrumentos propios.

La receta de los instrumentos de anillas está en anillado.py.

Convenio de todos los GLB propios: metros a tamaño real, Y arriba, tumbado, puntas hacia +X y
anillas hacia -X, las curvas hacia +Z, origen en el centro, un GLB por pieza.

Aquí se modela en milímetros con el instrumento tumbado en el plano XY de Blender (Z arriba); el
exportador glTF lo deja con Y arriba (el -Y de Blender queda en +Z del GLB).

Uso: blender-launcher --background --factory-startup --python <pieza>.py -- <salida.glb>
"""
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Vector

MM = 0.001


def limpiar():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def material(nombre, color, rugosidad, metal=1.0):
    m = bpy.data.materials.new(nombre)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1.0)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rugosidad
    return m


def cepillado():
    """Textura de cepillado, la misma para todo el metal: vetas a lo largo (U) y manchas suaves.

    Canales glTF: G = rugosidad, B = metal. Semilla fija, así que sale igual en cada ejecución.
    """
    if 'cepillado' in bpy.data.images:
        return bpy.data.images['cepillado']
    ancho, alto = 64, 64   # 128 de alto pesaba unos 8 KB más en cada GLB sin que se notara
    azar = random.Random(7)
    vetas = [azar.uniform(-1, 1) for _ in range(alto)]
    nudos = [[azar.uniform(-1, 1) for _ in range(5)] for _ in range(9)]
    pix = []
    for j in range(alto):
        for i in range(ancho):
            x, y = i / ancho * 4, j / alto * 4
            a, b = int(x), int(y)
            fx, fy = x - a, y - b
            n = lambda p, q: nudos[q % 4][p % 4]
            mancha = (n(a, b) * (1 - fx) + n(a + 1, b) * fx) * (1 - fy) + (n(a, b + 1) * (1 - fx) + n(a + 1, b + 1) * fx) * fy
            rugo = 0.265 + 0.028 * vetas[j] + 0.035 * mancha
            pix += [0.0, min(max(rugo, 0.2), 0.45), 1.0, 1.0]
    img = bpy.data.images.new('cepillado', ancho, alto, alpha=True)
    img.colorspace_settings.name = 'Non-Color'
    img.pixels = pix
    img.pack()
    return img


def metal(nombre, color, ajuste=0.0):
    """Metal cepillado. `ajuste` suma rugosidad (con el factor de glTF, que multiplica)."""
    m = material(nombre, color, 1.0)
    nodos, enlaces = m.node_tree.nodes, m.node_tree.links
    b = nodos['Principled BSDF']
    tex = nodos.new('ShaderNodeTexImage')
    tex.image = cepillado()
    sep = nodos.new('ShaderNodeSeparateColor')
    enlaces.new(tex.outputs['Color'], sep.inputs['Color'])
    salida_g = sep.outputs['Green']
    if ajuste:
        mult = nodos.new('ShaderNodeMath')
        mult.operation = 'MULTIPLY'
        mult.inputs[1].default_value = 1.0 + ajuste
        enlaces.new(salida_g, mult.inputs[0])
        salida_g = mult.outputs[0]
    enlaces.new(salida_g, b.inputs['Roughness'])
    enlaces.new(sep.outputs['Blue'], b.inputs['Metallic'])
    return m


def acero():
    # Más oscuro que el acero real: el visor y la mesa lo iluminan fuerte y con 0.6 salía blanco.
    return metal('acero_satinado', (0.27, 0.28, 0.30))


def loft(nombre, secciones, mat, angulo=38.0):
    """Sólido entre secciones cerradas con el mismo número de puntos (Vector en mm), con tapas."""
    bm = bmesh.new()
    anillos = [[bm.verts.new(p * MM) for p in s] for s in secciones]
    n = len(secciones[0])
    for a, b in zip(anillos, anillos[1:]):
        for j in range(n):
            bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    bm.faces.new(anillos[0])
    bm.faces.new(anillos[-1])
    return _malla(nombre, bm, mat, angulo)


def _malla(nombre, bm, mat, angulo_canto=40.0):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(nombre)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(angulo_canto))
    me.materials.append(mat)
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def _seccion(n, exponente):
    """Superelipse unidad: exponente 2 = óvalo, 4 o más = rectángulo de cantos redondeados."""
    pts = []
    for i in range(n):
        a = 2 * math.pi * (i + 0.5) / n
        c, s = math.cos(a), math.sin(a)
        pts.append((math.copysign(abs(c) ** (2 / exponente), c), math.copysign(abs(s) ** (2 / exponente), s)))
    return pts


def barrido(nombre, puntos, mat, n=12, exponente=3.2, cerrado=False):
    """Sólido barrido por una línea de puntos (x, y, z, ancho, grueso), en mm.

    El ancho se mide en horizontal y perpendicular al recorrido; el grueso, hacia Z. Los extremos
    se cierran con un bisel corto para que no queden cantos vivos.
    """
    pts = [(Vector(p[:3]), p[3], p[4], p[5] if len(p) > 5 else exponente) for p in puntos]
    if not cerrado:
        def tapa(a, b):
            d = (a[0] - b[0]).normalized()
            r = min(a[1], a[2]) * 0.16
            return (a[0] + d * r, a[1] * 0.62, a[2] * 0.62, a[3])
        pts = [tapa(pts[0], pts[1])] + pts + [tapa(pts[-1], pts[-2])]
    bm = bmesh.new()
    anillos = []
    total = len(pts)
    for i, (p, w, t, e) in enumerate(pts):
        base = _seccion(n, e)
        ant = pts[(i - 1) % total if cerrado else max(i - 1, 0)][0]
        sig = pts[(i + 1) % total if cerrado else min(i + 1, total - 1)][0]
        d = (sig - ant).normalized()
        lado = Vector((0, 0, 1)).cross(d).normalized()
        arriba = d.cross(lado).normalized()
        anillos.append([bm.verts.new((p + lado * (u * w / 2) + arriba * (v * t / 2)) * MM) for u, v in base])
    for i in range(total if cerrado else total - 1):
        a, b = anillos[i], anillos[(i + 1) % total]
        for j in range(n):
            bm.faces.new((a[j], a[(j + 1) % n], b[(j + 1) % n], b[j]))
    if not cerrado:
        bm.faces.new(anillos[0])
        bm.faces.new(anillos[-1])
    return _malla(nombre, bm, mat, 50)


def prisma(nombre, contorno, z0, z1, mat, bisel=0.3, segmentos=2):
    """Extruye un contorno (x, y) en mm entre z0 y z1 y le redondea los cantos."""
    bm = bmesh.new()
    abajo = [bm.verts.new(Vector((x, y, z0)) * MM) for x, y in contorno]
    arriba = [bm.verts.new(Vector((x, y, z1)) * MM) for x, y in contorno]
    k = len(contorno)
    bm.faces.new(abajo)
    bm.faces.new(arriba)
    for i in range(k):
        bm.faces.new((abajo[i], abajo[(i + 1) % k], arriba[(i + 1) % k], arriba[i]))
    if bisel > 0:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        vivos = [e for e in bm.edges if len(e.link_faces) == 2 and e.calc_face_angle(0) > math.radians(35)]
        bmesh.ops.bevel(bm, geom=vivos, offset=bisel * MM, segments=segmentos, profile=0.5,
                        affect='EDGES', clamp_overlap=True)
    return _malla(nombre, bm, mat)


def disco(nombre, x, y, z0, z1, radio, mat, n=20, bisel=0.25):
    cont = [(x + radio * math.cos(2 * math.pi * i / n), y + radio * math.sin(2 * math.pi * i / n)) for i in range(n)]
    return prisma(nombre, cont, z0, z1, mat, bisel)


def poliedro(nombre, vertices, caras, mat):
    """Malla a mano (dientes, surcos): vértices en mm y caras por índices, con cantos vivos."""
    bm = bmesh.new()
    vs = [bm.verts.new(Vector(v) * MM) for v in vertices]
    for c in caras:
        bm.faces.new([vs[i] for i in c])
    return _malla(nombre, bm, mat, 30)


def cuna(nombre, x0, x1, y0, y1, z, dz, mat, mengua=0.25, inclina=0.0):
    """Tronco de cuña sobre la cara z: base x0..x1 · y0..y1, cresta a z+dz encogida por `mengua`."""
    mx, my = (x1 - x0) * mengua, (y1 - y0) * min(mengua, 0.12)
    v = [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z),
         (x0 + mx + inclina, y0 + my, z + dz), (x1 - mx + inclina, y0 + my, z + dz),
         (x1 - mx + inclina, y1 - my, z + dz), (x0 + mx + inclina, y1 - my, z + dz)]
    caras = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    return poliedro(nombre, v, caras, mat)


def interpolar(tabla, s):
    """Valor lineal a trozos de una tabla [(s, valor), ...] con s creciente."""
    if s <= tabla[0][0]:
        return tabla[0][1]
    for (a, va), (b, vb) in zip(tabla, tabla[1:]):
        if s <= b:
            return va + (vb - va) * (s - a) / (b - a)
    return tabla[-1][1]


def salida():
    args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    if not args:
        raise SystemExit('Falta la ruta de salida tras --')
    return os.path.abspath(args[0])


def exportar(nombre, ruta):
    """Une todo en un objeto, lo centra en el origen y exporta el GLB. Imprime medidas y peso."""
    obs = [o for o in bpy.context.scene.collection.objects if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    ob.name = ob.data.name = nombre
    cos = [v.co for v in ob.data.vertices]
    mins = [min(c[i] for c in cos) for i in range(3)]
    maxs = [max(c[i] for c in cos) for i in range(3)]
    centro = Vector([(a + b) / 2 for a, b in zip(mins, maxs)])
    for v in ob.data.vertices:
        v.co -= centro
    ob.data.calc_loop_triangles()
    # Proyección plana para el cepillado: U a lo largo de la pieza, una repetición cada 48 mm.
    con_textura = 'cepillado' in bpy.data.images
    if con_textura:
        capa = ob.data.uv_layers.new(name='UVMap')
        for lazo in ob.data.loops:
            p = ob.data.vertices[lazo.vertex_index].co / MM
            capa.data[lazo.index].uv = (p.x / 48.0, (p.y + p.z * 1.7) / 6.0)
    # Normales ponderadas: las caras planas quedan planas y el brillo se dobla solo en los biseles.
    ob.modifiers.new('normales', 'WEIGHTED_NORMAL').keep_sharp = True
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=ruta, export_format='GLB', use_selection=True,
                              export_yup=True, export_apply=True, export_texcoords=con_textura or bool(ob.data.uv_layers))
    medidas = ' x '.join(f'{(b - a) / MM:.1f}' for a, b in zip(mins, maxs))
    print(f'PIEZA {nombre}: {medidas} mm, {len(ob.data.loop_triangles)} triangulos, '
          f'{os.path.getsize(ruta) / 1024:.0f} KB -> {ruta}')
