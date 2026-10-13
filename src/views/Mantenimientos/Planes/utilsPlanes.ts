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

