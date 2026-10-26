export type TipoAlertaOperativa =
  | 'or_revision'
  | 'tarea_suspendida'
  | 'tarea_asignada'
  | 'tarea_reabierta'
  | 'tarea_cancelada'
  | 'ticket_aceptado'
  | 'ticket_denegado'
  | 'ticket_resuelto'
  | 'ticket_creado';

export interface AlertaOperativa {
  id: string;
  tipo: TipoAlertaOperativa;
  titulo: string;
  mensaje: string;
  fechaReferencia?: string;
  esNueva?: boolean;
  entidadTipo: 'or' | 'tarea' | 'ticket';
  entidadId: string | number;
  orId?: number;
  lintarNro?: string;
  ticketId?: number;
}
