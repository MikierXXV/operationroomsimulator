"""Receta común de los instrumentos de anillas: portaagujas, pinzas hemostáticas y tijeras.

Anillas, vástagos, cremallera, articulación (de caja o de tornillo), mandíbulas estriadas y hojas de
tijera. Todo en mm, punta en +X. `lado` es +1 o -1: la rama cuya anilla queda en ese lado de Y.
La curva de las pinzas y tijeras curvas va hacia -Y de Blender, que es +Z del GLB.
"""
import math

import bpy
from mathutils import Vector

import comun as c


def anilla(lado, mat, ax, ay, semi_x, semi_y, ancho=3.3, grueso=4.8, z=0.0):
    puntos = []
    n = 36
    g = lado * math.radians(-7)   # óvalo algo inclinado hacia fuera, como en la pieza real
    for i in range(n):
        a = 2 * math.pi * i / n
        dx, dy = semi_x * math.cos(a), semi_y * math.sin(a)
        puntos.append((ax + dx * math.cos(g) - dy * math.sin(g),
                       lado * ay + dx * math.sin(g) + dy * math.cos(g), z, ancho, grueso))
    c.barrido('anilla', puntos, mat, n=10, exponente=2.4, cerrado=True)


# Cuánto se separa el vástago del eje, como fracción de la separación de las anillas, de atrás adelante.
PERFIL_VASTAGO = [(0.0, 0.69), (0.08, 0.645), (0.23, 0.555), (0.49, 0.41), (0.76, 0.26), (0.91, 0.16),
                  (1.0, 0.12)]


def vastago(lado, mat, mat_anilla, x_atras, x_caja, ay, grosor=1.0, hasta_mat_anilla=None, z=0.0, paso=True,
            grueso_caja=None):
    """Del cuello de la anilla hasta dentro de la articulación.

    Con `grueso_caja`, el vástago llega a la caja con ese grueso (a ras la hembra, rebajado el macho).
    """
    largo = x_caja + 3 - x_atras

    def y(x):
        return lado * ay * c.interpolar(PERFIL_VASTAGO, (x - x_atras) / largo)

    def punto(x):
        u = (x - x_atras) / largo
        w = c.interpolar([(0, 3.6), (0.23, 3.4), (0.76, 4.3), (1, 4.8)], u)
        t = c.interpolar([(0, 3.4), (0.76, 3.4), (1, 3.9)], u)
        if grueso_caja is not None:
            t = c.interpolar([(0, 3.4 * grosor), (0.6, 3.4 * grosor), (0.92, grueso_caja)], u) / grosor
        return (x, y(x), z, w * grosor, t * grosor)

    c.barrido('cuello', [(x_atras + d, y(x_atras + d), z, w * grosor, 4.0 * grosor)
                         for d, w in ((-1.0, 6.4), (1.0, 4.9), (3.5, 3.9), (6.0, 3.5))], mat_anilla, n=10)
    us = [0.0, 0.08, 0.23, 0.36, 0.49, 0.62, 0.76, 0.91, 1.0]
    xs = [x_atras - 1.0] + [x_atras + u * largo for u in us[1:]] + ([x_caja + 7] if paso else [])
    if hasta_mat_anilla is None:
        c.barrido('vastago', [punto(x) for x in xs], mat, n=10)
    else:
        c.barrido('vastago', [punto(x) for x in xs if x < hasta_mat_anilla] + [punto(hasta_mat_anilla)],
                  mat_anilla, n=10)
        c.barrido('vastago', [punto(hasta_mat_anilla)] + [punto(x) for x in xs if x > hasta_mat_anilla], mat, n=10)


