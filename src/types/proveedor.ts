// Definición de dominio del modelo Proveedor para la interfaz de usuario
export interface Proveedor {
  cuit: number;
  nombre: string;
  correo: string;
  telefono: string;
  direccion: string;
  activo?: boolean;
}

// Estructura de datos utilizada en el formulario de creación de un nuevo Proveedor
export interface FormularioNuevoProveedor {
  cuit: string;
  nombre: string;
  correo: string;
  telefono: string;
  direccion: string;
}
