# Decisiones: preparar la mesa como un instrumentista

Encargo e-40f961, fases 1 y 2. Escrito el 26-12-2026. **Propuesta: Migue aún no la ha aprobado.**
Cuando la apruebe, lo de aquí no se vuelve a discutir; si algo tiene que cambiar, se cambia aquí primero.

Boceto de las mesas: [`docs/plan/boceto-mesa.svg`](docs/plan/boceto-mesa.svg) (y su PNG).

## 1. Qué se construye

La sutura de herida cutánea completa, en este orden:

1. **Mesa auxiliar.** Se colocan paños, gasas, cortantes, líquidos e instrumental.
2. **Recuento inicial** con un circulante virtual.
3. **Mesa de Mayo.** Se pasa a ella lo de uso inmediato, en su sitio y bien orientado.
4. **Repaso y nota.**

El recuento va antes de montar la Mayo porque así lo hace la demostración de Eastwick College [F2], y el
protocolo de la PUCE también monta la Mayo a partir de la mesa principal ya armada [F3].

**Lo que hay que decirle al jugador.** Una sutura simple se hace a menudo con un set en una bandeja, sin
instrumentista ni dos mesas. MSD incluso indica que el cierre de una herida no exige condiciones estériles
completas, aunque lo que toca la herida sí debe ser estéril [F6]. La usamos porque es el ejercicio completo más
pequeño: enseña zonas, orden y recuento con pocas piezas.

Las otras dos operaciones siguen jugándose como hoy, sin cambios, hasta que se pasen al formato nuevo.

## 2. Piezas de la sutura

| Pieza | Cant. | Papel | Sitio | Modelo 3D |
|---|---|---|---|---|
| Portaagujas de Mayo-Hegar | 1 | obligatoria | Mayo, sutura | **Blender. Piloto difícil** |
| Pinza de Adson con dientes | 1 | obligatoria | Mayo, disección | **Blender. Piloto sencillo** |
| Tijera de Mayo recta | 1 | obligatoria | Mayo, corte | Blender |
| Pinza mosquito curva | 2 | opcional | Mayo, hemostasia | Blender |
| Sutura monofilamento no absorbible, con aguja | 1 | obligatoria | Mayo, sutura (vale también auxiliar, cortantes) | Blender, pieza simple |
| Jeringa con anestésico, **etiquetada**, con aguja | 1 | obligatoria | Mayo, primer uso | Blender, pieza simple |
| Gasas con marca radiopaca | 10 | obligatoria | Auxiliar, gasas | Código (procedural) |
| Contador de agujas | 1 | obligatoria | Auxiliar, cortantes | Código |
| Paño con abertura | 1 | obligatoria | Auxiliar, paños | Código |
| Cápsula con suero | 1 | obligatoria | Auxiliar, líquidos | Código |
| Mango nº 3 y hoja nº 10 | 1 + 1 | opcional | Auxiliar, cortantes | Se conserva lo actual |

De dónde sale la lista: MSD pide portaagujas, pinza con dientes, tijera, gasas estériles, paño con abertura,
anestésico local y, por lo común, un monofilamento no absorbible [F6]; el material docente del ACP coincide
en portaagujas, Adson-Brown con dientes, tijera de sutura, gasa y paño [F7]. El contador de agujas sale de
IFPN [F4]. **Los mosquitos no aparecen en esas dos listas de sutura:** por eso son opcionales, a confirmar
con un instrumentista. Hoy el catálogo pide seda; se cambia por el monofilamento.

No se indica ninguna dosis ni ningún fármaco concreto: la etiqueta dice «Anestésico local».

**Trampas.** Se retira la sierra ósea, que nadie elegiría. Cada una enseña algo:

| Trampa | Por qué no | Fuente |
|---|---|---|
| Adson sin dientes | Para manejar el borde de la piel, MSD indica solo pinza con dientes o gancho | F6 |
| Tijera de Metzenbaum | Es para disecar; el hilo se corta con la Mayo recta | F2 |
| Pinza de Kelly en vez de portaagujas | La aguja solo se sujeta bien con portaagujas | F6 |
| Gasa sin marca radiopaca | No se abre hasta terminar el recuento final y cerrar la piel | F5 |
| Jeringa sin etiqueta | La medicación se etiqueta y se verifica con el circulante | F2 |
| Separador de Farabeuf | No figura en el material de una sutura simple [F6, F7]. Puede variar: no es error grave | — |

