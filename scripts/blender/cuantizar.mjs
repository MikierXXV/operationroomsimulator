// node cuantizar.mjs <fichero.glb> ...  — reescribe en el sitio con KHR_mesh_quantization.
// Posiciones a 16 bits y normales a 8: el GLB baja un tercio sin que se vea. three.js lo lee tal cual.
import { readFileSync, writeFileSync } from 'node:fs';

const TIPO = { 5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array };
const N = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

for (const ruta of process.argv.slice(2)) {
  const b = readFileSync(ruta);
  const largoJson = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + largoJson).toString('utf8'));
  const bin = b.subarray(28 + largoJson);
  if (j.extensionsUsed?.includes('KHR_mesh_quantization')) continue;

  const leer = (i) => {
    const a = j.accessors[i];
    const v = j.bufferViews[a.bufferView];
    const T = TIPO[a.componentType];
    const n = N[a.type];
    const paso = v.byteStride ?? n * T.BYTES_PER_ELEMENT;
    const base = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const out = new T(a.count * n);
    for (let k = 0; k < a.count; k++) {
      const trozo = bin.subarray(base + k * paso, base + k * paso + n * T.BYTES_PER_ELEMENT);
      out.set(new T(new Uint8Array(trozo).buffer), k * n);
    }
    return out;
  };

  const vistas = [];
  const partes = [];
  let largo = 0;
  const vista = (datos, extra = {}) => {
    const bytes = Buffer.from(datos.buffer, datos.byteOffset, datos.byteLength);
    const relleno = (4 - (bytes.length % 4)) % 4;
    vistas.push({ buffer: 0, byteOffset: largo, byteLength: bytes.length, ...extra });
    partes.push(bytes, Buffer.alloc(relleno));
    largo += bytes.length + relleno;
    return vistas.length - 1;
  };

  // Caja común de todas las posiciones: una sola escala por fichero.
  const primitivas = j.meshes.flatMap((m) => m.primitives);
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of primitivas) {
    const a = j.accessors[p.attributes.POSITION];
    for (let e = 0; e < 3; e++) {
      min[e] = Math.min(min[e], a.min[e]);
      max[e] = Math.max(max[e], a.max[e]);
    }
  }
  const centro = min.map((v, e) => (v + max[e]) / 2);
  const escala = Math.max(...max.map((v, e) => (v - min[e]) / 2));

  const nuevos = [];
  const hechos = new Map();
  const poner = (i, clase) => {
    const clave = `${clase}:${i}`;
    if (hechos.has(clave)) return hechos.get(clave);
    const a = { ...j.accessors[i] };
    const datos = leer(i);
    delete a.byteOffset;
    if (clase === 'POSITION') {
      const out = new Int16Array(a.count * 4);
      for (let k = 0; k < a.count; k++) {
        for (let e = 0; e < 3; e++) out[k * 4 + e] = Math.round(((datos[k * 3 + e] - centro[e]) / escala) * 32767);
      }
      a.componentType = 5122;
      a.normalized = true;
      a.min = [0, 1, 2].map((e) => Math.round(((a.min[e] - centro[e]) / escala) * 32767));
      a.max = [0, 1, 2].map((e) => Math.round(((a.max[e] - centro[e]) / escala) * 32767));
      a.bufferView = vista(out, { byteStride: 8, target: 34962 });
    } else if (clase === 'NORMAL') {
      const out = new Int8Array(a.count * 4);
      for (let k = 0; k < a.count; k++) for (let e = 0; e < 3; e++) out[k * 4 + e] = Math.round(datos[k * 3 + e] * 127);
      a.componentType = 5120;
      a.normalized = true;
      a.bufferView = vista(out, { byteStride: 4, target: 34962 });
    } else {
      a.bufferView = vista(datos, { target: clase === 'indices' ? 34963 : 34962 });
    }
    nuevos.push(a);
    hechos.set(clave, nuevos.length - 1);
    return nuevos.length - 1;
  };

  for (const p of primitivas) {
    for (const k of Object.keys(p.attributes)) p.attributes[k] = poner(p.attributes[k], k);
    if (p.indices !== undefined) p.indices = poner(p.indices, 'indices');
  }
  for (const img of j.images ?? []) {
    const v = j.bufferViews[img.bufferView];
    img.bufferView = vista(Buffer.from(bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)));
  }
  // La escala va en un nodo hijo, para no pisar la transformación que ya tenga el nodo de la malla.
  for (const nodo of [...j.nodes]) {
    if (nodo.mesh === undefined) continue;
    j.nodes.push({ mesh: nodo.mesh, translation: centro, scale: [escala, escala, escala] });
    delete nodo.mesh;
    nodo.children = [...(nodo.children ?? []), j.nodes.length - 1];
  }
  j.accessors = nuevos;
  j.bufferViews = vistas;
  j.buffers = [{ byteLength: largo }];
  for (const campo of ['extensionsUsed', 'extensionsRequired']) j[campo] = [...(j[campo] ?? []), 'KHR_mesh_quantization'];

  let texto = Buffer.from(JSON.stringify(j), 'utf8');
  texto = Buffer.concat([texto, Buffer.alloc((4 - (texto.length % 4)) % 4, 0x20)]);
  const cabecera = Buffer.alloc(20);
  cabecera.write('glTF', 0);
  cabecera.writeUInt32LE(2, 4);
  cabecera.writeUInt32LE(28 + texto.length + largo, 8);
  cabecera.writeUInt32LE(texto.length, 12);
  cabecera.write('JSON', 16);
  const cabBin = Buffer.alloc(8);
  cabBin.writeUInt32LE(largo, 0);
  cabBin.write('BIN\0', 4);
  writeFileSync(ruta, Buffer.concat([cabecera, texto, cabBin, ...partes]));
  console.log(`${ruta}: ${b.length} → ${28 + texto.length + largo} bytes`);
}
