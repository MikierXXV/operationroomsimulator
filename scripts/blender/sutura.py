"""Sobres de sutura, con la aguja curva 3/8 y su hilo encima: nylon (azul), seda (negra) y Vicryl (violeta).

... -- <salida.glb> [seda|vicryl]
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy
from mathutils import Vector

import comun as c

W, H = 100.0, 62.0


def plano(nombre, x0, x1, y0, y1, z, mat):
    c.poliedro(nombre, [(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [(0, 1, 2, 3)], mat)


def rotulo(texto, x, y, z, tam, mat):
    curva = bpy.data.curves.new('texto', 'FONT')
    curva.font = bpy.data.fonts.load('C:/Windows/Fonts/arialbd.ttf')
    curva.body, curva.size, curva.resolution_u = texto, tam, 1
    curva.align_y = 'CENTER'
    tmp = bpy.data.objects.new('texto', curva)
    bpy.context.scene.collection.objects.link(tmp)
    malla = bpy.data.meshes.new_from_object(tmp.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(tmp)
    c.poliedro('rotulo', [(v.co.x + x, v.co.y + y, z) for v in malla.vertices],
               [list(p.vertices) for p in malla.polygons], mat)


def tubo(nombre, puntos, radio, mat, n=6):
    """Cordón de sección redonda por puntos 3D; `radio` puede ser una función de 0 a 1."""
    pts = [Vector(p) for p in puntos]
    secciones = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)]).normalized()
        lado = Vector((0, 0, 1)).cross(d).normalized()
        arriba = d.cross(lado)
        r = radio(i / (len(pts) - 1)) if callable(radio) else radio
        secciones.append([p + lado * (r * math.cos(2 * math.pi * k / n)) + arriba * (r * math.sin(2 * math.pi * k / n))
                          for k in range(n)])
    c.loft(nombre, secciones, mat, 60)


def suave(control, pasos=8):
    """Catmull-Rom por los puntos de control."""
    p = [control[0]] + control + [control[-1]]
    fuera = []
    for i in range(1, len(p) - 2):
        a, b, d, e = (Vector(q) for q in p[i - 1:i + 3])
        for k in range(pasos):
            t = k / pasos
            fuera.append(0.5 * ((2 * b) + (-a + d) * t + (2 * a - 5 * b + 4 * d - e) * t * t
                                + (-a + 3 * b - 3 * d + e) * t ** 3))
    return fuera + [Vector(control[-1])]


VARIANTES = {
    # nombre, color de la banda, color del hilo, texto grande, material, tipo, papel del sobre
    'nylon': ('sutura-monofilamento', (0.02, 0.09, 0.42), (0.01, 0.10, 0.60), 'NYLON', 'MONOFILAMENTO',
              'NO ABSORBIBLE · AZUL · 75 cm', (0.80, 0.81, 0.80)),
    'seda': ('sutura-seda', (0.012, 0.012, 0.015), (0.006, 0.006, 0.007), 'SEDA', 'SEDA TRENZADA',
             'NO ABSORBIBLE · NEGRA · 75 cm', (0.50, 0.68, 0.80)),
    'vicryl': ('sutura-vicryl', (0.20, 0.025, 0.36), (0.22, 0.02, 0.42), 'VICRYL', 'POLIGLACTINA 910',
               'ABSORBIBLE · VIOLETA · 70 cm', (0.80, 0.78, 0.82)),
}


def main():
    ruta = c.salida()
    nombre, banda, color_hilo, grande, sustancia, clase, papel_color = VARIANTES[
        next((v for v in ('seda', 'vicryl') if v in sys.argv), 'nylon')]
    c.limpiar()
    acero = c.acero()
    papel = c.material('papel', papel_color, 0.7, metal=0.0)
    blanco = c.material('blanco', (0.80, 0.81, 0.80), 0.7, metal=0.0)
    lamina = c.material('lamina', (0.55, 0.57, 0.60), 0.35, metal=0.6)
    azul = c.material('banda', banda, 0.45, metal=0.0)
    tinta = c.material('tinta', (0.02, 0.02, 0.025), 0.7, metal=0.0)
    carton = c.material('carton', (0.62, 0.55, 0.40), 0.85, metal=0.0)
    hilo = c.material('hilo', color_hilo, 0.3, metal=0.0)
    redondo = [(-W / 2, -H / 2 + 2), (-W / 2 + 2, -H / 2), (W / 2 - 2, -H / 2), (W / 2, -H / 2 + 2),
               (W / 2, H / 2 - 2), (W / 2 - 2, H / 2), (-W / 2 + 2, H / 2), (-W / 2, H / 2 - 2)]
    c.prisma('sobre', redondo, 0.0, 0.9, lamina, bisel=0.25, segmentos=1)
    plano('frente', -W / 2 + 5, W / 2 - 9, -H / 2 + 4, H / 2 - 4, 1.0, papel)
    # Sellado estriado de los bordes y la pestaña para abrir.
    for i in range(30):
        y = -H / 2 + 2 + i * (H - 4) / 29
        for x in (-W / 2 + 2.4, W / 2 - 4.4):
            plano('sellado', x - 1.6, x + 1.6, y - 0.35, y + 0.35, 0.96, papel)
    c.poliedro('muesca', [(W / 2 - 3, H / 2 - 9, 1.02), (W / 2, H / 2 - 12, 1.02), (W / 2, H / 2 - 6, 1.02)],
               [(0, 1, 2)], tinta)
    plano('banda', -W / 2 + 5, W / 2 - 9, H / 2 - 19, H / 2 - 4, 1.05, azul)
    rotulo('3-0', W / 2 - 30, H / 2 - 11.5, 1.12, 11.0, blanco)
    rotulo(grande, -W / 2 + 8, H / 2 - 11.5, 1.12, 11.0, blanco)
    x = -W / 2 + 8
    # Pocas líneas y grandes: es lo que se llega a leer en la mesa.
    rotulo(sustancia, x, 7.0, 1.08, 6.8, tinta)
    rotulo(clase, x, 0.2, 1.08, 4.2, tinta)
    rotulo('AGUJA 3/8 · 19 mm · CORTANTE', x, -5.4, 1.08, 4.2, tinta)
    rotulo('ESTÉRIL · ÓXIDO DE ETILENO', x, -21.0, 1.08, 2.8, tinta)
    rotulo('LOTE A0000', x, -24.6, 1.08, 2.8, tinta)
    rotulo('CAD 2030-01', x, -27.6, 1.08, 2.8, tinta)
    # El cartón portasuturas: recoge el hilo y sujeta la aguja, y sobre él se ve el acero.
    c.prisma('cartera', [(5.0, -27.0), (37.0, -27.0), (39.0, -25.0), (39.0, -10.0), (37.0, -8.0),
                         (5.0, -8.0), (3.0, -10.0), (3.0, -25.0)], 1.0, 0.7 if nombre == 'sutura-monofilamento' else 1.04, carton, bisel=0.2, segmentos=1)
    # Solapa de apertura en el extremo, con su pliegue.
    plano('solapa', -W / 2 - 4.5, -W / 2 + 0.2, -11.0, 11.0, 0.5, papel)
    plano('pliegue', -W / 2 - 0.3, -W / 2 + 0.3, -H / 2 + 2, H / 2 - 2, 1.04, lamina)
    # La aguja: tres octavos de círculo, de punta afilada, con el hilo embutido en la cola.
    cx, cy, r, z = 22.0, -30.0, 16.0, 2.9
    arco = [(cx + r * math.cos(math.radians(g)), cy + r * math.sin(math.radians(g)), z)
            for g in [25 + 135 * i / 24 for i in range(25)]]
    tubo('aguja', arco, lambda u: 0.95 * min(1.0, 0.08 + u * 3.5) if u < 0.5 else 0.95, acero, n=8)
    cola = arco[-1]
    # El hilo se enrolla dentro del cartón, sin pisar ningún rótulo.
    camino = [cola, (cola[0] - 1.5, cola[1] - 2.5, 2.4), (9, -24, 2.0), (20, -25.5, 1.9), (32, -24, 1.9),
              (36, -18, 1.9), (31, -12, 1.9), (18, -10.5, 2.0), (9, -12, 2.0), (6.5, -18, 2.0), (11, -23, 2.1)]
    tubo('hilo', suave(camino), 0.45, hilo, n=5)
    c.exportar(nombre, ruta)


if __name__ == "__main__":
    main()