**Modelos.** No encontré un Farabeuf ni una Adson de instrumental con licencia libre en Sketchfab. Hay un
posible portaagujas con licencia CC BY («Surgical_needle Holder», de Mmmighty_Atom), **sin revisar por dentro**.
Decisión: modelar en Blender las piezas metálicas de la sutura, para que compartan acero, escala y detalle y no
dependan de licencias. El Farabeuf también se rehace, porque hoy se ve un elevador dental. Los GLB
actuales se quedan en su sitio hasta que Migue dé por buenos los nuevos.

**Realismo (pedido por Migue el 26-12).** Los instrumentos se hacen en Blender y lo más reales posible, y no solo
los de la sutura: después se mejoran también los demás del catálogo. Las piezas marcadas «Código» en la tabla
pasan a Blender si al lado de las otras se ven peor.

**El juego sigue en 3D**, con la misma sala, las mismas mesas y el mismo motor (three.js). El boceto es solo un mapa
de zonas: nada de la partida se dibuja plano.

Las medidas de cada pieza se toman de la ficha de un fabricante y se apuntan, con su enlace, en
`public/assets/instruments/README.md`. Aquí no se dan porque no se han comprobado.

## 3. Zonas, orden y orientación

### Mesa auxiliar

| Zona | Qué va | Por qué | Fuente |
|---|---|---|---|
| Gasas, esquina superior | Las 10 gasas, con su banda hasta contarlas | Se agrupan por tamaño y se cuentan sin buscarlas | F1 |
| Cortantes, la otra esquina | Contador, sutura de reserva, bisturí | Juntos y a la vista: menos pinchazos y recuento más rápido | F1 |
| Instrumental | Lo metálico, para contarlo | Se ve entero; el circulante debe ver las puntas | F1, F2 |
| Paños | Paño con abertura | Apartado de lo que se va a contar | elección propia |
| Líquidos, junto al borde | Cápsula de suero | El circulante la llena sin pasar por encima del campo; luego se aparta del borde | F1 |

### Mesa de Mayo

De izquierda a derecha: **corte → disección → hemostasia → sutura**. Debajo, una franja horizontal para los
separadores (vacía en esta operación) y lo de **primer uso**: la jeringa, que después vuelve a la auxiliar.
Las cuatro zonas, su orden y la franja inferior son del protocolo de la PUCE [F3]; la jeringa, de AST [F1].

### Orientación

| Regla | Se puntúa | Fuente |
|---|---|---|
| Las anillas descansan sobre un paño enrollado, no colgando del borde | Sí; la pieza encaja sola en el rodillo | F1 |
| Las curvas miran todas al mismo lado | Sí | F1 |
| Cierre solo en el primer diente de la cremallera | No; se ve en el modelo y se explica | F1 |
| La Adson va tumbada, nunca colgada de un borde | Sí; tiene su hueco plano | F1 |
| Mangos hacia quien instrumenta y puntas hacia el paciente | Solo que **todas miren igual** | **Sin fuente que se haya podido abrir**: convención elegida, pregunta 1 del cuestionario |

### Dónde discrepan las fuentes

- **Orden.** La PUCE va de izquierda a derecha; la Universidad de São Paulo reparte la mesa en cuatro
  cuadrantes y depende de la mano del cirujano [F8]. Elegimos la fila, y **el orden en espejo vale lo mismo**.
- **Calibre.** El propio documento de la PUCE dice «de mayor a menor» en la teoría y «de menor a mayor» en el
  protocolo. No se puntúa.
- **Número par.** AST recomienda poner los instrumentos de la Mayo en número par. Con una mesa tan pequeña no lo
  exigimos; se cuenta como curiosidad.
- **Suturas.** La PUCE pone en la Mayo las que están en uso; AST las agrupa con los cortantes de la auxiliar.
  Aceptamos los dos sitios.

## 4. Recuento inicial

**10 gasas · 2 agujas (la de sutura y la de la jeringa) · 5 instrumentos** (portaagujas, Adson, tijera y
2 mosquitos). El número esperado **se calcula con lo que haya en las mesas**: sin mosquitos son 3 instrumentos;
con bisturí se suman un mango y una hoja, que cuenta como cortante. El contador, el paño y la cápsula se
comprueban, pero no entran en esos tres números.

