// Definición de dominio del modelo Falla para la interfaz de usuario
export interface Falla {
  id: number;
  nombre: string;
  descripcion: string;
  activo?: boolean;
}

// Estructura de datos utilizada en el formulario de creación y edición de una Falla Genérica
export interface FormularioNuevaFalla {
  nombre: string;
  descripcion: string;
}

export type FallaGenericaOpcion = Falla;
