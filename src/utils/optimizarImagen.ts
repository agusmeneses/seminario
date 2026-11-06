/**
 * optimizarImagen.ts
 * Optimiza imágenes cargadas por el usuario antes de subirlas a Supabase Storage.
 * Usa únicamente APIs nativas del navegador (Image + Canvas + File), sin dependencias.
 *
 * Reglas:
 * - Convierte la imagen a WebP con una calidad aproximada del 80 %.
 * - Si el lado mayor supera los 1024 px, escala proporcionalmente hasta 1024 px.
 * - Si la imagen ya es menor o igual a 1024 x 1024 px, conserva su resolución.
 */

export const CALIDAD_WEBP_POR_DEFECTO = 0.8;
export const LADO_MAXIMO_IMAGEN_PX = 1024;
export const TIPO_IMAGEN_OPTIMIZADA = 'image/webp';

export interface OpcionesOptimizacionImagen {
  /** Calidad de compresión WebP entre 0 y 1. Por defecto 0.8 (80 %). */
  calidad?: number;
  /** Lado máximo permitido en píxeles. Por defecto 1024. */
  ladoMaximo?: number;
}

// Formatos raster que el navegador puede decodificar de forma fiable en canvas.
const TIPOS_OPTIMIZABLES = new Set<string>([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

interface DimensionesOptimizadas {
  ancho: number;
  alto: number;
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

// Reemplaza la extensión del nombre original por ".webp".
function nombreArchivoWebp(nombreOriginal: string): string {
  const nombreBase = nombreOriginal.replace(/\.[^./\\]+$/, '');
  return `${nombreBase || 'imagen'}.webp`;
}

/**
 * Convierte una imagen a WebP y la redimensiona si excede el lado máximo.
 * Devuelve un nuevo `File` listo para subirse a Supabase Storage.
 *
 * Si el navegador no puede codificar WebP, devuelve el archivo original
 * para no subir un archivo con un tipo incorrecto.
 */
export async function optimizarImagen(
  archivo: File,
  opciones: OpcionesOptimizacionImagen = {}
): Promise<File> {
  if (!archivo.type.startsWith('image/')) {
    throw new Error('El archivo seleccionado no es una imagen.');
  }

  // Los formatos no rasterizables (por ejemplo, SVG) se dejan intactos.
  if (!TIPOS_OPTIMIZABLES.has(archivo.type)) {
    return archivo;
  }

  const calidad = Math.min(1, Math.max(0, opciones.calidad ?? CALIDAD_WEBP_POR_DEFECTO));
  const ladoMaximo = Math.max(1, opciones.ladoMaximo ?? LADO_MAXIMO_IMAGEN_PX);

  const imagen = await cargarImagen(archivo);

  if (!imagen.naturalWidth || !imagen.naturalHeight) {
    throw new Error(`No se pudieron obtener las dimensiones de "${archivo.name}".`);
  }

  const { ancho, alto } = calcularDimensiones(
    imagen.naturalWidth,
    imagen.naturalHeight,
    ladoMaximo
  );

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

  const blob = await new Promise<Blob | null>((resolve) => {
    lienzo.toBlob(resolve, TIPO_IMAGEN_OPTIMIZADA, calidad);
  });

  // Algunos navegadores no soportan codificar WebP y devuelven otro formato o null.
  if (!blob || blob.type !== TIPO_IMAGEN_OPTIMIZADA) {
    return archivo;
  }

  return new File([blob], nombreArchivoWebp(archivo.name), {
    type: blob.type,
    lastModified: archivo.lastModified,
  });
}