| Regla | Fuente |
|---|---|
| Lo hacen dos personas, en voz alta y viendo las dos cada pieza | F4, F5, F9 |
| Siempre en el mismo orden: gasas, cortantes, varios, instrumentos | F4 |
| Las gasas se separan una a una | F4, F5, F10 |
| Un paquete con un número equivocado se aparta entero, sin corregirlo | F4, F10 |
| Se apunta al momento | F4, F5 |
| Si se interrumpe, se sigue desde la última pieza apuntada (varía, ver abajo) | F5 |

**Paquete de 10:** el hospital infantil de Dublín cuenta así las gasas de 10 × 10 [F5]; Cardiff exige grupos
de 5 [F9] e IFPN pone los múltiplos de 5 como ejemplo [F4]. Diez en dos grupos de cinco encaja con todos.

**Tras una interrupción.** Dublín sigue desde la última pieza apuntada [F5]; Cardiff empieza de nuevo [F9]. De
serie se sigue, y empezar de nuevo también vale. El perfil de un hospital puede exigir una de las dos.

**Qué se cuenta varía.** Dublín lo cuenta todo en cualquier operación [F5]. AORN deja que cada centro defina
los detalles, pero pide contar los instrumentos al menos una vez antes de empezar en el caso que comenta [F11].
La OMS pide confirmar gasas y agujas, y también instrumentos si hay cavidad abierta [F12]. Para una sutura contamos
los tres grupos, porque es lo que se quiere practicar.

**Cómo se juega.** El jugador señala las piezas una a una, se iluminan y el circulante las apunta en la pizarra.
Al acabar cada grupo dice el total con botones − y +. No hace falta voz. El recuento durante la operación
y el final quedan para la operación en marcha.

## 5. Los dos modos

| | Aprender | Examen |
|---|---|---|
| Zonas de la Mayo | Dibujadas y rotuladas | Solo el rodillo y la franja inferior |
| Nombres | Visibles; se pueden ocultar | Ocultos; pedir uno no está disponible |
| Guía | Un paso cada vez, con su porqué y su fuente | Solo el encargo inicial |
| Errores | Se explican al momento, sin restar | No se avisa hasta el final |
| Imprevistos | Ninguno en la primera partida | Uno, elegido al azar |
| Termina | Al completar los pasos | Solo con «He terminado» |
| Guarda | «Aprendida», sin nota | Nota desglosada y tiempo |

El cierre automático actual delata que la mesa está bien: **en el formato nuevo no existe**.

**Girar una pieza, igual con mano, ratón y dedo:** la última pieza señalada enseña dos botones, «Girar» y
«Mirar». Cada giro son 180°. En el teclado, la R. No se usa la torsión de la muñeca, porque la cámara la lee mal.

## 6. Nota del examen (sobre 100)

| Parte | Puntos | Cálculo |
|---|---|---|
| Selección | 30 | 30 × máx(0, obligatorias puestas − trampas puestas) / obligatorias |
| Zona | 25 | 25 × piezas en un sitio válido / (obligatorias + opcionales puestas) |
| Orden | 10 | 10 × parejas bien ordenadas / parejas posibles; se toma lo mejor entre normal y espejo |
| Orientación | 10 | 5 si todos los mangos miran igual, 5 si todas las curvas miran igual |
| Recuento | 25 | 8 gasas + 8 cortantes + 6 instrumentos + 3 por seguir el orden |

- Las cantidades se cuentan por pieza de la tabla del apartado 2, no por unidad: las 10 gasas son una pieza.
- Orden: cuentan las piezas de las cuatro zonas de la Mayo, y solo las parejas de zonas distintas. Si no hay
  ninguna pareja, 0 puntos.
- Orientación: si faltan los mosquitos, los 5 puntos de las curvas se suman a los de los mangos.
  Con menos de dos piezas con anillas, 0.
- Se redondea una sola vez, al final.
- **Aprobado: 80 o más, sin fallos graves.** Son graves: que falte una obligatoria, una jeringa sin etiqueta en la
  mesa, dar por bueno un paquete de gasas con un número equivocado o cerrar con un recuento que no cuadra.
- El tiempo se enseña y se guarda, pero **no da ni quita puntos**: premiar la prisa enseñaría lo contrario.
- Pesos y aprobado son decisión de diseño, no un criterio profesional, y así se dice en la pantalla de nota.

## 7. Diversión

1. **El circulante.** Un personaje con texto breve: canta el recuento, apunta y suelta alguna broma *entre*
   pasos. Nunca bromea con un fallo de seguridad ni sobre pacientes.
