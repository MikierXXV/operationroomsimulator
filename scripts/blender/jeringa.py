"""Jeringa de 5 ml con aguja, con etiqueta «Anestésico local» o sin ella.

... -- <salida.glb> [sin-etiqueta]

Eje en X, aguja hacia +X. Sin dosis ni fármaco concreto.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy
from mathutils import Vector

import comun as c

R = 7.0                    # radio exterior del cilindro
N = 28
ATRAS, FRENTE = -30.0, 30.0


def torno(nombre, perfil, mat, n=N, angulo=35.0):
    """Revolución en X de [(x, radio), ...]."""
    secciones = [[Vector((x, r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n))) for i in range(n)]
                 for x, r in perfil]
    return c.loft(nombre, secciones, mat, angulo)


def vidrio(nombre, color, alfa, rugosidad=0.08):
    m = c.material(nombre, color, rugosidad, metal=0.0)
    m.node_tree.nodes['Principled BSDF'].inputs['Alpha'].default_value = alfa
    m.surface_render_method = 'BLENDED'
    return m


def arco(nombre, x0, x1, a0, a1, r, mat, pasos=14):
    """Franja pegada al cilindro. Los ángulos se miden desde arriba (+Z)."""
    v = [Vector((x, r * math.sin(a), r * math.cos(a))) for i in range(pasos + 1)
         for a in [a0 + (a1 - a0) * i / pasos] for x in (x0, x1)]
    c.poliedro(nombre, v, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(pasos)], mat)


def rotulo(texto, x, tam, mat, radio, giro):
    """Texto envuelto sobre el cilindro, centrado en `x` y en el ángulo `giro` desde arriba."""
    curva = bpy.data.curves.new('texto', 'FONT')
    curva.font = bpy.data.fonts.load('C:/Windows/Fonts/arialbd.ttf')
    curva.body, curva.size, curva.resolution_u = texto, tam, 1
    curva.align_x, curva.align_y = 'CENTER', 'CENTER'
    tmp = bpy.data.objects.new('texto', curva)
    bpy.context.scene.collection.objects.link(tmp)
    malla = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    vs = []
    for v in malla.vertices:
        a = giro + v.co.y / radio   # la parte de arriba de la letra, hacia +Y (lejos de quien mira)
        vs.append(Vector((x + v.co.x, radio * math.sin(a), radio * math.cos(a))))
    c.poliedro('rotulo', vs, [list(p.vertices) for p in malla.polygons], mat)


def main():
    ruta = c.salida()
    etiqueta = 'sin-etiqueta' not in sys.argv
    c.limpiar()
    acero = c.acero()
    cuerpo = vidrio('cilindro', (0.75, 0.82, 0.86), 0.28)
    liquido = vidrio('liquido', (0.55, 0.72, 0.85), 0.35, 0.15)
    plastico = c.material('plastico', (0.78, 0.79, 0.80), 0.35, metal=0.0)
    goma = c.material('goma', (0.025, 0.025, 0.028), 0.6, metal=0.0)
    tinta = c.material('tinta', (0.02, 0.02, 0.025), 0.7, metal=0.0)
    cono = c.material('cono', (0.10, 0.42, 0.25), 0.3, metal=0.0)
    # Cilindro con hombro y boquilla.
    torno('cilindro', [(ATRAS, R), (FRENTE - 1.5, R), (FRENTE, R * 0.82), (FRENTE + 1.2, 3.0), (FRENTE + 6.0, 2.4)],
          cuerpo)
    torno('rosca', [(FRENTE + 1.2, 4.3), (FRENTE + 6.0, 4.3)], cuerpo)
    torno('liquido', [(2.0, R - 0.9), (FRENTE - 1.6, R - 0.9), (FRENTE, R * 0.6)], liquido)
    # Émbolo: junta negra con dos labios, vástago en cruz y apoyo del pulgar.
    torno('junta', [(-4.0, R - 1.4), (-3.4, R - 0.45), (-2.0, R - 0.45), (-1.2, R - 1.3), (-0.2, R - 1.3),
                    (0.6, R - 0.45), (2.0, R - 0.45), (3.4, R * 0.35)], goma)
    for ay, az in ((R - 1.3, 0.8), (0.8, R - 1.3)):
        c.barrido('vastago', [(x, 0, 0, ay * 2, az * 2) for x in (-46.0, -30.0, -4.0)], plastico, n=8, exponente=6)
    torno('pulgar', [(-48.5, 8.2), (-48.0, 9.0), (-46.0, 9.0), (-45.5, 8.2)], plastico)
    # Aletas para los dedos.
    oreja = [(math.cos(a) * 1.0, math.sin(a)) for a in [2 * math.pi * i / 28 for i in range(28)]]
    for x0 in (ATRAS - 2.0,):
        anillo = lambda x, k: [Vector((x, 13.0 * k * u, 8.6 * k * v)) for u, v in oreja]
        c.loft('aletas', [anillo(x0, 0.94), anillo(x0 + 0.5, 1.0), anillo(x0 + 2.0, 1.0), anillo(x0 + 2.5, 0.94)],
               plastico)
    # Graduación, del lado de quien mira.
    for i in range(26):
        x = 26.0 - i * 2.0
        largo = 0.55 if i % 5 == 0 else 0.3
        arco('marca', x - 0.14, x + 0.14, math.radians(-86), math.radians(-86 + 62 * largo), R + 0.04, tinta, 6)
    arco('regla', -24.0, 26.0, math.radians(-86.6), math.radians(-85.4), R + 0.05, tinta, 1)
    # Cono de la aguja, aguja y bisel.
    torno('cono', [(FRENTE + 4.0, 4.0), (FRENTE + 9.0, 3.7), (FRENTE + 10.5, 2.3), (FRENTE + 16.0, 1.3)], cono)
    ra = 0.55
    aro = [2 * math.pi * i / 12 for i in range(12)]
    torno('aguja', [(FRENTE + 15.0, ra), (FRENTE + 44.0, ra)], acero, n=12)
    # Bisel en pico de flauta: un corte oblicuo, con la luz de la aguja a la vista.
    corte = lambda k, z: FRENTE + 44.0 + (ra - z) / (2 * ra) * k
    base = [Vector((FRENTE + 44.0, ra * math.cos(a), ra * math.sin(a))) for a in aro]
    boca = [Vector((corte(4.6, ra * math.sin(a)) + 0.05, ra * math.cos(a), ra * math.sin(a))) for a in aro]
    c.loft('bisel', [base, boca], acero)
    luz = [(corte(4.6, ra * 0.6 * math.sin(a)) + 0.09, ra * 0.6 * math.cos(a), ra * 0.6 * math.sin(a) + 0.02)
           for a in aro]
    c.poliedro('luz', luz, [list(range(12))], tinta)
    # Números de la graduación.
    for ml in range(1, 6):
        rotulo(str(ml), 26.0 - ml * 9.6, 2.6, tinta, R + 0.07, math.radians(-64))
    if etiqueta:
        papel = c.material('papel', (0.85, 0.86, 0.84), 0.75, metal=0.0)
        franja = c.material('franja', (0.55, 0.55, 0.57), 0.7, metal=0.0)
        arco('etiqueta', 6.0, 27.5, math.radians(-42), math.radians(70), R + 0.12, papel, 20)
        arco('franja', 6.0, 7.4, math.radians(-42), math.radians(70), R + 0.16, franja, 20)
        rotulo('ANESTÉSICO\nLOCAL', 17.4, 3.1, tinta, R + 0.22, math.radians(8))
    c.exportar('jeringa-etiquetada' if etiqueta else 'jeringa-sin-etiqueta', ruta)


main()
