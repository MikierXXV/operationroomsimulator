import sys
from PIL import Image, ImageDraw
# python contacto.py salida.png ancho_celda columnas img1 img2 ...
out, w, cols, *imgs = sys.argv[1:]
w, cols = int(w), int(cols)
cel = []
for i, f in enumerate(imgs):
    im = Image.open(f).convert('RGB')
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    ImageDraw.Draw(im).text((6, 4), str(i + 1), fill=(255, 220, 0))
    cel.append(im)
h = max(c.height for c in cel)
filas = (len(cel) + cols - 1) // cols
hoja = Image.new('RGB', (w * cols, h * filas), (255, 255, 255))
for i, c in enumerate(cel):
    hoja.paste(c, ((i % cols) * w, (i // cols) * h))
hoja.save(out)
