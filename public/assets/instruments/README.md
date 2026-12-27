# Modelos 3D de instrumentos (GLB)

Coloca aquí los ficheros `.glb` de los instrumentos y referéncialos desde
`src/engine/catalog.json` con el campo `glb`, por ejemplo:

```json
{ "id": "scalpel-3", "name": "Mango de bisturí nº3", "category": "corte", "glb": "assets/instruments/scalpel-3.glb" }
```

- La ruta es relativa a `/public` (sin barra inicial).
- Si `glb` falta o el modelo no carga, se usa automáticamente un modelo
  **procedural** según la `category`. Así el simulador es funcional desde el primer día.
- El `InstrumentFactory` tumba, escala y asienta el modelo automáticamente, y refuerza los reflejos
  PBR, así que no necesitas normalizarlo a mano. La escala de referencia es la **longitud del modelo
  procedural al que sustituye** (así la hoja de bisturí sigue siendo pequeña y la sierra grande);
  puedes forzarla con `glbLength` en metros. Además se limita la altura a 6 cm para que una pieza no
  tape la fila de atrás.
- Si la heurística lo tumba mal (pasa en piezas casi cúbicas), impón la orientación con
  `glbRotation: [x, y, z]` en radianes.

## Sets: varios instrumentos en un mismo fichero

Buena parte del instrumental libre se publica en **sets**: siete u ocho piezas alineadas dentro de
una única malla. No hace falta abrirlos en Blender — `scene/glbParts.ts` los separa solo. Basta con
que varios instrumentos compartan `glb` y cada uno indique su `glbPart` (índice desde 0, **en el
orden en que las piezas están alineadas en el fichero**):

```json
{ "id": "mayo-scissors", "glb": "assets/instruments/surgical_instrument.glb", "glbPart": 0 },
{ "id": "scalpel-3",    "glb": "assets/instruments/surgical_instrument.glb", "glbPart": 2 }
```

El fichero se descarga y se trocea **una sola vez**, aunque lo usen cinco instrumentos. Si el índice
no existe, se avisa por consola y esa pieza se queda con su modelo procedural.

Para averiguar qué número tiene cada pieza, carga el set y mira el orden de izquierda a derecha; si
te equivocas se nota al instante en la mesa.

## Atribución (obligatoria para CC-BY)

Añade el campo `credit`; aparecerá automáticamente en el panel **"Créditos de modelos"**:

```json
{
  "id": "bone-saw", "name": "Sierra ósea", "category": "traumatologia",
  "glb": "assets/instruments/bone-saw.glb",
  "credit": { "author": "normal|studio", "license": "CC BY 4.0",
              "url": "https://sketchfab.com/3d-models/surgical-saw-14fc8a0f46144779bb038e881e072f47" }
}
```

## Modelos propios (`propios/`)

Autoría propia: modelados por código en Blender 5.3 para este proyecto, sin copiar modelos, fotos ni
texturas de nadie. Las fotos de catálogo se miraron solo para medir. Se regeneran con (una llamada por
pieza; después, `cuantizar.mjs`):

```
blender-launcher --background --factory-startup --python scripts/blender/<script>.py -- <ruta absoluta>/<fichero>.glb [variante]
node scripts/blender/cuantizar.mjs public/assets/instruments/propios/*.glb
python -I scripts/blender/medir.py public/assets/instruments/propios/*.glb
```

Convenio (en `scripts/blender/comun.py`): metros a tamaño real, Y arriba, tumbado, puntas hacia +X y
anillas hacia −X, las curvas hacia +Z, origen en el centro, una pieza por GLB. Límites: 8.000
triángulos y 200 KB por pieza; el conjunto de la sutura, por debajo de 1,2 MB (hoy 0,92).

