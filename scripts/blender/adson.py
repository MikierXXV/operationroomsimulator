"""Pinza de Adson con dientes 1x2, de 12 cm.

Medidas y su origen: public/assets/instruments/README.md. Punta en x = +60, talón en x = -60.
Descansa sobre la cara ancha de una rama; la otra queda abierta por encima.
`s` es la distancia a la punta en mm.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import comun as c

LARGO = 120.0
# Silueta vista de planta: punta, cuello fino, hombro brusco, pala estriada, cintura y talón.
ANCHO = [(0, 1.5), (0.6, 2.05), (2.2, 2.05), (5, 1.65), (10, 1.7), (16, 2.0), (19, 3.0), (21.5, 5.2), (23.5, 8.4), (25.5, 10.9),
         (28, 11.9), (36, 11.8), (48, 11.2), (58, 10.3), (68, 8.6), (73, 7.2), (78, 7.0), (88, 8.0),
         (100, 9.0), (110, 8.9), (115, 8.0), (118, 6.4), (120, 3.8)]
GRUESO = [(0, 0.9), (1.2, 1.25), (8, 1.2), (20, 1.1), (27, 1.45), (70, 1.45), (85, 1.1), (110, 1.2), (120, 1.2)]
# Hueco entre las dos ramas en reposo.
HUECO = [(0, 6.6), (8, 6.4), (20, 6.0), (30, 5.4), (50, 4.1), (70, 2.9), (90, 1.6), (108, 0.15), (120, 0.0)]
ESTRIAS = (27.0, 70.0, 1.45)
PASOS = [0, 0.6, 1.2, 2.2, 3.5, 5, 6, 10, 13, 16, 17.5, 19, 20.2, 21.5, 22.5, 23.5, 24.5, 25.5, 26.7, 28, 32, 36,
         42, 48, 53, 58, 63, 68, 73, 78, 83, 88, 94, 100, 106, 110, 113, 115, 117, 118.5, 120]


def x_de(s):
    return LARGO / 2 - s


def z_centro(lado, s):
    return lado * (c.interpolar(HUECO, s) / 2 + c.interpolar(GRUESO, s) / 2 - 0.02)


def rama(lado, acero):
    # Cerca de la punta la sección es casi ovalada; en el agarre, plana.
    puntos = [(x_de(s), 0.0, z_centro(lado, s), c.interpolar(ANCHO, s), c.interpolar(GRUESO, s),
               c.interpolar([(0, 2.4), (14, 2.8), (26, 6.0)], s)) for s in reversed(PASOS)]
    c.barrido('rama', puntos, acero, n=14, exponente=6)
    s0, s1, paso = ESTRIAS
    s = s0
    while s <= s1:
        ancho = c.interpolar(ANCHO, s) * 0.82   # deja un margen liso en el canto
        cara = z_centro(lado, s) + lado * (c.interpolar(GRUESO, s) / 2 - 0.08)
        c.cuna('estria', x_de(s) - 0.45, x_de(s) + 0.45, -ancho / 2, ancho / 2, cara, lado * 0.42, acero,
               mengua=0.28)
        s += paso


def dientes(acero):
    """Uno arriba y dos abajo, separados por un hueco en el que entra el de arriba al cerrar.

    Cada diente es una pirámide afilada, inclinada hacia atrás.
    """
    for lado, ys, ancho in ((1, [0.0], 0.62), (-1, [-0.75, 0.75], 0.5)):
        cara = z_centro(lado, 1.0) - lado * c.interpolar(GRUESO, 1.0) / 2
        base = cara + lado * 0.15
        punta = cara - lado * 2.0
        for y in ys:
            x0, x1 = x_de(1.8), x_de(0.55)
            v = [(x0, y - ancho / 2, base), (x1, y - ancho / 2, base), (x1, y + ancho / 2, base),
                 (x0, y + ancho / 2, base), (x1 - 0.95, y, punta)]
            c.poliedro('diente', v, [(0, 3, 2, 1), (0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], acero)


def talon(acero):
    """El bloque donde se sueldan las dos ramas."""
    puntos = [(x_de(s), 0.0, 0.0, c.interpolar(ANCHO, s) - 0.15, 2.5) for s in (118.6, 116, 112, 108, 104)]
    c.barrido('talon', puntos, acero, n=14, exponente=6)
    # La línea de la soldadura, a la vista por la cara de arriba.
    sombra = c.material('soldadura', (0.09, 0.09, 0.1), 0.5)
    s = 108.0
    cara = z_centro(1, s) + c.interpolar(GRUESO, s) / 2 + 0.03
    medio = c.interpolar(ANCHO, s) / 2 * 0.9
    c.poliedro('junta', [(x_de(s) - 0.2, -medio, cara), (x_de(s) + 0.2, -medio, cara),
                         (x_de(s) + 0.2, medio, cara), (x_de(s) - 0.2, medio, cara)], [(0, 1, 2, 3)], sombra)


def main():
    ruta = c.salida()
    c.limpiar()
    acero = c.acero()
    for lado in (1, -1):
        rama(lado, acero)
    dientes(acero)
    talon(acero)
    c.exportar('adson-con-dientes', ruta)


main()
