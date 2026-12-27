"""Tijeras: Mayo recta de 17 cm y Metzenbaum curva de 18 cm. Algo abiertas, para que se lean dos hojas.

... -- <salida.glb> mayo|metzenbaum

Lo que las separa: la Mayo es robusta, de hojas largas y anchas; la Metzenbaum tiene vástagos largos y
finos y hojas cortas, estrechas y curvas. La hoja de una rama va montada sobre la de la otra.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bpy
from mathutils import Matrix

import anillado as a
import comun as c

MODELOS = {
    'mayo': dict(largo=170.0, semi=(14.6, 11.4), ay=19.0, tubo=(3.6, 5.0), grosor=1.1, punta_eje=64.0,
                 lomo=[(0, 5.9), (0.2, 5.5), (0.6, 4.3), (0.9, 3.1), (0.97, 2.3), (1.0, 1.1)],
                 hoja=3.0, curva=0.0, tornillo=3.0, abre=3.2),
    'metzenbaum': dict(largo=180.0, semi=(13.4, 10.2), ay=17.0, tubo=(3.0, 4.2), grosor=0.82, punta_eje=47.0,
                       lomo=[(0, 3.9), (0.25, 3.3), (0.65, 2.3), (0.9, 1.75), (0.97, 1.45), (1.0, 0.7)],
                       hoja=2.1, curva=8.0, tornillo=2.1, abre=4.5),
}


def main():
    ruta = c.salida()
    tipo = 'metzenbaum' if 'metzenbaum' in sys.argv else 'mayo'
    m = MODELOS[tipo]
    c.limpiar()
    acero = c.acero()
    filo = c.metal('filo', (0.20, 0.21, 0.23), 0.35)
    sombra = c.material('junta', (0.07, 0.07, 0.08), 0.55)
    punta = m['largo'] / 2
    eje = punta - m['punta_eje']
    ax = -punta + m['semi'][0] + 1.8
    atras = ax + m['semi'][0] - 0.4
    w0 = m['lomo'][0][1]
    u = lambda x: (x - eje) / (punta - eje)
    lomo = lambda x: c.interpolar(m['lomo'], u(x))
    alto = lambda x: m['hoja'] * c.interpolar([(0, 1.0), (0.5, 0.78), (1.0, 0.45)], u(x))
    curva = lambda x: -m['curva'] * max(0.0, u(x)) ** 1.8
    xs = [eje - 1.0] + [eje + (punta - eje) * k for k in
                        (0.08, 0.18, 0.3, 0.42, 0.54, 0.66, 0.78, 0.86, 0.92, 0.95, 0.97, 0.985, 0.995, 1.0)]
    fin = eje - 7.0
    for lado in (1, -1):
        antes = set(bpy.context.scene.collection.objects)
        a.hoja_tijera(lado, acero, filo, xs, lomo, alto, curva)
        a.vastago(lado, acero, acero, atras, fin, m['ay'], grosor=m['grosor'], paso=False)
        # El hombro: cruza el eje hacia el otro lado y se aplana para montarse sobre la otra rama.
        y = lado * m['ay'] * 0.13
        z = lado * m['hoja'] * 0.52
        t = m['hoja'] * 0.98
        c.barrido('hombro', [(fin, y * 1.5, z * 0.3, 4.6 * m['grosor'], 3.7 * m['grosor']),
                             (eje - 4.5, y * 0.6, z, w0 * 1.25, t), (eje, 0.0, z, w0 * 1.62, t),
                             (eje + 3.5, -lado * w0 * 0.42, z, w0 * 0.95, t * 0.9)], acero, n=14, exponente=4)
        a.anilla(lado, acero, ax, m['ay'], *m['semi'], *m['tubo'])
        # El ensanche redondo de la articulación, una capa por rama.
        za, zb = sorted((lado * 0.02, lado * m['hoja'] * 1.04))
        c.disco('articulacion', eje, 0, za, zb, w0 * 0.86, acero, n=20, bisel=0.4)
        # Cada rama entera gira sobre el eje: las puntas se separan y las anillas también.
        pivote = Matrix.Translation((eje * c.MM, 0, 0))
        giro = pivote @ Matrix.Rotation(-lado * math.radians(m['abre']), 4, 'Z') @ pivote.inverted()
        for ob in set(bpy.context.scene.collection.objects) - antes:
            ob.data.transform(giro)
    a.tornillo(acero, sombra, eje, m['hoja'] * 1.04, m['tornillo'])
    c.exportar('tijera-mayo-recta' if tipo == 'mayo' else 'tijera-metzenbaum', ruta)


main()
