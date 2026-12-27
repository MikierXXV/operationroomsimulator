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


def vastago(lado, mat, mat_anilla, x_atras, x_caja, ay, grosor=1.0, hasta_mat_anilla=None, z=0.0, paso=True):
    """Del cuello de la anilla hasta dentro de la articulación."""
    largo = x_caja + 3 - x_atras

    def y(x):
        return lado * ay * c.interpolar(PERFIL_VASTAGO, (x - x_atras) / largo)

    def punto(x):
        u = (x - x_atras) / largo
        w = c.interpolar([(0, 3.6), (0.23, 3.4), (0.76, 4.3), (1, 4.8)], u)
        t = c.interpolar([(0, 3.4), (0.76, 3.4), (1, 3.9)], u)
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


def cremallera(lado, mat, x, ay, dientes=3):
    """Una lengüeta dentada por rama. Van desplazadas a lo largo y a distinta altura.

    La de abajo (lado -1) lleva dientes también más allá de la punta de la de arriba, para que la
    cremallera se lea mirando desde encima.
    """
    x = x + lado * 0.9
    z = lado * 1.15
    y0, medio = lado * ay * 0.7, lado * ay * 0.4
    fin = lado * -3.0
    c.barrido('lengueta', [(x - lado, y0, z * 0.3, 7.0, 2.4), (x, medio, z, 4.6 if lado < 0 else 3.6, 1.5),
                           (x, lado * 2.0, z, 4.6 if lado < 0 else 3.4, 1.4),
                           (x, fin, z, 4.4 if lado < 0 else 3.2, 1.4)], mat, n=10, exponente=5)
    cara = z - lado * 0.6
    paso = 1.7
    centros = [-1.9 + paso * i for i in range(dientes)] if lado > 0 else \
        [-1.1 + paso * i for i in range(-2, dientes)]
    semi = 2.5 if lado < 0 else 1.7
    valle = c.material('valle', (0.05, 0.04, 0.03), 0.6) if 'valle' not in bpy.data.materials else \
        bpy.data.materials['valle']
    for centro in centros:
        # Diente de sierra: una cara casi a plomo y la otra tendida, así encajan en un solo sentido.
        perfil = [(centro - 0.85, cara), (centro + 0.85, cara), (centro - lado * 0.7, cara - lado * 1.35)]
        v = [(x + d, y, h) for d in (-semi, semi) for y, h in perfil]
        c.poliedro('diente', v, [(0, 1, 2), (3, 5, 4), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], mat)
        y = centro + lado * 0.85
        h = cara - lado * 0.06
        c.poliedro('surco', [(x - semi, y - 0.16, h), (x + semi, y - 0.16, h), (x + semi, y + 0.16, h),
                             (x - semi, y + 0.16, h)], [(0, 1, 2, 3)], valle)


