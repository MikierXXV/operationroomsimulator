"""Sierra de amputación de Satterlee, 29 cm: hoja ancha dentada con lomo de refuerzo y mango calado.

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
    # La hoja, algo más mate: una cara tan grande se quema.
    lamina = c.material('hoja_sierra', (0.27, 0.28, 0.30), 0.34)
    sombra = c.material('junta', (0.07, 0.07, 0.08), 0.55)
    # Hoja con la panza dentada en -Y: dientes inclinados hacia el mango.
    # 29 cm de largo total con hoja de 21 (catálogo de MSF, Satterlee 77-04-29): medidas finales.
    x0, x1, paso = -65.0, 145.0, 3.6
    borde = lambda x: -19.0 + 5.0 * max(0.0, (x - x0) / (x1 - x0))
    dientes = []
    x = x0 + 8
    while x < x1 - 12:
        dientes += [(x, borde(x)), (x + 0.9, borde(x) - 3.2), (x + paso, borde(x + paso))]
        x += paso
    hoja = [(x0, -16.0)] + dientes + [(x1 - 5, borde(x1) + 1), (x1, borde(x1) + 8), (x1 - 3, 13.0), (x1 - 14, 17.0),
                                      (x0, 19.0)]
    c.prisma('hoja', hoja, -0.8, 0.8, lamina, bisel=0.25, segmentos=1)
    c.prisma('lomo', [(x0 - 2, 13.0), (x1 - 34, 13.0), (x1 - 28, 16.0), (x1 - 34, 19.8), (x0 - 2, 20.4)], -2.4, 2.4,
             acero, bisel=0.9)
    c.prisma('talon', [(x0 - 11, -11.0), (x0 + 6, -16.0), (x0 + 6, 20.0), (x0 - 11, 16.0)], -2.4, 2.4, acero,
             bisel=0.9)
    # Canto afilado y brillante junto a los dientes, y el nervio del lomo.
    brillo = c.material('canto', (0.66, 0.68, 0.72), 0.18)
    for z in (0.84, -0.84):
        c.poliedro('filo', [(x0 + 6, borde(x0) + 0.3, z), (x1 - 12, borde(x1 - 12) + 0.3, z),
                            (x1 - 12, borde(x1 - 12) + 3.0, z), (x0 + 6, borde(x0) + 3.0, z)], [(0, 1, 2, 3)], brillo)
    c.barrido('nervio', [(x0, 17.0, 2.5, 1.8, 1.3), (x1 - 34, 17.0, 2.5, 1.8, 1.3)], brillo, n=8)
    for y in (-6.0, 10.0):
        for z0, z1 in ((2.2, 3.1), (-3.1, -2.2)):
            c.disco('remache', x0 - 2.5, y, z0, z1, 2.6, acero)
    # Mango de lazo, rígido: una barra forjada de sección casi constante, con su gavilán para el dedo.
    camino = [(-72, 11), (-96, 15), (-122, 18), (-138, 15), (-143, 2), (-141, -14), (-134, -25), (-125, -25),
              (-119, -15), (-108, -10), (-90, -9), (-72, -9)]
    liso = suave([(x, y, 0.0) for x, y in camino], 6)
    c.barrido('mango', [(p.x, p.y, 0.0, 7.5, 9.0) for p in liso], acero, n=14, exponente=4.0)
    c.barrido('puente', [(-73, -12, 0, 8, 7), (-73, 15, 0, 8, 7)], acero, n=12, exponente=4.0)
    c.exportar('sierra-osea', ruta)


main()