def cremallera(lado, mat, x, ay, dientes=4):
    """Una lengüeta por rama, con dientes finos en rampa en la cara que mira a la otra.

    Los de una son el complemento de los de la otra (engranados). La de abajo (lado -1) asoma más allá
    de la de arriba, y la de arriba va algo corrida en X, para que los dientes se vean.
    """
    xc = x + (0.8 if lado > 0 else -0.8)
    paso, alto, holgura = 1.15, 0.9, 0.16
    raiz, dorso = lado * 0.45, lado * 1.6   # la placa va de la raíz de los dientes al dorso
    semi = 2.0
    fin = -2.3 if lado > 0 else 3.45
    c.barrido('lengueta', [(xc, lado * ay * 0.7, raiz * 0.3, 6.4, 2.6), (xc, lado * ay * 0.45, (raiz + dorso) / 2, 4.0, 1.15),
                           (xc, fin, (raiz + dorso) / 2, 4.0, 1.15)], mat, n=12, exponente=7)
    valle = bpy.data.materials.get('valle') or c.material('valle', (0.04, 0.035, 0.03), 0.65)
    # La rejilla es la misma en las dos: abajo sube en rampa y arriba baja justo lo que le falta.
    celdas = range(-dientes, 3) if lado < 0 else range(-2, dientes)
    for i in celdas:
        a, b = paso * i, paso * (i + 1)
        if lado < 0:
            perfil = [(a, raiz), (b, raiz), (b, raiz + alto)]
        else:
            perfil = [(a, raiz), (b, raiz), (a, raiz - alto + holgura)]
        v = [(xc + d, y, h) for d in (-semi, semi) for y, h in perfil]
        # Algo más mates que la pieza: pulidos, la rampa reflejaba la lámpara y salía un taco blanco.
        mate = bpy.data.materials.get('dientes') or c.material('dientes', (0.11, 0.11, 0.12), 0.5)
        c.poliedro('diente', v, [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], mate)
        # Sombra al pie de cada rampa de abajo, para que los dientes se cuenten desde arriba.
        if lado < 0:
            y1 = a + paso * 0.42
            z0, z1 = raiz + 0.03, raiz + alto * 0.42 + 0.03
            c.poliedro('surco', [(xc - semi, a, z0), (xc + semi, a, z0), (xc + semi, y1, z1), (xc - semi, y1, z1)],
                       [(0, 1, 2, 3)], valle)


REBAJE = 1.5   # lo que la rama macho es más fina que la hembra al entrar en la caja


def caja(acero, sombra, x0, x1, eje, ancho_atras, ancho_delante, grueso):
    """Articulación de caja: la rama hembra se ensancha y la macho pasa por una ranura dentro de ella.

    La hembra llega a ras (mismo grueso que la caja) por +Y detrás y por -Y delante. La macho es REBAJE
    más fina y se mete bajo el labio de las testas: por -Y detrás y por +Y delante.
    """
    medio = max(ancho_atras, ancho_delante) * 1.04
    # Huso: entra con el ancho de las dos ramas juntas y engorda suave hasta el remache.
    perfil = [(x0, ancho_atras * 0.88), (x0 + 2.2, ancho_atras * 0.99), (x0 + (eje - x0) * 0.6, ancho_atras * 1.04),
              (eje, medio), (eje + (x1 - eje) * 0.45, (medio + ancho_delante) / 2), (x1 - 2.2, ancho_delante * 1.0),
              (x1, ancho_delante * 0.9)]
    # Testas a escuadra con un chaflán corto, como fresadas.
    cortes = [(x0, perfil[0][1] - 0.5, grueso - 0.5), (x0 + 0.3, perfil[0][1], grueso)] + \
             [(x, w, grueso) for x, w in perfil[1:-1]] + \
             [(x1 - 0.3, perfil[-1][1], grueso), (x1, perfil[-1][1] - 0.5, grueso - 0.5)]
    base = c._seccion(28, 6.0)
    c.loft('caja', [[Vector((x, u * w / 2, v * t / 2)) for u, v in base] for x, w, t in cortes], acero, 42)
    # La ranura: sombra bajo el labio, sobre la rama macho.
    for x, lado, w in ((x0, -1, ancho_atras), (x1, 1, ancho_delante)):
        dx = 0.08 * lado
        ya, yb = lado * 0.15, lado * w * 0.47
        for s in (1, -1):
            za, zb = s * (grueso - REBAJE) / 2, s * (grueso / 2 - 0.25)
            c.poliedro('ranura', [(x + dx, ya, za), (x + dx, yb, za), (x + dx, yb, zb), (x + dx, ya, zb)],
                       [(0, 1, 2, 3)], sombra)
    # La hembra no entra como un tubo: vástago y mandíbula se ensanchan forjados hasta la caja.
    for x, lado, w in ((x0, 1, ancho_atras), (x1, -1, ancho_delante)):
        c.barrido('transicion', [(x - lado * 7.0, lado * w * 0.27, 0.0, w * 0.34, grueso * 0.7),
                                 (x - lado * 3.0, lado * w * 0.25, 0.0, w * 0.46, grueso * 0.9),
                                 (x + lado * 1.0, lado * w * 0.2, 0.0, w * 0.6, grueso - 0.05)], acero, n=16,
                  exponente=3.0)
    remache(acero, sombra, eje, grueso / 2, ancho_atras * 0.2)


