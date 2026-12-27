import * as THREE from 'three';
import type { Instrument } from '../types/contracts';

/**
 * Modelos procedurales de instrumental quirúrgico. Construidos con primitivas
 * compuestas a escala ~real (0.14–0.22 m de largo), tumbados sobre el eje X y
 * centrados en el origen. Cada instrumento crea SUS PROPIOS materiales (no se
 * comparten) para poder resaltarlo individualmente (emissive) al hacer hover.
 *
 * Devuelve un Group con `userData.instrumentId` propagado en todos los hijos.
 */
export function buildInstrumentModel(instrument: Instrument): THREE.Group {
  const archetype = ARCHETYPE[instrument.id] ?? fallbackArchetype(instrument.category);
  const builder = BUILDERS[archetype];
  const group = builder(new THREE.Color(instrument.placeholderColor ?? '#c9d2d8'));
  group.name = `model:${instrument.id}`;
  group.traverse((o) => {
    o.userData.instrumentId = instrument.id;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = false;
    }
  });
  return group;
}

// --- Materiales ------------------------------------------------------------

function steel(color: THREE.Color, rough = 0.28): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    metalness: 1.0,
    roughness: rough,
    envMapIntensity: 1.4, // refleja con fuerza el environment map (acero pulido)
  });
}
function matte(hex: string, rough = 0.85): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(hex),
    metalness: 0.05,
    roughness: rough,
    envMapIntensity: 0.6,
  });
}

// --- Archetipos ------------------------------------------------------------

type Archetype =
  | 'scalpel' | 'blade' | 'scissors' | 'ringForceps' | 'tweezers'
  | 'suturePack' | 'retractor' | 'gauze' | 'suction' | 'towelClamp'
  | 'cauteryPen' | 'saw' | 'generic' | 'syringe' | 'gauzeXray' | 'gauzePlain'
  | 'needleCounter' | 'drape' | 'salineCup';

const ARCHETYPE: Record<string, Archetype> = {
  'scalpel-3': 'scalpel',
  'blade-10': 'blade',
  'mayo-scissors': 'scissors',
  'metzenbaum-scissors': 'scissors',
  'kelly-forceps': 'ringForceps',
  'mosquito-forceps': 'ringForceps',
  'babcock-forceps': 'ringForceps',
  'needle-holder': 'ringForceps',
  'adson-forceps': 'tweezers',
  'suture-silk': 'suturePack',
  'suture-vicryl': 'suturePack',
  'retractor-farabeuf': 'retractor',
  'retractor-deaver': 'retractor',
  gauze: 'gauze',
  'suction-yankauer': 'suction',
  'towel-clamp': 'towelClamp',
  electrocautery: 'cauteryPen',
  'bone-saw': 'saw',
  'adson-plain': 'tweezers',
  'suture-monofilament': 'suturePack',
  'syringe-labeled': 'syringe',
  'syringe-unlabeled': 'syringe',
  'gauze-xray': 'gauzeXray',
  'gauze-plain': 'gauzePlain',
  'needle-counter': 'needleCounter',
  'drape-fenestrated': 'drape',
  'saline-cup': 'salineCup',
};

function fallbackArchetype(category: string): Archetype {
  switch (category) {
    case 'corte': return 'scalpel';
    case 'pinza': return 'ringForceps';
    case 'sutura': return 'ringForceps';
    case 'separador': return 'retractor';
    case 'consumible': return 'gauze';
    case 'aspiracion': return 'suction';
    default: return 'generic';
  }
}

const BUILDERS: Record<Archetype, (c: THREE.Color) => THREE.Group> = {
  scalpel: buildScalpel,
  blade: buildBlade,
  scissors: (c) => buildRinged(c, { jaw: 'straight', ratchet: false }),
  ringForceps: (c) => buildRinged(c, { jaw: 'curved', ratchet: true }),
  tweezers: buildTweezers,
  suturePack: buildSuturePack,
  retractor: buildRetractor,
  gauze: buildGauze,
  suction: buildSuction,
  towelClamp: (c) => buildRinged(c, { jaw: 'pointed', ratchet: true }),
  cauteryPen: buildCauteryPen,
  saw: buildSaw,
  generic: (c) => buildRinged(c, { jaw: 'straight', ratchet: false }),
  syringe: buildSyringe,
  gauzeXray: () => buildFoldedGauze(true),
  gauzePlain: () => buildFoldedGauze(false),
  needleCounter: buildNeedleCounter,
  drape: buildDrape,
  salineCup: buildSalineCup,
};

