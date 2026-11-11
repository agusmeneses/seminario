/**
 * Utilidades para manejo de fechas en hora local del navegador.
 * Evita el desfase por zona horaria de Date.toISOString() (ej. en Argentina UTC-3 después de las 21:00 hs).
 */

/**
 * Devuelve la representación YYYY-MM-DD de una fecha en la zona horaria local del navegador.
 */
export function obtenerFechaLocalISO(fecha: Date = new Date()): string {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/**
 * Suma una cantidad de meses a una fecha base (formato YYYY-MM-DD o Date) respetando la hora local.
 */
export function sumarMeses(fechaBase: string | Date, meses: number): string {
  let fecha: Date;
  if (typeof fechaBase === 'string') {
    const partes = fechaBase.split('T')[0].split('-');
    const anio = parseInt(partes[0], 10);
    const mes = parseInt(partes[1], 10);
    const dia = parseInt(partes[2], 10);
    fecha = new Date(anio, mes - 1, dia);
  } else {
    fecha = new Date(fechaBase.getTime());
  }

  fecha.setMonth(fecha.getMonth() + meses);
  return obtenerFechaLocalISO(fecha);
}
