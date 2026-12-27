"""Tijeras: Mayo recta de 17 cm y Metzenbaum curva de 18 cm. Algo abiertas, para que se lean dos hojas.

... -- <salida.glb> mayo|metzenbaum

Lo que las separa: la Mayo es robusta, de hojas largas, anchas y gruesas; la Metzenbaum tiene vástagos
largos y finos y hojas cortas, estrechas y curvas. Cada rama es una pieza seguida, del vástago a la
punta, y las dos se apoyan una en otra bajo el tornillo.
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

# `hoja`: ancho del filo al lomo según la fracción del eje a la punta. `alto`: grueso de una hoja.
MODELOS = {
    'mayo': dict(largo=170.0, semi=(14.6, 11.4), ay=19.0, tubo=(3.6, 5.0), grosor=1.32, punta_eje=62.0,
                 hoja=[(0.13, 8.2), (0.25, 7.6), (0.5, 6.4), (0.75, 5.4), (0.9, 4.6), (0.95, 4.2), (0.975, 3.7),
                       (0.99, 3.0), (1.0, 1.7)],
                 alto=3.2, eje_ancho=10.0, curva=0.0, tornillo=2.3, abre=3.4, solape=0.34),
    'metzenbaum': dict(largo=180.0, semi=(13.0, 10.0), ay=16.5, tubo=(2.8, 3.9), grosor=0.88, punta_eje=45.0,
                       hoja=[(0.14, 4.4), (0.3, 3.7), (0.55, 3.0), (0.8, 2.5), (0.92, 2.3), (0.96, 2.1),
                             (0.985, 1.7), (1.0, 1.0)],
                       alto=2.2, eje_ancho=6.8, curva=8.5, tornillo=1.35, abre=1.6),
}


def main():
    ruta = c.salida()
    tipo = 'metzenbaum' if 'metzenbaum' in sys.argv else 'mayo'
    m = MODELOS[tipo]
    c.limpiar()
    acero = c.acero()
    filo = c.metal('filo', (0.15, 0.16, 0.18), 0.25)   # el bisel esmerilado, más oscuro que la cara
    sombra = c.material('junta', (0.07, 0.07, 0.08), 0.55)
    punta = m['largo'] / 2
    eje = punta - m['punta_eje']
    ax = -punta + m['semi'][0] + 1.8
    atras = ax + m['semi'][0] - 0.4
    largo = punta - eje
    g, h, ancho_eje = m['grosor'], m['alto'], m['eje_ancho']
    curva = lambda x: -m['curva'] * max(0.0, (x - eje) / largo) ** 1.8
    fin = eje - 10.0
    for lado in (1, -1):
        antes = set(bpy.context.scene.collection.objects)
        cuello = [(fin - 2.5, lado * m['ay'] * 0.175, 4.6 * g, -1.8 * g, 1.8 * g),
                  (fin + 1.0, lado * m['ay'] * 0.135, 5.3 * g, -2.05 * g, 2.05 * g),
                  (eje - 6.0, lado * m['ay'] * 0.1, ancho_eje * 0.62, -0.5, h),
                  (eje - 2.5, 0.0, ancho_eje * 0.88, 0.02, h * 1.04),
                  (eje + 1.5, -lado * ancho_eje * 0.1, ancho_eje, 0.02, h * 1.04)]
        solape = m.get('solape')
        if solape:
            # Las hojas se montan una sobre otra y cada rama cruza el eje en línea recta, sin quiebro.
            cuello = [(x, lado * y, w * g, -z, z) for x, y, w, z in (
                (eje - 12.5, 3.5, 4.6, 1.8 * g), (eje - 9.0, 2.6, 5.4, 2.0 * g), (eje - 4.0, 1.0, 6.6, h * 0.8),
                (eje, -0.2, 7.6, h), (eje + 3.5, -0.8, 7.2, h))]
            # Del eje en adelante la rama ya es de media altura, apoyada sobre la otra.
            cuello = [(x, y, w, -0.5 if x > eje - 6 else z0, z1) for x, y, w, z0, z1 in cuello]
        hoja = [(eje + largo * u, lado * (w * solape if solape else min(0.4, w * 0.1)), w,
                 h * c.interpolar([(0, 1.0), (0.5, 0.85), (1, 0.45)], u))
                for u, w in m['hoja']]
        a.rama_tijera(lado, acero, filo, cuello, hoja, curva)
        a.vastago(lado, acero, acero, atras, fin - 2.0, m['ay'], grosor=g, paso=False)
        a.anilla(lado, acero, ax, m['ay'], *m['semi'], *m['tubo'])
        # Cada rama entera gira sobre el eje: las puntas se separan y las anillas también.
        pivote = Matrix.Translation((eje * c.MM, 0, 0))
        giro = pivote @ Matrix.Rotation(-lado * math.radians(m['abre']), 4, 'Z') @ pivote.inverted()
        for ob in set(bpy.context.scene.collection.objects) - antes:
            ob.data.transform(giro)
    a.tornillo(acero, sombra, eje, h * 1.04, m['tornillo'])
    c.exportar('tijera-mayo-recta' if tipo == 'mayo' else 'tijera-metzenbaum', ruta)


main()
