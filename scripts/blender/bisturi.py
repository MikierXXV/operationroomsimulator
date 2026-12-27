"""Mango de bisturí nº 3 (125 mm) y hoja nº 10 sobre su envoltorio de aluminio abierto.

... -- <salida.glb> mango|hoja

La hoja suelta mide 40 mm y el juego no pinta nada por debajo de 100: por eso va sobre el sobre abierto
(100 mm), que además es como llega a la mesa y lleva el número.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import comun as c
from sutura import plano, rotulo

# Medio ancho del mango según x: cola redondeada, mango plano, cintura y cuello con el asiento de la hoja.
PERFIL = [(-62.5, 2.6), (-61.0, 4.4), (-57.0, 5.0), (-10.0, 5.0), (18.0, 4.8), (27.0, 3.3), (38.0, 3.0), (41.0, 3.1)]


def contorno(tabla):
    return [(x, y) for x, y in tabla] + [(x, -y) for x, y in reversed(tabla)]


def mango(acero, sombra):
    c.prisma('mango', contorno(PERFIL), -1.6, 1.6, acero, bisel=0.9, segmentos=2)
    # Asiento de la hoja: lengüeta estrecha con sus dos ranuras y la punta cortada en bisel.
    c.prisma('asiento', [(40.0, -3.0), (62.5, -1.2), (62.5, 0.6), (58.0, 2.1), (40.0, 2.1)], -0.8, 0.8, acero, bisel=0.3)
    for y in (-2.0, 1.5):
        plano('ranura', 42.0, 57.0, y - 0.4, y + 0.4, 0.83, sombra)
    # Estriado de agarre: dos campos de resaltes transversales.
    for x0, n in ((-55.0, 14), (-8.0, 11)):
        for i in range(n):
            x = x0 + i * 2.1
            c.cuna('estria', x, x + 1.3, -4.3, 4.3, 1.55, 0.55, acero, mengua=0.22)
    rotulo('3', -24.0, 0.0, 1.66, 7.5, sombra)
    # Marcas de regla en el cuello.
    for i in range(9):
        x = 20.0 + i * 2.0
        plano('regla', x, x + 0.4, -(2.4 if i % 5 == 0 else 1.4), 0.4, 1.66, sombra)


def hoja(acero, sombra):
    aluminio = c.material('aluminio', (0.62, 0.64, 0.66), 0.5, metal=0.7)
    papel = c.material('papel', (0.80, 0.81, 0.80), 0.7, metal=0.0)
    verde = c.material('verde', (0.01, 0.20, 0.14), 0.6, metal=0.0)
    tinta = c.material('tinta', (0.02, 0.02, 0.025), 0.7, metal=0.0)
    c.prisma('sobre', [(-50, -13), (-48, -15), (48, -15), (50, -13), (50, 13), (48, 15), (-48, 15), (-50, 13)],
             0.0, 0.5, aluminio, bisel=0.2, segmentos=1)
    plano('etiqueta', -46.0, -14.0, -12.5, 12.5, 0.56, papel)
    plano('banda', -46.0, -14.0, 3.0, 12.5, 0.6, verde)
    rotulo('10', -38.0, -4.0, 0.64, 12.0, tinta)
    rotulo('ESTÉRIL', -41.0, 7.8, 0.66, 5.0, papel)
    # La hoja: lomo casi recto, panza muy curva hacia la punta y la ranura para montarla en el mango.
    silueta = [(-6.0, -1.6), (-2.0, -3.2), (14.0, -3.6), (20.0, -4.9), (27.0, -5.8), (33.0, -5.3), (37.5, -3.4),
               (40.0, -0.6), (41.0, 2.6), (32.0, 3.2), (14.0, 3.0), (-4.0, 2.6), (-6.0, 1.6)]
    c.prisma('hoja', silueta, 1.0, 1.8, acero, bisel=0.3, segmentos=1)
    brillo = c.material('canto', (0.70, 0.72, 0.76), 0.18)
    filo = [(14.0, -3.6), (20.0, -4.9), (27.0, -5.8), (33.0, -5.3), (37.5, -3.4), (40.0, -0.6), (41.0, 2.6)]
    dentro = [(14.0, -2.6), (20.0, -3.2), (26.0, -3.5), (31.0, -3.0), (35.0, -1.6), (37.5, 0.4), (41.0, 2.6)]
    for i in range(len(filo) - 1):
        c.poliedro('filo', [(*filo[i], 1.84), (*filo[i + 1], 1.84), (*dentro[i + 1], 1.84), (*dentro[i], 1.84)],
                   [(0, 1, 2, 3)], brillo)
    c.prisma('ranura', [(-1.0, -0.7), (16.0, -0.7), (17.0, 0.0), (16.0, 0.7), (7.0, 0.7), (6.0, 1.5), (-1.0, 1.5),
                        (-2.0, 0.4)], 1.5, 1.86, sombra, bisel=0)


def main():
    ruta = c.salida()
    tipo = 'hoja' if 'hoja' in sys.argv else 'mango'
    c.limpiar()
    # El mango, plano y ancho, se veía apagado: un punto más claro.
    acero = c.metal('acero_satinado', (0.36, 0.37, 0.40)) if 'mango' in sys.argv else c.acero()
    sombra = c.material('grabado', (0.05, 0.05, 0.06), 0.55)
    (hoja if tipo == 'hoja' else mango)(acero, sombra)
    c.exportar('bisturi-mango-3' if tipo == 'mango' else 'hoja-10', ruta)


main()
