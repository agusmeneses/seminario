/**
 * optimizarImagen.ts
 * Optimiza imágenes cargadas por el usuario antes de subirlas a Supabase Storage.
 * Usa únicamente APIs nativas del navegador (Image + Canvas + File), sin dependencias.
 *
 * Reglas:
 * - Convierte la imagen a WebP (o JPEG como respaldo si el navegador no codifica WebP).
 * - Si el lado mayor supera el límite (1024 px por defecto), escala proporcionalmente.
 * - Garantiza que el archivo resultante quede por debajo de `maxBytes` (5 MB por defecto),
 *   reduciendo progresivamente la calidad y las dimensiones si fuera necesario.
 */

export const CALIDAD_WEBP_POR_DEFECTO = 0.8;
export const LADO_MAXIMO_IMAGEN_PX = 1024;
export const MAX_BYTES_IMAGEN_POR_DEFECTO = 5 * 1024 * 1024; // 5 MB
export const TIPO_IMAGEN_OPTIMIZADA = 'image/webp';
export const TIPO_IMAGEN_RESPALDO = 'image/jpeg';

export interface OpcionesOptimizacionImagen {
  /** Calidad de compresión inicial entre 0 y 1. Por defecto 0.8 (80 %). */
  calidad?: number;
  /** Lado máximo permitido en píxeles. Por defecto 1024. */
  ladoMaximo?: number;
  /** Tamaño máximo permitido en bytes para el archivo resultante. Por defecto 5 MB. */
  maxBytes?: number;
}

// Extensiones conocidas de imágenes que algunos navegadores móviles reportan con MIME vacío.
const REGEX_EXTENSION_IMAGEN = /\.(jpe?g|png|webp|gif|heic|heif|avif|bmp)$/i;

interface DimensionesOptimizadas {
  ancho: number;
  alto: number;
}

export function esArchivoImagen(archivo: File): boolean {
  if (archivo.type && archivo.type.startsWith('image/')) {
    return true;
  }
  return !archivo.type && REGEX_EXTENSION_IMAGEN.test(archivo.name);
}

// Carga el archivo en un <img> para poder leer sus dimensiones reales.
function cargarImagen(archivo: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const urlObjeto = URL.createObjectURL(archivo);
    const imagen = new Image();

    const liberarUrl = () => URL.revokeObjectURL(urlObjeto);

    imagen.onload = () => {
      liberarUrl();
      resolve(imagen);
    };

    imagen.onerror = () => {
      liberarUrl();
      reject(new Error(`No se pudo leer la imagen "${archivo.name}".`));
    };

    imagen.src = urlObjeto;
  });
}

// Calcula las dimensiones finales manteniendo la proporción original.
function calcularDimensiones(
  anchoOriginal: number,
  altoOriginal: number,
  ladoMaximo: number
): DimensionesOptimizadas {
  const ladoMayor = Math.max(anchoOriginal, altoOriginal);

  // Si no supera el límite, se conserva la resolución original.
  if (ladoMayor <= ladoMaximo) {
    return { ancho: anchoOriginal, alto: altoOriginal };
  }

  const escala = ladoMaximo / ladoMayor;

  return {
    ancho: Math.max(1, Math.round(anchoOriginal * escala)),
    alto: Math.max(1, Math.round(altoOriginal * escala)),
  };
}

// Reemplaza la extensión del nombre original según el MIME codificado.
function nombreArchivoOptimizado(nombreOriginal: string, mimeType: string): string {
  const nombreBase = nombreOriginal.replace(/\.[^./\\]+$/, '');
  const extension = mimeType === TIPO_IMAGEN_RESPALDO ? 'jpg' : 'webp';
  return `${nombreBase || 'imagen'}.${extension}`;
}

async function codificarCanvasABlob(
  lienzo: HTMLCanvasElement,
  calidad: number
): Promise<Blob | null> {
  const blobWebp = await new Promise<Blob | null>((resolve) => {
    lienzo.toBlob(resolve, TIPO_IMAGEN_OPTIMIZADA, calidad);
  });

  if (blobWebp && blobWebp.type === TIPO_IMAGEN_OPTIMIZADA) {
    return blobWebp;
  }

  // Respaldo a JPEG para navegadores móviles que no codifican WebP en canvas
  const blobJpeg = await new Promise<Blob | null>((resolve) => {
    lienzo.toBlob(resolve, TIPO_IMAGEN_RESPALDO, calidad);
  });

  return blobJpeg;
}

