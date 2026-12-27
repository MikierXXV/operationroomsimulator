"""Pinza de Adson de 12 cm, con dientes 1x2 o sin dientes.

... -- <salida.glb> [sin-dientes]

Medidas y su origen: public/assets/instruments/README.md. Punta en x = +60, talón en x = -60.
Descansa sobre la cara ancha de una rama; la otra queda abierta por encima.
`s` es la distancia a la punta en mm.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy
from mathutils import Matrix, Vector

import comun as c

LARGO = 120.0
# Silueta vista de planta: punta, cuello fino, hombro, pala de agarre, cintura y talón.
ANCHO = [(0, 1.5), (0.6, 2.05), (2.2, 2.05), (5, 1.65), (10, 1.7), (16, 2.0), (19, 3.0), (21.5, 5.2), (23.5, 8.4), (25.5, 10.9),
         (28, 11.9), (36, 11.8), (48, 11.2), (58, 10.3), (68, 8.6), (73, 7.2), (78, 7.0), (88, 8.0),
         (100, 9.0), (110, 8.9), (115, 8.0), (118, 6.4), (120, 3.8)]
GRUESO = [(0, 0.9), (1.2, 1.25), (8, 1.2), (20, 1.1), (27, 1.45), (70, 1.45), (85, 1.1), (110, 1.2), (120, 1.2)]
# Hueco entre las dos ramas en reposo.
HUECO = [(0, 6.6), (8, 6.4), (20, 6.0), (30, 5.4), (50, 4.1), (70, 2.9), (90, 1.6), (108, 0.15), (120, 0.0)]
PASOS = [0, 0.6, 1.2, 2.2, 3.5, 5, 6, 10, 13, 16, 17.5, 19, 20.2, 21.5, 22.5, 23.5, 24.5, 25.5, 26.7, 28, 32, 36,
         42, 48, 53, 58, 63, 68, 73, 78, 83, 88, 94, 100, 106, 110, 113, 115, 117, 118.5, 120]


def x_de(s):
    return LARGO / 2 - s


def z_centro(lado, s):
    return lado * (c.interpolar(HUECO, s) / 2 + c.interpolar(GRUESO, s) / 2 - 0.02)


def ancho_suave(s):
    """La silueta, redondeando los quiebros de la tabla (salvo en la punta y el talón)."""
    r = min(1.8, max(0.0, s - 2), max(0.0, 119 - s))
    return sum(c.interpolar(ANCHO, s + r * k / 3) for k in range(-3, 4)) / 7


def rama(lado, acero, dentada):
    # Cerca de la punta la sección es casi ovalada; en el agarre, plana.
    pasos = sorted(set(PASOS + [14.5, 17, 18, 19.5, 20.8, 22, 23, 25, 27, 30, 119.3]))
    if dentada:   # la punta no se acaba en la rama: la siguen los dientes
        pasos = [1.4] + [s for s in pasos if s > 1.4]
    puntos = [(x_de(s), 0.0, z_centro(lado, s), ancho_suave(s), c.interpolar(GRUESO, s),
               c.interpolar([(0, 2.4), (14, 2.8), (26, 6.0)], s)) for s in reversed(pasos)]
    c.barrido('rama', puntos, acero, n=16, exponente=6)


def cresta(lado, s, semi, medio, alto, mat, desde=None):
    """Lomo redondeado a través de la pala, que se apaga en los extremos."""
    cara = z_centro(lado, s) + lado * (c.interpolar(GRUESO, s) / 2 - 0.05)
    x = x_de(s)
    ys = [-semi, -semi * 0.82, semi * 0.82, semi] if desde is None else [desde, desde + 0.5, semi - 0.5, semi]
    alturas = [0.0, 1.0, 1.0, 0.0]
    v = []
    for y, k in zip(ys, alturas):
        h = max(alto * k, 0.06)
        v += [(x - medio, y, cara), (x - medio * 0.35, y, cara + lado * h), (x + medio * 0.35, y, cara + lado * h),
              (x + medio, y, cara)]
    caras = [(i * 4 + j, i * 4 + j + 1, i * 4 + j + 5, i * 4 + j + 4) for i in range(3) for j in range(3)]
    caras += [(0, 3, 2, 1), (12, 13, 14, 15)]
    c.poliedro('estria', v, caras, mat)


def agarre(lado, acero):
    """El estriado de la pala: un primer grupo ancho, un respiro liso y un segundo grupo más fino."""
    for i in range(14):
        s = 28.5 + i * 1.75 + 0.012 * i * i
        ancho = c.interpolar(ANCHO, s)
        cresta(lado, s, ancho * (0.40 if i in (0, 13) else 0.43), 0.66, 0.5, acero)
    for i in range(9):
        s = 60.0 + i * 1.3
        cresta(lado, s, c.interpolar(ANCHO, s) * (0.40 - 0.012 * i), 0.46, 0.34, acero)


def dientes(acero):
    """Uno arriba y dos abajo; al cerrar, el de arriba entra entre los dos.

    Son la propia punta que se dobla hacia dentro y se afila: nacen de la rama sin escalón. Abajo la
    punta se abre en dos, y por esa horquilla se cuenta el 1x2 mirando desde encima.
    """
    for lado, ys, base, ancho in ((1, [0.0], 1.95, 0.8), (-1, [-0.66, 0.66], 0.72, 0.55)):
        zc = z_centro(lado, 1.4)
        grueso = c.interpolar(GRUESO, 1.4)
        for y in ys:
            c.barrido('diente', [(x_de(2.1), y * 0.85, z_centro(lado, 2.1), base, grueso * 0.96),
                                 (x_de(1.0), y, zc, base * 0.92, grueso * 0.9),
                                 (x_de(0.3), y, zc - lado * 0.3, ancho, 0.8),
                                 (x_de(0.0), y, zc - lado * 0.85, ancho * 0.62, 0.52),
                                 (x_de(0.0), y, zc - lado * 1.4, ancho * 0.22, 0.16)], acero, n=10, exponente=3)


def puntas_lisas(acero, sombra):
    """Sin dientes: boca algo más ancha y roma, con estrías finas por dentro que asoman al canto."""
    for lado in (1, -1):
        cara = z_centro(lado, 2.0) - lado * c.interpolar(GRUESO, 2.0) / 2
        for i in range(8):
            s = 1.2 + i * 0.85
            z = z_centro(lado, s) - lado * (c.interpolar(GRUESO, s) / 2 - 0.05)
            w = c.interpolar(ANCHO, s) / 2 - 0.12
            c.cuna('estria', x_de(s) - 0.25, x_de(s) + 0.25, -w, w, z, -lado * 0.24, sombra, mengua=0.25)


def talon(acero, sombra):
    """El bloque donde se sueldan las dos ramas."""
    # Más fino que las dos ramas juntas: si sus caras coinciden, parpadean y parece un hoyuelo.
    puntos = [(x_de(s), 0.0, 0.0, c.interpolar(ANCHO, s) - 0.5, 1.9) for s in (118, 116, 112, 108, 104)]
    c.barrido('talon', puntos, acero, n=14, exponente=6)
    s = 108.0
    cara = z_centro(1, s) + c.interpolar(GRUESO, s) / 2 + 0.03
    medio = c.interpolar(ANCHO, s) / 2 * 0.9
    c.poliedro('junta', [(x_de(s) - 0.09, -medio, cara), (x_de(s) + 0.09, -medio, cara),
                         (x_de(s) + 0.09, medio, cara), (x_de(s) - 0.09, medio, cara)], [(0, 1, 2, 3)], sombra)


def main():
    ruta = c.salida()
    lisa = 'sin-dientes' in sys.argv
    c.limpiar()
    acero = c.acero()
    sombra = c.material('soldadura', (0.09, 0.09, 0.1), 0.55)
    for lado in (1, -1):
        rama(lado, acero, not lisa)
        agarre(lado, acero)
    if lisa:
        puntas_lisas(acero, sombra)
    else:
        dientes(acero)
    talon(acero, sombra)
    if lisa:
        # Sin dientes no hay punta que la delate: girada sobre su eje enseña las dos ramas abiertas y no
        # parece un mango de bisturí. Horneado en la malla, para que la caja del juego no salga inflada.
        for ob in bpy.context.scene.collection.objects:
            if ob.type == 'MESH':
                ob.data.transform(Matrix.Rotation(math.radians(44), 4, 'X'))
    c.exportar('adson-sin-dientes' if lisa else 'adson-con-dientes', ruta)


main()