| Fichero | Instrumento | Script y variante | Triángulos | KB |
|---|---|---|---|---|
| `portaagujas.glb` | Mayo-Hegar 16 cm con insertos de carburo (anillas doradas) | `portaagujas` | 5.454 | 121 |
| `adson-con-dientes.glb` | Adson con dientes 1×2, 12 cm | `adson` | 4.934 | 107 |
| `adson-sin-dientes.glb` | Adson sin dientes, 12 cm | `adson` `sin-dientes` | 4.846 | 110 |
| `mosquito-curvo.glb` | Halsted-Mosquito curva, 12,5 cm | `hemostaticas` `mosquito` | 5.506 | 125 |
| `kelly-curva.glb` | Kelly curva, 14 cm | `hemostaticas` `kelly` | 5.390 | 118 |
| `tijera-mayo-recta.glb` | Tijera de Mayo recta, 17 cm | `tijeras` `mayo` | 3.116 | 64 |
| `tijera-metzenbaum.glb` | Tijera de Metzenbaum curva, 18 cm | `tijeras` `metzenbaum` | 3.080 | 62 |
| `separador-farabeuf.glb` | Separador de Farabeuf, 15 cm (una pieza del par) | `farabeuf` | 848 | 13 |
| `jeringa-etiquetada.glb` | Jeringa de 5 ml con aguja, «Anestésico local» | `jeringa` | 2.572 | 74 |
| `jeringa-sin-etiqueta.glb` | La misma, sin etiqueta | `jeringa` `sin-etiqueta` | 2.300 | 65 |
| `sutura-monofilamento.glb` | Sobre de nylon 3-0 con aguja 3/8 | `sutura` | 2.959 | 85 |
| `babcock.glb` | Babcock 16 cm | `anillas_resto` `babcock` | 6.890 | 135 |
| `pinza-campo.glb` | Pinza de campo de Backhaus, 11 cm, cerrada, puntas cruzadas | `anillas_resto` `backhaus` | 3.734 | 74 |
| `bisturi-mango-3.glb` | Mango de bisturí nº 3, 12,5 cm | `bisturi` `mango` | 752 | 26 |
| `hoja-10.glb` | Hoja nº 10 sobre su envoltorio abierto (10 cm) | `bisturi` `hoja` | 363 | 18 |
| `sutura-seda.glb` | Sobre de seda 3-0 | `sutura` `seda` | 3.063 | 88 |
| `sutura-vicryl.glb` | Sobre de Vicryl 3-0 | `sutura` `vicryl` | 3.007 | 87 |
| `separador-deaver.glb` | Separador de Deaver, hoja de 25 mm | `separador_aspirador` `deaver` | 620 | 9 |
| `aspirador-yankauer.glb` | Cánula de Yankauer, 27 cm | `separador_aspirador` `yankauer` | 3.520 | 65 |
| `electrobisturi.glb` | Lápiz de electrobisturí con pala y cable | `electrobisturi` | 2.348 | 49 |
| `sierra-osea.glb` | Sierra de Satterlee, 29 cm | `sierra` | 5.244 | 121 |
| `gasa.glb` | Gasa de 10 × 10 cm doblada | `gasa` | 5.040 | 97 |

Gasas (con y sin marca radiopaca), contador de agujas, paño fenestrado y cápsula de suero van en
código, en `src/scene/consumiblesSutura.ts`. Los GLB de antes se conservan.

### Receta

Piezas comunes: `comun.py` (mallas, materiales, textura de cepillado, exportación) y `anillado.py`
(anillas, vástagos, caja, remache, cremallera, mandíbulas y hojas).

- **Material.** Acero satinado: metal 1, color (0,27 · 0,28 · 0,30), rugosidad 0,27 con variación
  suave a lo largo (textura generada de 64×64 con semilla fija, proyectada en plano: una repetición
  cada 48 mm). Sin variación el acero parece plástico; con mucha, sucio. El dorado y los huecos
  oscuros son materiales aparte.
- **Biseles.** Caras planas con chaflán corto y modificador de normales ponderadas al exportar: la
  cara queda plana y el brillo se dobla solo en el canto.
- **Articulación de caja.** Pieza en huso con testas achaflanadas, ranura oscura sobre el lado macho,
  transiciones forjadas en el hembra y remache avellanado. La rama macho es más fina (`REBAJE`).
- **Cremallera.** Dos lengüetas con rampas complementarias, dientes en un material mate oscuro y un
  surco al pie de los de abajo.
- **Tijeras.** Cada rama es un solo sólido continuo (cuello y hoja), con hoja de lomo abombado, bisel
  y canto brillante.
- **Anillas.** Tubo sobre elipse de 32 × 25 mm exteriores, con arranque que engorda hacia el vástago.
- **Cuantización.** `cuantizar.mjs` deja posiciones en 16 bits y normales en 8 (−30 % de peso).

### Medidas (mm) y su origen

**P** = publicada por el fabricante · **F** = medida en píxeles sobre una foto de catálogo, escalada con
el largo (±0,5 mm; ±2 mm en anillas) · **E** = estimada, sin fuente.

