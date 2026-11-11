import { supabaseCliente } from './supabaseCliente';
import { optimizarImagen, esArchivoImagen } from '../utils/optimizarImagen';
import type { RolUsuario } from '../types/usuario';
import type {
  AdminTabla,
  TecnicoTabla,
  UsuarioAutorizadoTabla,
} from '../types/database';

// Bucket de Supabase Storage para las fotos de perfil
export const BUCKET_PERFIL = 'foto_perfil';

// Tamaño máximo por foto de perfil: 5 MB
export const MAX_BYTES_POR_FOTO_PERFIL = 5 * 1024 * 1024;

const EXTENSIONES_IMAGEN: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

interface ConfiguracionTablaPerfil {
  tabla: 'Admin' | 'Tecnico' | 'Usuario_Autorizado';
  columnaLegajo: 'ADM_LEG' | 'TEC_LEG' | 'USRAUT_LEG';
}

// Cada rol guarda su foto en su propia tabla y con su propia clave de legajo
const CONFIGURACION_POR_ROL: Record<RolUsuario, ConfiguracionTablaPerfil> = {
  Administrador: { tabla: 'Admin', columnaLegajo: 'ADM_LEG' },
  'Técnico': { tabla: 'Tecnico', columnaLegajo: 'TEC_LEG' },
  'Usuario autorizado': { tabla: 'Usuario_Autorizado', columnaLegajo: 'USRAUT_LEG' },
};

// Valida que el archivo sea una imagen apta para usar como foto de perfil
export function validarFotoPerfil(archivo: File): string | null {
  if (!esArchivoImagen(archivo)) {
    return 'Solo se permiten imágenes.';
  }
  if (archivo.type && !(archivo.type in EXTENSIONES_IMAGEN)) {
    return 'Formato no soportado (usa JPG, PNG, WEBP o GIF).';
  }
  if (archivo.size > MAX_BYTES_POR_FOTO_PERFIL) {
    return 'La imagen supera los 5 MB.';
  }
  return null;
}

// Extrae la ruta interna (empresa/legajo/archivo) desde la URL pública para borrarla
export function rutaDesdeUrlPublica(url: string): string | null {
  const marcador = `/object/public/${BUCKET_PERFIL}/`;
  const indice = url.indexOf(marcador);
  if (indice === -1) return null;
  return url.slice(indice + marcador.length);
}

// Obtiene la ruta de la foto actual del perfil (si tiene una cargada)
async function obtenerRutaFotoActual(
  rol: RolUsuario,
  legajo: number,
  cuitEmpresa: number
): Promise<string | null> {
  const configuracion = CONFIGURACION_POR_ROL[rol];

  const { data, error } = await supabaseCliente
    .from(configuracion.tabla)
    .select('url_foto')
    .eq(configuracion.columnaLegajo, legajo)
    .eq('EMP_CUIT', cuitEmpresa)
    .maybeSingle();

  if (error) {
    throw new Error(`No se pudo consultar la foto de perfil actual: ${error.message}`);
  }

  const fila = data as
    | AdminTabla
    | TecnicoTabla
    | UsuarioAutorizadoTabla
    | null;

  return fila?.url_foto ? rutaDesdeUrlPublica(fila.url_foto) : null;
}

// Sube la foto de perfil al bucket y guarda su URL pública en "url_foto"
export async function subirFotoPerfil(
  rol: RolUsuario,
  legajo: number,
  cuitEmpresa: number,
  archivo: File
): Promise<string> {
  if (!esArchivoImagen(archivo)) {
    throw new Error('Solo se permiten imágenes.');
  }

  const archivoOptimizado = await optimizarImagen(archivo, {
    maxBytes: MAX_BYTES_POR_FOTO_PERFIL,
  });

  const errorValidacion = validarFotoPerfil(archivoOptimizado);
  if (errorValidacion) {
    throw new Error(errorValidacion);
  }

  const configuracion = CONFIGURACION_POR_ROL[rol];
  const rutaAnterior = await obtenerRutaFotoActual(rol, legajo, cuitEmpresa);

  const extension = EXTENSIONES_IMAGEN[archivoOptimizado.type] || 'webp';
  const nombreUnico = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  const ruta = `${cuitEmpresa}/${legajo}/${nombreUnico}`;

  const { error: errorSubida } = await supabaseCliente.storage
    .from(BUCKET_PERFIL)
    .upload(ruta, archivoOptimizado, {
      contentType: archivoOptimizado.type,
      upsert: false,
    });

  if (errorSubida) {
    throw new Error(`No se pudo subir la foto de perfil: ${errorSubida.message}`);
  }

  const { data } = supabaseCliente.storage.from(BUCKET_PERFIL).getPublicUrl(ruta);
  const urlPublica = data.publicUrl;

  const { error: errorActualizacion } = await supabaseCliente
    .from(configuracion.tabla)
    .update({ url_foto: urlPublica })
    .eq(configuracion.columnaLegajo, legajo)
    .eq('EMP_CUIT', cuitEmpresa);

  if (errorActualizacion) {
    // Si no se pudo guardar en la tabla, no dejamos el archivo huérfano en el bucket
    await supabaseCliente.storage.from(BUCKET_PERFIL).remove([ruta]);
    throw new Error(
      `No se pudo guardar la foto de perfil: ${errorActualizacion.message}`
    );
  }

  // La foto anterior ya no se usa: la eliminamos del bucket (sin bloquear la operación)
  if (rutaAnterior && rutaAnterior !== ruta) {
    const { error: errorBorradoAnterior } = await supabaseCliente.storage
      .from(BUCKET_PERFIL)
      .remove([rutaAnterior]);
    if (errorBorradoAnterior) {
      console.warn(
        `No se pudo borrar la foto de perfil anterior: ${errorBorradoAnterior.message}`
      );
    }
  }

  return urlPublica;
}

// Elimina la foto de perfil: valor de "url_foto" + archivo del bucket
export async function eliminarFotoPerfil(
  rol: RolUsuario,
  legajo: number,
  cuitEmpresa: number
): Promise<void> {
  const configuracion = CONFIGURACION_POR_ROL[rol];
  const ruta = await obtenerRutaFotoActual(rol, legajo, cuitEmpresa);

  const { error: errorActualizacion } = await supabaseCliente
    .from(configuracion.tabla)
    .update({ url_foto: null })
    .eq(configuracion.columnaLegajo, legajo)
    .eq('EMP_CUIT', cuitEmpresa);

  if (errorActualizacion) {
    throw new Error(
      `No se pudo quitar la foto de perfil: ${errorActualizacion.message}`
    );
  }

  if (ruta) {
    const { error: errorBorrado } = await supabaseCliente.storage
      .from(BUCKET_PERFIL)
      .remove([ruta]);
    if (errorBorrado) {
      throw new Error(`No se pudo borrar el archivo de la foto de perfil: ${errorBorrado.message}`);
    }
  }
}
