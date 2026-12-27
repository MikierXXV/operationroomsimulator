"""Peso, triángulos y caja (mm) de GLB propios, sin abrir Blender: python -I medir.py a.glb b.glb"""
import json
import os
import struct
import sys

for ruta in sys.argv[1:]:
    with open(ruta, 'rb') as f:
        f.read(12)
        largo = struct.unpack('<I4s', f.read(8))[0]
        g = json.loads(f.read(largo))
    tris, mins, maxs = 0, [1e9] * 3, [-1e9] * 3
    for m in g['meshes']:
        for p in m['primitives']:
            tris += g['accessors'][p['indices']]['count'] // 3
            a = g['accessors'][p['attributes']['POSITION']]
            # Cuantizadas (cuantizar.mjs): enteros de 16 bits y la escala puesta en el nodo de la malla.
            k = 1
            if a.get('normalized'):
                k = next(n for n in g['nodes'] if 'mesh' in n)['scale'][0] / 32767
            mins = [min(x, y * k) for x, y in zip(mins, a['min'])]
            maxs = [max(x, y * k) for x, y in zip(maxs, a['max'])]
    caja = ' x '.join(f'{(b - a) * 1000:.1f}' for a, b in zip(mins, maxs))
    print(f'{os.path.basename(ruta)}: {tris} triangulos, {os.path.getsize(ruta) / 1024:.0f} KB, {caja} mm (X, Y, Z)')
