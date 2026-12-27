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

# largo, anillas (semiejes, separación), tubo, articulación (largo desde la punta, caja), boca.
MODELOS = {
    'mosquito': dict(largo=125.0, semi=(12.0, 9.4), ay=13.5, tubo=(2.8, 3.8), grosor=0.8, punta_eje=34.0,
                     caja=(14.0, 7.2, 4.2), boca=4.4, punta=1.3, alto=3.0, curva=10.0, estrias=1.0, paso=1.05),
    'kelly': dict(largo=140.0, semi=(13.2, 10.2), ay=15.5, tubo=(3.2, 4.4), grosor=0.95, punta_eje=47.0,
                  caja=(18.0, 9.2, 5.2), boca=6.4, punta=2.2, alto=4.0, curva=12.0, estrias=0.52, paso=1.45),
}


def main():
    ruta = c.salida()
    tipo = 'kelly' if 'kelly' in sys.argv else 'mosquito'
    m = MODELOS[tipo]
    c.limpiar()
    acero = c.acero()
    sombra = c.material('junta', (0.07, 0.07, 0.08), 0.55)
    punta = m['largo'] / 2
    eje = punta - m['punta_eje']
    lc, ancho_caja, grueso_caja = m['caja']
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
        a.mandibula(lado, acero, xs, fuera, hueco, alto, curva)
        a.estrias(lado, sombra, punta - (punta - x1) * m['estrias'], punta - 1.2, m['paso'], hueco,
                  lambda x: alto(x) + 0.3, curva, fondo=0.4)
        a.vastago(lado, acero, acero, atras, x0, m['ay'], grosor=m['grosor'])
        a.anilla(lado, acero, ax, m['ay'], *m['semi'], *m['tubo'])
        a.cremallera(lado, acero, atras + 6.0, m['ay'])
    a.caja(acero, sombra, x0, x1, eje, ancho_caja, grueso_caja)
    c.exportar('mosquito-curvo' if tipo == 'mosquito' else 'kelly-curva', ruta)


main()
