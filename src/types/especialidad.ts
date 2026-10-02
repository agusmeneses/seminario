// Modelo principal de datos de una Especialidad para la capa de presentación
export interface Especialidad {
  id: string;
  nombre: string;
  descripcion: string;
  cantidadTecnicos?: number;
  cantidadEmpresasExternas?: number;
  icono?: string | null;
  activo?: boolean;
}

// Estructura para el formulario de creación de especialidad
export interface FormularioNuevaEspecialidad {
  nombre: string;
  descripcion: string;
  icono?: string | null;
}
