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
  ESP_ID?: number;
  id?: number | string;
  ESP_nombre?: string;
  nombre?: string;
  ESP_descripcion?: string | null;
  descripcion?: string | null;
  EMP_CUIT?: number;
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

// Interfaz para la inserción de registros en la tabla "Admin"
export interface AdminInsercion {
  ADM_LEG: number;
  EMP_CUIT: number;
  ADM_nya: string;
  ADM_correo: string;
  ADM_telefono?: string | null;
}

// Interfaz para la inserción de registros en la tabla "Tecnico"
export interface TecnicoInsercion {
  TEC_LEG: number;
  EMP_CUIT: number;
  TEC_nya: string;
  TEC_correo: string;
  TEC_estaDisponible?: boolean;
  TEC_telefono?: string | null;
}

// Interfaz para la inserción de registros en la tabla "Usuario_Autorizado"
export interface UsuarioAutorizadoInsercion {
  USRAUT_LEG: number;
  EMP_CUIT: number;
  USRAUT_nya: string;
  USRAUT_correo: string;
  USRAUT_telefono?: string | null;
}

// Interfaz para la inserción de registros en la tabla "Especialidad"
export interface EspecialidadInsercion {
  ESP_nombre?: string;
  nombre?: string;
  ESP_descripcion?: string | null;
  descripcion?: string | null;
  EMP_CUIT?: number;
}

// Interfaz para la inserción de registros en la tabla "Tipo_Equipo"
export interface TipoEquipoInsercion {
  TEQ_nombre: string;
  TEQ_descripcion?: string | null;
}

// Interfaz para la inserción de registros en la tabla "Equipo"
export interface EquipoInsercion {
  UBI_ID: number;
  TEQ_ID: number;
  PROV_CUIT: number;
  EQP_nombre: string;
  EQP_modelo: string;
  EQP_marca?: string | null;
  EQP_prioridad?: number | null;
  EQP_estado?: number | null;
  EQP_tipo_garantia?: number | null;
  EQP_fecha_compra: string;
  EQP_fecha_venc_garantia?: string | null;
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

// Interfaz para la inserción de registros en la tabla "Ubicacion"
export interface UbicacionInsercion {
  UBI_piso: number;
  UBI_oficina: string;
  ED_ID: number;
}

// Estados posibles para la carga y petición asíncrona de datos
export type EstadoCarga = 'inactivo' | 'cargando' | 'exitoso' | 'error';