2. **Imprevistos.** Un paquete con 9 gasas, una jeringa sin etiquetar o una interrupción a mitad del recuento.
   Salen de una semilla que se ve en el resultado, para repetir la misma partida o retar a alguien.
3. **Insignias**, solo por hacerlo bien: «Cuentas claras», «Todo en su sitio», «A la primera».

Un interruptor «Sin bromas» quita lo primero y lo tercero. Descartado: cuenta atrás, vidas, sangre,
ranking en línea y música.

## 8. Datos: ampliar sin tocar código

- `src/data/operaciones/<id>.json`: una operación.
- `src/data/perfiles/<id>.json`: cómo lo hace un hospital (mesas, zonas, orden, orientación, reglas de recuento).
  `generico.json` es el de serie; otro perfil declara `"extiende": "generico"` y solo lo que cambia.
- `src/data/instrumentos.json`: instrumentos nuevos. Los 18 actuales siguen en `catalog.json`.
- `src/data/fuentes.json`: las fuentes del apartado 13. Cada `porque` cita una o lleva `"fuente": null`,
  y entonces la pantalla dice «Convención elegida para este juego».

Se cargan con `import.meta.glob`: añadir un fichero basta. Un test valida que existan zonas, instrumentos y
fuentes citadas, y que cada pieza quepa en su zona. Las coordenadas van de 0 a 1 dentro de cada mesa.

Una operación:

```json
{
  "formato": 2,
  "id": "skin-suture",
  "perfil": "generico",
  "piezas": [
    {
      "instrumento": "needle-holder", "cantidad": 1, "papel": "obligatoria",
      "zona": "mayo.sutura", "acepta": [], "cuenta": "instrumento",
      "porque": { "texto": "Es la única pieza que sujeta la aguja con firmeza.", "fuente": "F6" }
    },
    {
      "instrumento": "suture-monofilament", "cantidad": 1, "papel": "obligatoria",
      "zona": "mayo.sutura", "acepta": ["auxiliar.cortantes"], "cuenta": "cortante",
      "porque": { "texto": "Lista para montarla en el portaagujas.", "fuente": "F3" }
    },
    {
      "instrumento": "adson-plain", "cantidad": 1, "papel": "trampa", "grave": false,
      "porque": { "texto": "Para el borde de la piel se usa la de dientes.", "fuente": "F6" }
    }
  ],
  "pasos": ["auxiliar", "recuento", "mayo", "repaso"],
  "imprevistos": ["paquete-corto", "jeringa-sin-etiqueta", "interrupcion"]
}
```

Un perfil:

```json
{
  "formato": 1,
  "id": "generico",
  "nombre": "Genérico",
  "mesas": {
    "mayo": {
      "rodillo": true,
      "zonas": {
        "corte":      { "rotulo": "Corte",      "rect": [0.02, 0.10, 0.23, 0.63], "orden": 1 },
        "diseccion":  { "rotulo": "Disección",  "rect": [0.26, 0.10, 0.23, 0.63], "orden": 2 },
        "hemostasia": { "rotulo": "Hemostasia", "rect": [0.50, 0.10, 0.23, 0.63], "orden": 3 },
        "sutura":     { "rotulo": "Sutura",     "rect": [0.74, 0.10, 0.24, 0.63], "orden": 4 },
        "primer-uso": { "rotulo": "Primer uso", "rect": [0.02, 0.75, 0.96, 0.22] }
      }
    }
  },
  "orientacion": { "mangos": "quien-instrumenta", "exigir": "coherencia", "curvas": "mismo-lado" },
  "ordenEspejoValido": true,
  "recuento": { "orden": ["gasa", "cortante", "varios", "instrumento"], "gasasPorPaquete": 10, "trasInterrupcion": "cualquiera" }
}
```

`rect` es `[x, y, ancho, alto]`. Zona sin sitio en el rodillo: sin `orden`.

**Una pieza no es un instrumento.** Hoy la escena usa el id del instrumento como clave y no admite dos iguales.
Cada unidad pasa a tener su id (`mosquito-forceps#1`, `#2`).

**Lo que se deja preparado, sin construirlo.** Las acciones del motor son órdenes con nombre (`colocar`, `girar`,
`contar`): mañana las puede dar la voz. Las medidas van en metros, como pide la realidad aumentada. Y con
operaciones como datos, llegar a 8-10 es escribir ficheros y modelar piezas.

## 9. Progreso guardado

