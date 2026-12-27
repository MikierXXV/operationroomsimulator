"""Ejecuta otro guion dentro de Blender y deja su salida en un fichero (blender-launcher no la devuelve).

blender-launcher ... --python correr.py -- <registro> <guion.py> <salida.glb> [variante]
"""
import contextlib
import os
import runpy
import sys
import traceback

registro, guion, *resto = sys.argv[sys.argv.index('--') + 1:]
with open(registro, 'w', encoding='utf-8') as f, contextlib.redirect_stdout(f), contextlib.redirect_stderr(f):
    try:
        sys.argv = [guion, '--', *resto]
        runpy.run_path(os.path.abspath(guion), run_name='__main__')
    except BaseException:
        traceback.print_exc(file=f)
    print('FIN')