// --- Constructores concretos ----------------------------------------------

function buildScalpel(color: THREE.Color): THREE.Group {
  const g = new THREE.Group();
  const handleMat = steel(color, 0.35);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.011, 0.022), handleMat);
  handle.position.x = -0.02;
  // ranurado del mango (detalle)
  for (let i = 0; i < 6; i++) {
    const notch = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.013, 0.024), steel(color.clone().multiplyScalar(0.85), 0.4));
    notch.position.set(-0.075 + i * 0.008, 0, 0);
    g.add(notch);
  }
  const bladeMat = steel(new THREE.Color('#eef2f5'), 0.15);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.002, 0.02), bladeMat);
  blade.position.set(0.075, 0.002, 0);
  const bevel = new THREE.Mesh(new THREE.CylinderGeometry(0.0005, 0.011, 0.05, 3), bladeMat);
  bevel.rotation.z = Math.PI / 2;
  bevel.position.set(0.075, -0.002, 0);
  g.add(handle, blade, bevel);
  return g;
}

function buildBlade(color: THREE.Color): THREE.Group {
  const g = new THREE.Group();
  const mat = steel(new THREE.Color('#eef2f5'), 0.15);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.0015, 0.02), mat);
  const edge = new THREE.Mesh(new THREE.CylinderGeometry(0.0004, 0.01, 0.04, 3), mat);
  edge.rotation.z = Math.PI / 2;
  edge.position.y = -0.002;
  g.add(blade, edge);
  void color;
  return g;
}

interface RingedOpts { jaw: 'straight' | 'curved' | 'pointed'; ratchet: boolean; }

function buildRinged(color: THREE.Color, opts: RingedOpts): THREE.Group {
  const g = new THREE.Group();
  const mat = steel(color);
  const L = 0.2;

  for (const side of [-1, 1] as const) {
    // anilla para el dedo
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.004, 10, 20), mat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(-L * 0.44, 0, side * 0.016);
    g.add(ring);
    // vástago desde la anilla hasta el pivote
    const shank = new THREE.Mesh(new THREE.BoxGeometry(L * 0.5, 0.006, 0.005), mat);
    shank.position.set(-L * 0.17, 0, side * 0.009);
    shank.rotation.y = side * 0.05;
    g.add(shank);
  }

  // pivote / caja
  const pivot = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.016, 12), mat);
  pivot.rotation.x = Math.PI / 2;
  g.add(pivot);

  // mordazas
  for (const side of [-1, 1] as const) {
    const jawGeo: THREE.BufferGeometry =
      opts.jaw === 'pointed'
        ? new THREE.ConeGeometry(0.006, L * 0.4, 8)
        : new THREE.BoxGeometry(L * 0.4, 0.004, 0.004);
    const jaw = new THREE.Mesh(jawGeo, mat);
    if (opts.jaw === 'curved') {
      jaw.position.set(L * 0.2, side * 0.006, side * 0.003);
      jaw.rotation.z = side * 0.12;
    } else if (opts.jaw === 'pointed') {
      jaw.rotation.z = -Math.PI / 2 + side * 0.1;
      jaw.position.set(L * 0.22, 0, side * 0.004);
    } else {
      jaw.position.set(L * 0.2, 0, side * 0.003);
    }
    g.add(jaw);
  }

  if (opts.ratchet) {
    const ratchet = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.012, 0.003), mat);
    ratchet.position.set(-L * 0.28, -0.008, 0.012);
    g.add(ratchet);
  }
  return g;
}

