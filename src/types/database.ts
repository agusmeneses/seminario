// Definición del modelo de datos de la tabla public."Empresa"
export interface EmpresaTabla {
  EMP_CUIT: number;
  EMP_nombre: string;
  EMP_telefono: string | null;
  EMP_correo: string | null;
  url_logo?: string | null;
}

// Definición del modelo de datos de la tabla public."Admin"
export interface AdminTabla {
  ADM_LEG: number;
  EMP_CUIT: number;
  ADM_nya: string;
  ADM_correo: string;
  ADM_telefono: string | null;
  ADM_activo: boolean;
  url_foto?: string | null;
}

// Definición del modelo de datos de la tabla public."Tecnico"
export interface TecnicoTabla {
  TEC_LEG: number;
  EMP_CUIT: number;
  TEC_nya: string;
  TEC_correo: string;
  TEC_estaDisponible: boolean;
  TEC_telefono: string | null;
  TEC_activo: boolean;
  url_foto?: string | null;
}

// Definición del modelo de datos de la tabla public."Usuario_Autorizado"
export interface UsuarioAutorizadoTabla {
  USRAUT_LEG: number;
  EMP_CUIT: number;
  USRAUT_nya: string;
  USRAUT_correo: string;
  USRAUT_telefono: string | null;
  USAUT_activo: boolean;
  url_foto?: string | null;
}

// Definición del modelo de datos de la tabla public."Especialidad"
export interface EspecialidadTabla {
  ESP_ID: number;
  ESP_nombre: string;
  ESP_descripcion: string | null;
  ESP_icono?: string | null;
  ESP_activo?: boolean;
}

// Definición del modelo de datos de la tabla public."Tipo_Equipo"
export interface TipoEquipoTabla {
  TEQ_ID: number;
  TEQ_nombre: string;
  TEQ_descripcion: string | null;
  TEQ_icono?: string | null;
  TEQ_activo?: boolean;
}

// Definición del modelo de datos de la tabla public."Equipo"
export interface EquipoTabla {
  EQP_ID: number;
  UBI_ID: number;
  TEQ_ID: number;
  PROV_CUIT: number;
  EQP_codigo?: string | null;
  EQP_nombre: string;
  EQP_modelo: string;
  EQP_marca: string | null;
  EQP_prioridad: number | null;
  EQP_estado: number | null;
  EQP_tipo_garantia: number | null;
  EQP_fecha_compra: string;
  EQP_fecha_venc_garantia: string | null;
  EQP_activo: boolean;
}

// Definición del modelo de datos de la tabla public."Proveedor"
export interface ProveedorTabla {
  PROV_CUIT: number;
  PROV_nombre: string;
  PROV_correo: string;
  PROV_telefono: string | null;
  PROV_direccion: string | null;
  PROV_activo?: boolean;
}

// Interfaz para la inserción de registros en la tabla "Proveedor"
export interface ProveedorInsercion {
  PROV_CUIT?: number;
  PROV_nombre: string;
  PROV_correo: string;
  PROV_telefono?: string | null;
  PROV_direccion?: string | null;
}

// Definición del modelo de datos de la tabla public."Ubicacion"
export interface UbicacionTabla {
  UBI_ID: number;
  UBI_piso: number;
  UBI_oficina: string;
  ED_ID: number;
  UBI_activo?: boolean;
}

// Definición del modelo de datos de la tabla public."Edificio"
export interface EdificioTabla {
  ED_ID: number;
  ED_nombre: string;
  ED_direccion: string;
  EMP_CUIT: number;
  ED_activo: boolean;
}

// Interfaz para la inserción de registros en la tabla "Edificio"
export interface EdificioInsercion {
  ED_nombre?: string;
  ED_direccion?: string;
  EMP_CUIT: number;
  ED_activo?: boolean;
}

// Definición del modelo de datos de la tabla public."Tarea_Generica"
export interface TareaGenericaTabla {
  TAR_ID: number;
  ESP_ID: number;
  TAR_nombre: string;
  TAR_descripcion: string | null;
  TAR_activo: boolean;
}

export interface TareaGenericaInsercion {
  ESP_ID: number;
  TAR_nombre: string;
  TAR_descripcion?: string | null;
  TAR_activo?: boolean;
}