def remache(acero, sombra, x, z, radio):
    """Remache enrasado por las dos caras: aro de avellanado oscuro y cabeza pulida apenas abombada."""
    for s in (1, -1):
        for nombre, r, z0, z1, mat, bisel in (('avellanado', radio + 0.5, -0.1, 0.04, sombra, 0),
                                              ('tornillo', radio, -0.1, 0.2, acero, 0.14),
                                              ('tornillo', radio * 0.4, 0.1, 0.33, acero, 0.16)):
            a, b = sorted((s * (z + z0), s * (z + z1)))
            c.disco(nombre, x, 0, a, b, r, mat, n=20, bisel=bisel)


def muescas(lado, mat, x0, x1, paso, hueco, fuera, alto, curva=lambda x: 0.0):
    """El canto del estriado visto desde arriba: muescas cortas junto a la junta de las dos mandíbulas."""
    x = x0 + (paso / 2 if lado < 0 else 0)
    while x <= x1:
        h = hueco(x)
        largo = max(0.3, (fuera(x) - h) * 0.4)
        for s in (1, -1):
            z = s * (alto(x) / 2 + 0.03)
            xb = x + paso * 0.3
            c.poliedro('muesca', [(x, curva(x) + lado * h, z), (xb, curva(xb) + lado * h, z),
                                  (xb, curva(xb) + lado * (h + largo), z), (x, curva(x) + lado * (h + largo), z)],
                       [(0, 1, 2, 3)], mat)
        x += paso


def tornillo(acero, sombra, x, z, radio, ranurado=True):
    """Cabeza redonda con su avellanado, por las dos caras."""
    for s in (1, -1):
        a, b = sorted((s * (z - 0.1), s * (z + 0.12)))
        c.disco('avellanado', x, 0, a, b - 0.06 if s > 0 else b, radio + 0.3, sombra, n=18, bisel=0)
        a, b = sorted((s * (z - 0.1), s * (z + 0.34)))
        c.disco('tornillo', x, 0, a, b, radio, acero, n=18, bisel=0.18)
        if ranurado:
            r = radio * 0.85
            c.poliedro('muesca', [(x - r, -0.22, s * (z + 0.36)), (x + r, -0.22, s * (z + 0.36)),
                                  (x + r, 0.22, s * (z + 0.36)), (x - r, 0.22, s * (z + 0.36))],
                       [(0, 1, 2, 3)], sombra)


def _cuarto(n, e=2.6):
    """Cuarto de superelipse de (0, 1) a (1, 0)."""
    pts = []
    for i in range(n + 1):
        a = math.pi / 2 * (1 - i / n)
        pts.append((math.cos(a) ** (2 / e) if i else 0.0, math.sin(a) ** (2 / e) if i < n else 0.0))
    return pts