function buildTweezers(color: THREE.Color): THREE.Group {
  const g = new THREE.Group();
  const mat = steel(color, 0.32);
  const L = 0.15;
  for (const side of [-1, 1] as const) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(L, 0.004, 0.004), mat);
    arm.position.set(0, 0, side * 0.006);
    arm.rotation.y = side * 0.06; // se juntan en la punta (+x)
    g.add(arm);
  }
  // unión trasera
  const joint = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.006, 0.016), mat);
  joint.position.set(-L * 0.5, 0, 0);
  g.add(joint);
  return g;
}

function buildSuturePack(color: THREE.Color): THREE.Group {
  const g = new THREE.Group();
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.008, 0.06), matte('#e8e2d0', 0.7));
  g.add(pack);
  // etiqueta de color según el hilo
  const label = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.009, 0.03), matte('#' + color.getHexString(), 0.6));
  label.position.set(0.01, 0.001, 0);
  g.add(label);
  // aguja curva metálica
  const needle = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.0012, 8, 16, Math.PI * 1.2), steel(new THREE.Color('#eef2f5'), 0.2));
  needle.position.set(-0.03, 0.006, 0.02);
  needle.rotation.x = Math.PI / 2;
  g.add(needle);
  return g;
}

function buildRetractor(color: THREE.Color): THREE.Group {
  const g = new THREE.Group();
  const mat = steel(color);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.008, 0.014), mat);
  handle.position.x = -0.02;
  g.add(handle);
  // pala/gancho curvo en el extremo
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.007, 0.05), mat);
  blade.position.set(0.06, 0, 0);
  const hook = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.03, 0.05), mat);
  hook.position.set(0.073, -0.015, 0);
  g.add(blade, hook);
  return g;
}

function buildGauze(color: THREE.Color): THREE.Group {
  const g = new THREE.Group();
  const cloth = matte('#f4f4ec', 0.95);
  // dos capas ligeramente desplazadas para aspecto de gasa doblada
  const a = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.08), cloth);
  const b = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.016, 0.075), cloth);
  b.position.set(0.006, 0.014, 0.006);
  b.rotation.y = 0.2;
  g.add(a, b);
  void color;
  return g;
}

// --- Consumibles de la sutura (medidas en metros reales) -------------------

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
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

/** Lámina de tela cuadrada algo arrugada, a la altura `y`. */
function clothSheet(side: number, y: number, mat: THREE.Material, phase: number): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(side, side, 14, 14);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position!;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / side;
    const z = pos.getZ(i) / side;
    const edge = Math.max(Math.abs(x), Math.abs(z)) * 2;
    pos.setY(i, y + (Math.sin(x * 19 + phase) * Math.sin(z * 15 - phase)) * 0.0007 - edge ** 6 * 0.0008);
  }
  geo.computeVertexNormals();
  return new THREE.Mesh(geo, mat);
}

/** Gasa de 7,5 × 7,5 cm doblada en capas; la radiopaca lleva el hilo azul que se ve en la radiografía. */
function buildFoldedGauze(xray: boolean): THREE.Group {
  const g = new THREE.Group();
  const side = 0.075;
  const cloth = matte('#f4f3ea', 0.95);
  cloth.map = weave(21);
  cloth.side = THREE.DoubleSide;
  // Capas algo descuadradas, para que en los bordes se cuenten una a una.
  for (let i = 0; i < 6; i++) {
    const sheet = clothSheet(side - 0.0006 * i, 0.0023 * i, cloth, i * 1.7);
    sheet.rotation.y = (i % 2 ? 1 : -1) * 0.016 * i;
    sheet.position.set(0.0004 * i, 0, i % 2 ? 0.0008 : -0.0008);
    g.add(sheet);
  }
  // El doblez: un canto redondeado; los otros tres lados quedan abiertos.
  const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, side * 0.98, 12, 1, true), cloth);
  fold.rotation.x = Math.PI / 2;
  fold.position.set(-side / 2, 0.0058, 0);
  g.add(fold);
  if (xray) {
    // Cinta radiopaca tejida en la capa de arriba: recta, ancha y azul, con su asa fuera.
    const blue = matte('#1d4fb8', 0.6);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(side * 0.96, 0.0012, 0.0045), blue);
    strip.position.set(0.002, 0.013, 0.008);
    strip.rotation.y = 0.08;
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.009, 0.0014, 6, 20), blue);
    loop.rotation.x = Math.PI / 2;
    loop.position.set(side / 2 + 0.008, 0.012, 0.0045);
    g.add(strip, loop);
  }
  return g;
}

