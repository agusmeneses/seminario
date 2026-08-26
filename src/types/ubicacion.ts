// Definición del modelo de dominio Edificio para selectores y referencias
export interface Edificio {
  id: number;
  direccion: string;
  cuitEmpresa: number;
}

// Definición de dominio del modelo Ubicacion para la interfaz de usuario
export interface Ubicacion {
  id: number;
  piso: number;
  oficina: number;
  idEdificio: number;
  direccionEdificio?: string;
}

// Estructura de datos utilizada en el formulario de creación de una nueva Ubicación
export interface FormularioNuevaUbicacion {
  piso: string;
  oficina: string;
  idEdificio: string;
}
