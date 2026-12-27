"""Pinzas hemostáticas curvas: mosquito (Halsted) de 12,5 cm y Kelly de 14 cm.

... -- <salida.glb> mosquito|kelly

Lo que las separa: la mosquito es más corta y fina y tiene la boca estriada entera; la Kelly es más
larga y gruesa, con estrías solo en la mitad de la punta.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import anillado as a
import comun as c

# Largo total y tramo de presa (20 y 22 mm) de catálogo: FST 13009-12 (Halsted-Mosquito curva) y
# FST 13019-14 (Kelly curva). El resto (anchos, anillas, caja) es estimado.
# caja = (largo, ancho atrás, ancho delante, grueso); presa = mm estriados desde la punta.
MODELOS = {
    'mosquito': dict(largo=125.0, semi=(11.6, 9.0), ay=13.0, tubo=(2.6, 3.6), grosor=0.76, punta_eje=29.0,
                     caja=(13.0, 6.8, 5.2, 3.8), boca=3.9, punta=1.1, alto=2.9, curva=7.5, presa=None, paso=1.15),
    'kelly': dict(largo=140.0, semi=(13.4, 10.4), ay=16.0, tubo=(3.3, 4.6), grosor=1.0, punta_eje=51.0,
                  caja=(17.0, 9.6, 7.8, 5.0), boca=6.6, punta=1.9, alto=4.2, curva=13.0, presa=22.0, paso=1.6),
}


def main():
    ruta = c.salida()
    tipo = 'kelly' if 'kelly' in sys.argv else 'mosquito'
    m = MODELOS[tipo]
    c.limpiar()
    acero = c.acero()
    sombra = c.material('junta', (0.07, 0.07, 0.08), 0.55)
    valle = c.material('estriado', (0.12, 0.12, 0.13), 0.45)   # el valle entre dientes, no una raya negra
    punta = m['largo'] / 2
    eje = punta - m['punta_eje']
    lc, ancho_atras, ancho_delante, grueso_caja = m['caja']
    x0, x1 = eje - lc * 0.52, eje + lc * 0.48
    ax = -punta + m['semi'][0] + 1.7
    atras = ax + m['semi'][0] - 0.4
    ini = x1 - 3.0
    largo_boca = punta - ini
    base = m['boca'] / 2 + 0.1
    fuera = lambda x: c.interpolar([(ini, base), (ini + largo_boca * 0.45, base * 0.72),
                                    (punta - 2.5, m['punta'] * 0.62), (punta, m['punta'] * 0.3)], x)
    hueco = lambda x: 0.05 + 0.13 * (x - ini) / largo_boca
    alto = lambda x: m['alto'] * c.interpolar([(ini, 1.0), (ini + largo_boca * 0.5, 0.75), (punta - 2, 0.5),
                                               (punta, 0.3)], x)
    curva = lambda x: -m['curva'] * (max(0.0, x - x1) / (punta - x1)) ** 1.9
    for lado in (1, -1):
        xs = [ini] + [ini + largo_boca * u for u in (0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.88)] + \
             [punta - 1.6, punta - 0.6, punta]
        # La mandíbula +Y y el vástago -Y son de la rama macho: entran más finos en la caja.
        g = grueso_caja - (a.REBAJE if lado > 0 else 0.0)
        alto_lado = lambda x, g=g: min(g, alto(x)) if x > x1 + 4 else \
            c.interpolar([(x1 + 0.5, g), (x1 + 4, min(g, alto(x1 + 4)))], x)
        a.mandibula(lado, acero, xs, fuera, hueco, alto_lado, curva)
        desde = x1 + 1.2 if m['presa'] is None else punta - m['presa']
        a.estrias(lado, valle, desde, punta - 1.4, m['paso'], hueco, lambda x: alto_lado(x) + 0.14, curva, fondo=0.4)
        a.muescas(lado, valle, desde, punta - 1.8, m['paso'], hueco, fuera, alto_lado, curva)
        a.vastago(lado, acero, acero, atras, x0, m['ay'], grosor=m['grosor'],
                  grueso_caja=grueso_caja - (a.REBAJE if lado < 0 else 0.0))
        a.anilla(lado, acero, ax, m['ay'], *m['semi'], *m['tubo'])
        a.cremallera(lado, acero, atras + 6.0, m['ay'])
    a.caja(acero, sombra, x0, x1, eje, ancho_atras, ancho_delante, grueso_caja)
    c.exportar('mosquito-curvo' if tipo == 'mosquito' else 'kelly-curva', ruta)


main()