// Tipos para los valores de estado y prioridad de OR y Línea de Tarea
// Fuente única de verdad: src/types/or.ts
import type { EstadoOR, PrioridadOR, EstadoLineaTarea } from './or';
export type { EstadoOR, PrioridadOR, EstadoLineaTarea };

// Definición del modelo de datos de la tabla public."OR"
export interface ORTabla {
  OR_ID: number;
  PLMNTPR_ID?: number | null;
  EQUIPO_ID: number;
  ADM_LEG?: number | null;
  EMP_CUIT?: number | null;
  OR_descripcion: string;
  OR_estado: EstadoOR;
  OR_prioridad: PrioridadOR;
  OR_fecha_alta: string;
  OR_fecha_programada?: string | null;
  OR_fecha_fin?: string | null;
  OR_activo: boolean;
}

export interface ORInsercion {
  PLMNTPR_ID?: number | null;
  EQUIPO_ID: number;
  ADM_LEG?: number | null;
  EMP_CUIT?: number | null;
  OR_descripcion: string;
  OR_estado?: EstadoOR; // 0: Abierta, 1: Cerrada, 2: Suspendida, 3: Cancelada, 4: Pendiente
  OR_prioridad: PrioridadOR; // 0: Baja, 1: Media, 2: Alta
  OR_fecha_alta?: string;
  OR_fecha_programada?: string | null;
  OR_fecha_fin?: string | null;
  OR_activo?: boolean;
}

// Definición del modelo de datos de la tabla public."Linea_Tarea"
export interface LineaTareaTabla {
  OR_ID: number;
  LINTAR_NRO: number | string;
  TAR_ID: number | null;
  TEC_LEG?: number | null;
  EMPEX_CUIT: number;
  LINTAR_fecha_hr_ini_real: string | null;
  LINTAR_fecha_hr_fin_real: string | null;
  LINTAR_estado: EstadoLineaTarea; // 0: Pendiente, 1: En curso, 2: Suspendida, 3: Completada, 4: Cancelada
  EMP_CUIT: number;
  LINTAR_activo: boolean;
  LINTAR_motivo_reapertura?: string | null;
  LINTAR_motivo_suspension?: string | null;
}

// Interfaz para la inserción de registros en la tabla "Linea_Tarea"
export interface LineaTareaInsercion {
  OR_ID: number;
  TAR_ID: number | null;
  TEC_LEG?: number | null;
  EMPEX_CUIT?: number | null;
  LINTAR_fecha_hr_ini_real?: string | null;
  LINTAR_fecha_hr_fin_real?: string | null;
  LINTAR_estado?: EstadoLineaTarea;
  EMP_CUIT: number;
  LINTAR_activo?: boolean;
  LINTAR_motivo_reapertura?: string | null;
  LINTAR_motivo_suspension?: string | null;
}

// Definición del modelo de datos de la tabla public."Empresa_Externa"
export interface EmpresaExternaTabla {
  EMPEX_CUIT: number;
  EMPEX_nombre: string;
  EMPEX_correo: string;
  EMPEX_telefono: string;
  EMPEX_activo?: boolean;
}

// Interfaz para la inserción de registros en la tabla "Empresa_Externa"
export interface EmpresaExternaInsercion {
  EMPEX_CUIT: number;
  EMPEX_nombre: string;
  EMPEX_correo: string;
  EMPEX_telefono: string;
  EMPEX_activo?: boolean;
}

// Definición del modelo de datos de la tabla public."Especialidades_EmpresaExterna"
export interface EspecialidadEmpresaExternaTabla {
  EMPEX_CUIT: number;
  ESP_ID: number;
  ESPEMPEX_activo?: boolean;
}

// Definición del modelo de datos de la tabla public."Falla"
export interface FallaTabla {
  FA_ID: number;
  FA_nombre: string;
  FA_descripcion: string;
  FA_activo: boolean;
}

// Definición del modelo de datos de la tabla public."FallaOR"
export interface FallaORTabla {
  FA_ID: number;
  detalle_falla: string;
  OR_ID: number;
  FAOR_activo: boolean;
}

