// Clasifica los errores de un formulario y arma el mensaje con las categorías que realmente fallaron.
export const construirMensajeErrorValidacion = (
  errores: Record<string, string>,
  esEdicion: boolean,
): string => {
  const valoresErrores = Object.values(errores);
  const partes: string[] = [];

  const esObligatorio = (mensaje: string) =>
    /^obligator/i.test(mensaje) || mensaje === 'Debe seleccionar un edificio.';
  const esExistente = (mensaje: string) => /^ya existe/i.test(mensaje);
  const esTipoIncorrecto = (mensaje: string) =>
    mensaje === 'Solo números.' || mensaje === 'Debe ser entero.';
  const esFormatoIncorrecto = (mensaje: string) =>
    !esObligatorio(mensaje) && !esExistente(mensaje) && !esTipoIncorrecto(mensaje);

  if (valoresErrores.some(esObligatorio)) partes.push('campo obligatorio faltante');
  if (valoresErrores.some(esTipoIncorrecto)) partes.push('tipo de dato incorrecto');
  if (valoresErrores.some(esFormatoIncorrecto)) partes.push('formato de campo incorrecto');
  if (valoresErrores.some(esExistente)) partes.push('dato ya existente');

  return `No se puede ${esEdicion ? 'guardar' : 'crear'}, ${partes.join(', ')}.`;
};