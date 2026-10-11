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
  activo: boolean;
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
}

export interface FormularioPlanDatos {
  teqId: number | '';
  titulo: string;
  descripcion: string;
  periodoMeses: number | '';
  fechaInicio?: string;
  tareas: LineaTareaFormulario[];
}
