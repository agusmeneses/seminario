// Tipos de roles disponibles en la plataforma según las tablas de la base de datos
export type RolUsuario = 'Administrador' | 'Técnico' | 'Usuario autorizado';

// Opciones de filtro para la tabla de usuarios
export type TipoFiltroRol = 'Todos' | 'Especialidades' | RolUsuario;

// Modelo principal de datos de un Usuario para la capa de presentación
export interface Usuario {
  id: string;
  legajo: string;
  nombre: string;
  tipo: RolUsuario;
  correo: string;
  telefono: string;
  cuitEmpresa?: number;
  estaDisponible?: boolean;
  activo?: boolean;
  especialidades?: string[];
  especialidadesIds?: string[];
  especialidadesIconos?: string[];
}

// Estructura para el formulario de creación de usuario
export interface FormularioNuevoUsuario {
  nombre: string;
  correo: string;
  legajo: string;
  telefono: string;
  tipo: RolUsuario;
  estaDisponible?: boolean;
  especialidadesIds?: string[];
  contrasena: string; // En edición, vacía significa no cambiarla
}
