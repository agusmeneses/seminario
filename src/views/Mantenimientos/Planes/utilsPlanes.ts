import { ProximoEquipoPlanInfo } from '../../../types/planPreventivo';
import { obtenerFechaLocalISO } from '../../../lib/utilsFechas';

/**
 * Calcula la próxima fecha de ejecución de un plan preventivo
 * a partir de su fecha de inicio y su periodicidad en meses.
 */
export const calcularProximaFechaPlan = (
  fechaInicioIso?: string,
  periodoMeses?: number
): string => {
  if (!fechaInicioIso || !periodoMeses || periodoMeses <= 0) return '-';
  const partes = fechaInicioIso.split('T')[0].split('-');
  if (partes.length !== 3) return '-';

  const iniAnio = Number(partes[0]);
  const iniMes = Number(partes[1]) - 1; // 0-indexed
  const iniDia = Number(partes[2]);

  if (isNaN(iniAnio) || isNaN(iniMes) || isNaN(iniDia)) return '-';

  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);

  let fechaCursor = new Date(iniAnio, iniMes, iniDia);
  if (fechaCursor >= hoy) {
    const d = String(fechaCursor.getDate()).padStart(2, '0');
    const m = String(fechaCursor.getMonth() + 1).padStart(2, '0');
    const y = fechaCursor.getFullYear();
    return `${d}/${m}/${y}`;
  }

  let mesAcumulado = iniMes;
  while (fechaCursor < hoy) {
    mesAcumulado += periodoMeses;
    const aniosExtra = Math.floor(mesAcumulado / 12);
    const mesFinal = mesAcumulado % 12;
    const anioFinal = iniAnio + aniosExtra;
    const maxDias = new Date(anioFinal, mesFinal + 1, 0).getDate();
    const diaEfectivo = Math.min(iniDia, maxDias);
    fechaCursor = new Date(anioFinal, mesFinal, diaEfectivo);
  }

  const d = String(fechaCursor.getDate()).padStart(2, '0');
  const m = String(fechaCursor.getMonth() + 1).padStart(2, '0');
  const y = fechaCursor.getFullYear();
  return `${d}/${m}/${y}`;
};

/**
 * Formatea la periodicidad en meses a un texto legible en español.
 * Ej: 1 -> "Cada 1 mes", 2 -> "Cada 2 meses", 12 -> "Cada 1 año", 24 -> "Cada 2 años"
 */
export const formatearPeriodo = (meses: number): string => {
  if (meses % 12 === 0 && meses >= 12) {
    const anios = meses / 12;
    return `Cada ${anios} año${anios > 1 ? 's' : ''}`;
  }
  return `Cada ${meses} mes${meses > 1 ? 'es' : ''}`;
};

/**
 * Formatea una fecha ISO (YYYY-MM-DD) a formato corto DD/MM/AAAA.
 */
export const formatearFechaCorta = (fechaIso?: string | null): string => {
  if (!fechaIso) return '-';
  const partes = fechaIso.split('T')[0].split('-');
  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }
  return fechaIso;
};

/**
 * Calcula una fecha flotante sumando meses a una fecha base, ajustando días de fin de mes.
 * Si asegurarFutura es true y la fecha resultante es anterior a hoy, avanza los períodos necesarios
 * hasta alcanzar una fecha presente o futura.
 */
export function calcularProximaFechaFlotante(
  fechaBaseStr: string,
  periodoMeses: number,
  asegurarFutura: boolean = true
): string {
  if (!periodoMeses || periodoMeses <= 0) return fechaBaseStr.split('T')[0];
  const partes = fechaBaseStr.split('T')[0].split('-');
  if (partes.length !== 3) return fechaBaseStr;

  const anio = parseInt(partes[0], 10);
  const mes = parseInt(partes[1], 10) - 1;
  const dia = parseInt(partes[2], 10);

  if (isNaN(anio) || isNaN(mes) || isNaN(dia)) return fechaBaseStr;

  const hoyStr = obtenerFechaLocalISO();
  let mesObjetivoTotal = mes + periodoMeses;

  const calcularStr = (totalMeses: number): string => {
    const nuevoAnio = anio + Math.floor(totalMeses / 12);
    const nuevoMes = ((totalMeses % 12) + 12) % 12;
    const maxDias = new Date(nuevoAnio, nuevoMes + 1, 0).getDate();
    const nuevoDia = Math.min(dia, maxDias);
    return `${nuevoAnio}-${String(nuevoMes + 1).padStart(2, '0')}-${String(nuevoDia).padStart(2, '0')}`;
  };

  let fechaCalc = calcularStr(mesObjetivoTotal);

  if (asegurarFutura) {
    while (fechaCalc < hoyStr) {
      mesObjetivoTotal += periodoMeses;
      fechaCalc = calcularStr(mesObjetivoTotal);
    }
  }

  return fechaCalc;
}

export interface EquipoParaPlan {
  EQP_ID: number;
  TEQ_ID: number;
  EQP_nombre: string;
  EQP_fecha_compra?: string | null;
  EQP_activo: boolean;
  EQP_estado?: number | null;
}

export interface HistorialPreventivoParaPlan {
  PLMNTPR_ID: number;
  EQP_ID: number;
  HMP_proxima_fecha?: string | null;
  HMP_fecha_hora?: string | null;
  HMP_activo: boolean;
}

export interface ORParaPlan {
  OR_ID: number;
  PLMNTPR_ID: number | null;
  EQUIPO_ID: number;
  OR_estado: number;
  OR_fecha_programada?: string | null;
  OR_fecha_alta?: string | null;
  OR_fecha_fin?: string | null;
}

