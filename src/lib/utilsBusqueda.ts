/**
 * Utilidades para la normalización de texto y comparación en búsquedas.
 * Proporciona soporte para búsquedas insensibles a mayúsculas, minúsculas,
 * tildes/acentos (diacríticos) y caracteres especiales, evaluando cada campo
 * de forma independiente (disyunción OR) sin concatenar campos del registro.
 */

/**
 * Normaliza un valor convirtiéndolo a cadena, descomponiendo diacríticos Unicode (NFD),
 * removiendo acentos/tildes y convirtiéndolo a minúsculas.
 *
 * @param valor - El dato a normalizar (texto, número, etc.).
 * @returns Cadena normalizada en minúsculas y sin acentos.
 */
export const normalizarTexto = (valor: unknown): string => {
  if (valor === null || valor === undefined) return '';
  return String(valor)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
};

/**
 * Compara dos valores de texto verificando si son equivalentes,
 * ignorando mayúsculas/minúsculas, tildes/acentos y espacios redundantes.
 *
 * @param a - Primer valor a comparar.
 * @param b - Segundo valor a comparar.
 * @returns true si ambos textos normalizados coinciden y tienen contenido; false en caso contrario.
 */
export const sonTextosIguales = (a: unknown, b: unknown): boolean => {
  const normA = normalizarTexto(a).trim().replace(/\s+/g, ' ');
  const normB = normalizarTexto(b).trim().replace(/\s+/g, ' ');
  if (!normA || !normB) return false;
  return normA === normB;
};

/**
 * Remueve todos los caracteres que no sean letras (a-z) ni números (0-9).
 * Permite comparar cadenas ignorando guiones, espacios, puntos, numerales u otros símbolos.
 *
 * @param valor - El dato a limpiar.
 * @returns Cadena conteniendo únicamente caracteres alfanuméricos en minúsculas.
 */
export const limpiarAlfanumerico = (valor: unknown): string => {
  return normalizarTexto(valor).replace(/[^a-z0-9]/g, '');
};

/**
 * Evalúa si un único campo individual contiene el término de búsqueda de forma continua o íntegra,
 * respetando la normalización de mayúsculas, minúsculas, tildes y caracteres especiales.
 *
 * @param campo - Valor individual de un campo de la entidad.
 * @param terminoLimpio - Término de búsqueda sin espacios sobrantes al inicio o final.
 * @returns true si el campo individual contiene el término; false en caso contrario.
 */
export const campoCoincideConTermino = (
  campo: unknown,
  terminoLimpio: string
): boolean => {
  if (campo === null || campo === undefined) return false;

  const campoTexto = normalizarTexto(campo);
  const terminoNormalizado = normalizarTexto(terminoLimpio);

  // 1. Coincidencia directa del término normalizado dentro del campo individual
  if (campoTexto.includes(terminoNormalizado)) {
    return true;
  }

  // 2. Coincidencia alfanumérica continua dentro del campo (insensible a guiones, símbolos, etc.)
  // Ejemplos: "20-42994528-4" en CUIT 20429945284, "#12" en ID 12, "oficina-101" en "Oficina 101"
  const campoAlfanumerico = limpiarAlfanumerico(campo);
  const terminoAlfanumerico = limpiarAlfanumerico(terminoLimpio);
  if (terminoAlfanumerico && campoAlfanumerico.includes(terminoAlfanumerico)) {
    return true;
  }

  // 3. Soporte para IDs y códigos numéricos con ceros a la izquierda (ej: buscar "054" o "#054" para ID 54)
  if (
    terminoAlfanumerico &&
    campoAlfanumerico &&
    /^\d+$/.test(campoAlfanumerico) &&
    /^\d+$/.test(terminoAlfanumerico)
  ) {
    const paddingMinimo = Math.max(3, terminoAlfanumerico.length);
    const campoPadded = campoAlfanumerico.padStart(paddingMinimo, '0');
    if (campoPadded.includes(terminoAlfanumerico)) {
      return true;
    }
    const terminoSinCeros = terminoAlfanumerico.replace(/^0+/, '');
    if (terminoSinCeros && campoAlfanumerico === terminoSinCeros) {
      return true;
    }
  }

  // 4. Coincidencia de múltiples palabras dentro del MISMO campo individual
  // Ejemplo: "María González" o "González María" en nombre: "María José González"
  const palabrasTermino = terminoNormalizado.split(/\s+/).filter(Boolean);
  if (palabrasTermino.length > 1) {
    const todasPalabrasEnCampo = palabrasTermino.every(
      (palabra) =>
        campoTexto.includes(palabra) || campoAlfanumerico.includes(palabra)
    );
    if (todasPalabrasEnCampo) {
      return true;
    }
  }

  return false;
};

/**
 * Evalúa si al menos uno de los campos habilitados coincide con el término de búsqueda (disyunción OR estricta).
 * Cada campo se analiza de forma 100% independiente para evitar falsos positivos por concatenación.
 *
 * @param campos - Lista de valores pertenecientes exclusivamente a los campos habilitados para la entidad.
 * @param terminoBusqueda - Texto ingresado por el usuario en el buscador.
 * @returns true si el término coincide dentro de al menos un campo individual o si la búsqueda está vacía; false en caso contrario.
 */
export const coincideBusqueda = (
  campos: (string | number | null | undefined)[],
  terminoBusqueda: string
): boolean => {
  const terminoLimpio = terminoBusqueda.trim();
  if (!terminoLimpio) return true;

  // Evaluación independiente campo por campo (OR estricto)
  return campos.some((campo) => campoCoincideConTermino(campo, terminoLimpio));
};
