/**
 * codigoBarras.ts
 * Generador nativo de códigos de barra Code 128 (Subconjunto B) en SVG vectorial.
 * Sin dependencias externas, 100% compatible con lectores ópticos y ZXing.
 */

// Patrones Code 128: 107 símbolos. Cada símbolo tiene 6 barras/espacios que suman 11 módulos (excepto STOP que suma 13).
const PATRONES_CODE128: number[] = [
  212222, 222122, 222221, 121223, 121322, 131222, 122213, 122312, 132212, 221213, // 0-9
  221312, 231212, 112232, 122132, 122231, 113222, 123122, 123221, 223211, 221132, // 10-19
  221231, 213212, 223112, 312131, 311222, 321122, 321221, 312212, 322112, 322211, // 20-29
  212123, 212321, 232121, 111323, 131123, 131321, 112313, 132113, 132311, 211313, // 30-39
  231113, 231311, 112133, 112331, 132131, 113123, 113321, 133121, 313121, 211331, // 40-49
  231131, 213113, 213311, 213131, 311123, 311321, 331121, 312113, 312311, 332111, // 50-59
  314111, 221411, 431111, 111224, 111422, 121124, 121421, 141122, 141221, 112214, // 60-69
  112412, 122114, 122411, 142112, 142211, 241211, 221114, 413111, 241112, 134111, // 70-79
  111242, 121142, 121241, 114212, 124112, 124211, 411212, 421112, 421211, 212141, // 80-89
  214121, 412121, 111143, 111341, 131141, 114113, 114311, 411113, 411311, 113141, // 90-99
  114131, 311141, 411131, 211412, 211214, 211232, 2331112 // 100-106 (106 es STOP)
];

const VALOR_INICIO_B = 104;
const VALOR_FIN = 106;

/**
 * Convierte un número de 6 dígitos que describe grosores de barras y espacios
 * en una secuencia binaria donde '1' es barra y '0' es espacio.
 */
function patronABinario(patron: number): string {
  const str = String(patron);
  let binario = "";
  let esBarra = true;

  for (let i = 0; i < str.length; i++) {
    const grosor = parseInt(str[i], 10);
    binario += (esBarra ? "1" : "0").repeat(grosor);
    esBarra = !esBarra;
  }

  return binario;
}

/**
 * Codifica una cadena de texto en código binario Code 128 (Subconjunto B).
 */
export function codificarCode128(texto: string): string {
  const cadena = texto || "";
  let sumaChecksum = VALOR_INICIO_B;
  let binarioTotal = patronABinario(PATRONES_CODE128[VALOR_INICIO_B]);

  for (let i = 0; i < cadena.length; i++) {
    const codigoAscii = cadena.charCodeAt(i);
    // Para Code B, los caracteres van de ASCII 32 a 126
    const valorCaracter = codigoAscii >= 32 && codigoAscii <= 126 ? codigoAscii - 32 : 0;
    
    binarioTotal += patronABinario(PATRONES_CODE128[valorCaracter]);
    sumaChecksum += valorCaracter * (i + 1);
  }

  const checksum = sumaChecksum % 103;
  binarioTotal += patronABinario(PATRONES_CODE128[checksum]);
  binarioTotal += patronABinario(PATRONES_CODE128[VALOR_FIN]);

  return binarioTotal;
}

export interface OpcionesCodigoBarrasSVG {
  anchoModulo?: number; // Ancho en px de la barra unitaria (por defecto 2)
  alto?: number;        // Alto de las barras en px (por defecto 54)
  margenX?: number;     // Margen horizontal (quiet zone)
  margenY?: number;     // Margen vertical
  colorBarras?: string; // Color de las barras (ej: #000000)
  colorFondo?: string;  // Color de fondo (ej: #FFFFFF o transparente)
  incluirTexto?: boolean; // Si debe incluir texto al pie
  textoLegible?: string; // Texto a mostrar (si difiere del código)
}

/**
 * Genera el marcado SVG completo de un código de barras Code 128.
 */
export function generarSVGCodigoBarras(
  codigo: string,
  opciones: OpcionesCodigoBarrasSVG = {}
): string {
  const {
    anchoModulo = 2,
    alto = 54,
    margenX = 16,
    margenY = 8,
    colorBarras = "#051113",
    colorFondo = "#FFFFFF",
    incluirTexto = true,
    textoLegible = codigo,
  } = opciones;

  const binario = codificarCode128(codigo);
  const anchoContenido = binario.length * anchoModulo;
  const anchoTotal = anchoContenido + margenX * 2;
  const altoTexto = incluirTexto ? 18 : 0;
  const altoTotal = alto + margenY * 2 + altoTexto;

  let rectangulos = "";
  let inicioBarra: number | null = null;

  for (let i = 0; i < binario.length; i++) {
    if (binario[i] === "1") {
      if (inicioBarra === null) {
        inicioBarra = i;
      }
    } else {
      if (inicioBarra !== null) {
        const x = margenX + inicioBarra * anchoModulo;
        const w = (i - inicioBarra) * anchoModulo;
        rectangulos += `<rect x="${x}" y="${margenY}" width="${w}" height="${alto}" fill="${colorBarras}" />`;
        inicioBarra = null;
      }
    }
  }

  // Si termina en barra
  if (inicioBarra !== null) {
    const x = margenX + inicioBarra * anchoModulo;
    const w = (binario.length - inicioBarra) * anchoModulo;
    rectangulos += `<rect x="${x}" y="${margenY}" width="${w}" height="${alto}" fill="${colorBarras}" />`;
  }

  const textoElemento = incluirTexto
    ? `<text x="${anchoTotal / 2}" y="${alto + margenY + 14}" text-anchor="middle" font-family="'JetBrains Mono', monospace" font-size="12" font-weight="600" fill="${colorBarras}" letter-spacing="1.5">${textoLegible}</text>`
    : "";

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${anchoTotal} ${altoTotal}" width="${anchoTotal}" height="${altoTotal}" shape-rendering="crispEdges">
    <rect width="${anchoTotal}" height="${altoTotal}" fill="${colorFondo}" rx="4" />
    ${rectangulos}
    ${textoElemento}
  </svg>`;
}
