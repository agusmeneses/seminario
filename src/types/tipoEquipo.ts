// Definición de dominio del modelo TipoEquipo para la interfaz de usuario
export interface TipoEquipo {
  id: number;
  nombre: string;
  descripcion: string;
  cantidadEquipos?: number;
  icono?: string;
  activo?: boolean;
}

// Estructura de datos utilizada en el formulario de creación de un Tipo de Equipo
export interface FormularioNuevoTipoEquipo {
  nombre: string;
  descripcion: string;
  icono?: string;
}
