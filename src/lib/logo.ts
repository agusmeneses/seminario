import { supabaseCliente } from './supabaseCliente';
import { optimizarImagen, esArchivoImagen } from '../utils/optimizarImagen';
import type { EmpresaTabla } from '../types/database';

// Bucket de Supabase Storage para los logos de las empresas
export const BUCKET_LOGO = 'logo';

// Tamaño máximo por logo: 5 MB
export const MAX_BYTES_POR_LOGO = 5 * 1024 * 1024;

const EXTENSIONES_IMAGEN: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

// Valida que el archivo sea una imagen apta para usar como logo
export function validarLogo(archivo: File): string | null {
  if (!esArchivoImagen(archivo)) {
    return 'Solo se permiten imágenes.';
  }
  if (archivo.type && !(archivo.type in EXTENSIONES_IMAGEN)) {
    return 'Formato no soportado (usa JPG, PNG, WEBP o GIF).';
  }
  if (archivo.size > MAX_BYTES_POR_LOGO) {
    return 'La imagen supera los 5 MB.';
  }
  return null;
}

// Extrae la ruta interna (empresa/archivo) desde la URL pública para borrarla
export function rutaDesdeUrlPublica(url: string): string | null {
  const marcador = `/object/public/${BUCKET_LOGO}/`;
  const indice = url.indexOf(marcador);
  if (indice === -1) return null;
  return url.slice(indice + marcador.length);
}

// Obtiene la ruta del logo actual de la empresa (si tiene uno cargado)
async function obtenerRutaLogoActual(cuitEmpresa: number): Promise<string | null> {
  const { data, error } = await supabaseCliente
    .from('Empresa')
    .select('url_logo')
    .eq('EMP_CUIT', cuitEmpresa)
    .maybeSingle();

  if (error) {
    throw new Error(`No se pudo consultar el logo actual: ${error.message}`);
  }

  const empresa = data as EmpresaTabla | null;
  return empresa?.url_logo ? rutaDesdeUrlPublica(empresa.url_logo) : null;
}

// Sube el logo de la empresa al bucket y guarda su URL pública en "url_logo"
export async function subirLogo(cuitEmpresa: number, archivo: File): Promise<string> {
  if (!esArchivoImagen(archivo)) {
    throw new Error('Solo se permiten imágenes.');
  }

  const archivoOptimizado = await optimizarImagen(archivo, {
    maxBytes: MAX_BYTES_POR_LOGO,
  });

  const errorValidacion = validarLogo(archivoOptimizado);
  if (errorValidacion) {
    throw new Error(errorValidacion);
  }

  const rutaAnterior = await obtenerRutaLogoActual(cuitEmpresa);

  const extension = EXTENSIONES_IMAGEN[archivoOptimizado.type] || 'webp';
  const nombreUnico = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  const ruta = `${cuitEmpresa}/${nombreUnico}`;

  const { error: errorSubida } = await supabaseCliente.storage
    .from(BUCKET_LOGO)
    .upload(ruta, archivoOptimizado, {
      contentType: archivoOptimizado.type,
      upsert: false,
    });

  if (errorSubida) {
    throw new Error(`No se pudo subir el logo: ${errorSubida.message}`);
  }

  const { data } = supabaseCliente.storage.from(BUCKET_LOGO).getPublicUrl(ruta);
  const urlPublica = data.publicUrl;

  const { error: errorActualizacion } = await supabaseCliente
    .from('Empresa')
    .update({ url_logo: urlPublica })
    .eq('EMP_CUIT', cuitEmpresa);

  if (errorActualizacion) {
    // Si no se pudo guardar en la tabla, no dejamos el archivo huérfano en el bucket
    await supabaseCliente.storage.from(BUCKET_LOGO).remove([ruta]);
    throw new Error(`No se pudo guardar el logo de la empresa: ${errorActualizacion.message}`);
  }

  // El logo anterior ya no se usa: lo eliminamos del bucket (sin bloquear la operación)
  if (rutaAnterior && rutaAnterior !== ruta) {
    const { error: errorBorradoAnterior } = await supabaseCliente.storage
      .from(BUCKET_LOGO)
      .remove([rutaAnterior]);
    if (errorBorradoAnterior) {
      console.warn(`No se pudo borrar el logo anterior: ${errorBorradoAnterior.message}`);
    }
  }

  return urlPublica;
}

// Elimina el logo de la empresa: archivo del bucket + valor de "url_logo"
export async function eliminarLogo(cuitEmpresa: number): Promise<void> {
  const ruta = await obtenerRutaLogoActual(cuitEmpresa);

  const { error: errorActualizacion } = await supabaseCliente
    .from('Empresa')
    .update({ url_logo: null })
    .eq('EMP_CUIT', cuitEmpresa);

  if (errorActualizacion) {
    throw new Error(`No se pudo quitar el logo de la empresa: ${errorActualizacion.message}`);
  }

  if (ruta) {
    const { error: errorBorrado } = await supabaseCliente.storage
      .from(BUCKET_LOGO)
      .remove([ruta]);
    if (errorBorrado) {
      throw new Error(`No se pudo borrar el archivo del logo: ${errorBorrado.message}`);
    }
  }
}
