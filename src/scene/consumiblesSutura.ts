/** Consumibles de la sutura hechos por código, con medidas en metros reales. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { matte, steel } from './materiales';

/** Trama de tela: cuadrícula de hilos claros y huecos más oscuros. Sin canvas, para que valga en Node. */
function weave(threads: number): THREE.DataTexture {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  const step = size / threads;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tx = x % step < step * 0.6;
      const ty = y % step < step * 0.6;
      const v = tx && ty ? 255 : tx || ty ? 214 : 120; // huecos bien oscuros: es tela abierta
      data.set([v, v, v, 255], (y * size + x) * 4);
    }
  }
  const t = new THREE.DataTexture(data, size, size);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Superficie a partir de una función (u, v) en [0,1]², con las UV que se le pidan. */
function surface(
  nu: number, nv: number, mat: THREE.Material,
  f: (u: number, v: number) => [number, number, number],
  uv: (u: number, v: number) => [number, number] = (u, v) => [u, v],
): THREE.Mesh {
  const pos: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      pos.push(...f(i / nu, j / nv));
      uvs.push(...uv(i / nu, j / nv));
      if (i === nu || j === nv) continue;
      const a = j * (nu + 1) + i;
      const b = a + nu + 1;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

/** Arrugas blandas: tres ondas cruzadas, entre -1 y 1. */
function wrinkle(x: number, z: number, phase: number): number {
  return (Math.sin(x * 71 + z * 23 + phase) + Math.sin(z * 97 - x * 31 + phase * 2.3)
    + Math.sin((x + z) * 157 - phase)) / 3;
}

/** Gasa de 7,5 × 7,5 cm doblada en capas; la radiopaca lleva el hilo azul que se ve en la radiografía. */
export function buildFoldedGauze(xray: boolean): THREE.Group {
  const g = new THREE.Group();
  const side = 0.075;
  const half = side / 2;
  const layers = 5;
  const gap = 0.0022;
  const cloth = matte('#f1efe4', 1);
  cloth.map = weave(17);
  cloth.bumpMap = cloth.map;
  cloth.bumpScale = 1.6;
  cloth.side = THREE.DoubleSide;
  cloth.envMapIntensity = 0.35;
  // Tela abierta: por los huecos asoma la capa de debajo.
  const open = cloth.clone();
  open.alphaTest = 0.6;
  // La capa de arriba abomba en el centro y se arruga; todas comparten el doblez de la izquierda.
  const height = (x: number, z: number, i: number) => {
    const puff = Math.cos((x / side) * Math.PI) * Math.cos((z / side) * Math.PI);
    const loose = Math.min(1, (x + half) / 0.02);
    return i * gap + loose * (wrinkle(x, z, i * 1.9) * 0.0011 + puff * 0.0006 * i);
  };
  for (let i = 0; i < layers; i++) {
    const inset = 0.0011 * i;
    g.add(surface(18, 18, i === layers - 1 ? open : cloth, (u, v) => {
      const z = (v - 0.5) * (side - inset) + Math.sin(u * 9 + i * 2) * 0.0009;
      const x = -half + u * (side - inset) + Math.sin(v * 11 + i) * 0.001 * u + (i % 2) * 0.0012 * u;
      return [x, height(x, z, i), z + (u - 0.5) * (i - 2) * 0.0009];
    }));
  }
  // El doblez: media caña que une la capa de abajo con la de arriba.
  const radius = ((layers - 1) * gap) / 2;
  g.add(surface(8, 18, cloth, (u, v) => {
    const angle = Math.PI * u - Math.PI / 2;
    const z = (v - 0.5) * (side - 0.003);
    return [-half - Math.cos(angle) * radius * 1.3, radius + Math.sin(angle) * radius, z + Math.sin(v * 8) * 0.0005];
  }, (u, v) => [u * 0.18, v]));
  // Hilos sueltos en los tres cantos abiertos.
  const thread = matte('#e6e3d4', 1);
  for (let i = 0; i < 54; i++) {
    const edge = i % 3;
    const t = ((i * 0.6180339) % 1) - 0.5;
    const len = 0.0016 + 0.0022 * ((i * 0.37) % 1);
    const m = new THREE.Mesh(new THREE.BoxGeometry(edge === 0 ? len : 0.00035, 0.0003, edge === 0 ? 0.00035 : len), thread);
    const layer = i % layers;
    const x = edge === 0 ? half - 0.0008 * layer + len / 2 - 0.0004 : t * side * 0.96;
    const z = edge === 0 ? t * side * 0.96 : (edge === 1 ? 1 : -1) * (half - 0.0006 * layer + len / 2 - 0.0004);
    m.position.set(x, height(Math.min(x, half), Math.max(-half, Math.min(z, half)), layer), z);
    m.rotation.y = Math.sin(i * 7) * 0.5;
    g.add(m);
  }
  if (xray) {
    // Cinta radiopaca tejida en la capa de arriba, siguiendo sus arrugas, con el asa fuera.
    const blue = matte('#1d4fb8', 0.6);
    blue.side = THREE.DoubleSide;
    g.add(surface(24, 1, blue, (u, v) => {
      const x = -half + 0.004 + u * (side - 0.006);
      const z = 0.008 + u * 0.005 + (v - 0.5) * 0.0042;
      return [x, height(x, z, layers - 1) + 0.0005, z];
    }));
    // El asa es la misma cinta, blanda: sale del extremo, da la vuelta y vuelve.
    const end = height(half - 0.002, 0.013, layers - 1) + 0.0005;
    g.add(surface(40, 1, blue, (u, v) => {
      const a = Math.PI * (2 * u - 1);
      const s = (v - 0.5) * 0.0036;
      const x = half + 0.009 + Math.cos(a) * (0.0115 + s);
      const z = 0.013 + Math.sin(a) * (0.0065 + s) * (1 + 0.25 * Math.cos(a));
      const out = Math.min(1, Math.max(0, (x - half) / 0.012));
      return [x, end * (1 - out * 0.75) + Math.sin(u * 17) * 0.0004, z];
    }));
  }
  return g;
}

/** Contador de agujas abierto: caja honda amarilla, imán con casillas, agujas puestas y tapa levantada. */
export function buildNeedleCounter(): THREE.Group {
  const g = new THREE.Group();
  const shell = matte('#d9a80c', 0.42);
  const foam = matte('#1d2126', 0.95);
  const lidMat = matte('#f2cf3a', 0.18);
  lidMat.transparent = true;
  lidMat.opacity = 0.5;
  lidMat.depthWrite = false;
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, r = 0.0012) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)), mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  // Cubeta: fondo y cuatro paredes gruesas, de 2 cm de alto.
  box(0.104, 0.006, 0.058, shell, 0, 0.003, 0, 0.0028);
  for (const z of [-0.027, 0.027]) box(0.104, 0.016, 0.004, shell, 0, 0.012, z, 0.0018);
  for (const x of [-0.05, 0.05]) box(0.004, 0.016, 0.054, shell, x, 0.012, 0, 0.0018);
  box(0.094, 0.009, 0.048, foam, 0, 0.0095, 0);
  // Diez casillas numeradas en dos filas, separadas por los bloques del imán.
  const rib = matte('#3b424c', 0.8);
  const mark = matte('#e9ecef', 0.8);
  // Aguja: tres octavos de círculo que se afinan hasta la punta, con el cuerpo más grueso en la cola.
  const needle = surface(20, 6, steel(new THREE.Color('#c4ccd4'), 0.28), (u, v) => {
    const a = u * Math.PI * 0.75;
    const r = 0.00072 * Math.min(1, 0.06 + (1 - u) * 2.6);
    const b = v * Math.PI * 2;
    const ring = 0.0062 + Math.cos(b) * r;
    return [Math.cos(a) * ring, Math.sin(b) * r, -Math.sin(a) * ring];
  });
  // Números de siete segmentos: a b c d e f g.
  const segments: [number, number, number, number][] = [
    [0, -1.6, 1.4, 0.35], [0.7, -0.8, 0.35, 1.6], [0.7, 0.8, 0.35, 1.6], [0, 1.6, 1.4, 0.35],
    [-0.7, 0.8, 0.35, 1.6], [-0.7, -0.8, 0.35, 1.6], [0, 0, 1.4, 0.35],
  ];
  const digits = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
  const digit = (n: number, x: number, z: number) => {
    for (const letter of digits[n]!) {
      const [dx, dz, w, d] = segments['abcdefg'.indexOf(letter)]!;
      box(w / 1000, 0.0004, d / 1000, mark, x + dx / 1000, 0.0157, z + dz / 1000, 0.0001);
    }
  };
  for (let i = 0; i < 10; i++) {
    const x = -0.036 + (i % 5) * 0.018;
    const z = i < 5 ? -0.012 : 0.012;
    box(0.0155, 0.002, 0.0205, rib, x, 0.0145, z, 0.0008);
    if (i === 9) {
      digit(1, x - 0.0019, z + 0.0068);
      digit(0, x + 0.0009, z + 0.0068);
    } else {
      digit(i + 1, x, z + 0.0068);
    }
    if (i < 4) {
      const n = needle.clone();
      n.rotation.y = 0.2 + i * 0.12;
      n.position.set(x - 0.001, 0.0163, z + 0.002);
      g.add(n);
    }
  }
  // Tapa: otra cubeta baja, abierta y sujeta por la bisagra.
  const lid = new THREE.Group();
  const part = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(h, d) / 2.4), lidMat);
    m.position.set(x, y, z);
    lid.add(m);
  };
  part(0.104, 0.0025, 0.056, 0, 0.006, -0.028);
  part(0.104, 0.007, 0.003, 0, 0.0025, -0.0545);
  for (const x of [-0.0505, 0.0505]) part(0.003, 0.007, 0.056, x, 0.0025, -0.028);
  lid.position.set(0, 0.02, -0.03);
  lid.rotation.x = 1.2;
  g.add(lid);
  for (const x of [-0.034, 0, 0.034]) {
    const knuckle = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.018, 10), shell);
    knuckle.rotation.z = Math.PI / 2;
    knuckle.position.set(x, 0.0195, -0.0295);
    g.add(knuckle);
  }
  return g;
}

