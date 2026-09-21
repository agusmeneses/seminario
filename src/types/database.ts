// Definición del modelo de datos de la tabla public."Empresa"
export interface EmpresaTabla {
  EMP_CUIT: number;
  EMP_nombre: string;
  EMP_telefono: string | null;
  EMP_correo: string | null;
}

// Definición del modelo de datos de la tabla public."Admin"
export interface AdminTabla {
  ADM_LEG: number;
  EMP_CUIT: number;
  ADM_nya: string;
  ADM_correo: string;
  ADM_telefono: string | null;
}

// Definición del modelo de datos de la tabla public."Tecnico"
export interface TecnicoTabla {
  TEC_LEG: number;
  EMP_CUIT: number;
  TEC_nya: string;
  TEC_correo: string;
  TEC_estaDisponible: boolean;
  TEC_telefono: string | null;
}

// Definición del modelo de datos de la tabla public."Usuario_Autorizado"
export interface UsuarioAutorizadoTabla {
  USRAUT_LEG: number;
  EMP_CUIT: number;
  USRAUT_nya: string;
  USRAUT_correo: string;
  USRAUT_telefono: string | null;
}

// Definición del modelo de datos de la tabla public."Especialidad"
export interface EspecialidadTabla {
  ESP_ID: number;
  ESP_nombre: string;
  ESP_descripcion: string | null;
}

// Definición del modelo de datos de la tabla public."Tipo_Equipo"
export interface TipoEquipoTabla {
  TEQ_ID: number;
  TEQ_nombre: string;
  TEQ_descripcion: string | null;
  TEQ_activo?: boolean;
}

// Definición del modelo de datos de la tabla public."Equipo"
export interface EquipoTabla {
  EQP_ID: number;
  UBI_ID: number;
  TEQ_ID: number;
  PROV_CUIT: number;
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

// Definición del modelo de datos de la tabla public."Tarea_Generica"
export interface TareaGenericaTabla {
  TAR_ID: number;
  ESP_ID: number;
  TAR_nombre: string;
  TAR_descripcion: string;
  TAR_activo: boolean;
}

