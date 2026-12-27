"""Lápiz de electrobisturí: mango de plástico con los botones de corte (amarillo) y coagulación (azul),
electrodo de pala y su cable recogido.

... -- <salida.glb>
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import comun as c
from sutura import suave


def main():
    ruta = c.salida()
    c.limpiar()
    acero = c.acero()
    cuerpo = c.material('cuerpo', (0.72, 0.73, 0.70), 0.42, metal=0.0)
    gris = c.material('gris', (0.14, 0.16, 0.20), 0.45, metal=0.0)
    negro = c.material('negro', (0.015, 0.015, 0.018), 0.4, metal=0.0)
    amarillo = c.material('corte', (0.85, 0.55, 0.01), 0.35, metal=0.0)
    azul = c.material('coagulacion', (0.01, 0.12, 0.62), 0.35, metal=0.0)
    cable = c.material('cable', (0.20, 0.23, 0.27), 0.5, metal=0.0)

    def eje(nombre, tramo, mat, exponente=2.6, n=16):
        c.barrido(nombre, [(x, 0.0, 0.0, w, t) for x, w, t in tramo], mat, n=n, exponente=exponente)

    eje('mango', [(-62, 8.0, 8.0), (-55, 11.0, 10.0), (-20, 11.5, 10.5), (-5, 14.0, 11.5), (40, 13.5, 11.0),
                  (55, 9.5, 9.0)], cuerpo)
    eje('boquilla', [(54.5, 8.6, 8.2), (64, 6.0, 6.0), (68, 5.0, 5.0)], negro, exponente=2.0)
    eje('aislante', [(67.5, 2.8, 2.8), (73, 2.6, 2.6)], negro, exponente=2.0, n=10)
    eje('varilla', [(72.5, 1.8, 1.8), (80, 1.8, 1.8)], acero, exponente=2.0, n=10)
    eje('pala', [(79, 2.0, 1.2), (83, 3.4, 0.9), (94, 3.4, 0.8), (97, 2.0, 0.6)], acero, exponente=5.0, n=12)
    for x0, mat in ((14.0, amarillo), (-4.0, azul)):
        c.prisma('base', [(x0 - 1, -5.6), (x0 + 15, -5.6), (x0 + 15, 5.6), (x0 - 1, 5.6)], 4.6, 6.2, gris, bisel=0.6)
        c.prisma('boton', [(x0, -4.4), (x0 + 12, -4.4), (x0 + 14, 0.0), (x0 + 12, 4.4), (x0, 4.4)], 5.8, 8.8, mat,
                 bisel=1.1, segmentos=2)
    eje('refuerzo', [(-76, 4.6, 4.6), (-68, 6.0, 6.0), (-61, 8.6, 8.4)], gris, exponente=2.0)
    camino = [(-75, 0, 0), (-88, 3, -1.5), (-92, 18, -2.5), (-76, 30, -2.5), (-45, 30, -2.5), (-10, 24, -2.5),
              (12, 30, -2.5), (8, 40, -2.0), (-30, 42, -1.0), (-56, 40, -2.5)]
    c.barrido('cable', [(p.x, p.y, p.z, 3.8, 3.8) for p in suave(camino, 6)], cable, n=8, exponente=2.0)
    # El cable acaba en su clavija de tres patillas, la que va al generador.
    for nombre, tramo, mat in (('clavija_refuerzo', [(-55, 4.6), (-62, 7.0)], gris),
                               ('clavija', [(-61.5, 9.5), (-64, 11.0), (-78, 11.0), (-80, 9.5)], cuerpo)):
        c.barrido(nombre, [(x, 40.0, -2.0, d, d * 0.8) for x, d in tramo], mat, n=14, exponente=3.0)
    for dy in (-3.0, 0.0, 3.0):
        c.barrido('patilla', [(-79.5, 40.0 + dy, -2.0, 1.6, 1.6), (-87.0, 40.0 + dy, -2.0, 1.6, 1.6)], acero, n=8,
                  exponente=2.0)
    c.exportar('electrobisturi', ruta)


main()