export interface FallaORInsercion {
  FA_ID: number;
  detalle_falla: string;
  OR_ID: number;
  FAOR_activo?: boolean;
}

// Tipos para el estado de atención del ticket (diagrama: Abierta, En curso, Resuelto, Anulado)
export type EstadoTicket = 0 | 1 | 2 | 3;

// Definición del modelo de datos de la tabla public."Ticket"
// HU-42: cabecera del ticket. La unión N tickets -> 1 OR usa OR_ID nullable (migración 20260922000000).
export interface TicketTabla {
  TCK_ID: number;
  USRAUT_LEG: number;
  EQP_ID: number;
  TCK_fecha_Hora_creado: string;
  TCK_estado: EstadoTicket;
  EMP_CUIT: number;
  TCK_activo: boolean;
  OR_ID?: number | null;
  TCK_motivo_desestimacion?: string | null;
}

export interface TicketInsercion {
  USRAUT_LEG: number;
  EQP_ID: number;
  TCK_fecha_Hora_creado?: string;
  TCK_estado?: EstadoTicket;
  EMP_CUIT: number;
  TCK_activo?: boolean;
  OR_ID?: number | null;
  TCK_motivo_desestimacion?: string | null;
}

// Definición del modelo de datos de la tabla public."Linea_Ticket"
// HU-42: cada línea describe una falla puntual del equipo dentro del mismo ticket.
export interface LineaTicketTabla {
  LT_nro_linea: number;
  TCK_ID: number;
  LT_fechaHora: string;
  LT_descripcion: string;
  LT_activo: boolean;
}

export interface LineaTicketInsercion {
  TCK_ID: number;
  LT_descripcion: string;
  LT_fechaHora?: string;
  LT_activo?: boolean;
}

// Definición del modelo de datos de la tabla public."Evidencia_Ticket"
// Fotos de la falla (bucket ticket-evidencias). Máx 5 por ticket, controlado en UI.
export interface EvidenciaTicketTabla {
  EVT_ID: number;
  TCK_ID: number;
  EVT_url: string;
  EVT_activo: boolean;
}

export interface EvidenciaTicketInsercion {
  TCK_ID: number;
  EVT_url: string;
  EVT_activo?: boolean;
}

// Definición del modelo de datos de la tabla public."PlanMantPrev"
export interface PlanMantPrevTabla {
  PLMNTPR_ID: number;
  TEQ_ID: number;
  PLMNTPR_descripcion: string;
  PLMNTPR_periodo: number; // Duración en meses
  PLMNTPR_activo: boolean;
  PLMNTPR_fecha_inicio?: string;
  ADM_LEG?: number | null;
  PLMNTPR_creado_el?: string;
}

export interface PlanMantPrevInsercion {
  TEQ_ID: number;
  PLMNTPR_descripcion: string;
  PLMNTPR_periodo: number;
  PLMNTPR_activo?: boolean;
  PLMNTPR_fecha_inicio?: string;
  ADM_LEG?: number | null;
}

// Definición del modelo de datos de la tabla public."Tareas_Generica_Plan"
export interface TareaGenericaPlanTabla {
  TARGENPLAN_ID: number;
  PLNMNTPR_ID: number;
  TAR_ID: number;
  TARGENPLAN_nombre: string;
  TARGENPLAN_activo: boolean;
  TEC_LEG?: number | null;
  EMPEX_CUIT?: number | null;
}

export interface TareaGenericaPlanInsercion {
  PLNMNTPR_ID: number;
  TAR_ID: number;
  TARGENPLAN_nombre?: string;
  TARGENPLAN_activo?: boolean;
  TEC_LEG?: number | null;
  EMPEX_CUIT?: number | null;
}

// Definición del modelo de datos de la tabla public."Historial_Mantenimiento_Preventivo"
export interface HistorialMantenimientoPreventivoTabla {
  HMP_ID: number;
  EQP_ID: number;
  PLMNTPR_ID: number;
  HMP_fecha_hora: string | null; // Fecha y hora de finalización / último service
  HMP_proxima_fecha: string | null; // Próxima fecha programada para el mantenimiento
  HMP_activo: boolean;
}
