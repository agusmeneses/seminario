import { supabaseCliente } from './supabaseCliente';
import { optimizarImagen, esArchivoImagen } from '../utils/optimizarImagen';

// Bucket de Supabase Storage para las fotos de fallas (creado por migración)
export const BUCKET_EVIDENCIAS = 'ticket-evidencias';

// Tope de fotos por ticket (no se nombra en la UI, solo deshabilita el agregado)
export const MAX_FOTOS_POR_TICKET = 5;

// Tamaño máximo por foto: 5 MB
export const MAX_BYTES_POR_FOTO = 5 * 1024 * 1024;

const EXTENSIONES_IMAGEN: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

// Valida que un archivo ya procesado sea una imagen apta para subir
export function validarFoto(archivo: File): string | null {
  if (!esArchivoImagen(archivo)) {
    return 'Solo se permiten imágenes.';
  }
  if (archivo.type && !(archivo.type in EXTENSIONES_IMAGEN)) {
    return 'Formato no soportado (usa JPG, PNG, WEBP o GIF).';
  }
  if (archivo.size > MAX_BYTES_POR_FOTO) {
    return 'La imagen supera los 5 MB.';
  }
  return null;
}

/**
 * Optimiza y achica cualquier foto (por ejemplo, de la cámara del móvil que supere los 5 MB)
 * para que quede siempre por debajo de `MAX_BYTES_POR_FOTO` y en un formato soportado.
 */
export async function prepararFotoEvidencia(archivo: File): Promise<File> {
  if (!esArchivoImagen(archivo)) {
    throw new Error('Solo se permiten imágenes.');
  }

  const archivoOptimizado = await optimizarImagen(archivo, {
    maxBytes: MAX_BYTES_POR_FOTO,
  });

  const errorValidacion = validarFoto(archivoOptimizado);
  if (errorValidacion) {
    throw new Error(errorValidacion);
  }

  return archivoOptimizado;
}

// Sube las fotos del ticket al bucket y devuelve sus URLs públicas
export async function subirEvidencias(ticketId: number, archivos: File[]): Promise<string[]> {
  const urls: string[] = [];
  for (const archivo of archivos) {
    const archivoOptimizado = await prepararFotoEvidencia(archivo);
    const extension = EXTENSIONES_IMAGEN[archivoOptimizado.type] || 'webp';
    const nombreUnico = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
    const ruta = `${ticketId}/${nombreUnico}`;
    const { error } = await supabaseCliente.storage.from(BUCKET_EVIDENCIAS).upload(ruta, archivoOptimizado, {
      contentType: archivoOptimizado.type,
      upsert: false,
    });
    if (error) {
      throw new Error(`No se pudo subir ${archivo.name}: ${error.message}`);
    }
    const { data } = supabaseCliente.storage.from(BUCKET_EVIDENCIAS).getPublicUrl(ruta);
    urls.push(data.publicUrl);
  }
  return urls;
}

// Extrae la ruta interna (ticket/archivo) desde la URL pública para borrarla
export function rutaDesdeUrlPublica(url: string): string | null {
  const marcador = `/object/public/${BUCKET_EVIDENCIAS}/`;
  const indice = url.indexOf(marcador);
  if (indice === -1) return null;
  return url.slice(indice + marcador.length);
}

// Borra una evidencia: archivo del bucket + fila (borrado lógico)
export async function eliminarEvidencia(evidenciaId: number, url: string): Promise<void> {
  const ruta = rutaDesdeUrlPublica(url);
  if (ruta) {
    const { error } = await supabaseCliente.storage.from(BUCKET_EVIDENCIAS).remove([ruta]);
    if (error) {
      throw new Error(`No se pudo borrar la imagen: ${error.message}`);
    }
  }
  const { error } = await supabaseCliente
    .from('Evidencia_Ticket')
    .update({ EVT_activo: false })
    .eq('EVT_ID', evidenciaId);
  if (error) {
    throw new Error(`No se pudo quitar el registro: ${error.message}`);
  }
}