/** Jeringa de 5 ml, solo por si no carga el GLB. */
function buildSyringe(): THREE.Group {
  const g = new THREE.Group();
  const clear = matte('#dbe7ee', 0.2);
  clear.transparent = true;
  clear.opacity = 0.55;
  const white = matte('#eef0f2', 0.5);
  const tube = (r: number, len: number, x: number, mat: THREE.Material) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 16), mat);
    m.rotation.z = Math.PI / 2;
    m.position.x = x;
    g.add(m);
  };
  tube(0.0072, 0.06, 0, clear);
  tube(0.003, 0.03, -0.043, white);
  tube(0.009, 0.003, -0.059, white);
  tube(0.011, 0.0025, -0.03, white);
  tube(0.0035, 0.01, 0.035, matte('#5fb98a', 0.5));
  tube(0.0005, 0.03, 0.055, steel(new THREE.Color('#dfe4e8'), 0.2));
  return g;
}

/** Contador de agujas abierto: caja amarilla, almohadilla oscura con agujas clavadas y tapa abatida. */
function buildNeedleCounter(): THREE.Group {
  const g = new THREE.Group();
  const shell = matte('#e7b913', 0.45);
  const foam = matte('#22262b', 0.95);
  const lidMat = matte('#f2d35a', 0.25);
  lidMat.transparent = true;
  lidMat.opacity = 0.6;
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  };
  box(0.1, 0.008, 0.044, shell, 0, 0.004, 0);
  for (const z of [-0.021, 0.021]) box(0.1, 0.006, 0.002, shell, 0, 0.011, z);
  for (const x of [-0.049, 0.049]) box(0.002, 0.006, 0.044, shell, x, 0.011, 0);
  box(0.092, 0.004, 0.038, foam, 0, 0.01, 0);
  // Casillas en dos filas de cinco.
  const slot = matte('#e9ecef', 0.8);
  for (let i = 0; i < 10; i++) {
    const x = -0.036 + (i % 5) * 0.018;
    const z = i < 5 ? -0.009 : 0.009;
    box(0.014, 0.0006, 0.015, matte('#3b4149', 0.9), x, 0.0122, z);
    box(0.003, 0.0004, 0.003, slot, x, 0.0126, z + 0.005);
  }
  const needle = new THREE.TorusGeometry(0.006, 0.0005, 6, 16, Math.PI * 0.75);
  const needleMat = steel(new THREE.Color('#e6eaee'), 0.2);
  for (const [x, z] of [[-0.036, -0.008], [-0.018, -0.008], [0, -0.008]] as const) {
    const n = new THREE.Mesh(needle, needleMat);
    n.rotation.x = -Math.PI / 2;
    n.position.set(x, 0.0132, z);
    g.add(n);
  }
  // Tapa abierta, apoyada sobre la mesa por detrás de la bisagra.
  box(0.1, 0.002, 0.034, lidMat, 0, 0.0145, -0.04).rotation.x = -0.18;
  const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.09, 8), shell);
  hinge.rotation.z = Math.PI / 2;
  hinge.position.set(0, 0.012, -0.0225);
  g.add(hinge);
  return g;
}

