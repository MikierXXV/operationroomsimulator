"""Portaagujas de Mayo-Hegar de 16 cm con insertos de carburo (anillas doradas).

Medidas y su origen: public/assets/instruments/README.md. Punta en x = +80, anillas en x = -80.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy
from mathutils import Matrix
import math

import anillado as a
import comun as c

PUNTA = 80.0
CAJA = (39.0, 60.5)          # la articulación queda a 30 mm de la punta
EJE = 50.0
GRUESO = 5.0                 # de la caja; vástago y mandíbula de la rama hembra llegan a ras
ANILLA_X, ANILLA_Y = -65.0, 18.0
SEMI_X, SEMI_Y = 14.4, 10.8  # anilla exterior 32 x 25 mm, ovalada


def mandibula(lado, acero, sombra, carburo):
    """Una mandíbula: 20 mm, roma, con los 14 mm de presa estriados."""
    x0 = CAJA[1] - 4.0   # arranca dentro de la caja: sin escalón en la unión
    hueco = lambda x: 0.07 + 0.5 * (x - x0) / (PUNTA - x0)   # la boca deja ver el estriado
    # Mayo-Hegar: mandíbula más maciza que la de un Crile-Wood.
    fuera = lambda x: c.interpolar([(x0, 3.7), (64, 3.4), (68, 3.0), (74, 2.5), (78, 2.0), (79.3, 1.5),
                                    (PUNTA, 0.9)], x)
    # La mandíbula +Y es de la rama macho: entra más fina en la caja que la hembra.
    base = GRUESO - (a.REBAJE if lado > 0 else 0.0)
    alto = lambda x: c.interpolar([(x0, base), (CAJA[1] + 0.5, base), (CAJA[1] + 4, min(base, 4.6)), (70, 4.2),
                                   (76, 3.3), (79, 2.6), (PUNTA, 1.7)], x)
    a.mandibula(lado, acero, [x0, 62, 64, 66, 69, 72, 74.5, 77, 78.4, 79.3, PUNTA], fuera, hueco, alto)
    # El inserto de carburo: placa oscura que asoma por la junta, con su estriado cruzado.
    a.estrias(lado, carburo, PUNTA - 14.0, PUNTA - 1.0, 0.95, hueco, lambda x: alto(x) * 0.96, fondo=0.42)
    ancho = lambda x: c.interpolar([(64, 1.15), (74, 0.95), (78.5, 0.55)], x)
    pts = [(x, hueco(x), ancho(x), alto(x) / 2 + 0.02) for x in (PUNTA - 14.4, 70.0, 74.0, 76.5, 78.6)]
    for (xa, ha, wa, za), (xb, hb, wb, zb) in zip(pts, pts[1:]):
        c.poliedro('inserto', [(xa, lado * ha, za), (xb, lado * hb, zb), (xb, lado * (hb + wb), zb),
                               (xa, lado * (ha + wa), za)], [(0, 1, 2, 3)], carburo)
    # Estriado cruzado sobre la placa, a la vista desde arriba: surcos claros en las dos diagonales.
    x = PUNTA - 13.6
    while x < PUNTA - 2.6:
        h, w, z = hueco(x) + 0.05, ancho(x) - 0.1, alto(x) / 2 + 0.05
        for xa, xb in ((x, x + 1.1), (x + 1.1, x)):
            c.poliedro('inserto', [(xa, lado * h, z), (xa + 0.22, lado * h, z), (xb + 0.22, lado * (h + w), z),
                                   (xb, lado * (h + w), z)], [(0, 1, 2, 3)], acero)
        x += 1.1


def main():
    ruta = c.salida()
    c.limpiar()
    acero = c.acero()
    oro = c.metal('dorado_tc', (0.55, 0.34, 0.07), 0.05)
    sombra = c.material('junta', (0.07, 0.07, 0.08), 0.55)
    carburo = c.material('carburo', (0.09, 0.09, 0.10), 0.42)
    # Con `abierto` tras la salida, cada rama gira sobre el eje: solo para la hoja de revisión.
    giro = math.radians(11) if 'abierto' in sys.argv else 0.0
    for lado in (1, -1):
        antes = set(bpy.context.scene.collection.objects)
        mandibula(lado, acero, sombra, carburo)
        a.vastago(lado, acero, oro, -51.0, CAJA[0], ANILLA_Y, hasta_mat_anilla=-31.0,
                  grueso_caja=GRUESO - (a.REBAJE if lado < 0 else 0.0))
        a.anilla(lado, oro, ANILLA_X, ANILLA_Y, SEMI_X, SEMI_Y)
        a.cremallera(lado, oro, -46.0, ANILLA_Y)
        # La mandíbula de este lado sale del anillo del mismo lado: al abrir, los dos se alejan.
        eje = Matrix.Translation((EJE * c.MM, 0, 0))
        for ob in set(bpy.context.scene.collection.objects) - antes:
            delante = ob.name.startswith(('mandibula', 'estria', 'inserto', 'junta'))
            angulo = lado * giro if delante else -lado * giro
            ob.data.transform(eje @ Matrix.Rotation(angulo, 4, 'Z') @ eje.inverted())
    a.caja(acero, sombra, CAJA[0], CAJA[1], EJE, 9.6, 7.8, GRUESO)
    c.exportar('portaagujas', ruta)


main()
