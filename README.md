# 🏥 Simulador de Quirófano · Mesa del Instrumentista

Simulador web donde preparas la **mesa del instrumentista** con los utensilios
correctos según la operación. Interacción por **reconocimiento de manos con la
webcam** (MediaPipe) o **ratón/táctil** como alternativa. 100 % en el navegador,
desplegable en **GitHub Pages** (sin backend).

La **sutura de herida cutánea** se juega completa: mesa auxiliar, recuento con un circulante, mesa de Mayo y
nota, en dos modos (**aprender** y **examen**). La colecistectomía y la apendicectomía son de elegir
instrumentos en una sola bandeja.

> **Es una práctica, no un protocolo.** Cada hospital prepara la mesa a su manera. Las reglas, sus fuentes y lo
> que es convención del juego están en [`DECISIONES.md`](DECISIONES.md).

## Stack
- **three.js** — escena 3D (quirófano, mesa, bandeja, instrumentos).
- **@mediapipe/tasks-vision** — detección de manos y gesto de pinza en el navegador.
- **Vite + TypeScript** — build y tipos compartidos.
- **Vitest** — tests de la lógica de operaciones.

## Arquitectura (módulos desacoplados por `src/types/contracts.ts`)
| Módulo | Carpeta | Responsabilidad |
|---|---|---|
| Escena 3D | `src/scene/` | Render, mesa, bandeja, instrumentos, raycast (`ISceneApi`) |
| Entrada | `src/input/` | Manos (`HandTracker`) + ratón (`MouseAdapter`) → `Pointer[]` |
| Interacción | `src/interaction/` | `GrabController`: coger/arrastrar/soltar (pegamento) |
| Motor | `src/engine/` | Operaciones de una bandeja (`OperationEngine`) y progreso |
| Motor de las dos mesas | `src/engine/mesa/` | Órdenes, recuento, imprevistos y nota sobre 100, sin DOM ni three.js |
| Datos de las dos mesas | `src/data/` | Operaciones, hospitales, instrumentos y fuentes, en JSON |
| UI | `src/ui/` | HUD: menú, checklist, resultado, estado de cámara |
| Partida de las dos mesas | `src/ui/mesa/` | Guía paso a paso, circulante, recuento y ventana de nota |

El puntero unificado (`Pointer`) hace que **manos y ratón alimenten la misma
lógica**.

## Añadir contenido

### Un hospital (otra forma de montar la mesa)
Crea `src/data/perfiles/<id>.json`, sin tocar código. Con `extiende` solo se escribe lo que cambia:

```json
{
  "formato": 1,
  "id": "mi-hospital",
  "nombre": "Mi hospital",
  "extiende": "generico",
  "mesas": { "mayo": { "espejo": [] } },
  "recuento": { "trasInterrupcion": "empezar" }
}
```

En cuanto hay más de un perfil, la tarjeta de la sutura enseña un desplegable «Hospital». Los objetos se mezclan campo
a campo; las listas se sustituyen enteras. Todos los campos, en el apartado 8 de `DECISIONES.md`.

### Una operación de las dos mesas
1. Crea `src/data/operaciones/<id>.json`, con `skin-suture.json` como modelo. Cada pieza lleva su `porque`; con
   `fuentes` vacío, el juego dice que es una convención.
2. Los instrumentos que falten y los rasgos de todos (anillas, curva, huella) van en `src/data/instrumentos.json`.
   Las fuentes, en `src/data/fuentes.json`.
3. Sale sola en el menú de niveles, en su sitio según `nivel`, con «Aprender» y «Examen». No hay que tocar código.

Si un fichero está mal, el error dice cuál y qué campo. `npm test` comprueba zonas, instrumentos y fuentes.

### Una operación de una bandeja
Se añade en `operations` de `src/engine/catalog.json`, sin tocar código.

## Desarrollo
```bash
npm install
npm run dev        # http://localhost:5173
npm test           # tests
npm run typecheck  # solo los tipos
npm run build      # typecheck + build de producción
npm run preview    # sirve dist/
```

En desarrollo se puede abrir una partida concreta:
`http://localhost:5173/?mesa=examen&semilla=3&imprevisto=paquete-corto` (o `jeringa-sin-etiqueta`, `interrupcion`).

> La webcam requiere **HTTPS** (o `localhost`). Sin cámara/permiso, cae a ratón.

## Despliegue en GitHub Pages

Publicado en https://mikierxxv.github.io/operationroomsimulator/ desde
[`MikierXXV/operationroomsimulator`](https://github.com/MikierXXV/operationroomsimulator).

El workflow `.github/workflows/deploy.yml` construye y publica en cada push a `main`. Sólo hace falta
tener puesto **Settings → Pages → Source: GitHub Actions**.

> El `base` de Vite se ajusta a `/operationroomsimulator/` en CI, y **tiene que coincidir con el
> nombre del repositorio**: si no, el sitio sale en blanco porque el HTML pide los assets de una ruta
> que no existe. Si renombras el repo, actualiza `vite.config.ts`.

La webcam necesita HTTPS, que Pages ya da. Cada visitante tiene que conceder el permiso; si lo
deniega, el juego cae a ratón y sigue siendo jugable.

## Añadir modelos 3D reales
Ver `public/assets/instruments/README.md`. Mientras no haya GLB, se usan
placeholders automáticos.
