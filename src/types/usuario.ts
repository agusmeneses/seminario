// Tipos de roles disponibles en la plataforma según las tablas de la base de datos
export type RolUsuario = 'Administrador' | 'Técnico' | 'Usuario autorizado';

// Opciones de filtro para la tabla de usuarios
export type TipoFiltroRol = 'Todos' | RolUsuario;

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
}

// Modelo principal de datos de una Especialidad para la capa de presentación
export interface Especialidad {
  id: string;
  nombre: string;
  descripcion: string;
  cuitEmpresa?: number;
}

// Estructura para el formulario de creación de usuario
export interface FormularioNuevoUsuario {
  nombre: string;
  correo: string;
  legajo: string;
  telefono: string;
  tipo: RolUsuario;
  especialidadId?: string;
}

// Estructura para el formulario de creación de especialidad
export interface FormularioNuevaEspecialidad {
  nombre: string;
  descripcion: string;
}

// Contadores de métricas del panel
export interface MetricasUsuarios {
  totales: number;
  administradores: number;
  tecnicos: number;
  autorizados: number;
}
