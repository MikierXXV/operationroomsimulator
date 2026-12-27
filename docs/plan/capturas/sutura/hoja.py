"""Hoja para revisar: todas las piezas a la misma escala, luz y cámara, con su punta de cerca y su nombre.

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
tmp = sys.argv[1]
con_nombres = 'sin-nombres' not in sys.argv
W, H, CAMPO = 620, 380, 290  # CAMPO: milímetros que abarca cada celda, igual para todas.


def pintar(sufijo, vista, ancho, alto, campo):
    args = [f'{n}={n if n.startswith("proc-") else G + n + ".glb"}:{vista}' for n, _ in PIEZAS]
    entorno = dict(os.environ, ANCHO=str(ancho), ALTO=str(alto), CAMPO=str(campo))
    subprocess.run(['node', 'docs/plan/capturas/sutura/ver.mjs', os.path.join(tmp, sufijo), *args],
                   check=True, env=entorno)


pintar('entera', 'planta', W, H, CAMPO)
pintar('punta', 'punta', 240, 170, 0)
COLUMNAS = 4
filas = (len(PIEZAS) + COLUMNAS - 1) // COLUMNAS
hoja = Image.new('RGB', (COLUMNAS * W, filas * H), '#1b2e33')
dibujo = ImageDraw.Draw(hoja)
letra = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 24)
for i, (n, nombre) in enumerate(PIEZAS):
    x, y = i % COLUMNAS * W, i // COLUMNAS * H
    hoja.paste(Image.open(os.path.join(tmp, 'entera', f'{n}-planta.png')), (x, y))
    hoja.paste(Image.open(os.path.join(tmp, 'punta', f'{n}-punta.png')), (x + W - 246, y + H - 176))
    dibujo.rectangle((x + W - 246, y + H - 176, x + W - 7, y + H - 7), outline='#8aa0a6')
    dibujo.rectangle((x, y, x + W - 1, y + H - 1), outline='#3b545a')
    dibujo.text((x + 12, y + 10), nombre if con_nombres else str(i + 1), font=letra, fill='#ffffff')
salida = 'docs/plan/instrumentos-sutura.png' if con_nombres else os.path.join(tmp, 'ciega.png')
hoja.save(salida)
print(salida, hoja.size)