def mandibula(lado, mat, xs, fuera, hueco, alto, curva=lambda x: 0.0, nombre='mandibula'):
    """Mandíbula de sección en D: cara interior plana con arista viva y lomo redondo."""
    secciones = []
    for x in xs:
        o, h, t = fuera(x), hueco(x), alto(x) / 2
        o = max(o, h + 0.25)
        ch = min(0.18, t * 0.25)
        a = h + (o - h) * 0.35
        arriba = [(a + (o - a) * u, t * v) for u, v in _cuarto(4)]
        pts = [(h, -t + ch), (h, t - ch), (h + ch, t)] + arriba + \
              [(y, -z) for y, z in reversed(arriba[:-1])] + [(h + ch, -t)]
        secciones.append([Vector((x, curva(x) + lado * y, z)) for y, z in pts])
    c.loft(nombre, secciones, mat)


def estrias(lado, mat, x0, x1, paso, hueco, alto, curva=lambda x: 0.0, fondo=0.3):
    """Dientes transversales de la cara de presa. Los de un lado entran en los valles del otro."""
    x = x0 + (paso / 2 if lado < 0 else 0)
    while x <= x1:
        y = curva(x) + lado * (hueco(x) + 0.03)
        yp = y - lado * min(fondo, hueco(x) * 1.8 + 0.05)
        t = alto(x) / 2 - 0.12
        v = [(x - paso * 0.42, y, -t), (x + paso * 0.42, curva(x + paso * 0.42) - curva(x) + y, -t), (x, yp, -t),
             (x - paso * 0.42, y, t), (x + paso * 0.42, curva(x + paso * 0.42) - curva(x) + y, t), (x, yp, t)]
        c.poliedro('estria', v, [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], mat)
        x += paso


def rama_tijera(lado, mat, filo, cuello, hoja, curva=lambda x: 0.0):
    """Del final del vástago a la punta de la hoja, en una sola pieza (lado +1 encima).

    `cuello` son secciones macizas antes del eje, (x, y del centro, ancho, z bajo, z alto); `hoja`,
    las de la hoja, (x, y del filo, ancho hasta el lomo, grueso). La hoja cruza al otro lado de Y y
    lleva un bisel ancho que muere en el filo.
    """
    o = -lado
    secciones, canto, faceta = [], [], []

    def meter(x, y0, w, z0, z1, forma):
        secciones.append([Vector((x, curva(x) + y0 + o * w * u, lado * (z0 + (z1 - z0) * v))) for u, v in forma])

    for x, yc, w, z0, z1 in cuello:
        meter(x, yc - o * w / 2, w, z0, z1, ((0, 0.45), (0.1, 0.88), (0.24, 1), (0.76, 1), (1, 0.7), (1, 0.22),
                                             (0.88, 0)))
    for x, ye, w, t in hoja:
        # Bisel plano hasta media hoja y lomo abombado, que coge brillo a lo largo.
        forma = ((0, 0.04), (0.44, 0.8), (0.62, 1), (0.8, 0.96), (0.93, 0.78), (1, 0.42), (0.92, 0))
        meter(x, ye, w, 0.02, t, forma)
        s = secciones[-1]
        faceta.append((s[0] + Vector((0, 0, lado * 0.035)), s[1] + Vector((0, 0, lado * 0.035))))
        canto.append((s[0] + Vector((0, 0, lado * 0.05)), s[0].lerp(s[1], 0.24) + Vector((0, 0, lado * 0.05))))
    c.loft('hoja', secciones, mat)
    brillo = bpy.data.materials.get('canto') or c.material('canto', (0.62, 0.64, 0.68), 0.16)
    for tira, material in ((faceta, filo), (canto, brillo)):
        for a, b in zip(tira, tira[1:]):
            c.poliedro('filo', [a[0], b[0], b[1], a[1]], [(0, 1, 2, 3)], material)