function renderizarEnCanvas(
  imagen: HTMLImageElement,
  ancho: number,
  alto: number
): HTMLCanvasElement {
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;

  const contexto = lienzo.getContext('2d');
  if (!contexto) {
    throw new Error('No se pudo procesar la imagen: canvas no disponible.');
  }

  contexto.imageSmoothingEnabled = true;
  contexto.imageSmoothingQuality = 'high';
  contexto.drawImage(imagen, 0, 0, ancho, alto);

  return lienzo;
}

/**
 * Convierte una imagen a WebP (o JPEG de respaldo), la redimensiona si excede el lado máximo
 * y garantiza que su peso quede por debajo de `maxBytes` (5 MB por defecto).
 * Devuelve un nuevo `File` listo para previsualizarse o subirse a Supabase Storage.
 */
export async function optimizarImagen(
  archivo: File,
  opciones: OpcionesOptimizacionImagen = {}
): Promise<File> {
  if (!esArchivoImagen(archivo)) {
    throw new Error('Solo se permiten imágenes.');
  }

  const maxBytes = opciones.maxBytes ?? MAX_BYTES_IMAGEN_POR_DEFECTO;

  // Los SVG que ya respetan el peso máximo no requieren rasterización.
  if (archivo.type === 'image/svg+xml' && archivo.size <= maxBytes) {
    return archivo;
  }

  const calidadInicial = Math.min(
    1,
    Math.max(0.1, opciones.calidad ?? CALIDAD_WEBP_POR_DEFECTO)
  );
  let ladoMaximoActual = Math.max(1, opciones.ladoMaximo ?? LADO_MAXIMO_IMAGEN_PX);

  let imagen: HTMLImageElement;
  try {
    imagen = await cargarImagen(archivo);
  } catch {
    // Si el navegador no pudo decodificarla en <img> pero ya está por debajo del límite y tiene MIME válido
    if (archivo.size <= maxBytes && archivo.type.startsWith('image/')) {
      return archivo;
    }
    throw new Error('Formato de imagen no soportado (usa JPG, PNG, WEBP o GIF).');
  }

  if (!imagen.naturalWidth || !imagen.naturalHeight) {
    throw new Error(`No se pudieron obtener las dimensiones de "${archivo.name}".`);
  }

  // Intentamos codificar con los parámetros iniciales; si aún supera maxBytes,
  // reducimos progresivamente calidad y resolución hasta quedar por debajo del límite.
  const pasosCalidad = [calidadInicial, 0.7, 0.6, 0.5, 0.4];
  let ultimoBlob: Blob | null = null;

  for (let intentoEscala = 0; intentoEscala < 3; intentoEscala++) {
    const { ancho, alto } = calcularDimensiones(
      imagen.naturalWidth,
      imagen.naturalHeight,
      ladoMaximoActual
    );
    const lienzo = renderizarEnCanvas(imagen, ancho, alto);

    for (const calidad of pasosCalidad) {
      const blob = await codificarCanvasABlob(lienzo, calidad);
      if (!blob) continue;

      ultimoBlob = blob;
      if (blob.size <= maxBytes) {
        return new File([blob], nombreArchivoOptimizado(archivo.name, blob.type), {
          type: blob.type,
          lastModified: archivo.lastModified,
        });
      }
    }

    ladoMaximoActual = Math.max(320, Math.round(ladoMaximoActual * 0.75));
  }

  if (ultimoBlob && ultimoBlob.size <= maxBytes) {
    return new File(
      [ultimoBlob],
      nombreArchivoOptimizado(archivo.name, ultimoBlob.type),
      {
        type: ultimoBlob.type,
        lastModified: archivo.lastModified,
      }
    );
  }

  if (archivo.size <= maxBytes) {
    return archivo;
  }

  throw new Error('No se pudo comprimir la imagen por debajo de 5 MB.');
}
