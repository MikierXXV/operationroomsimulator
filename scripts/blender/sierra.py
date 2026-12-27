"""Sierra de amputación de Satterlee, unos 33 cm: hoja ancha dentada con lomo de refuerzo y mango calado.

... -- <salida.glb>
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy
from mathutils import Matrix

import comun as c
from sutura import suave


def main():
    ruta = c.salida()
    c.limpiar()
    acero = c.acero()
    # La hoja, algo más mate: una cara tan grande se quema.
    lamina = c.material('hoja_sierra', (0.27, 0.28, 0.30), 0.34)
    sombra = c.material('junta', (0.07, 0.07, 0.08), 0.55)
    # Hoja con la panza dentada en -Y: dientes inclinados hacia el mango.
    x0, x1, paso = -52.0, 160.0, 4.2
    borde = lambda x: -24.0 + 7.0 * max(0.0, (x - x0) / (x1 - x0))
    dientes = []
    x = x0 + 8
    while x < x1 - 12:
        dientes += [(x, borde(x)), (x + 0.9, borde(x) - 3.2), (x + paso, borde(x + paso))]
        x += paso
    hoja = [(x0, -20.0)] + dientes + [(x1 - 5, borde(x1) + 1), (x1, borde(x1) + 9), (x1 - 3, 17.0), (x1 - 14, 22.0),
                                      (x0, 24.0)]
    c.prisma('hoja', hoja, -0.8, 0.8, lamina, bisel=0.25, segmentos=1)
    c.prisma('lomo', [(x0 - 2, 17.0), (x1 - 34, 17.0), (x1 - 28, 20.0), (x1 - 34, 24.6), (x0 - 2, 25.4)], -2.6, 2.6,
             acero, bisel=1.0)
    c.prisma('talon', [(x0 - 14, -13.0), (x0 + 6, -21.0), (x0 + 6, 25.0), (x0 - 14, 19.0)], -2.4, 2.4, acero,
             bisel=1.0)
    # Canto afilado y brillante junto a los dientes, y el nervio del lomo.
    brillo = c.material('canto', (0.66, 0.68, 0.72), 0.18)
    for z in (0.84, -0.84):
        c.poliedro('filo', [(x0 + 6, borde(x0) + 0.3, z), (x1 - 12, borde(x1 - 12) + 0.3, z),
                            (x1 - 12, borde(x1 - 12) + 3.4, z), (x0 + 6, borde(x0) + 3.4, z)], [(0, 1, 2, 3)], brillo)
    c.barrido('nervio', [(x0, 21.2, 2.7, 2.0, 1.4), (x1 - 34, 21.2, 2.7, 2.0, 1.4)], brillo, n=8)
    for y in (-8.0, 12.0):
        for z0, z1 in ((2.2, 3.1), (-3.1, -2.2)):
            c.disco('remache', x0 - 3.0, y, z0, z1, 3.0, acero)
    # Mango: un lazo grueso de empuñadura de pistola, con el hueco para los dedos.
    camino = [(-64, 14), (-85, 20), (-112, 23), (-138, 22), (-158, 12), (-166, -6), (-162, -26), (-150, -36),
              (-138, -30), (-132, -18), (-118, -11), (-92, -11), (-70, -9), (-62, -2)]
    gordo = [13, 12, 11.5, 13, 16, 17, 16, 12, 11, 11, 12, 12, 13, 13]
    liso = suave([(x, y, d) for (x, y), d in zip(camino, gordo)], 5)   # la z de cada punto lleva el grueso
    c.barrido('mango', [(p.x, p.y, 0.0, p.z, p.z * 0.9) for p in liso], acero, n=14, exponente=2.3)
    c.barrido('puente', [(-66, -6, 0, 12, 9), (-65, 14, 0, 12, 9)], acero, n=12, exponente=3.0)
    for i in range(5):
        x = -124.0 + i * 8.0
        c.barrido('agarre', [(x, -15.0, 0, 3.2, 8.5), (x + 0.2, -8.0, 0, 3.2, 10.0)], sombra, n=8)
    # 29 cm de largo total (catálogo de MSF, Satterlee 77-04-29).
    for ob in bpy.context.scene.collection.objects:
        if ob.type == 'MESH':
            ob.data.transform(Matrix.Scale(290.0 / 334.4, 4))
    c.exportar('sierra-osea', ruta)


main()
