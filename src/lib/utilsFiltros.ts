import { normalizarTexto } from "./utilsBusqueda";

// Utilidades compartidas para los filtros del modal de filtrado de tablas.

export type TipoGrupoFiltro = "chips" | "select" | "texto" | "rangoFecha";

export interface OpcionFiltro {
  valor: string;
  etiqueta: string;
  grupoPadreValor?: string;
}

export interface GrupoFiltro {
  id: string;
  etiqueta: string;
  tipo: TipoGrupoFiltro;
  opciones?: OpcionFiltro[];
  placeholder?: string;
  permitirFechasFuturas?: boolean;
  dependeDeGrupo?: string;
}

// Todos los grupos guardan arrays de strings:
// chips/select: varios valores seleccionados; texto: 1 valor; rangoFecha: [desde, hasta]
export type ValoresFiltro = Record<string, string[]>;

export const GRUPO_REGISTRO = "registro";

export const opcionesRegistro: OpcionFiltro[] = [
  { valor: "habilitados", etiqueta: "Habilitados" },
  { valor: "inhabilitados", etiqueta: "Inhabilitados" },
];

export const filtrosIniciales: ValoresFiltro = {
  [GRUPO_REGISTRO]: ["habilitados"],
};

/** Coincidencia del filtro de habilitados/inhabilitados (por defecto: solo habilitados). */
export const coincideRegistro = (
  activo: boolean | undefined,
  valores: ValoresFiltro,
): boolean => {
  const seleccion = valores[GRUPO_REGISTRO] || ["habilitados"];
  if (seleccion.length === 0) return true;
  const muestraAmbos =
    seleccion.includes("habilitados") && seleccion.includes("inhabilitados");
  if (muestraAmbos) return true;

  const esActivo = activo !== false;
  return seleccion.includes("habilitados") ? esActivo : !esActivo;
};

/** Filtro de lista múltiple: vacío = sin restricción. */
export const coincideMultiseleccion = (
  seleccion: string[],
  valorActual: string | number | null | undefined,
): boolean => {
  if (!seleccion || seleccion.length === 0) return true;
  return seleccion.includes(String(valorActual));
};

/** Filtro de texto libre: vacío = sin restricción. */
export const coincideTexto = (
  seleccion: string[],
  texto: string | null | undefined,
): boolean => {
  const filtro = normalizarTexto(seleccion?.[0] || "");
  if (!filtro) return true;
  return normalizarTexto(texto).includes(filtro);
};

/** Filtro de rango de fechas [desde, hasta] (formato YYYY-MM-DD o timestamp ISO): vacío = sin restricción. */
export const coincideRangoFecha = (
  fechaISO: string | null | undefined,
  valores: string[] | undefined,
): boolean => {
  if (!valores || valores.length === 0) return true;
  if (!fechaISO) return false;
  const fecha = fechaISO.slice(0, 10);
  const [desde, hasta] = valores;
  if (desde && fecha < desde) return false;
  if (hasta && fecha > hasta) return false;
  return true;
};

/**
 * Filtro de período para tareas que "vivieron" durante un período:
 * Evalúa que la tarea se haya iniciado Y finalizado dentro del rango [desde, hasta].
 */
export const coincideIntervaloFechas = (
  fechaInicioISO: string | null | undefined,
  fechaFinISO: string | null | undefined,
  valores: string[] | undefined,
): boolean => {
  if (!valores || valores.length === 0) return true;
  const [desde, hasta] = valores;
  if (!desde && !hasta) return true;

  // Si no tiene fecha de fin, no finalizó dentro del período
  if (!fechaFinISO) return false;

  const fechaBaseInicio = fechaInicioISO || fechaFinISO;
  if (!fechaBaseInicio) return false;

  const inicio = fechaBaseInicio.slice(0, 10);
  const fin = fechaFinISO.slice(0, 10);

  // 1. Debe haberse iniciado dentro del período
  if (desde && inicio < desde) return false;
  if (hasta && inicio > hasta) return false;

  // 2. Debe haberse finalizado dentro del período
  if (desde && fin < desde) return false;
  if (hasta && fin > hasta) return false;

  return true;
};

/** Cantidad de filtros aplicados distintos de su valor por defecto. */
export const contarFiltros = (
  grupos: GrupoFiltro[],
  valores: ValoresFiltro,
  valoresPorDefecto?: ValoresFiltro,
): number => {
  let total = 0;
  for (const grupo of grupos) {
    const seleccion = valores[grupo.id] || [];
    const porDefecto =
      (valoresPorDefecto?.[grupo.id] ?? (grupo.id === GRUPO_REGISTRO ? ['habilitados'] : []));
    const sinCambiar =
      seleccion.length === porDefecto.length &&
      porDefecto.every((valor) => seleccion.includes(valor));
    if (!sinCambiar) total += 1;
  }
  return total;
};