/** Paño fenestrado doblado: capas escalonadas, cantos caídos, lomos de pliegue y abertura adhesiva. */
export function buildDrape(): THREE.Group {
  const g = new THREE.Group();
  const w = 0.27;
  const d = 0.21;
  const hole: [number, number] = [0.09, 0.065];
  /** Punto de un rectángulo de esquinas redondas (superelipse) en el ángulo `a`. */
  const outline = (a: number, sw: number, sd: number, n: number): [number, number] => {
    const c = Math.cos(a);
    const s = Math.sin(a);
    const k = (Math.abs(c) ** n + Math.abs(s) ** n) ** (-1 / n);
    return [(c * k * sw) / 2, (s * k * sd) / 2];
  };
  // Pliegues en acordeón: dos lomos a lo ancho y uno atravesado.
  const ridge = (t: number, at: number, width: number) => Math.max(0, 1 - Math.abs(t - at) / width);
  const relief = (x: number, z: number, phase: number) =>
    wrinkle(x * 0.45, z * 0.45, 0.7) * 0.0022 + wrinkle(x, z, phase) * 0.0003
    + (ridge(x, -0.072, 0.012) + ridge(x, 0.072, 0.012)) * 0.0032 + ridge(z, 0.004, 0.01) * 0.0022;
  const fabric = weave(32);
  const sheet = (sw: number, sd: number, y: number, phase: number, mat: THREE.Material) => {
    // v = 0 es el canto, que cae hasta la capa de abajo; v = 1, la abertura.
    g.add(surface(96, 14, mat, (u, v) => {
      const t = 1 - v;
      const a = u * Math.PI * 2;
      const [ix, iz] = outline(a, hole[0], hole[1], 4);
      const [ox, oz] = outline(a, sw, sd, 14);
      const x = ix + (ox - ix) * t;
      const z = iz + (oz - iz) * t;
      return [x, y + relief(x, z, phase) - t ** 12 * 0.0014, z];
    }, (u, v) => [u * 14, v * 3]));
  };
  // Láminas finas y juntas, apenas descuadradas: es tela doblada, no una bandeja escalonada.
  ['#1f5f66', '#27727a', '#236970', '#2d7e85'].forEach((tone, i) => {
    const mat = matte(tone, 1);
    mat.side = THREE.DoubleSide;
    mat.envMapIntensity = 0.35;
    mat.bumpMap = fabric;
    mat.bumpScale = 0.6;
    sheet(w - i * 0.003 - (i % 2) * 0.002, d - i * 0.004, 0.0024 + i * 0.0019, i * 2.1, mat);
  });
  // Adhesivo de la abertura: una banda plana y translúcida que sigue las arrugas.
  const tape = matte('#c3dad6', 0.25);
  tape.side = THREE.DoubleSide;
  tape.transparent = true;
  tape.opacity = 0.7;
  g.add(surface(96, 4, tape, (u, v) => {
    const [x, z] = outline(u * Math.PI * 2, hole[0] + v * 0.016, hole[1] + v * 0.016, 4);
    return [x, 0.0086 + relief(x, z, 6.3), z];
  }));
  return g;
}

