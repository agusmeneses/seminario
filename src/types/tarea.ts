// Definición de dominio del modelo Tarea Genérica para la interfaz de usuario
export interface TareaGenerica {
  id: number;
  nombre: string;
  especialidadId: number;
  especialidadNombre: string;
  descripcion: string;
  activo?: boolean;
}

// Estructura de datos utilizada en el formulario de creación y edición de una Tarea Genérica
export interface FormularioNuevaTareaGenerica {
  nombre: string;
  especialidadId: number | string;
  descripcion: string;
}

// Estructura simplificada para el catálogo de especialidades en selectores
export interface OpcionEspecialidad {
  id: number;
  nombre: string;
  icono?: string;
}