/** Paño fenestrado doblado: abertura redondeada con reborde adhesivo y las marcas de los pliegues. */
function buildDrape(): THREE.Group {
  const g = new THREE.Group();
  const rounded = <T extends THREE.Path>(path: T, w: number, h: number, r: number): T => {
    path.moveTo(-w / 2 + r, -h / 2);
    path.lineTo(w / 2 - r, -h / 2);
    path.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    path.lineTo(w / 2, h / 2 - r);
    path.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    path.lineTo(-w / 2 + r, h / 2);
    path.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    path.lineTo(-w / 2, -h / 2 + r);
    path.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    return path;
  };
  const ring = (w: number, h: number, r: number, hole: [number, number], depth: number, y: number, mat: THREE.Material) => {
    const shape = rounded(new THREE.Shape(), w, h, r);
    shape.holes.push(rounded(new THREE.Path(), hole[0], hole[1], 0.022));
    const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 6 });
    geo.rotateX(-Math.PI / 2);
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    g.add(m);
  };
  const cloth = matte('#2f7f86', 0.9);
  ring(0.27, 0.21, 0.008, [0.09, 0.065], 0.004, 0, cloth);
  ring(0.258, 0.198, 0.008, [0.09, 0.065], 0.003, 0.004, matte('#35898f', 0.9));
  ring(0.108, 0.083, 0.03, [0.09, 0.065], 0.0012, 0.007, matte('#dfe9e6', 0.6));
  const crease = matte('#25666c', 0.9);
  for (const x of [-0.084, 0.084]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.0016, 0.0006, 0.194), crease);
    m.position.set(x, 0.0072, 0);
    g.add(m);
  }
  return g;
}

/** Cápsula de acero de unos 6,5 cm de boca, con suero hasta dos tercios. */
function buildSalineCup(): THREE.Group {
  const g = new THREE.Group();
  const profile = [
    [0, 0], [0.022, 0], [0.027, 0.003], [0.031, 0.016], [0.0325, 0.036], [0.0345, 0.038], [0.033, 0.0395],
    [0.0308, 0.037], [0.029, 0.017], [0.025, 0.006], [0.02, 0.0035], [0, 0.0035],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const metal = steel(new THREE.Color('#8e979f'), 0.2);
  metal.side = THREE.DoubleSide;
  g.add(new THREE.Mesh(new THREE.LatheGeometry(profile, 40), metal));
  const water = matte('#a9d8ee', 0.05);
  water.transparent = true;
  water.opacity = 0.45;
  water.depthWrite = false;
  const surface = new THREE.Mesh(new THREE.CircleGeometry(0.0302, 40), water);
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = 0.027;
  g.add(surface);
  return g;
}

function buildSuction(color: THREE.Color): THREE.Group {
  const g = new THREE.Group();
  const mat = steel(color, 0.3);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 14), mat);
  shaft.rotation.z = Math.PI / 2;
  g.add(shaft);
  // punta curva (codo)
  const elbow = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.008, 10, 16, Math.PI / 2), mat);
  elbow.position.set(0.08, 0.02, 0);
  elbow.rotation.z = Math.PI;
  g.add(elbow);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.005, 0.04, 12), mat);
  tip.position.set(0.1, 0.04, 0);
  g.add(tip);
  return g;
}

function buildCauteryPen(color: THREE.Color): THREE.Group {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.13, 16), matte('#2c3138', 0.6));
  body.rotation.z = Math.PI / 2;
  g.add(body);
  const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.004, 0.05, 8), steel(new THREE.Color('#e9c04a'), 0.3));
  tip.rotation.z = Math.PI / 2;
  tip.position.x = 0.085;
  g.add(tip);
  // cable saliendo por detrás
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.065, 0, 0),
    new THREE.Vector3(-0.11, -0.005, 0.03),
    new THREE.Vector3(-0.14, 0, 0.08),
  ]);
  const cable = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.003, 8), matte('#1a1d22', 0.7));
  g.add(cable);
  void color;
  return g;
}

function buildSaw(color: THREE.Color): THREE.Group {
  const g = new THREE.Group();
  const mat = steel(color);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.014, 0.018), matte('#3a3f45', 0.6));
  handle.position.x = -0.06;
  g.add(handle);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.001, 0.03), steel(new THREE.Color('#dfe4e8'), 0.15));
  blade.position.set(0.045, 0, 0);
  g.add(blade);
  // dientes
  for (let i = 0; i < 14; i++) {
    const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.003, 0.006, 4), mat);
    tooth.rotation.x = Math.PI;
    tooth.position.set(0.0 + i * 0.0072, 0, -0.016);
    g.add(tooth);
  }
  return g;
}