- La clave actual, `operationsimulator.progress.v1`, **no se borra ni se reescribe con otro formato**. Las dos
  operaciones antiguas la siguen usando.
- La sutura nueva guarda en `operationsimulator.progress.v2`: aprendida, mejor examen, desglose, semilla y últimos 10.
- La marca antigua de la sutura se enseña aparte: «Antes, solo selección: 100». No cuenta como examen
  aprobado, porque medía otra cosa.
- Si v2 está dañado o no se puede escribir, se juega igual y v1 queda intacto.

## 10. Aviso de práctica orientativa

En la primera partida y siempre desde «Acerca de»:

> **Esto es una práctica, no un protocolo.** Cada hospital prepara la mesa a su manera, y manda la de tu
> centro. Aquí se enseña una forma genérica, basada en guías que puedes consultar. No sirve para
> decidir sobre un paciente ni acredita formación.

## 11. Listón visual y lista de comprobación

**Un instrumento está bien si** un instrumentista lo reconoce sin el nombre, y además:

- Portaagujas: mandíbula corta y ancha con estrías, articulación, cremallera de varios dientes y dos anillas
  abiertas. No se confunde con el mosquito.
- Adson: mango ancho, punta estrecha y dientes que encajan, visibles en la vista cercana.
- Acero satinado con reflejos suaves, cantos con bisel y nada flotando ni atravesado.
- Comparado con la foto de una ficha de fabricante, coinciden proporciones, articulación, cremallera, estrías y brillo.
  El detalle fino (estrías, cepillado del acero) puede ir en texturas horneadas en vez de en triángulos.
- Peso de partida: 8.000 triángulos y 200 KB por GLB; toda la sutura, menos de 1,2 MB. Si el piloto se ve poco real
  por ese límite, se sube y se apunta aquí el nuevo, midiendo que el móvil siga fluido. Manda el realismo.
- Tamaño en pantalla en la mesa activa: el portaagujas mide al menos **150 px en 1366×768** y **100 px en
  844×390**. Son objetivos de diseño.

**Encuadre.** La cámara enseña de cerca **una mesa cada vez**, la del paso actual, con un botón para ver las dos.
Es lo que permite piezas grandes también en el móvil.

**Lista del QA** (PC a 1366×768 y 1920×1080; móvil a 844×390 y 667×375):

- [ ] El panel no tapa «Usar manos» y se llega a la última operación del menú.
- [ ] Nada importante queda bajo el panel, la webcam o el borde.
- [ ] Todo botón mide 44 px o más en móvil; las letras, 12 px o más.
- [ ] Los nombres se muestran y se ocultan, y no se pisan.
- [ ] Coger, soltar, girar y mirar funcionan con mano, ratón y dedo.
- [ ] Una partida perfecta da 100; en espejo, también 100; sin opcionales, también 100.
- [ ] Cada trampa y cada imprevisto se prueban una vez, y cada fallo grave impide aprobar.
- [ ] El examen no da pistas: ni nombres, ni colores, ni cierre automático.
- [ ] Todo porqué enseña su fuente o dice que es una convención.
- [ ] Con un v1 real guardado, las marcas antiguas siguen ahí después de jugar.
- [ ] Apendicectomía y colecistectomía se juegan como antes.
- [ ] Se añade un perfil de prueba solo con un JSON y el juego lo aplica.
- [ ] Sin cámara se puede jugar entero. Con «reducir movimiento», no hay animaciones largas.
- [ ] Consola sin errores, tests y build en verde, créditos completos.

## 12. Cuestionario para instrumentistas

Para 3-5 personas de hospitales distintos, con el boceto delante. No pide nombre ni datos de pacientes.

1. En la Mayo, ¿hacia dónde pones los mangos y hacia dónde las puntas? ¿Por qué?
2. ¿Ordenas de izquierda a derecha? ¿Qué va primero? ¿Cambia si el cirujano es zurdo?
3. ¿Qué quitarías o añadirías en una sutura de herida cutánea? ¿Pones mosquitos? ¿Cuántos?
4. ¿Montas dos mesas para esto o basta una bandeja?
5. ¿Dónde dejas la sutura abierta, el bisturí y la jeringa?
6. ¿Qué cuentas en una sutura así, en qué orden y con quién? ¿Cuántas gasas trae el paquete?
7. Si el paquete trae una de menos, ¿qué haces exactamente?
8. ¿Qué error ves más en quien empieza? ¿Cuál te parece grave?
9. Al ver los instrumentos del juego, ¿cuál no reconocerías o está mal hecho?
10. ¿Qué te haría recomendarlo a un estudiante? ¿Y qué te haría cerrarlo?

