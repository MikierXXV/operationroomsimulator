"""Portaagujas de Mayo-Hegar de 16 cm con insertos de carburo (anillas doradas).

Medidas y su origen: public/assets/instruments/README.md. Punta en x = +80, anillas en x = -80.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import comun as c

PUNTA = 80.0
CAJA = (39.0, 60.5)          # la articulación queda a 30 mm de la punta
EJE = 50.0
ANILLA_X, ANILLA_Y = -65.0, 18.0
SEMI_X, SEMI_Y = 14.4, 10.8  # anilla exterior 32 x 25 mm, ovalada
ORO_DESDE = -31.0


def mandibula(lado, acero, sombra):
    """Una mandíbula: 20 mm, roma, con los 14 mm de presa dentados."""
    x0, fin = CAJA[1] - 4.0, PUNTA   # arranca dentro de la caja: sin escalón en la unión
    hueco = lambda x: 0.06 + 0.22 * (x - x0) / (fin - x0)   # cerrada en el primer diente
    # Mayo-Hegar: mandíbula más maciza que la de un Crile-Wood.
    fuera = lambda x: c.interpolar([(x0, 3.6), (64, 3.3), (68, 2.95), (74, 2.45), (78, 1.95), (fin, 1.0)], x)
    paso, diente = 0.7, 0.24
    dentro = []
    x, i = fin - 0.4, 0
    while x > fin - 14.4:
        dentro.append((x, lado * (hueco(x) + (diente if (i + (lado < 0)) % 2 else 0.0))))
        x -= paso / 2
        i += 1
    dentro.append((x0, lado * hueco(x0)))
    exterior = [(x, lado * fuera(x)) for x in (x0, 64, 68, 72, 75, 77.5, 79.2, fin)]
    ob = c.prisma('mandibula', exterior + dentro, -2.6, 2.6, acero, bisel=0.7)
    for v in ob.data.vertices:
        x = v.co.x / c.MM
        v.co.z *= c.interpolar([(x0, 1.0), (70, 0.84), (76, 0.66), (fin, 0.46)], x)
    # La línea donde va soldado el inserto de carburo, en la cara de arriba.
    pts = [(x, lado * (fuera(x) * 0.52), 2.6 *c.interpolar([(x0, 1.0), (70, 0.84), (76, 0.66), (fin, 0.46)], x))
           for x in (65.0, 70.0, 74.0, 76.5)]
    for (xa, ya, za), (xb, yb, zb) in zip(pts, pts[1:]):
        c.poliedro('inserto', [(xa, ya - 0.14, za + 0.04), (xb, yb - 0.14, zb + 0.04),
                               (xb, yb + 0.14, zb + 0.04), (xa, ya + 0.14, za + 0.04)], [(0, 1, 2, 3)], sombra)


def vastago(lado, acero, oro):
    """Del interior de la caja a la anilla. Gira un poco sobre sí mismo al llegar atrás."""
    def y(x):
        return lado * c.interpolar([(-51.0, ANILLA_Y - 5.6), (-44, 11.6), (-30, 10.0), (-5, 7.4),
                                    (20, 4.7), (34, 2.9), (CAJA[0] + 3, 2.2)], x)

    def tramo(xs, mat, z):
        c.barrido('vastago', [(x, y(x), z,
                               c.interpolar([(-51, 3.6), (-30, 3.4), (20, 4.3), (CAJA[0] + 3, 4.8)], x),
                               c.interpolar([(-51, 3.4), (20, 3.4), (CAJA[0] + 3, 3.9)], x)) for x in xs], mat)

    # Cuello que se ensancha al fundirse con la anilla.
    c.barrido('cuello', [(x, y(x), 0.0, w, 4.0) for x, w in ((-52.0, 6.4), (-50.0, 4.9), (-47.5, 3.9), (-45.0, 3.5))],
              oro)
    tramo([-52, -48, -44, -37, -30, -24, ORO_DESDE], oro, 0.0)
    tramo([ORO_DESDE, -10, -2, 8, 20, 28, 34, CAJA[0] + 3], acero, 0.0)


def anilla(lado, oro):
    puntos = []
    n = 40
    for i in range(n):
        a = 2 * math.pi * i / n
        # Óvalo algo inclinado hacia fuera, como en la pieza real.
        dx, dy = SEMI_X * math.cos(a), SEMI_Y * math.sin(a)
        g = lado * math.radians(-7)
        puntos.append((ANILLA_X + dx * math.cos(g) - dy * math.sin(g),
                       lado * ANILLA_Y + dx * math.sin(g) + dy * math.cos(g), 0.0, 3.3, 4.8))
    c.barrido('anilla', puntos, oro, n=12, exponente=2.4, cerrado=True)


def cremallera(lado, oro):
    """Lengüeta plana pegada a la anilla, con tres dientes finos. Las dos se solapan en el centro."""
    x, z = -46.0 + lado * 0.8, lado * 0.8
    y0, y1 = lado * 12.6, lado * -3.2
    c.barrido('lengueta', [(x, y0, z, 7.0, 1.5), (x, lado * 7.0, z, 5.6, 1.5), (x, y1, z, 5.4, 1.5)], oro,
              n=12, exponente=5)
    for i in range(3):
        a = lado * (-2.6 + i * 1.7)
        c.cuna('diente', x - 2.6, x + 2.6, min(a, a + lado * 1.5), max(a, a + lado * 1.5),
               z + 0.7, 0.8, oro, mengua=0.06)


def caja(acero, sombra):
    a, b = CAJA
    contorno = [(a, -2.9), (a + 4, -4.0), (EJE, -4.35), (b - 5, -4.0), (b, -3.65),
                (b, 3.65), (b - 5, 4.0), (EJE, 4.35), (a + 4, 4.0), (a, 2.9)]
    c.prisma('caja', contorno, -2.6, 2.6, acero, bisel=1.0, segmentos=3)
    # La junta de la caja: por donde la otra rama la atraviesa.
    for x0, x1 in ((a + 4.2, b - 6.0), (b - 6.0, a + 4.2)):
        v = [(x0, -3.0, 2.62), (x0 + 0.6, -3.0, 2.62), (x1 + 0.6, 3.0, 2.62), (x1, 3.0, 2.62)]
        if x0 < x1:
            c.poliedro('junta', v, [(0, 1, 2, 3)], sombra)
    for z0, z1 in ((2.4, 3.05), (-3.05, -2.4)):
        c.disco('tornillo', EJE, 0, z0, z1, 1.9, acero)
    c.cuna('ranura', EJE - 1.4, EJE + 1.4, -0.2, 0.2, 3.02, 0.06, sombra, mengua=0)
    # Separación entre las dos mandíbulas, que sigue un poco dentro de la caja.
    c.cuna('corte', b - 4.5, b - 0.6, -0.12, 0.12, 2.6, 0.05, sombra, mengua=0)


def main():
    ruta = c.salida()
    c.limpiar()
    acero = c.acero()
    oro = c.material('dorado_tc', (0.55, 0.34, 0.07), 0.28)
    sombra = c.material('junta', (0.08, 0.08, 0.09), 0.5)
    for lado in (1, -1):
        mandibula(lado, acero, sombra)
        vastago(lado, acero, oro)
        anilla(lado, oro)
        cremallera(lado, oro)
    caja(acero, sombra)
    c.exportar('portaagujas', ruta)


main()
