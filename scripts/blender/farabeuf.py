"""Separador de Farabeuf de 15 cm: una pletina plana de acero con los dos extremos doblados en L.

... -- <salida.glb>

Las dos palas doblan hacia el mismo lado y son de distinto ancho y fondo. Descansa inclinado, para que
desde arriba se vean a la vez la cara de la pletina y los dos dobleces.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy
from mathutils import Matrix, Vector

import comun as c

LARGO, GRUESO, RADIO = 150.0, 2.2, 5.5
INCLINA = math.radians(55)   # la cara de la pletina respecto a la mesa


def recorrido():
    """(x, doblez, ancho): pala corta, curva, mango con cintura, curva, pala honda. Con labio en las puntas."""
    pts = []

    def extremo(signo, fondo, ancho):
        x = signo * (LARGO / 2 - GRUESO / 2)
        tramo = [(x + signo * 1.6, fondo + 1.2, ancho * 0.86), (x + signo * 0.4, fondo, ancho * 0.97),
                 (x, fondo - 3.0, ancho), (x, (fondo + RADIO) / 2, ancho)]
        for i in range(11):
            g = math.radians(9 * i)
            tramo.append((x - signo * RADIO * (1 - math.cos(g)), RADIO * (1 - math.sin(g)), ancho))
        return tramo

    pts += extremo(-1, 21.0, 10.5)
    # Mango de ancho suave: cada pala con el suyo y una cintura para los dedos.
    mango = [(-66, 10.5), (-48, 12.0), (-30, 11.0), (0, 9.6), (30, 12.6), (48, 15.6), (66, 16.0)]
    for i in range(23):
        x = -60.0 + i * 120.0 / 22
        pts.append((x, 0.0, sum(c.interpolar(mango, x + k * 3.0) for k in range(-3, 4)) / 7))
    pts += list(reversed(extremo(1, 34.0, 16.0)))
    return pts


def main():
    ruta = c.salida()
    c.limpiar()
    # Más mate que el resto: una cara plana tan grande se quemaba con el brillo de los demás.
    # Sin la textura de cepillado: sobre una cara tan ancha las vetas parecían un fallo.
    acero = c.material('acero_mate', (0.25, 0.26, 0.28), 0.22)
    pts = recorrido()
    # La cara ancha mira a quien juega y las palas se van hacia atrás, apoyadas en la mesa.
    ancho_eje = Vector((0, math.cos(INCLINA), math.sin(INCLINA)))
    fondo_eje = Vector((0, math.sin(INCLINA), -math.cos(INCLINA)))
    secciones = []
    for i, (x, b, w) in enumerate(pts):
        ant, sig = pts[max(i - 1, 0)], pts[min(i + 1, len(pts) - 1)]
        dx, db = sig[0] - ant[0], sig[1] - ant[1]
        n = math.hypot(dx, db)
        nx, nb = -db / n, dx / n    # normal de la pletina dentro del plano del perfil
        r, t = 0.7, GRUESO / 2
        perfil = [(-w / 2 + r, -t), (w / 2 - r, -t), (w / 2, -t + r), (w / 2, t - r), (w / 2 - r, t),
                  (-w / 2 + r, t), (-w / 2, t - r), (-w / 2, -t + r)]
        secciones.append([Vector((x + nx * v, 0, 0)) + fondo_eje * (b + nb * v) + ancho_eje * u for u, v in perfil])
    c.loft('pletina', secciones, acero, 50)
    # Acanaladura del mango, a lo largo, donde apoyan los dedos.
    for u in (-2.0, 2.0):
        for x0 in (-26.0,):
            base = fondo_eje * (-GRUESO / 2 - 0.02)
            v = [Vector((x, 0, 0)) + base + ancho_eje * (u + d) for x in (x0, x0 + 52.0) for d in (-0.45, 0.45)]
            c.poliedro('canal', v, [(0, 1, 3, 2)], c.material('canal', (0.10, 0.11, 0.12), 0.3))
    # Apoyado de costado, para que desde arriba se lea la C. Va horneado en la malla: con
    # `glbRotation` en la ficha la caja del juego sale inflada y la pieza flota.
    for ob in bpy.context.scene.collection.objects:
        if ob.type == 'MESH':
            ob.data.transform(Matrix.Rotation(math.radians(35), 4, 'X'))
    c.exportar('separador-farabeuf', ruta)


main()
