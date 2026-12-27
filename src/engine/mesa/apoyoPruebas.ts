/** Solo para los tests: monta partidas jugando con las órdenes del motor. */
import { cargar } from './cargar';
import { MotorMesa, type OpcionesMotor } from './MotorMesa';
import { GRUPOS } from './recuento';
import type { DatosMesa, EstadoMesa, GrupoRecuento, IdMesa, Unidad } from './tipos';

export const datos = cargar();

export function crear(opciones: Partial<OpcionesMotor> & { datos?: DatosMesa } = {}) {
  const avisos: EstadoMesa[] = [];
  const motor = new MotorMesa(
    { onStateChange: (e) => avisos.push(e) },
    {
      datos,
      operacion: 'skin-suture',
      modo: 'examen',
      semilla: 7,
      imprevisto: null,
      now: () => 0,
      ...opciones,
    },
  );
  return { motor, avisos };
}

/** Sitio de cada unidad en una mesa perfecta: mesa, x, y. */
export const PERFECTA: Record<string, [IdMesa, number, number]> = {
  'mayo-scissors#1': ['mayo', 0.13, 0.4],
  'adson-forceps#1': ['mayo', 0.37, 0.4],
  'mosquito-forceps#1': ['mayo', 0.56, 0.4],
  'mosquito-forceps#2': ['mayo', 0.67, 0.4],
  'needle-holder#1': ['mayo', 0.8, 0.4],
  'suture-monofilament#1': ['mayo', 0.92, 0.4],
  'syringe-labeled#1': ['mayo', 0.5, 0.86],
  'gauze-xray#1': ['auxiliar', 0.25, 0.27],
  'needle-counter#1': ['auxiliar', 0.62, 0.27],
  'scalpel-3#1': ['auxiliar', 0.75, 0.27],
  'blade-10#1': ['auxiliar', 0.87, 0.27],
  'drape-fenestrated#1': ['auxiliar', 0.16, 0.74],
  'saline-cup#1': ['auxiliar', 0.84, 0.74],
};

/** La pinza sin dientes, etc.: dónde dejar una trampa para que esté puesta. */
export const AL_INSTRUMENTAL: [IdMesa, number, number] = ['auxiliar', 0.5, 0.74];

export interface Partida {
  sin?: string[];
  /** Mesas que se montan en espejo. */
  espejo?: IdMesa[];
  trampas?: string[];
}

/** Refleja la x de un sitio dentro de su zona pareja. */
function enEspejo([mesa, x, y]: [IdMesa, number, number]): [IdMesa, number, number] {
  // En la auxiliar la fila de abajo tiene el instrumental en medio, así que basta con 1 − x;
  // en la Mayo la franja de primer uso ocupa todo el ancho.
  return [mesa, 1 - x, y];
}

export function montar(motor: MotorMesa, { sin = [], espejo = [], trampas = [] }: Partida = {}): void {
  for (const [id, sitio] of Object.entries(PERFECTA)) {
    if (sin.includes(id.split('#')[0])) continue;
    const [mesa, x, y] = espejo.includes(sitio[0]) ? enEspejo(sitio) : sitio;
    motor.colocar(id, mesa, x, y);
  }
  for (const id of trampas) motor.colocar(`${id}#1`, ...AL_INSTRUMENTAL);
}

/** Gira hasta que todo lo que tiene anillas mire igual. */
export function orientar(motor: MotorMesa): void {
  for (const u of motor.getEstado().unidades) {
    if (datos.rasgos[u.instrumento].anillas && u.giro !== 0) motor.girar(u.id);
  }
}

export function deGrupo(motor: MotorMesa, grupo: GrupoRecuento): Unidad[] {
  const { piezas } = motor.operacion;
  return motor
    .getEstado()
    .unidades.filter(
      (u) =>
        !('espera' in u.sitio && u.sitio.mesa === 'auxiliar') &&
        piezas.find((p) => p.instrumento === u.instrumento)!.cuenta === grupo,
    );
}

/** Señala todo un grupo y declara su total (el real, salvo que se diga otro). */
export function contarGrupo(motor: MotorMesa, grupo: GrupoRecuento, total?: number): void {
  const unidades = deGrupo(motor, grupo);
  for (const u of unidades) {
    motor.contar(u.id);
    if (motor.getEstado().interrupcion) {
      motor.reanudarRecuento('seguir');
    }
  }
  motor.declararTotal(grupo, total ?? unidades.length);
}

export function contarTodo(motor: MotorMesa): void {
  for (const g of GRUPOS) contarGrupo(motor, g);
}

export function perfecta(motor: MotorMesa, partida: Partida = {}): void {
  montar(motor, partida);
  orientar(motor);
  contarTodo(motor);
}
