// Definición de dominio del modelo EmpresaExterna para la interfaz de usuario
export interface EmpresaExterna {
  cuit: number;
  nombre: string;
  correo: string;
  telefono: string;
  activo?: boolean;
  especialidades: string[];
  especialidadesIds?: string[];
}

// Estructura de datos utilizada en el formulario de creación de una Empresa Externa
export interface FormularioNuevaEmpresaExterna {
  cuit: string;
  nombre: string;
  correo: string;
  telefono: string;
  especialidadesIds: string[];
}

