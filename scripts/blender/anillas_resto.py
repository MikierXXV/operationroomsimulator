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
    pasos = 20
    for lado in (1, -1):
        # Cada mandíbula es una pletina forjada, inclinada hacia fuera, con una ventana en medio: maciza
        # donde nace y en la boca.
        tiras = {1: [], -1: []}
        for i in range(pasos + 1):
            u = i / pasos
            x = ini + largo * u
            y = c.interpolar([(p[0], p[1]) for p in lomo], u)
            h = c.interpolar([(p[0], p[2]) for p in lomo], u)
            # Más tumbada en el vientre (se ve la cara desde arriba) y casi de pie en la boca.
            g = math.radians(c.interpolar([(0, 35), (0.55, 62), (0.85, 40), (1, 10)], u))
            ancho_eje = Vector((0, lado * math.sin(g), math.cos(g)))
            normal = Vector((0, lado * math.cos(g), -math.sin(g)))
            ventana = h * 0.3 * c.interpolar([(0.14, 0.0), (0.34, 1.0), (0.82, 1.0), (0.92, 0.0)], u)
            centro = Vector((x, lado * y, 0.0))
            for s in (1, -1):
                dentro, fuera = ventana, max(h * 1.02, ventana + 1.2)
                tiras[s].append([centro + ancho_eje * (s * v) + normal * w
                                 for v, w in ((dentro, -0.75), (fuera - 0.35, -0.9), (fuera, -0.4), (fuera, 0.4),
                                              (fuera - 0.35, 0.9), (dentro, 0.75))])
        for s in (1, -1):
            c.loft('mandibula', tiras[s], acero, 45)
        # La boca: barra roma que cierra la ventana, con estrías finas.
        ancho_eje = Vector((0, lado * math.sin(math.radians(10)), math.cos(math.radians(10))))
        punta_h = c.interpolar([(p[0], p[2]) for p in lomo], 1.0) * 1.1
        boca = [(punta - 1.0, lado * 1.2 + ancho_eje.y * v, ancho_eje.z * v, 4.2, 2.2)
                for v in (-punta_h, -punta_h / 2, 0.0, punta_h / 2, punta_h)]
        c.barrido('boca', boca, acero, n=10, exponente=3.0)
        for k in range(-3, 4):
            p = Vector((punta - 1.0, lado * 1.2, 0.0)) + ancho_eje * (punta_h * k / 4)
            c.barrido('estria', [(p.x - 2.0, p.y, p.z + 1.15, 0.45, 0.35), (p.x + 1.4, p.y, p.z + 1.15, 0.45, 0.35)],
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
        camino = [(22.0, 2.4, 4.6), (27.0, 6.8, 4.5), (33.0, 11.4, 4.1), (40.0, 13.4, 3.6), (46.0, 12.2, 2.9),
                  (50.0, 8.6, 2.3), (52.6, 3.6, 1.8), (55.0, -1.4, 1.3), (57.0, -5.0, 0.3)]
        # Cerrada: las puntas se cruzan, una por encima de la otra.
        c.barrido('garfio', [(x, o * y, z * max(0.55, 1 - (x - 30) / 20), d, d) for x, y, d in camino], acero, n=12,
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
