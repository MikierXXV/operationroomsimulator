/** El orden del menú de niveles: las operaciones antiguas del catálogo y las de las dos mesas, juntas. */
export interface EntradaMenu {
  id: string;
  nivel: number;
  /** Se juega en las dos mesas (formato 2). */
  mesa: boolean;
}

/**
 * `catalogo` llega ya ordenado. Una operación de las mesas ocupa el sitio de la antigua con su id; las
 * demás entran detrás de la última de su nivel o menor.
 */
export function menuDeOperaciones(
  catalogo: { id: string; level?: number }[],
  mesas: { id: string; nivel: number }[],
): EntradaMenu[] {
  const porId = new Map(mesas.map((m) => [m.id, m]));
  const lista: EntradaMenu[] = catalogo.map((o) => {
    const m = porId.get(o.id);
    porId.delete(o.id);
    return { id: o.id, nivel: m?.nivel ?? o.level ?? Number.MAX_SAFE_INTEGER, mesa: !!m };
  });
  for (const m of [...porId.values()].sort((a, b) => a.nivel - b.nivel || a.id.localeCompare(b.id))) {
    let i = lista.length;
    while (i > 0 && lista[i - 1].nivel > m.nivel) i--;
    lista.splice(i, 0, { id: m.id, nivel: m.nivel, mesa: true });
  }
  return lista;
}
