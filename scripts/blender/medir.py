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
            mins = [min(x, y) for x, y in zip(mins, a['min'])]
            maxs = [max(x, y) for x, y in zip(maxs, a['max'])]
    caja = ' x '.join(f'{(b - a) * 1000:.1f}' for a, b in zip(mins, maxs))
    print(f'{os.path.basename(ruta)}: {tris} triangulos, {os.path.getsize(ruta) / 1024:.0f} KB, {caja} mm (X, Y, Z)')
