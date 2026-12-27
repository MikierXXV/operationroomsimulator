"""Portaagujas de Mayo-Hegar de 16 cm con insertos de carburo (anillas doradas).

Medidas y su origen: public/assets/instruments/README.md. Punta en x = +80, anillas en x = -80.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy
from mathutils import Matrix

import comun as c

PUNTA = 80.0
CAJA = (39.0, 60.5)          # la articulación queda a 30 mm de la punta
EJE = 50.0
ANILLA_X, ANILLA_Y = -65.0, 18.0
SEMI_X, SEMI_Y = 14.4, 10.8  # anilla exterior 32 x 25 mm, ovalada
ORO_DESDE = -31.0


def estriado(lado, hueco, alto, carburo):
    """Placa de carburo en la cara interior, con estriado cruzado (pirámides en rombo)."""
    ini, fin, paso = PUNTA - 14.4, PUNTA - 0.9, 0.9
    xs = [ini + (fin - ini) * i / 8 for i in range(9)]
    v = [(x, lado * (hueco(x) + d), k * alto(x) * 0.8) for x in xs for d in (0.02, 0.3) for k in (-1, 1)]
    caras = []
    for i in range(8):
        a, b = i * 4, (i + 1) * 4
        caras += [(a, b, b + 1, a + 1), (a + 2, a + 3, b + 3, b + 2), (a + 1, b + 1, b + 3, a + 3),
                  (a, a + 2, b + 2, b)]
    caras += [(0, 1, 3, 2), (32, 34, 35, 33)]
    c.poliedro('placa', v, caras, carburo)
    x, fila = ini + paso / 2, 0
    while x < fin - paso / 2:
        h = alto(x) * 0.8
        z = -h + paso / 2 + (paso / 2 if fila % 2 else 0)
        while z <= h - paso / 2:
            y, r = lado * (hueco(x) + 0.03), paso / 2
            p = [(x - r, y, z), (x, y, z + r), (x + r, y, z), (x, y, z - r), (x, y - lado * 0.26, z)]
            c.poliedro('estria', p, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], carburo)
            z += paso
        x += paso / 2
        fila += 1


def mandibula(lado, acero, sombra, carburo):
    """Una mandíbula: 20 mm, roma, con los 14 mm de presa dentados."""
    x0, fin = CAJA[1] - 4.0, PUNTA   # arranca dentro de la caja: sin escalón en la unión
    hueco = lambda x: 0.06 + 0.22 * (x - x0) / (fin - x0)   # cerrada en el primer diente
    # Mayo-Hegar: mandíbula más maciza que la de un Crile-Wood.
    fuera = lambda x: c.interpolar([(x0, 3.6), (64, 3.3), (68, 2.95), (74, 2.45), (78, 1.95), (fin, 1.0)], x)
    alto = lambda x: 2.6 * c.interpolar([(x0, 1.0), (70, 0.84), (76, 0.66), (fin, 0.46)], x)
    # La cara interior queda rehundida: ahí va la placa.
    dentro = [(x, lado * (hueco(x) + 0.3)) for x in (fin - 0.6, 75.0, 70.0, fin - 14.4)]
    dentro.append((x0, lado * hueco(x0)))
    estriado(lado, hueco, alto, carburo)
    exterior = [(x, lado * fuera(x)) for x in (x0, 64, 68, 72, 75, 77.5, 79.2, fin)]
    ob = c.prisma('mandibula', exterior + dentro, -2.6, 2.6, acero, bisel=0.7)
    for v in ob.data.vertices:
        x = v.co.x / c.MM
        v.co.z *= alto(x) / 2.6
    # La línea donde va soldado el inserto de carburo, en la cara de arriba.
    pts = [(x, lado * (fuera(x) * 0.52), alto(x)) for x in (65.0, 70.0, 74.0, 76.5)]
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
    # Entra hasta casi el eje: así no se despega de la caja al abrirlo.
    tramo([ORO_DESDE, -10, -2, 8, 20, 28, 34, CAJA[0] + 3, CAJA[0] + 8], acero, 0.0)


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
    """Una lengüeta por rama: nace ancha del vástago y acaba dentada, montada sobre la otra.

    Van desplazadas a lo largo (un diente y medio) y a distinta altura, para que se vea que son dos
    piezas sueltas y no una barra que une las anillas.
    """
    x, z = -45.5 + lado * 0.9, lado * 1.15
    y0, y1 = lado * 12.6, lado * -3.0
    c.barrido('lengueta', [(x - lado * 1.0, y0, z * 0.3, 7.6, 2.4), (x, lado * 7.5, z, 4.2, 1.5),
                           (x, lado * 2.0, z, 4.0, 1.4), (x, y1, z, 4.0, 1.4)], oro, n=12, exponente=4)
    # Crestas en sierra a todo lo ancho de las caras que se miran, desfasadas medio paso: encajan
    # y se cuentan mirando la cremallera de perfil, como en la real.
    cara = z - lado * 0.65
    for centro in ([-1.7, -0.2, 1.3] if lado > 0 else [-0.95, 0.55, 2.05]):
        perfil = [(centro - 0.7, cara), (centro + 0.7, cara), (centro - lado * 0.35, cara - lado * 0.85)]
        v = [(x + d, y, h) for d in (-2.0, 2.0) for y, h in perfil]
        c.poliedro('diente', v, [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], oro)


def caja(acero, sombra):
    a, b = CAJA
    # Barrida y no extruida: nace con la forma de los vástagos, engorda en el eje y muere en las
    # mandíbulas, sin escalones.
    perfil = [(a - 3, 4.6, 3.8), (a + 1, 6.6, 4.3), (a + 6, 8.3, 5.0), (EJE, 8.8, 5.3), (b - 4, 8.0, 5.3),
              (b, 7.3, 5.2)]
    c.barrido('caja', [(x, 0, 0, w, t) for x, w, t in perfil], acero, n=20, exponente=3.6)

    def cara(x, y):
        w = c.interpolar([(p[0], p[1]) for p in perfil], x)
        t = c.interpolar([(p[0], p[2]) for p in perfil], x)
        return t / 2 * max(0.0, 1 - abs(2 * y / w) ** 3.6) ** (1 / 3.6) + 0.04

    # La junta de la caja: la línea fina por donde la otra rama la atraviesa.
    for x0, x1 in ((a + 3.0, a + 7.0), (b - 4.0, b - 7.5)):
        ys = [-3.3, -2.4, -1.2, 0.0, 1.2, 2.4, 3.3]
        pts = [(x0 + (x1 - x0) * (y + 3.3) / 6.6, y) for y in ys]
        v = [(x + d, y, cara(x + d, y)) for x, y in pts for d in (0.0, 0.3)]
        c.poliedro('junta', v, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(6)], sombra)
    for z0, z1 in ((2.2, 2.74), (-2.74, -2.2)):
        c.disco('tornillo', EJE, 0, z0, z1, 1.7, acero)
    c.cuna('ranura', EJE - 1.2, EJE + 1.2, -0.18, 0.18, 2.73, 0.04, sombra, mengua=0)


def main():
    ruta = c.salida()
    c.limpiar()
    acero = c.acero()
    oro = c.material('dorado_tc', (0.55, 0.34, 0.07), 0.28)
    sombra = c.material('junta', (0.08, 0.08, 0.09), 0.5)
    carburo = c.material('carburo', (0.09, 0.09, 0.10), 0.38)
    # Con `abierto` tras la salida, cada rama gira sobre el eje: solo para la hoja de revisión.
    giro = math.radians(11) if 'abierto' in sys.argv else 0.0
    for lado in (1, -1):
        antes = set(bpy.context.scene.collection.objects)
        mandibula(lado, acero, sombra, carburo)
        vastago(lado, acero, oro)
        anilla(lado, oro)
        cremallera(lado, oro)
        # La mandíbula de este lado sale del anillo del mismo lado: al abrir, los dos se alejan.
        eje = Matrix.Translation((EJE * c.MM, 0, 0))
        for ob in set(bpy.context.scene.collection.objects) - antes:
            delante = ob.name.startswith(('mandibula', 'placa', 'estria', 'inserto'))
            angulo = lado * giro if delante else -lado * giro
            ob.data.transform(eje @ Matrix.Rotation(angulo, 4, 'Z') @ eje.inverted())
    caja(acero, sombra)
    c.exportar('portaagujas', ruta)


main()
