"""Gasa de 10 × 10 cm doblada en capas, con su trama. La de la sutura va por código
(src/scene/consumiblesSutura.ts); esta es su gemela en GLB para las otras operaciones.

... -- <salida.glb>
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
sys.dont_write_bytecode = True
import bmesh
import bpy
from mathutils import Vector

import comun as c

LADO, CAPAS, SEP, N = 100.0, 5, 2.6, 18


def tela():
    """Trama: hilos claros y huecos más oscuros, sin transparencia."""
    # Tejido abierto y fino, hilos sueltos y huecos en sombra: con la trama gorda parecía un paño.
    tam, paso = 256, 256 / 34
    azar = random.Random(11)
    grueso = [azar.uniform(0.34, 0.56) for _ in range(34)]
    pix = []
    for y in range(tam):
        for x in range(tam):
            tx, ty = x % paso < paso * grueso[int(x / paso) % 34], y % paso < paso * grueso[int(y / paso) % 34]
            v = 0.96 if tx and ty else 0.88 if tx or ty else 0.50
            pix += [v, v * 0.995, v * 0.965, 1.0]
    img = bpy.data.images.new('trama', tam, tam, alpha=True)
    img.pixels = pix
    img.pack()
    m = c.material('algodon', (1, 1, 1), 1.0, metal=0.0)
    nodo = m.node_tree.nodes.new('ShaderNodeTexImage')
    nodo.image = img
    m.node_tree.links.new(nodo.outputs['Color'], m.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    return m


def arruga(x, y, fase):
    x, y = x / 1000, y / 1000
    return (math.sin(x * 71 + y * 23 + fase) + math.sin(y * 97 - x * 31 + fase * 2.3)
            + math.sin((x + y) * 157 - fase)) / 3


def alto(x, y, i):
    abombado = math.cos(x / LADO * math.pi) * math.cos(y / LADO * math.pi)
    suelto = min(1.0, max(0.0, (x + LADO / 2) / 26))
    return i * SEP + suelto * (arruga(x, y, i * 1.9) * 1.4 + abombado * 0.8 * i)


def lamina(nombre, mat, f, nu=N, nv=N):
    """Superficie f(u, v) -> (x, y, z) en mm, con UV en mm/LADO."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    vs = [[bm.verts.new(Vector(f(i / nu, j / nv)) * c.MM) for i in range(nu + 1)] for j in range(nv + 1)]
    for j in range(nv):
        for i in range(nu):
            cara = bm.faces.new((vs[j][i], vs[j][i + 1], vs[j + 1][i + 1], vs[j + 1][i]))
            for lazo, (a, b) in zip(cara.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                lazo[uv].uv = (a / nu, b / nv)
    me = bpy.data.meshes.new(nombre)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(mat)
    ob = bpy.data.objects.new(nombre, me)
    bpy.context.scene.collection.objects.link(ob)


def main():
    ruta = c.salida()
    c.limpiar()
    algodon = tela()
    mitad = LADO / 2
    for i in range(CAPAS):
        mengua = 1.4 * i

        def capa(u, v, i=i, mengua=mengua):
            y = (v - 0.5) * (LADO - mengua) + math.sin(u * 9 + i * 2) * 1.2
            x = -mitad + u * (LADO - mengua) + math.sin(v * 11 + i) * 1.3 * u + (i % 2) * 1.6 * u
            return (x, y + (u - 0.5) * (i - 2) * 1.2, alto(x, y, i))

        lamina('capa', algodon, capa)
    # El doblez: media caña que une la capa de abajo con la de arriba.
    radio = (CAPAS - 1) * SEP / 2

    def doblez(u, v):
        ang = math.pi * u - math.pi / 2
        return (-mitad - math.cos(ang) * radio * 1.3, (v - 0.5) * (LADO - 4), radio + math.sin(ang) * radio)

    lamina('doblez', algodon, doblez, nu=8)
    hilo = c.material('hilo', (0.78, 0.77, 0.70), 1.0, metal=0.0)
    azar = random.Random(3)
    for k in range(54):
        borde, capa_k = k % 3, k % CAPAS
        t = azar.uniform(-0.47, 0.47) * LADO
        largo = azar.uniform(2.0, 5.0)
        x = mitad - 1 - capa_k if borde == 0 else t
        y = t if borde == 0 else (1 if borde == 1 else -1) * (mitad - 1 - capa_k * 0.7)
        dx, dy = (largo, azar.uniform(-1.5, 1.5)) if borde == 0 else (azar.uniform(-1.5, 1.5),
                                                                      largo if borde == 1 else -largo)
        z = alto(x, y, capa_k)
        c.barrido('hilo', [(x, y, z, 0.45, 0.4), (x + dx, y + dy, z - 0.3, 0.3, 0.3)], hilo, n=4)
    # El hilo radiopaco azul (el que se ve en la radiografía), tejido en la capa de arriba con un cabo
    # fuera. Fuente: Lohmann & Rauscher Setpack 10 × 10, 17 hilos, con hilo azul de sulfato de bario.
    azul = c.material('radiopaco', (0.01, 0.10, 0.55), 0.6, metal=0.0)
    ancho_capa = LADO - 1.4 * (CAPAS - 1)
    cinta = []
    for k in range(19):
        x = -mitad + 6.0 + (ancho_capa - 6.0 + 7.0) * k / 18
        y = 14.0 + math.sin(k * 0.9) * 2.2
        z = alto(min(x, -mitad + ancho_capa), y, CAPAS - 1) + 0.7 - max(0.0, x - (-mitad + ancho_capa)) * 0.5
        cinta.append((x, y, z, 1.9, 1.0))
    c.barrido('radiopaco', cinta, azul, n=6)
    c.exportar('gasa', ruta)


main()