Portaagujas. No se encontró una ficha con las medidas de un Mayo-Hegar **con** carburo: la geometría es
la del [FST 12004](https://finescience.com/en-US/mayo-hegar-needle-holder/12004-16), sin carburo y que
publica 15 cm, escalada a 16.

| Medida | Valor | Origen |
|---|---|---|
| Largo total | 160 | P, [KLS Martin 20-642-16-07](https://www.klsmartin.com/shop/en/products/product/20-642-16-07/) |
| Zona de presa | 14 | P, FST 12004 |
| Punta a articulación | 30 | F, FST 12004 |
| Caja de la articulación (ancho × largo × grueso) | 8,8 × 21,5 × 5,3, con los extremos fundidos en vástagos y mandíbulas | F |
| Mandíbulas juntas: ancho en la base y en la punta | 7,3 y 2 | E: algo más macizas que las de la foto (5 y 2), para que no parezca un Crile-Wood |
| Vástagos (ancho) | 4,8 a 3,5 | F |
| Anillas, exterior | 32 × 25 | F |
| Separación entre centros de anillas, cerrado | 36 | E |
| Cremallera: dos lengüetas solapadas, 3 dientes visibles de 1,35, paso 1,7 | — | F (número); medidas E |
| Inserto de carburo: placa de 13,5 con estriado cruzado de paso 0,9 y 0,26 de relieve | — | E: estrías más gruesas que las reales, para que se vean |
| Anillas y arranque dorados | — | Aspecto habitual de los de carburo: [ficha de distribuidor](https://vubu-medical.de/en/surgical-instruments/mayo-hegar-needle-holder-width-tungsten-carbid-inserts-16-0cm.html) |

Pinza de Adson, sobre la [FST 11027-12](https://finescience.com/adson-forceps-1x2-teeth/11027-12).

| Medida | Valor | Origen |
|---|---|---|
| Largo total | 120 | P |
| Punta (ancho × grueso) | 2 × 1,25, redondeada | E: el fabricante publica 1,5 × 2; ensanchada para separar los dos dientes |
| Cuello fino | 1,6–2 de ancho, 16 de largo | F |
| Ancho máximo del agarre | 11,9 | F/E |
| Zona estriada | de 27 a 70 desde la punta | F |
| Grueso de cada rama | 1,1–1,45 | F |
| Dientes (1 arriba, 2 abajo, separados 1,5 entre centros) | ≈2 de alto | E: mayores que los reales, para que se vean |
| Separación entre puntas en reposo | ≈8 | E |

Resto de la sutura. **T** = talla comercial habitual, no cotejada con una ficha concreta; lo demás de
estas piezas (anchos, gruesos, anillas, dientes) es **E**, estimado a ojo.

| Pieza | Medidas (mm) | Origen |
|---|---|---|
| Mosquito curva | largo 125, punta 1,1, presa 20 estriada entera | P, [FST 13009-12](https://www.finescience.com/en-US/halsted-mosquito-hemostats/13009-12); lo demás E |
| Kelly curva | largo 140, presa 22 estriada solo en la mitad distal. La punta mide 1,9 (la ficha dice 1,5) | P, [FST 13019-14](https://www.finescience.com/en-US/kelly-hemostats/13019-14); lo demás E |
| Mayo recta | largo 170; hoja de 3 de grueso, abierta 3,4° por rama, hojas montadas | T / E |
| Metzenbaum curva | largo 180; hoja fina y corta, vástagos largos | T / E |
| Farabeuf | largo 150; palas de 10,5 y 16 de ancho, 21 y 34 de fondo | T / E |
| Jeringa 5 ml | largo total 127 con aguja | E |
| Sobre de sutura | 100 × 62; aguja 3/8 de 19 mm, hilo de 75 cm (rotulado) | E |

Sin comprobar con un instrumentista. Las estrías van en geometría, sin textura. Con `abierto` tras la
ruta de salida, `portaagujas.py` genera las ramas abiertas; solo sirve para la hoja de revisión
(`docs/plan/capturas/piloto/cap.mjs` y `hoja.py`), no se publica.

### El resto del catálogo

Para generarlos por la cola de render (desde cualquier carpeta):

```
QUIEN=<nombre> RAM_MIN=1.2 ESPERA_MIN=30 node C:/Users/migue/videos-cortos/reel/pesado.mjs <ruta>/scripts/blender/lanzar.mjs "bisturi|hoja-10.glb|hoja"
```

`lamina.py` dibuja `docs/plan/instrumentos-resto.png` (todo el catálogo a la misma escala).

Largo total cotejado con ficha (los anchos, gruesos y detalles son estimados a ojo):

| Pieza | Medida | Ficha |
|---|---|---|
| Babcock | 16 cm | [KLS Martin 30-196-16-07](https://www.klsmartin.com/shop/en/products/product/30-196-16-07) |
| Backhaus | 11 cm | [KLS Martin 13-913-11-07](https://www.klsmartin.com/shop/en/products/product/13-913-11-07/) |
| Deaver | 25 mm de hoja, 30 cm | [Vubu](https://vubu-medical.de/en/surgical-instruments/deaver-retractor-width-25mm-30-0cm.html) |
| Yankauer | 27 cm | [UNICEF s0760800](https://supply.unicef.org/s0760800.html) |
| Satterlee | 29 cm, hoja de 21 | [MSF 77-04-29](https://unicat.msf.org/cat/product/14248) |

Sin ficha (talla habitual o estimado): mango nº 3, hoja nº 10, electrobisturí, gasa y sobres de sutura. La gasa
lleva el hilo radiopaco azul, como las de [Lohmann & Rauscher](https://www.lohmann-rauscher.com/en/products/or-products/setpack-or-dressing-materials-system/setpack-gauze-swabs-x-ray-detectable/)
(17 hilos, sulfato de bario); su trama se dibuja más gruesa que la real para que se vea.

## Modelos CC BY 4.0 verificados (descargables en Sketchfab)

Descarga (cuenta gratuita) con **"Download 3D model" → glTF/GLB**, guarda el `.glb` aquí y
añade `glb` + `credit` en el catálogo:

| id sugerido | Modelo · autor | Enlace |
|---|---|---|
| **set de 7 piezas (en uso)** · da `mayo-scissors` (0), `mosquito-forceps` (1), `scalpel-3` (2), `metzenbaum-scissors` (3) y `adson-forceps` (6); las piezas 4 (tijera curva de vendaje) y 5 (pinza de disección larga) siguen **libres** | SURGICAL INSTRUMENT · ferofluid | https://sketchfab.com/3d-models/surgical-instrument-2971a44d334b45ff926792e92a6bcee7 |
| set / decorado | Surgical instruments · Wenschel | https://sketchfab.com/3d-models/surgical-instruments-bd0ad0180f5148f1b3b331b8ebe6e494 |
| bandeja decorado | VR Surgical Tool Set · vaulted.dev | https://sketchfab.com/3d-models/vr-surgical-tool-set-c61f5a8aa3c14ec192428de4b1ad9c42 |
| `kelly-forceps` | Medical Forceps · Fhay.Alonso | https://sketchfab.com/3d-models/medical-forceps-46e4d6704bcb42d0a0ea907275e3c780 |
| `bone-saw` | Surgical Saw · normal\|studio | https://sketchfab.com/3d-models/surgical-saw-14fc8a0f46144779bb038e881e072f47 |
| `retractor-farabeuf` | Coupland Elevator · SDEO | https://sketchfab.com/3d-models/coupland-elevator-4578b63ca7bb445fa2f93919a58f7856 |

Buscar más (filtro descargable + CC BY/CC0 ya aplicado):
https://sketchfab.com/search?q=surgical+instrument&type=models&downloadable=true&licenses=322a749bcfa841b29dff1e8a1bb74b0b&licenses=7c23a1ba438d4306920229c12afcb5f9

## Fuentes de modelos ajenos (histórico: hoy todo el catálogo tiene modelo)

Con `glbPart`, **bajar un set rinde mucho más que buscar pieza a pieza**. Por orden de utilidad:

| Fuente | Licencia | Qué cubre de lo que falta |
|---|---|---|
| ~~[Surgical instruments · Wenschel](https://sketchfab.com/3d-models/surgical-instruments-bd0ad0180f5148f1b3b331b8ebe6e494)~~ | CC BY ✔ | **Ya descargado y exprimido: rindió UN instrumento.** Ver abajo |
| [Surgical_needle Holder · Mmmighty_Atom](https://sketchfab.com/3d-models/surgical-needle-holder-24864e4443df42f5b1439eea4631f136) | CC BY (confírmala en la página) | `needle-holder` suelto y específico |
| [Retractor V1 · Judith Solomon](https://sketchfab.com/3d-models/retractor-v1-39b64baa59fd4acfb8adf68fec0186de) | sin verificar | `retractor-deaver` (hecho para simulación de cesárea) |
| [Surgical instruments · KaDmiy](https://sketchfab.com/3d-models/surgical-instruments-ee7e2d11e3424227b2fbaa5f4df06299) | sin verificar | Otro set: fórceps, lanceta, tijera, sierra, gancho |
| [Surgical Instruments collection · Digital Surgery](https://sketchfab.com/3d-models/surgical-instruments-collection-46f5799ca36240efae3abec6e61d4c8a) | **CC BY-NC** ⚠ | Tijera, bisturí, clamps, separador y batea. **No comercial**: sirve para docencia, no si algún día se monetiza. Además son 614 k triángulos, hay que decimarlo |

Etiquetas para rebuscar: [forceps](https://sketchfab.com/tags/forceps) · [clamp](https://sketchfab.com/tags/clamp) ·
[surgicalinstrument](https://sketchfab.com/tags/surgicalinstrument) · [surgery](https://sketchfab.com/tags/surgery)

**Tres no existen como modelo libre** por más que se busque: `suction-yankauer`, `towel-clamp`
(Backhaus) y `electrocautery`. Son demasiado específicos. Para ellos, o se deja el procedural —que
para el aspirador y el electrobisturí ya se distingue bastante— o se genera uno con imagen→3D.

## Qué salió del set de Wenschel (y por qué tan poco)

El fichero original pesa **57 MB y 1,2 M de triángulos**, y su contenido real no es el que sugiere la
descripción: los «bisturíes» son **elevadores de periostio** (instrumental dental, no un mango
Bard-Parker), y ellos solos y las dos bateas se llevan **1,15 M de esos 1,2 M de triángulos**.
Lo demás son pinzas hemostáticas repetidas en rejilla, agujas de sutura curvas y dos ganchos finos.

Piezas extraídas a ficheros propios, con el material sustituido por acero liso (el original traía
atlas de 1024² innecesarios para una pieza cromada):

| Fichero | KB | Uso |
|---|---|---|
| `wenschel_hemostat.glb` | 105 | **`needle-holder`** — en uso |
| `wenschel_scissors.glb` | 79 | de reserva; ya hay tijeras mejores del otro set |
| `wenschel_suture_needle.glb` | 50 | de reserva. **No se usa a propósito**: las dos suturas se distinguen hoy por el color del hilo (seda negra, Vicryl violeta) y ponerles a ambas la misma aguja de acero las volvería idénticas |

El original **no está en `public/`**: se movió a `assets-originales/` en la raíz del proyecto. Vite
copia `public/` tal cual al build, así que dejarlo ahí habría metido 57 MB en cada despliegue para
usar 105 KB. No hace falta para nada más; si se borra, no se rompe nada.

## Compresión de los GLB

Los modelos del repositorio están comprimidos: **43,6 MB → 7,0 MB**. Eso llevó el despliegue de
GitHub Pages de 79,5 MB a 10,6 MB, que es la diferencia entre una primera visita interminable y una
razonable. Se hace con [glTF-Transform](https://gltf-transform.dev) v3 (la v4 pide un Node más
nuevo), y **el orden importa**:

```sh
npx @gltf-transform/cli@3 webp    entrada.glb  paso1.glb   # texturas a WebP
npx @gltf-transform/cli@3 meshopt paso1.glb    salida.glb  # geometría cuantizada + comprimida
```

Al revés no sirve: `webp` descomprime el meshopt que ya hubiera y el fichero acaba **más grande** que
antes de pasar por él.

Para que carguen hace falta el decodificador de meshopt, y por eso todo el proyecto pide el cargador
a `scene/gltf.ts` en lugar de hacerse un `new GLTFLoader()`. Sin él **los modelos no cargan**, no es
que se vean peor.

### `surgical_instrument.glb` va SIN comprimir, y tiene que seguir así

Comprimirlo lo deja en 187 KB, pero **rompe tres instrumentos**: salen como esquirlas puntiagudas en
vez de piezas alargadas. No es falta de precisión —probado con `--quantize-position 16` y
`--quantization-volume scene`, sale igual de roto—: es que ese fichero no es un instrumento sino un
**set**, y `glbParts.ts` lo trocea por los huecos entre piezas. La compresión reordena y suelda la
malla, y el troceo deja de encontrar los huecos donde estaban.

Cuesta 1,6 MB de los 7. Si algún día se quiere recuperar, hay que trocear el set en ficheros
separados **antes** de comprimir, no ajustar parámetros.

Los cuatro modelos de menos de 1 MB tampoco se comprimen: juntos suman 0,3 MB y no cambian nada.

## Otras fuentes
- **Poly Pizza** (https://poly.pizza) — modelos CC0 listos en GLB.
- Generación por IA (imagen → 3D) exportando a GLB.