/** Cápsula de acero de unos 6,5 cm de boca, con suero hasta dos tercios. */
export function buildSalineCup(): THREE.Group {
  const g = new THREE.Group();
  const profile = [
    [0, 0], [0.022, 0], [0.027, 0.003], [0.031, 0.016], [0.0325, 0.036], [0.0348, 0.038], [0.0345, 0.0402],
    [0.0325, 0.0406], [0.0306, 0.038], [0.029, 0.017], [0.025, 0.007], [0.018, 0.0042], [0, 0.0036],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  // Satinado y algo oscuro: pulido del todo, el fondo devolvía el techo entero y se veía quemado.
  const metal = steel(new THREE.Color('#6d767f'), 0.34);
  metal.side = THREE.DoubleSide;
  metal.envMapIntensity = 0.85;
  g.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 96), metal));
  // El suero: superficie con ondas, más teñida hacia la pared, que es donde se ve que hay líquido.
  const water = (opacity: number) => {
    const m = matte('#8cc4e0', 0.04);
    m.transparent = true;
    m.opacity = opacity;
    m.depthWrite = false;
    m.envMapIntensity = 0.9;
    m.side = THREE.DoubleSide;
    return m;
  };
  const disc = (from: number, to: number, mat: THREE.Material) => g.add(surface(96, 10, mat, (u, v) => {
    const r = from + (to - from) * v;
    const a = -u * Math.PI * 2;
    const ripple = Math.sin(r * 620) * Math.sin(a * 3 + r * 90) * 0.00035 * Math.min(1, (0.03 - r) / 0.006);
    // El menisco trepa por la pared en el último milímetro.
    const climb = Math.max(0, r - 0.0285) * 0.6;
    return [Math.cos(a) * r, 0.029 + ripple + climb, Math.sin(a) * r];
  }));
  disc(0, 0.0275, water(0.34));
  disc(0.0275, 0.0301, water(0.62));
  return g;
}