Una respuesta que contradiga el perfil genérico no lo cambia sola: con dos o más coincidentes se revisa; con
una, se apunta como variante de hospital.

## 13. Fuentes

Todas abiertas y leídas el 26-12-2026, en la parte que se cita.

| | Fuente | Qué sostiene aquí |
|---|---|---|
| F1 | [AST, Establishing the Sterile Field (rev. 2019)](https://www.ast.org/uploadedFiles/Main_Site/Content/About_Us/Guidelines%20Establishing%20the%20Sterile%20Field.pdf) | Auxiliar por secciones; gasas y cortantes en esquinas; líquidos al borde; rodillo; curvas; primer diente; jeringa en la Mayo |
| F2 | [JOMI 564, Eastwick College (2026)](https://jomi.com/article/564/setup-for-an-open-cholecystectomy-eastwick-college-ramsey-nj/transcript) | Demostración para otra cirugía: contar antes de montar la Mayo, etiquetar, Mayo recta para el hilo |
| F3 | [PUCE, Ecuador, trabajo de titulación (2026)](https://repositorio.puce.edu.ec/bitstreams/12a697e8-d9be-4e35-af66-1b58bbc09c2a/download) | Zonas de la Mayo y su orden. Es un trabajo de estudiante, no una norma |
| F4 | [IFPN 1002, Surgical Count](https://www.ifpn.world/application/files/5616/4120/4528/1002_Surgical_Count_.pdf) | Dos personas, orden, múltiplos de 5, contador, paquetes erróneos |
| F5 | [Children's Health Ireland, recuento (2020)](https://childrenshealthireland.ie/documents/1122/Theatre-SOP-Swab-Sharps-Instruments-Count-Dec-2020.pdf) | Procedimiento de hospital que cita a EORNA (2015): paquetes de 10, interrupciones, gasa blanca al final |
| F6 | [Manual MSD, sutura simple](https://www.msdmanuals.com/professional/injuries-poisoning/how-to-care-for-wounds-and-lacerations/how-to-repair-a-laceration-with-simple-interrupted-sutures) | Material y para qué sirve cada pieza |
| F7 | [ACP, taller de sutura (2025)](https://annualmeeting.acponline.org/sites/default/files/documents/educational-program/handouts2025/2025_handout_suturing.pdf) | Lista de material |
| F8 | [USP, Instrumental cirúrgico (2011)](https://revistas.usp.br/rmrp/article/download/47319/51055/57095) | Alternativa en cuadrantes |
| F9 | [Cardiff and Vale UHB, recuento (2024)](https://cavuhb.nhs.wales/files/policies-procedures-and-guidelines/patient-safety-and-quality/s-patient-safety/swab-instrument-and-needle-count-policy-amp-procedure-pdf/) | Dos personas, en voz audible, grupos de 5 |
| F10 | [Hospital La Paz, en Enfermería Global (2005)](https://revistas.um.es/eglobal/article/download/469/452/2075) | Gasas una a una; paquete erróneo fuera. Fuente española, antigua |
| F11 | [AORN, 5 preguntas sobre recuento (2026)](https://www.aorn.org/article/5-retained-surgical-items-questions-answered) | Qué se cuenta lo concreta cada centro; recuento de base |
| F12 | [OMS, manual de la lista de verificación (2009)](https://www.leapfroggroup.org/sites/default/files/Files/WHO_SafeSurgeryChecklistImplementationManual.pdf) | Confirmar en voz alta gasas y agujas; instrumentos con cavidad abierta |

**No se pudieron abrir y no se usan:** la guía completa de AORN (de pago), el documento original de EORNA, la guía larga de
la OMS y el PDF de la UNAM. En la web de la AEEQ no encontré un documento abierto sobre la disposición de la mesa.

---

# Fichas de ejecución

**Orden:** T1 y T2 → **PARADA 1** → T3 y T5 → T6 → T7 → **PARADA 2**. T4 puede ir en paralelo con T1 y T2.

| Tarea | Depende de | Quién la mira |
|---|---|---|
| T1 Encuadre, paneles y nombres | — | QA |
| T2 Piloto: portaagujas y Adson | — (se enseña con T1 hecho) | **Migue, PARADA 1** |
| T4 Datos y motor | — | QA |
| T3 Resto de instrumentos | PARADA 1, T4 | QA |
| T5 Las dos mesas en la escena | PARADA 1, T1, T4 | QA |
| T6 Pantallas, recuento y progreso | T5 | QA |
| T7 Comprobación final | T3, T6 | **Migue, PARADA 2** |

**Rama (pedido por Migue el 26-12).** Todo se hace en la rama local `mesa-instrumentista`, creada desde la principal al
empezar. La principal no se toca. Commits locales en esa rama, uno por tarea y solo con sus ficheros; al ser una carpeta
compartida, nadie cambia de rama. Ni push ni unión a la principal sin el permiso expreso de Migue, tras la PARADA 2.

Normas para todas: reclamar los ficheros antes de tocarlos; sin dependencias nuevas; los tests que ya existen siguen en verde y no se relajan para que pasen.

### T1 · Encuadre, paneles, nombres y vista cercana

- **Objetivo.** Que en PC y en móvil horizontal se vea y se alcance todo, y los instrumentos se vean más grandes.
- **Ficheros.** `src/styles.css`, `src/ui/Hud.ts`, `src/ui/InstrumentInspector.ts`, `src/scene/SceneManager.ts`,
  `src/scene/layout.ts` y sus tests, `src/main.ts`.
- **Qué hacer.** El menú tapa «Usar manos» porque, con 500 px de alto o menos, `.hud-panel` va centrado y mide
  `100dvh − 24px`: empieza a 12 px, encima de la barra. Anclarlo bajo la barra, con su altura descontada, y que
  se note que hay más abajo. Acercar la cámara. Botón «Nombres» que muestra u oculta todos los rótulos
  (hoy solo sale el de la pieza señalada). En el visor, acercar y alejar con rueda, dos dedos y botones.
- **No tocar.** Motor, catálogo, modelos, detección de manos.
- **Aceptación.** A 844×390 y 667×375, «Usar manos» queda libre y se llega al nivel 3. Los nombres no se pisan. Las piezas
  crecen un 30 % o más en pantalla sin romper `layout.test.ts` ni la puntería.
- **Comprobar.** `npx vitest run src/scene src/ui`, `npm run typecheck` y capturas antes/después en los cuatro
  tamaños de la lista del QA.

### T2 · Piloto: portaagujas y Adson con dientes → PARADA 1

- **Objetivo.** Fijar el listón con una pieza difícil y una sencilla.
- **Ficheros.** `scripts/blender/` (nuevo; `comun.py` y un script por pieza), `public/assets/instruments/propios/`
  (nuevo), las entradas `needle-holder` y `adson-forceps` de `catalog.json`, y `public/assets/instruments/README.md`.
- **Qué hacer.** Blender sin ventana, por Python y de una en una. Medidas de la ficha de un fabricante, con enlace. Quitar
  el `glbPart` y el `credit` antiguos de esas dos entradas al cambiar el GLB, y anotar la autoría propia.
- **No tocar.** `src/scene/**`, otros instrumentos, los GLB actuales.
- **Aceptación.** Cumple el listón del apartado 11. Al apagar el GLB sigue saliendo el modelo por código.
- **Comprobar.** Lámina con cada pieza de cerca y de lejos, y capturas **en la mesa real** a 1366×768 y 844×390, con T1 puesto.
- **PARADA 1.** Migue ve la lámina y las capturas, al lado de cómo estaban. Sin su visto bueno no empieza ni T3 ni T5.

### T3 · Resto de instrumentos

- **Objetivo.** Todas las piezas y trampas de la sutura, y el Farabeuf de verdad.
- **Ficheros.** `scripts/blender/` y `propios/`; campos de modelo en `catalog.json` y en `src/data/instrumentos.json`;
  `src/scene/instrumentModels.ts` para gasas, contador, paño y cápsula; el README de instrumentos.
- **Piezas.** En Blender: tijera de Mayo recta, mosquito curvo, sobre de sutura, jeringa con y sin etiqueta, Adson sin
  dientes y Farabeuf. Metzenbaum y Kelly conservan su GLB si pasan el listón; si no, se rehacen.
- **No tocar.** Las dos del piloto, `SceneManager.ts`, la interfaz.
- **Aceptación.** El listón del apartado 11. Se distinguen a simple vista: Mayo y Metzenbaum, mosquito y portaagujas,
  las dos Adson, las dos gasas y las dos jeringas. Menos de 1,2 MB en total.
- **Comprobar.** Una lámina con todas juntas a la misma escala; un subagente las nombra sin ver los rótulos.

### T4 · Datos y motor de la mesa

- **Objetivo.** Las reglas de los apartados 2 a 8, sin pantalla ni three.js.
- **Ficheros.** Nuevos: `src/data/**` y `src/engine/mesa/` (`tipos.ts`, `cargar.ts`, `MotorMesa.ts`, `puntuar.ts`,
  `recuento.ts` y sus tests).
- **Qué hacer.** Órdenes `colocar`, `retirar`, `girar`, `contar`, `declararTotal`, `rechazarPaquete` y `terminar`.
  Imprevistos con semilla. Reloj inyectable, como en `OperationEngine`. Perfiles con `extiende`.
- **No tocar.** `OperationEngine.ts`, `Progress.ts`, `catalog.json`, `contracts.ts`.
- **Aceptación.** Hay test para: partida perfecta 100, espejo 100, sin opcionales 100, cada trampa, cada fallo grave,
  cada imprevisto, mesa vacía sin errores y recuento que cambia con las opcionales. Un JSON mal escrito falla con un
  mensaje que dice fichero y campo. Un perfil de prueba cambia el orden sin tocar código.
- **Comprobar.** `npx vitest run src/engine` y `npm run typecheck`.

### T5 · Las dos mesas en la escena

- **Objetivo.** Colocar y girar piezas en la auxiliar y la Mayo, con mano, ratón y dedo.
- **Ficheros.** `src/scene/SceneManager.ts`, `src/scene/layout.ts` y tests, `src/scene/mesas.ts` (nuevo),
  `src/interaction/GrabController.ts`, `src/types/contracts.ts`.
- **Qué hacer.** Mesas y zonas leídas del perfil. Varias unidades del mismo instrumento. Rodillo con huecos.
  Cámara por mesa y vista de las dos. Botones «Girar» y «Mirar» y tecla R. En aprender, rótulos de zona; en examen, no.
- **No tocar.** `src/engine/**`, `src/data/**`, `src/ui/**`, modelos. Las operaciones antiguas usan la escena de siempre.
- **Aceptación.** Las piezas alcanzan el tamaño del apartado 11 en las dos mesas. Con dos mosquitos, cada uno se
  coge y se gira por separado. Si una zona está llena, la pieza vuelve a su sitio y se avisa.
- **Comprobar.** `npx vitest run src/scene`, y capturas de cada mesa en PC y móvil comparadas con el boceto.

### T6 · Pantallas, recuento, nota y progreso

- **Objetivo.** La partida completa en los dos modos.
- **Ficheros.** Nuevos: `src/ui/mesa/**`, `src/engine/ProgresoMesa.ts` y su test. Cambios: `src/main.ts`, `src/ui/Hud.ts`
  (elegir modo y marca antigua), `src/styles.css`.
- **Qué hacer.** Guía con porqué y fuente, recuento con el circulante, examen sin pistas, nota desglosada con «qué
  repasar», aviso del apartado 10, bromas, imprevistos, insignias e interruptor «Sin bromas».
- **No tocar.** `src/engine/mesa/**`, `src/scene/**`, `src/data/**`, `Progress.ts`. Si falta algo ahí, se pide.
- **Aceptación.** Partida de principio a fin en ambos modos con ratón y con dedo. La clave v1 queda idéntica, byte a byte,
  después de jugar la sutura nueva. El examen no revela nada antes de terminar.
- **Comprobar.** Tests de `ProgresoMesa` (v1 real, v2 dañado, almacenamiento bloqueado) y un recorrido grabado por modo.

### T7 · Comprobación final → PARADA 2

- **Objetivo.** Intentar romperlo antes de que lo vea nadie de fuera.
- **Ficheros.** `README.md` (cómo añadir una operación o un hospital). Los fallos vuelven a quien hizo cada parte.
- **Qué hacer.** La lista del apartado 11 entera, en una sola sesión de navegador. Leer todos los textos contra
  sus fuentes. `npm test` y `npm run build`.
- **Aceptación.** Lista completa, con captura de cada pantalla. Cada fallo, con los pasos para repetirlo.
- **PARADA 2.** Migue juega con las manos delante de su webcam, que es lo único que no se puede probar sin él. Luego
  decide si se publica y a quién se le pasa el cuestionario.
