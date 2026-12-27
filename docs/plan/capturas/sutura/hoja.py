"""Hoja para revisar: todas las piezas a la misma escala y luz, con su punta de cerca al lado y su nombre.

Uso (con `npx vite --port 5197` en marcha, desde la raíz):
    python docs/plan/capturas/sutura/hoja.py <carpeta-temporal> [sin-nombres]
"""
import os
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

G = 'public/assets/instruments/propios/'
PIEZAS = [
    ('portaagujas', 'Portaagujas'), ('mosquito-curvo', 'Mosquito curva'), ('kelly-curva', 'Kelly curva'),
    ('adson-con-dientes', 'Adson con dientes'), ('adson-sin-dientes', 'Adson sin dientes'),
    ('tijera-mayo-recta', 'Mayo recta'), ('tijera-metzenbaum', 'Metzenbaum'),
    ('separador-farabeuf', 'Separador de Farabeuf'), ('jeringa-etiquetada', 'Jeringa etiquetada'),
    ('jeringa-sin-etiqueta', 'Jeringa sin etiqueta'), ('sutura-monofilamento', 'Sutura monofilamento'),
    ('proc-gauze-xray', 'Gasa radiopaca'), ('proc-gauze-plain', 'Gasa sin marca'),
    ('proc-needle-counter', 'Contador de agujas'), ('proc-drape-fenestrated', 'Paño fenestrado'),
    ('proc-saline-cup', 'Cápsula de suero'),
]
# De plano no se reconocen: se enseñan a tres cuartos.
A_TRES_CUARTOS = {'adson-con-dientes', 'adson-sin-dientes', 'separador-farabeuf', 'proc-saline-cup'}
tmp = sys.argv[1]
con_nombres = 'sin-nombres' not in sys.argv
W, H, CAMPO = 620, 540, 290  # CAMPO: milímetros que abarca cada pieza, igual para todas.
RECUADRO_W, RECUADRO_H = 260, 190
CELDA = W + RECUADRO_W + 10
COLUMNAS = 3


def ruta(n):
    return n if n.startswith('proc-') else G + n + '.glb'


def pintar(sufijo, args, ancho, alto, campo):
    entorno = dict(os.environ, ANCHO=str(ancho), ALTO=str(alto), CAMPO=str(campo))
    subprocess.run(['node', 'docs/plan/capturas/sutura/ver.mjs', os.path.join(tmp, sufijo), *args],
                   check=True, env=entorno)


def vista(n):
    return 'tres' if n in A_TRES_CUARTOS else 'planta'


pintar('entera', [f'{n}={ruta(n)}:{vista(n)}' for n, _ in PIEZAS], W, H, CAMPO)
pintar('punta', [f'{n}={ruta(n)}:punta' for n, _ in PIEZAS], RECUADRO_W, RECUADRO_H, 0)
filas = (len(PIEZAS) + COLUMNAS - 1) // COLUMNAS
hoja = Image.new('RGB', (COLUMNAS * CELDA, filas * H), '#1b2e33')
dibujo = ImageDraw.Draw(hoja)
letra = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 30)
for i, (n, nombre) in enumerate(PIEZAS):
    x, y = i % COLUMNAS * CELDA, i // COLUMNAS * H
    entera = Image.open(os.path.join(tmp, 'entera', f'{n}-{vista(n)}.png')).convert('RGB')
    punta = Image.open(os.path.join(tmp, 'punta', f'{n}-punta.png')).convert('RGB')
    hoja.paste(entera, (x, y))
    # El detalle va en su propia columna: nunca tapa la pieza.
    px, py = x + W + 4, y + (H - RECUADRO_H) // 2
    hoja.paste(punta, (px, py))
    dibujo.rectangle((px, py, px + RECUADRO_W - 1, py + RECUADRO_H - 1), outline='#8aa0a6')
    dibujo.rectangle((x, y, x + CELDA - 1, y + H - 1), outline='#3b545a')
    rotulo = nombre if con_nombres else str(i + 1)
    caja = dibujo.textbbox((x + 14, y + 12), rotulo, font=letra)
    dibujo.rectangle((caja[0] - 8, caja[1] - 6, caja[2] + 8, caja[3] + 6), fill='#0d1a1e')
    dibujo.text((x + 14, y + 12), rotulo, font=letra, fill='#ffffff')
salida = 'docs/plan/instrumentos-sutura.png' if con_nombres else os.path.join(tmp, 'ciega.png')
hoja.save(salida)
print(salida, hoja.size)
