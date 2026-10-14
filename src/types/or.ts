// Estados posibles para una Orden de Reparación
// 0: Abierta, 1: Cerrada, 2: Suspendida, 3: Cancelada, 4: Pendiente
export type EstadoOR = 0 | 1 | 2 | 3 | 4;

export const MAPA_ESTADO_OR: Record<EstadoOR, string> = {
  0: "Abierta",
  1: "Cerrada",
  2: "Suspendida",
  3: "Cancelada",
  4: "Pendiente",
};

// Prioridades posibles para una Orden de Reparación
// 0: Baja, 1: Media, 2: Alta
export type PrioridadOR = 0 | 1 | 2;

export const MAPA_PRIORIDAD_OR: Record<PrioridadOR, string> = {
  0: "Baja",
  1: "Media",
  2: "Alta",
};

// Estados posibles para una Línea de Tarea
// 0: Pendiente, 1: En curso, 2: Suspendida, 3: Completada
export type EstadoLineaTarea = 0 | 1 | 2 | 3;

export const MAPA_ESTADO_LINEA_TAREA: Record<EstadoLineaTarea, string> = {
  0: "Pendiente",
  1: "En curso",
  2: "Suspendida",
  3: "Completada",
};

export interface TareaGenerica {
  tar_id: string;
  esp_id: string;
  esp_nombre: string;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
}

export interface OR {
  or_id: string;
  plmn_id: string;
  eqp_id: string;
  eqp_nombre: string;
  eqp_tipo_nombre: string;
  descripcion: string;
  estado: EstadoOR;
  prioridad: PrioridadOR;
  fecha_alta: string;
  fecha_programada?: string | null;
  fecha_fin: string | null;
  activo: boolean;
  adm_leg?: number | null;
  admin_nya?: string | null;
  emp_cuit?: number | null;
  Admin?: {
    ADM_LEG: number;
    ADM_nya: string;
  } | null;
  Linea_Tarea?: { 
    TAR_ID?: number;
    LINTAR_estado: EstadoLineaTarea; 
    LINTAR_activo: boolean;
    TEC_LEG?: number | null;
    EMPEX_CUIT?: number | null;
    Tarea_Generica?: { TAR_nombre: string } | { TAR_nombre: string }[] | null;
    Tecnico?: { TEC_nya: string } | null;
    Empresa_Externa?: { EMPEX_nombre: string } | null;
  }[];
  FallaOR?: {
    FA_ID: number;
    detalle_falla: string;
    FAOR_activo: boolean;
    Falla?: {
      FA_ID: number;
      FA_nombre: string;
      FA_descripcion: string;
    } | null;
  }[];
}

export interface GrupoORPreventiva {
  plan_id: string;
  eqp_tipo_nombre: string;
  descripcion: string;
  fecha_programada: string;
  ordenes: OR[];
}

export interface LineaTarea {
  or_id: string;
  lintar_nro: number;
  tar_id: string;
  tar_nombre: string;
  tec_leg: string;
  tec_nombre: string;
  emp_cuit: string;
  lintar_fecha_hr_ini_estimada: string;
  lintar_fecha_hr_fin_estimada: string;
  lintar_fecha_hr_ini_real: string | null;
  lintar_fecha_hr_fin_real: string | null;
  lintar_estado: EstadoLineaTarea;
  activo: boolean;
}

export interface FormularioFallaOR {
  fa_id: string;
  nombre?: string;
  detalle_falla?: string;
}

export interface FormularioOR {
  eqp_id: string;
  eqp_nombre?: string;
  descripcion: string;
  prioridad: PrioridadOR;
  fallas?: FormularioFallaOR[];
  tareas: {
    tar_id: string;
    tec_leg?: string;
    empex_cuit?: string;
    estado?: EstadoLineaTarea;
    // HU-49: nro de la línea existente para actualizarla en edición (sin esto se inserta nueva)
    lintar_nro?: string;
  }[];
}

export interface FormularioLineaTarea {
  tar_id: string;
  tec_leg?: string;
  empex_cuit?: string;
  estado?: EstadoLineaTarea;
}