/**
 * Calcula el próximo equipo afectado por un plan preventivo junto con su fecha (en formato DD/MM/AAAA).
 * Precedencia:
 * 1. Mantenimientos programados futuros (la fecha programada más próxima en el tiempo).
 * 2. Si no hay fechas futuras posteriores (ej: están en mantenimiento ahora), considera la última OR abierta no cancelada.
 * 3. Si no hay equipos del tipo, retorna null.
 */
export const calcularProximoEquipoPlan = (
  planId: number,
  teqId: number,
  periodoMeses: number,
  equipos: EquipoParaPlan[],
  filasHMP: HistorialPreventivoParaPlan[],
  filasOR: ORParaPlan[]
): ProximoEquipoPlanInfo | null => {
  const equiposDelPlan = equipos.filter(
    (eq) => eq.TEQ_ID === teqId && eq.EQP_activo === true && eq.EQP_estado !== 2 && eq.EQP_estado !== 3
  );

  if (equiposDelPlan.length === 0) {
    return null;
  }

  const mapaEquipos = new Map<number, EquipoParaPlan>();
  equiposDelPlan.forEach((eq) => mapaEquipos.set(eq.EQP_ID, eq));

  // Mapa de último cierre de OR por equipo
  const mapaUltimoCierreOR = new Map<number, string>();
  // Set de equipos con OR abierta no cancelada
  const equiposConORAbierta = new Set<number>();
  const orsAbiertas: { equipoId: number; fecha: string; orId: number }[] = [];

  filasOR.forEach((ord) => {
    if (ord.PLMNTPR_ID !== planId || ord.OR_estado === 3) return;
    if (!mapaEquipos.has(ord.EQUIPO_ID)) return;

    if (ord.OR_estado === 0 || ord.OR_estado === 4 || ord.OR_estado === 2 || ord.OR_estado === 5) {
      equiposConORAbierta.add(ord.EQUIPO_ID);
      const fecha = (ord.OR_fecha_programada || ord.OR_fecha_alta || '').split('T')[0];
      if (fecha) {
        orsAbiertas.push({ equipoId: ord.EQUIPO_ID, fecha, orId: ord.OR_ID });
      }
    } else if (ord.OR_estado === 1 && ord.OR_fecha_fin) {
      const fechaFin = ord.OR_fecha_fin.split('T')[0];
      const actual = mapaUltimoCierreOR.get(ord.EQUIPO_ID);
      if (!actual || fechaFin > actual) {
        mapaUltimoCierreOR.set(ord.EQUIPO_ID, fechaFin);
      }
    }
  });

  const candidatosProgramados: { equipoId: number; fecha: string }[] = [];
  const hoyStr = obtenerFechaLocalISO();

  // 1. Revisar HMP_proxima_fecha de Historial_Mantenimiento_Preventivo (solo si no tiene OR abierta de este plan)
  filasHMP.forEach((hmp) => {
    if (
      hmp.PLMNTPR_ID === planId &&
      hmp.HMP_activo &&
      hmp.HMP_proxima_fecha &&
      mapaEquipos.has(hmp.EQP_ID) &&
      !equiposConORAbierta.has(hmp.EQP_ID)
    ) {
      let fecha = hmp.HMP_proxima_fecha.split('T')[0];
      if (fecha < hoyStr && periodoMeses > 0) {
        fecha = calcularProximaFechaFlotante(fecha, periodoMeses, true);
      }
      candidatosProgramados.push({
        equipoId: hmp.EQP_ID,
        fecha,
      });
    }
  });

  // 2. Si hay equipos sin OR abierta y sin HMP_proxima_fecha, proyectar su fecha flotante
  const equiposConHito = new Set(candidatosProgramados.map((c) => c.equipoId));

  equiposDelPlan.forEach((eq) => {
    if (
      equiposConHito.has(eq.EQP_ID) ||
      equiposConORAbierta.has(eq.EQP_ID) ||
      eq.EQP_estado === 2 ||
      eq.EQP_estado === 3
    ) {
      return;
    }

    const fechaUltimoCierre = mapaUltimoCierreOR.get(eq.EQP_ID);
    const fechaBase = fechaUltimoCierre || eq.EQP_fecha_compra || hoyStr;
    const proxima = calcularProximaFechaFlotante(fechaBase, periodoMeses, true);
    candidatosProgramados.push({
      equipoId: eq.EQP_ID,
      fecha: proxima,
    });
  });

  // Si hay candidatos futuros/programados, tomamos el más cercano en el tiempo
  if (candidatosProgramados.length > 0) {
    candidatosProgramados.sort((a, b) => a.fecha.localeCompare(b.fecha));
    const ganador = candidatosProgramados[0];
    const equipo = mapaEquipos.get(ganador.equipoId);

    return {
      equipoId: ganador.equipoId,
      equipoNombre: equipo ? equipo.EQP_nombre : `Equipo #${ganador.equipoId}`,
      fecha: ganador.fecha,
      fechaFormateada: formatearFechaCorta(ganador.fecha),
      esORAbierta: false,
    };
  }

  // 3. Fallback: Si no hay hitos posteriores agendados, tomar la última OR abierta
  if (orsAbiertas.length > 0) {
    orsAbiertas.sort((a, b) => b.fecha.localeCompare(a.fecha) || b.orId - a.orId);
    const ordGanadora = orsAbiertas[0];
    const equipo = mapaEquipos.get(ordGanadora.equipoId);

    return {
      equipoId: ordGanadora.equipoId,
      equipoNombre: equipo ? equipo.EQP_nombre : `Equipo #${ordGanadora.equipoId}`,
      fecha: ordGanadora.fecha,
      fechaFormateada: formatearFechaCorta(ordGanadora.fecha),
      esORAbierta: true,
    };
  }

  return null;
};

