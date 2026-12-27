"""Separador de Deaver (25 mm de ancho) y cánula de Yankauer (27 cm).

... -- <salida.glb> deaver|yankauer

Lo que los distingue: el Deaver es una cinta ancha con una gran curva en interrogación (el Farabeuf
es corto y en ángulo recto). El Yankauer es un tubo fino acodado, con oliva perforada en la punta y
boquilla escalonada para la goma.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
from mathutils import Vector

import comun as c

INCLINA = math.radians(38)   # la cara de la cinta respecto a la mesa: se ve la cara y la curva


def deaver():
    # Más mate que el resto, como el Farabeuf: una cara ancha y plana se quema.
    acero = c.material('acero_mate', (0.25, 0.26, 0.28), 0.24)
    pts = []   # (x, fondo de la curva, ancho)
    r0 = 9.0   # gancho corto del extremo del mango
    for i in range(9):
        g = math.radians(160 - 20 * i)
        pts.append((-140.0 + r0 * math.sin(-g), r0 * (1 - math.cos(g)), 17.0))
    pts += [(x, 0.0, w) for x, w in ((-125, 18.5), (-100, 20.0), (-70, 19.0), (-40, 18.0), (-10, 19.5), (20, 22.0))]
    radio = 38.0
    for i in range(1, 25):
        g = math.radians(-90 + 215 * i / 24)
        ancho = c.interpolar([(0, 23.0), (8, 25.5), (19, 27.0), (22, 25.0), (23, 22.0), (24, 14.0)], i)
        pts.append((48.0 + radio * math.cos(g), radio + radio * math.sin(g), ancho))
    # La curva va tumbada en la mesa y la cinta, girada sobre su propio recorrido, enseña la cara.
    secciones = []
    for i, (x, b, w) in enumerate(pts):
        ant, sig = pts[max(i - 1, 0)], pts[min(i + 1, len(pts) - 1)]
        normal = Vector((-(sig[1] - ant[1]), sig[0] - ant[0], 0)).normalized()
        ancho_eje = normal * math.cos(INCLINA) + Vector((0, 0, math.sin(INCLINA)))
        grueso_eje = normal * -math.sin(INCLINA) + Vector((0, 0, math.cos(INCLINA)))
        r, t = 0.7, 1.1
        perfil = [(-w / 2 + r, -t), (w / 2 - r, -t), (w / 2, -t + r), (w / 2, t - r), (w / 2 - r, t),
                  (-w / 2 + r, t), (-w / 2, t - r), (-w / 2, -t + r)]
        secciones.append([Vector((x, b, 0)) + ancho_eje * u + grueso_eje * v for u, v in perfil])
    c.loft('cinta', secciones, acero, 50)


def yankauer():
    acero = c.acero()
    sombra = c.material('junta', (0.04, 0.04, 0.05), 0.55)

    def tubo(nombre, tramo, mat, n=16):
        c.barrido(nombre, [(x, y, 0.0, d, d) for x, y, d in tramo], mat, n=n, exponente=2.0)

    # Boquilla escalonada para la goma.
    x = -135.0
    for d in (8.0, 9.0, 10.0, 11.0):
        tubo('boquilla', [(x, 0, d - 1.6), (x + 6.6, 0, d)], acero)
        x += 6.8
    tubo('cuello', [(-109, 0, 8.5), (-100, 0, 8.5)], acero)
    # Empuñadura con sus anillos.
    tubo('mango', [(-100, 0, 11.0), (-94, 0, 14.0), (-30, 0, 14.0), (-18, 0, 9.5)], acero)
    for i in range(9):
        a = -90.0 + i * 7.0
        tubo('anillo', [(a, 0, 14.8), (a + 1.2, 0, 16.0), (a + 2.8, 0, 16.0), (a + 4.0, 0, 14.8)], acero)
    # Caña con el codo suave, hacia un lado de la mesa.
    cana = [(-20.0, 0.0, 9.0), (10.0, 0.0, 7.2), (45.0, 0.0, 6.6), (62.0, 1.0, 6.4)]
    for i in range(1, 9):
        u = i / 8
        cana.append((62.0 + 66.0 * u, 1.0 + 34.0 * u ** 1.7, 6.4 - 0.8 * u))
    tubo('cana', cana, acero)
    fin = Vector((cana[-1][0], cana[-1][1], 0))
    d = (fin - Vector((cana[-2][0], cana[-2][1], 0))).normalized()
    oliva = [(-0.5, 5.6), (2.0, 7.0), (5.0, 11.0), (9.0, 12.0), (13.0, 10.5), (15.0, 7.0)]
    tubo('oliva', [(fin.x + d.x * s, fin.y + d.y * s, w) for s, w in oliva], acero, n=20)
    # Los agujeros: uno en la punta y cuatro alrededor.
    lado = Vector((-d.y, d.x, 0))
    for s, t, r in ((8.0, -3.1, 1.5), (8.0, 3.1, 1.5), (12.0, 0.0, 1.6), (4.6, 0.0, 1.2)):
        p = fin + d * s + lado * t
        c.disco('agujero', p.x, p.y, 4.6, 6.0 if s < 6 else 6.15, r, sombra, n=14, bisel=0)
    p = fin + d * 15.2
    c.disco('boca', p.x, p.y, -0.5, 2.6, 2.4, sombra, n=14, bisel=0)


def main():
    ruta = c.salida()
    tipo = 'yankauer' if 'yankauer' in sys.argv else 'deaver'
    c.limpiar()
    {'deaver': deaver, 'yankauer': yankauer}[tipo]()
    c.exportar('separador-deaver' if tipo == 'deaver' else 'aspirador-yankauer', ruta)


main()
