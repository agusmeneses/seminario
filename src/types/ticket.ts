// Definición de dominio del modelo Ticket para la interfaz de usuario
// HU-42: el usuario registra tickets de falla sobre equipos (cabecera + líneas de detalle)
// HU-44: los estados se modifican automáticamente al avanzar la OR

// 0: Abierta, 1: En curso, 2: Resuelto, 3: Anulado (según diagrama de estados de Ticket)
export type EstadoTicket = 0 | 1 | 2 | 3;

export const MAPA_ESTADO_TICKET: Record<EstadoTicket, string> = {
  0: 'Abierto',
  1: 'En curso',
  2: 'Resuelto',
  3: 'Anulado',
};

// Línea de detalle de un ticket (tabla Linea_Ticket)
export interface LineaTicket {
  nroLinea: number;
  tckId: number;
  descripcion: string;
  fechaHora: string;
  activo: boolean;
}

// Evidencia fotográfica de un ticket (tabla Evidencia_Ticket + bucket ticket-evidencias)
export interface EvidenciaTicket {
  id: number;
  tckId: number;
  url: string;
  activo: boolean;
}

// Ticket completo para la interfaz (cabecera + líneas + equipo + ubicación + evidencias)
export interface Ticket {
  id: number;
  eqpId: number;
  eqpNombre: string;
  eqpTipoNombre: string;
  ubiDescripcion: string;
  edificioNombre: string;
  edificioDireccion: string;
  usrautLeg: number;
  usrautNombre: string;
  usrautFoto?: string | null;
  empCuit: number;
  fechaCreado: string;
  estado: EstadoTicket;
  activo: boolean;
  orId: number | null;
  lineas: LineaTicket[];
  evidencias: EvidenciaTicket[];
  motivoDesestimacion?: string | null;
}

// Datos del formulario de nuevo ticket (HU-42)
// usrautLeg: solo lo informa el admin (elige por quién reporta). El usuario autorizado usa su propio legajo.
export interface FormularioNuevoTicket {
  eqpId: string;
  usrautLeg?: string;
  fotos: File[];
  lineas: {
    descripcion: string;
  }[];
}
