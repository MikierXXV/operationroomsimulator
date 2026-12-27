"""Pinza de Babcock de 16 cm y pinza de campo de Backhaus de 11 cm.

... -- <salida.glb> babcock|backhaus

Lo que las separa: la Babcock acaba en dos lazos anchos y huecos, arqueados, que solo se tocan en la
punta roma estriada. La Backhaus es corta y acaba en dos garfios redondos y afilados, como una pinza
de cangrejo, con articulación de tornillo.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
from mathutils import Vector

import anillado as a
import comun as c


def mangos(acero, largo, semi, ay, tubo, grosor, x_caja, grueso, dientes):
    """Anillas, vástagos y cremallera. Devuelve dónde arrancan los vástagos."""
    ax = -largo / 2 + semi[0] + 1.7
    atras = ax + semi[0] - 0.4
    for lado in (1, -1):
        a.vastago(lado, acero, acero, atras, x_caja, ay, grosor=grosor,
                  grueso_caja=grueso - (a.REBAJE if lado < 0 else 0.0))
        a.anilla(lado, acero, ax, ay, *semi, *tubo)
        a.cremallera(lado, acero, atras + 6.0, ay, dientes)


def babcock(acero, sombra, valle):
    punta, eje, grueso = 80.0, 30.0, 4.6
    x0, x1 = eje - 8.0, eje + 7.5
    mangos(acero, 160.0, (12.8, 10.0), 16.0, (3.1, 4.4), 0.95, x0, grueso, 4)
    ini = x1 - 1.5
    largo = punta - ini
    # (avance, separación del eje, mitad del alto del lazo)
    lomo = [(0.0, 2.0, 1.4), (0.14, 2.6, 1.8), (0.34, 5.2, 3.2), (0.56, 7.4, 4.6), (0.74, 7.0, 5.6),
            (0.88, 4.4, 6.0), (0.96, 1.9, 5.8), (1.0, 1.2, 5.4)]
    pasos = 16
    for lado in (1, -1):
        bordes = {1: [], -1: []}
        for i in range(pasos + 1):
            u = i / pasos
            x = ini + largo * u
            y = c.interpolar([(p[0], p[1]) for p in lomo], u)
            h = c.interpolar([(p[0], p[2]) for p in lomo], u)
            # El lazo va inclinado hacia fuera: así el hueco se ve también desde arriba.
            for s in (1, -1):
                sesgo = s * h * 0.55
                bordes[s].append((x, lado * (y + sesgo * min(1.0, u * 2.2) * (1 - max(0.0, u - 0.9) * 6)), s * h * 0.8, 3.0,
                                  2.2))
        for s in (1, -1):
            c.barrido('lazo', bordes[s], acero, n=10, exponente=2.6)
        # La boca: barra transversal roma que une los dos bordes, con sus estrías.
        arriba, abajo = Vector(bordes[1][-1][:3]), Vector(bordes[-1][-1][:3])
        c.barrido('boca', [(abajo.x - 0.8, abajo.y + (arriba.y - abajo.y) * t, abajo.z + (arriba.z - abajo.z) * t,
                            5.0, 2.4) for t in (0.0, 0.25, 0.5, 0.75, 1.0)], acero, n=10, exponente=3.0)
        for k in range(1, 9):
            t = k / 9
            p = abajo.lerp(arriba, t)
            c.barrido('estria', [(p.x - 3.0, p.y - lado * 0.2, p.z + 1.25, 0.7, 0.6), (p.x + 1.4, p.y - lado * 0.2, p.z + 1.25, 0.7, 0.6)],
                      valle, n=6)
    a.caja(acero, sombra, x0, x1, eje, 8.6, 6.4, grueso)


def backhaus(acero, sombra, valle):
    punta, eje = 55.0, 17.0
    ax = -punta + 11.4 + 1.7
    atras = ax + 11.0
    for lado in (1, -1):
        z = lado * 1.3
        a.vastago(lado, acero, acero, atras, eje - 9.0, 13.5, grosor=0.8, paso=False)
        a.anilla(lado, acero, ax, 13.5, 11.4, 9.0, 2.7, 3.6)
        a.cremallera(lado, acero, atras + 5.0, 13.5, 2)
        # Del final del vástago al tornillo, cruzando al otro lado.
        c.barrido('cruce', [(eje - 11.0, lado * 1.7, z * 0.3, 3.2, 2.7), (eje - 6.0, lado * 1.4, z, 4.4, 2.4),
                            (eje, 0.0, z, 6.4, 2.4), (eje + 5.0, -lado * 2.2, z, 4.6, 2.4)], acero, n=12)
        # El garfio: sale abriéndose y se cierra en redondo hasta la punta, en el plano de la mesa.
        o = -lado
        # Entreabierta: con las puntas juntas se leía como un aro y no como dos garfios.
        camino = [(22.0, 2.4, 4.6), (27.0, 6.8, 4.5), (33.0, 11.6, 4.1), (40.0, 14.2, 3.6), (47.0, 13.6, 2.8),
                  (52.0, 11.0, 1.9), (54.5, 7.6, 1.1), (55.0, 4.6, 0.25)]
        c.barrido('garfio', [(x, o * y, z * max(0.0, 1 - (x - 30) / 20), d, d) for x, y, d in camino], acero, n=12,
                  exponente=2.2)
    a.tornillo(acero, sombra, eje, 2.5, 2.1)


def main():
    ruta = c.salida()
    tipo = 'backhaus' if 'backhaus' in sys.argv else 'babcock'
    c.limpiar()
    acero = c.acero()
    sombra = c.material('junta', (0.07, 0.07, 0.08), 0.55)
    valle = c.material('estriado', (0.12, 0.12, 0.13), 0.45)
    {'babcock': babcock, 'backhaus': backhaus}[tipo](acero, sombra, valle)
    c.exportar('babcock' if tipo == 'babcock' else 'pinza-campo', ruta)


main()
