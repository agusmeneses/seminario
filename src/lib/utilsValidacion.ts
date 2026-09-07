// Clasifica los errores de un formulario y arma el mensaje con las categorías que realmente fallaron.
export const construirMensajeErrorValidacion = (
  errores: Record<string, string>,
  _esEdicion: boolean,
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

  if (valoresErrores.some(esObligatorio)) partes.push('Campo obligatorio vacio');
  if (valoresErrores.some(esTipoIncorrecto)) partes.push('Dato incorrecto');
  if (valoresErrores.some(esFormatoIncorrecto)) partes.push('Formato incorrecto');
  if (valoresErrores.some(esExistente)) partes.push('Dato ya existente');

  return `Error de validación: ${partes.join('/')}`;
};