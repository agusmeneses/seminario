export interface TareaPlan {
  targenplanId?: number;
  tarId: number;
  nombreTarea: string;
  espId: number;
  espNombre?: string;
  tipo: 'Técnico' | 'Empresa externa' | 'Sin asignar';
  tecLeg?: number | null;
  empexCuit?: number | null;
  asignadoNombre: string;
  asignadoFoto?: string | null;
  activo: boolean;
}

export interface ProximoEquipoPlanInfo {
  equipoId: number;
  equipoNombre: string;
  fecha: string;
  fechaFormateada: string;
  esORAbierta?: boolean;
}

export interface PlanPreventivo {
  id: number;
  teqId: number;
  tipoEquipoNombre: string;
  tipoEquipoIcono?: string | null;
  titulo: string;
  descripcion: string;
  periodoMeses: number;
  fechaInicio?: string; // ISO YYYY-MM-DD
  activo: boolean;
  admLeg?: number | null;
  creadoPor: string;
  creadoEl: string;
  tareas: TareaPlan[];
  equiposAfectadosCount?: number;
  proximoEquipoAfectado?: ProximoEquipoPlanInfo | null;
}

export interface LineaTareaFormulario {
  tempId: string;
  tarId: number;
  nombreTarea: string;
  espId: number;
  tipo: 'Técnico' | 'Empresa externa' | 'Sin asignar';
  tecLeg?: number | null;
  empexCuit?: number | null;
  asignadoNombre: string;
  asignadoFoto?: string | null;
}

export interface FormularioPlanDatos {
  teqId: number | '';
  titulo: string;
  descripcion: string;
  periodoMeses: number | '';
  fechaInicio?: string;
  tareas: LineaTareaFormulario[];
}

export interface EventoCalendarioPreventivo {
  id: string;
  tipo: 'programado' | 'or_generada';
  fecha: string; // YYYY-MM-DD
  equipoId: number;
  equipoNombre: string;
  equipoModelo?: string | null;
  tipoEquipoId: number;
  tipoEquipoNombre: string;
  tipoEquipoIcono?: string | null;
  planId: number;
  planTitulo: string;
  planPeriodoMeses: number;
  orId?: number | null;
  orEstado?: number | null; // EstadoOR
  tareas?: TareaPlan[];
}
