import { EstadoLineaTarea, PrioridadOR, EstadoOR } from './or';

export interface UbicacionEquipoItem {
  UBI_piso: number;
  UBI_oficina: string;
  Edificio?: {
    ED_nombre: string;
  } | {
    ED_nombre: string;
  }[] | null;
}

export interface EquipoItemOR {
  EQP_ID: number;
  EQP_nombre: string;
  EQP_codigo?: string | null;
  EQP_modelo?: string;
  EQP_marca?: string | null;
  TEQ_ID?: number;
  Tipo_Equipo?: {
    TEQ_ID: number;
    TEQ_nombre: string;
  } | {
    TEQ_ID: number;
    TEQ_nombre: string;
  }[] | null;
  Ubicacion?: UbicacionEquipoItem | UbicacionEquipoItem[] | null;
}

export interface ORItemLineaTarea {
  OR_ID: number;
  OR_descripcion: string;
  OR_estado: EstadoOR;
  OR_prioridad: PrioridadOR;
  OR_fecha_alta: string;
  OR_fecha_fin?: string | null;
  EQUIPO_ID: number;
  Equipo?: EquipoItemOR | EquipoItemOR[] | null;
  Ticket?: { TCK_ID: number; TCK_motivo_desestimacion?: string | null } | { TCK_ID: number; TCK_motivo_desestimacion?: string | null }[] | null;
}

export interface TareaGenericaItemLineaTarea {
  TAR_ID: number;
  TAR_nombre: string;
  TAR_descripcion?: string | null;
  ESP_ID: number;
  Especialidad?: {
    ESP_ID: number;
    ESP_nombre: string;
    ESP_icono?: string | null;
  } | {
    ESP_ID: number;
    ESP_nombre: string;
    ESP_icono?: string | null;
  }[] | null;
}

// Interfaz para la respuesta cruda de Supabase de Linea_Tarea con joins
export interface LineaTareaConRelaciones {
  OR_ID: number;
  LINTAR_NRO: number | string;
  TAR_ID: number | null;
  TEC_LEG?: number | null;
  EMPEX_CUIT?: number | null;
  LINTAR_fecha_hr_ini_real?: string | null;
  LINTAR_fecha_hr_fin_real?: string | null;
  LINTAR_estado: EstadoLineaTarea;
  EMP_CUIT: number;
  LINTAR_activo: boolean;
  LINTAR_motivo_reapertura?: string | null;
  LINTAR_motivo_suspension?: string | null;
  OR?: ORItemLineaTarea | ORItemLineaTarea[] | null;
  Tarea_Generica?: TareaGenericaItemLineaTarea | TareaGenericaItemLineaTarea[] | null;
}

// Modelo aplanado y tipado para la UI de Tareas del Técnico
export interface TareaTecnico {
  orId: number;
  lintarNro: number | string;
  tarId: number | null;
  tarNombre: string;
  tarDescripcion: string | null;
  especialidadId?: number | null;
  especialidadNombre?: string | null;
  especialidadIcono?: string | null;
  equipoId: number;
  equipoNombre: string;
  equipoCodigo?: string | null;
  equipoModelo?: string | null;
  equipoMarca?: string | null;
  tipoEquipoId?: number | null;
  tipoEquipoNombre?: string | null;
  ubicacionTexto: string;
  orDescripcion: string;
  orPrioridad: PrioridadOR;
  orEstado: EstadoOR;
  lintarEstado: EstadoLineaTarea;
  orFechaAlta?: string | null;
  fechaInicioReal?: string | null;
  fechaFinReal?: string | null;
  motivoReapertura?: string | null;
  motivoSuspension?: string | null;
  motivoCancelacion?: string | null;
  activo: boolean;
}
