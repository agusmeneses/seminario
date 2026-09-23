// Definición de dominio del modelo Ubicacion para la interfaz de usuario
export interface Ubicacion {
  id: number;
  piso: number;
  oficina: string;
  idEdificio: number;
  nombreEdificio?: string;
  activo?: boolean;
}

// Estructura de datos utilizada en el formulario de creación de una nueva Ubicación
export interface FormularioNuevaUbicacion {
  piso: string;
  oficina: string;
  idEdificio: string;
}
