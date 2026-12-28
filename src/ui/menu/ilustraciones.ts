/**
 * Dibujos propios de las tarjetas del menú: dos piezas del instrumental que pide cada operación.
 * Son iconos, no láminas: no pretenden enseñar la forma exacta de nada.
 */
const ACERO = '#dbe7ea';
const SOMBRA = '#7f99a0';
const TURQUESA = '#33d1c9';
const AMBAR = '#f4b942';

const trazo = (d: string, color = ACERO, ancho = 7): string =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${ancho}" stroke-linecap="round" stroke-linejoin="round"/>`;
const anilla = (x: number, y: number): string =>
  `<circle cx="${x}" cy="${y}" r="10" fill="none" stroke="${ACERO}" stroke-width="6"/>`;
const eje = (x: number, y: number): string => `<circle cx="${x}" cy="${y}" r="4" fill="${SOMBRA}"/>`;

const DIBUJOS: Record<string, string> = {
  // Portaagujas y aguja curva con su hilo.
  'skin-suture':
    anilla(30, 76) + anilla(56, 84) + trazo('M36 68 L96 30') + trazo('M60 74 L100 36') + eje(79, 46) +
    trazo('M112 22 C142 18 150 52 128 66', ACERO, 5) +
    trazo('M128 66 C112 78 140 92 164 74', AMBAR, 3),
  // Separador de Deaver y cánula de aspiración.
  cholecystectomy:
    trazo('M22 78 L74 42 C92 28 112 26 112 46 C112 60 96 64 90 54', ACERO, 11) +
    trazo('M104 88 L146 40 C152 32 156 26 166 22', ACERO, 7) +
    `<circle cx="168" cy="21" r="6" fill="${SOMBRA}"/>` +
    trazo('M104 88 C92 100 70 92 58 96', AMBAR, 3),
  // Mango de bisturí con hoja y tijeras.
  appendectomy:
    trazo('M20 82 L76 44', SOMBRA, 11) +
    `<path d="M72 40 C86 24 102 20 112 20 C106 34 96 46 82 50 Z" fill="${ACERO}"/>` +
    anilla(108, 82) + anilla(148, 84) + trazo('M112 73 L152 26', ACERO, 6) + trazo('M143 75 L120 24', ACERO, 6) +
    eje(132, 50),
};

/** Una operación sin dibujo propio enseña una bandeja. */
const BANDEJA =
  `<rect x="34" y="30" width="132" height="56" rx="12" fill="none" stroke="${ACERO}" stroke-width="6"/>` +
  trazo('M54 48 L140 48') + trazo('M54 68 L120 68', TURQUESA);

export function ilustracion(id: string): string {
  return (
    `<svg viewBox="0 0 188 104" aria-hidden="true" focusable="false">` +
    `<ellipse cx="94" cy="56" rx="86" ry="46" fill="${TURQUESA}" opacity="0.13"/>` +
    `${DIBUJOS[id] ?? BANDEJA}</svg>`
  );
}
