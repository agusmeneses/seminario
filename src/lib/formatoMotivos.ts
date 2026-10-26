/**
 * Parsea y ordena cronológicamente los motivos de suspensión o reapertura
 * para mostrarlos siempre con la entrada más reciente arriba de todo (el más nuevo primero).
 */
export function ordenarMotivosDescendente(texto?: string | null): string {
  if (!texto || !texto.trim()) return '';

  // Detecta si contiene formato con fecha entre corchetes [DD/MM ...
  const tieneFormatoConFecha = /\[\d{1,2}\/\d{1,2}/.test(texto);
  const entradas = tieneFormatoConFecha
    ? texto
        .trim()
        .split(/(?=\n\[\d{1,2}\/\d{1,2})/)
        .map((e) => e.trim())
        .filter(Boolean)
    : texto
        .trim()
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean);

  if (entradas.length <= 1) {
    return texto.trim();
  }

  const parsearTimestamp = (entrada: string): number | null => {
    const match = entrada.match(/^\[(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s+(.*?)\]/);
    if (!match) return null;

    const dia = parseInt(match[1], 10);
    const mes = parseInt(match[2], 10) - 1;
    const anio = match[3] ? parseInt(match[3], 10) : new Date().getFullYear();
    const parteHora = match[4].trim();

    let horas = 0;
    let minutos = 0;
    const esPM = /p\.?\s*m\.?/i.test(parteHora);
    const esAM = /a\.?\s*m\.?/i.test(parteHora);
    const horaLimpia = parteHora.replace(/[^\d:]/g, '');
    const [hStr, mStr] = horaLimpia.split(':');
    horas = parseInt(hStr || '0', 10);
    minutos = parseInt(mStr || '0', 10);

    if (esPM && horas < 12) horas += 12;
    if (esAM && horas === 12) horas = 0;

    const fecha = new Date(anio, mes, dia, horas, minutos);
    return isNaN(fecha.getTime()) ? null : fecha.getTime();
  };

  const entradasConMeta = entradas.map((entrada, indice) => ({
    texto: entrada,
    indiceOriginal: indice,
    timestamp: parsearTimestamp(entrada),
  }));

  entradasConMeta.sort((a, b) => {
    if (a.timestamp !== null && b.timestamp !== null && a.timestamp !== b.timestamp) {
      return b.timestamp - a.timestamp;
    }
    // Si los timestamps coinciden (mismo minuto) o no tienen fecha, la entrada agregada con
    // posterioridad (mayor índice original) es la más reciente y debe ir arriba de todo.
    return b.indiceOriginal - a.indiceOriginal;
  });

  return entradasConMeta.map((e) => e.texto).join('\n');
}
