import { supabaseCliente } from './supabaseCliente';
import type { EstadoOR } from '../types/database';
import type { EstadoTicket } from '../types/ticket';

// Mapeo HU-44 según diagrama de estados de Ticket:
// Ticket creado -> Abierta; Abierta -> En curso al generar OR;
// En curso -> Resuelto cuando EstadoOR = Cerrada o Cancelada;
// En curso se mantiene mientras EstadoOR <> Cerrada/Cancelada.
// Anulado solo sale directo de Abierta (no se detectan fallas), nunca por la OR.
export function mapearEstadoORaTicket(estadoOR: EstadoOR): EstadoTicket {
  switch (estadoOR) {
    case 0:
      return 1;
    case 1:
      return 2;
    case 2:
      return 1;
    case 3:
      return 3; // Al cancelar la OR, sus tickets asociados en curso pasan a Anulado
    case 4:
      return 1; // Pendiente de asignación: el ticket permanece En curso (1)
    case 5:
      return 1; // En revisión de finalización: el ticket permanece En curso (1) hasta que el Admin cierre la OR
    default:
      return 1;
  }
}

// Detecta si la columna OR_ID ya existe en Ticket (migración aplicada o no)
// Si no existe, se usa el modo por equipo como alternativa transitoria
export async function soportaUnionTicketOR(): Promise<boolean> {
  const respuesta = await supabaseCliente
    .from('Ticket')
    .select('OR_ID')
    .limit(0);
  if (respuesta.error) {
    const mensaje = respuesta.error.message || '';
    if (mensaje.includes('OR_ID') || mensaje.includes('42703') || mensaje.includes('column')) {
      return false;
    }
    // Otro error (red, RLS): asumir sin unión para no romper
    return false;
  }
  return true;
}

// Propaga el estado de una OR a sus tickets vinculados (HU-44)
// Usa OR_ID si existe, si no usa EQP_ID como alternativa por equipo
export async function propagarEstadoTicketsDeOR(
  orId: number,
  equipoId: number,
  nuevoEstadoOR: EstadoOR,
  motivoDesestimacion?: string | null
): Promise<{ actualizados: number; modo: 'or_id' | 'equipo' }> {
  const nuevoEstadoTicket = mapearEstadoORaTicket(nuevoEstadoOR);
  const usaOR = await soportaUnionTicketOR();

  const datosActualizacion: { TCK_estado: EstadoTicket; TCK_motivo_desestimacion?: string | null } = {
    TCK_estado: nuevoEstadoTicket,
  };
  if (nuevoEstadoOR === 3) {
    datosActualizacion.TCK_motivo_desestimacion = motivoDesestimacion ?? null;
  } else if (motivoDesestimacion === null) {
    datosActualizacion.TCK_motivo_desestimacion = null;
  }

  if (usaOR) {
    let query = supabaseCliente
      .from('Ticket')
      .update(datosActualizacion)
      .eq('OR_ID', orId)
      .eq('TCK_activo', true);

    // Al cancelar la OR, solo los tickets en estado "En curso" (1) pasan a Anulado (3)
    if (nuevoEstadoOR === 3) {
      query = query.eq('TCK_estado', 1);
    }

    const { data, error } = await query.select('TCK_ID');
    if (error) {
      throw new Error(`No se pudo actualizar los tickets de la OR: ${error.message}`);
    }
    return { actualizados: data?.length ?? 0, modo: 'or_id' };
  }

  // Alternativa transitoria por equipo (sin migración): mueve los tickets del mismo equipo
  let estadosOrigen: EstadoTicket[] = [0, 1];
  if (nuevoEstadoOR === 0) {
    estadosOrigen = [0];
  } else if (nuevoEstadoOR === 3) {
    estadosOrigen = [1];
  }
  const { data, error } = await supabaseCliente
    .from('Ticket')
    .update(datosActualizacion)
    .eq('EQP_ID', equipoId)
    .in('TCK_estado', estadosOrigen)
    .eq('TCK_activo', true)
    .select('TCK_ID');
  if (error) {
    throw new Error(`No se pudo actualizar los tickets del equipo: ${error.message}`);
  }
  return { actualizados: data?.length ?? 0, modo: 'equipo' };
}

// Vincula N tickets a la OR recién creada (regla de equipo: mismo EQP_ID)
// Devuelve cuántos marcó a En curso
export async function vincularTicketsAOR(
  ticketIds: number[],
  orId: number,
  equipoId: number
): Promise<{ vinculados: number; modo: 'or_id' | 'equipo' }> {
  if (ticketIds.length === 0) {
    return { vinculados: 0, modo: 'or_id' };
  }
  const usaOR = await soportaUnionTicketOR();
  if (usaOR) {
    const { data, error } = await supabaseCliente
      .from('Ticket')
      .update({ OR_ID: orId, TCK_estado: 1 })
      .in('TCK_ID', ticketIds)
      .eq('EQP_ID', equipoId)
      .eq('TCK_activo', true)
      .select('TCK_ID');
    if (error) {
      throw new Error(`No se pudo vincular los tickets a la OR: ${error.message}`);
    }
    return { vinculados: data?.length ?? 0, modo: 'or_id' };
  }

  const { data, error } = await supabaseCliente
    .from('Ticket')
    .update({ TCK_estado: 1 })
    .in('TCK_ID', ticketIds)
    .eq('EQP_ID', equipoId)
    .eq('TCK_activo', true)
    .select('TCK_ID');
  if (error) {
    throw new Error(`No se pudo marcar los tickets en curso: ${error.message}`);
  }
  return { vinculados: data?.length ?? 0, modo: 'equipo' };
}
