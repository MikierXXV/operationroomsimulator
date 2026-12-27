"""Hoja antes/después: python -I hoja.py <carpeta-de-capturas> <salida.png> <prefijo-despues>

Las capturas salen de cap.mjs; el prefijo del «antes» es `antes`. Antes y después se recortan igual:
misma cámara, luz, escala y apertura."""
import os
import sys
from PIL import Image, ImageDraw, ImageFont

fotos, salida, desp = sys.argv[1], sys.argv[2], sys.argv[3]
foto = lambda n: Image.open(os.path.join(fotos, n + '.png')).convert('RGB')
letra = lambda t, n='arial.ttf': ImageFont.truetype('C:/Windows/Fonts/' + n, t)


def recorte(nombre, caja):
    """Caja en fracciones del ancho y alto de la captura."""
    im = foto(nombre)
    w, h = im.size
    return im.crop((int(w * caja[0]), int(h * caja[1]), int(w * caja[2]), int(h * caja[3])))


BANDEJA = (80 / 1366, 545 / 768, 400 / 1366, 690 / 768)
ENTERA = (0.19, 0.24, 0.81, 0.78)
CERCA = (0.0, 0.14, 1.0, 0.9)
CW = 760
hoja = Image.new('RGB', (CW * 2 + 60, 6000), '#f4f6f7')
d = ImageDraw.Draw(hoja)
texto = lambda x, y, t, tam=20, color='#40545c', n='arial.ttf': d.text((x, y), t, font=letra(tam, n), fill=color)
texto(20, 18, 'Piloto: portaagujas y pinza Adson con dientes, hechos en Blender', 34, '#10222a', 'arialbd.ttf')
texto(20, 62, 'Capturas del juego. Misma cámara, luz, escala y apertura a la izquierda (como estaba) y a la derecha (lo nuevo).')
texto(20, 90, 'Nota: los dientes de la Adson van algo más grandes que los reales, para que se distingan en pantalla.')
y = 130
for x, t in ((20, 'ANTES'), (40 + CW, 'DESPUÉS')):
    texto(x, y, t, 28, '#10222a', 'arialbd.ttf')
y += 42


def fila(titulo, celdas, y):
    texto(20, y, titulo, 22, '#21404a', 'arialbd.ttf')
    y += 34
    alto = 0
    for x, im in zip((20, 40 + CW), celdas):
        im = im.resize((CW, round(im.height * CW / im.width)), Image.LANCZOS)
        hoja.paste(im, (x, y))
        alto = max(alto, im.height)
    return y + alto + 16


y = fila('En la bandeja, tal como sale en el juego (el portaagujas anterior venía abierto; el nuevo descansa cerrado)',
         [recorte(f'{p}-bandeja-1366', BANDEJA) for p in ('antes', desp)], y)
for titulo, a, b, caja in (
        ('Portaagujas: pieza entera, abierto igual que el anterior', 'needle-holder-tres', 'needle-holder-abiertotres', ENTERA),
        ('Portaagujas: la punta de cerca, abierto', 'needle-holder-punta', 'needle-holder-abiertopunta', CERCA),
        ('Pinza de Adson: pieza entera', 'adson-forceps-tres', 'adson-forceps-tres', ENTERA),
        ('Pinza de Adson: la punta de cerca', 'adson-forceps-punta', 'adson-forceps-punta', CERCA)):
    y = fila(titulo, [recorte(f'antes-{a}', caja), recorte(f'{desp}-{b}', caja)], y)

texto(20, y + 10, 'MÁS VISTAS DE LO NUEVO', 28, '#10222a', 'arialbd.ttf')
y += 56
y = fila('Adson: las puntas de frente (1×2)   ·   Portaagujas abierto: la cara estriada de la mandíbula',
         [recorte(f'{desp}-adson-forceps-frente', (0.25, 0.2, 0.75, 0.82)), recorte(f'{desp}-needle-holder-caras', CERCA)], y)
y = fila('La cremallera: una lengüeta de cada rama, que se solapan   ·   de perfil, desde las anillas: los dientes',
         [recorte(f'{desp}-needle-holder-cremallera', CERCA), recorte(f'{desp}-needle-holder-perfil', CERCA)], y)
hoja.crop((0, 0, hoja.width, y + 6)).save(salida, optimize=True)
print(hoja.width, y + 6)
