// Lanza los guiones de uno en uno (un solo Blender abierto) y cuantiza lo que sale.
// node lanzar.mjs '<guion>|<nombre.glb>[|variante...]' ...   Con la cola de render: videos-cortos/reel/pesado.mjs.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const aqui = path.dirname(fileURLToPath(import.meta.url));
const propios = path.resolve(aqui, '../../public/assets/instruments/propios');
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const abierto = () => /blender\.exe/i.test(spawnSync('tasklist', ['/FI', 'IMAGENAME eq blender.exe'], { encoding: 'utf8' }).stdout);
let fallos = 0;

for (const pedido of process.argv.slice(2)) {
  const [guion, nombre, ...variantes] = pedido.split('|');
  for (let i = 0; abierto() && i < 600; i++) await dormir(1000);
  if (abierto()) { console.log('Hay otro Blender abierto: no lanzo'); process.exit(2); }
  const registro = path.join(os.tmpdir(), `blender-${nombre}.log`);
  // Los .png (láminas) se escriben donde diga la variable LAMINAS.
  const salida = path.join(nombre.endsWith('.png') ? process.env.LAMINAS || os.tmpdir() : propios, nombre);
  fs.rmSync(registro, { force: true });
  spawnSync('blender-launcher', ['--background', '--factory-startup', '--python', path.join(aqui, 'correr.py'), '--',
    registro, path.join(aqui, `${guion}.py`), salida, ...variantes]);
  let texto = '';
  for (let i = 0; i < 240 && !/^FIN$/m.test(texto); i++) {
    await dormir(500);
    texto = fs.existsSync(registro) ? fs.readFileSync(registro, 'utf8') : '';
  }
  const bien = /^PIEZA /m.test(texto);
  console.log(bien ? texto.match(/^PIEZA .*$/m)[0] : `FALLO ${pedido}\n${texto.slice(-1500)}`);
  if (!bien) { fallos++; continue; }
  if (salida.endsWith('.glb')) spawnSync(process.execPath, [path.join(aqui, 'cuantizar.mjs'), salida], { stdio: 'inherit' });
}
for (let i = 0; abierto() && i < 60; i++) await dormir(1000);
process.exit(fallos ? 1 : 0);