def caja(acero, sombra, x0, x1, eje, ancho, grueso):
    """Articulación de caja: dos tapas de la rama hembra y, entre ellas, la ranura por donde pasa la otra.

    La ranura se ve de canto (línea oscura rehundida) y en los dos extremos, donde sale la macho.
    """
    largo = x1 - x0
    # (x, ancho, grueso): bloque de costados casi rectos y testas cortadas a escuadra, como fresado.
    perfil = [(x0 - 0.7, ancho * 0.76, grueso * 0.84), (x0, ancho * 0.87, grueso * 0.99),
              (x0 + largo * 0.3, ancho * 0.97, grueso), (eje, ancho, grueso), (x1 - largo * 0.25, ancho * 0.95, grueso),
              (x1, ancho * 0.85, grueso * 0.97), (x1 + 0.6, ancho * 0.72, grueso * 0.82)]
    # Media sección (y, z) por un costado, en fracciones: cara plana, bisel, labio, ranura y labio.
    media = [(0.0, 1.0), (0.45, 1.0), (0.70, 0.99), (0.82, 0.93), (0.98, 0.62), (1.0, 0.36), (0.80, 0.26),
             (0.80, -0.26), (1.0, -0.36), (0.98, -0.62), (0.82, -0.93), (0.70, -0.99), (0.45, -1.0), (0.0, -1.0)]
    anillo = media + [(-y, z) for y, z in reversed(media[1:-1])]
    secciones = [[Vector((x, y * w / 2, z * t / 2)) for y, z in anillo] for x, w, t in perfil]
    c.loft('caja', secciones, acero, 42)

    def lomo(x, y):
        w = c.interpolar([(p[0], p[1]) for p in perfil], x) / 2
        t = c.interpolar([(p[0], p[2]) for p in perfil], x) / 2
        return t * c.interpolar([(0, 1.0), (0.7, 0.99), (0.82, 0.93), (0.98, 0.62)], abs(y) / w) + 0.03

    # El fondo de la ranura, oscuro: por ahí se ve que una rama atraviesa a la otra.
    for s in (1, -1):
        pts = [(x, s * (w * 0.82 / 2 + 0.03), t / 2 * 0.25) for x, w, t in perfil[1:-1]]
        for (xa, ya, za), (xb, yb, zb) in zip(pts, pts[1:]):
            c.poliedro('ranura', [(xa, ya, -za), (xb, yb, -zb), (xb, yb, zb), (xa, ya, za)], [(0, 1, 2, 3)], sombra)
    tornillo(acero, sombra, eje, grueso / 2, min(1.6, ancho * 0.18), ranurado=False)
    # La rama macho atraviesa la caja en diagonal: sus dos cantos se ven como juntas que cruzan la tapa
    # de una esquina a la contraria, interrumpidas por el remache.
    for s in (1, -1):
        for desfase in (ancho * 0.17, -ancho * 0.17):
            for xa, xb in ((x0 + 0.1, eje - 2.2), (eje + 2.2, x1 - 0.1)):
                v = []
                for k in range(5):
                    x = xa + (xb - xa) * k / 4
                    y = desfase - ancho * 0.22 * (x - eje) / (largo / 2)
                    v += [(x, y - 0.11, s * (lomo(x, y) + 0.02)), (x, y + 0.11, s * (lomo(x, y) + 0.02))]
                c.poliedro('junta', v, [(i * 2, i * 2 + 1, i * 2 + 3, i * 2 + 2) for i in range(4)], sombra)
    # Holgura oscura en las testas, alrededor de lo que entra y sale.
    for x, s in ((x0 - 0.72, -1), (x1 + 0.62, 1)):
        w, t = ancho * (0.76 if s < 0 else 0.72) * 0.42, grueso * 0.3
        c.poliedro('holgura', [(x, -w, -t), (x, w, -t), (x, w, t), (x, -w, t)], [(0, 1, 2, 3)], sombra)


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


def hoja_tijera(lado, mat, filo, xs, lomo, alto, curva=lambda x: 0.0):
    """Hoja de tijera de la rama `lado`: cruza al otro lado de Y y va apilada (lado +1 encima).

    `lomo` es la distancia del eje al lomo y `alto` el grueso de una hoja. `filo` es el material de la
    banda afilada, algo más mate, para que las dos hojas se lean aunque estén cerradas.
    """
    cuerpo, banda = [], []
    for x in xs:
        w, t, cy = lomo(x), alto(x), curva(x)
        o = -lado
        corte = o * -min(0.35, w * 0.12)   # el filo pasa un poco del eje
        bisel = o * w * 0.34
        pts = [(corte, 0.02), (bisel, t * 0.93), (o * w * 0.62, t), (o * w * 0.9, t * 0.86), (o * w, t * 0.45),
               (o * w * 0.94, 0.02)]
        cuerpo.append([Vector((x, cy + y, lado * z)) for y, z in pts])
        banda.append([Vector((x, cy + y, lado * (z + 0.025))) for y, z in ((corte, 0.04), (bisel, t * 0.93))])
    c.loft('hoja', cuerpo, mat)
    for a, b in zip(banda, banda[1:]):
        c.poliedro('filo', [a[0], b[0], b[1], a[1]], [(0, 1, 2, 3)], filo)
