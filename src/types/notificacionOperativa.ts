export type TipoAlertaOperativa =
  | 'or_revision'
  | 'tarea_suspendida'
  | 'tarea_asignada'
  | 'tarea_reabierta'
  | 'ticket_aceptado'
  | 'ticket_denegado';

export interface AlertaOperativa {
  id: string;
  tipo: TipoAlertaOperativa;
  titulo: string;
  mensaje: string;
  subtexto?: string;
  fechaReferencia?: string;
  entidadTipo: 'or' | 'tarea' | 'ticket';
  entidadId: string | number;
  orId?: number;
  lintarNro?: string;
  ticketId?: number;
}
