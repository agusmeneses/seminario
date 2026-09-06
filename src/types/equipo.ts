// Definicion de dominio del modelo Equipo para la interfaz de usuario
export interface Equipo {
  id: number;
  ubiId: number;
  teqId: number;
  provCuit: number;
  nombre: string;
  modelo: string;
  marca: string;
  prioridad: number | null;
  estado: number | null;
  tipoGarantia: number | null;
  fechaCompra: string;
  fechaVencGarantia: string;
  validezGarantia: boolean;
  activo: boolean;
}

// Estructura de datos utilizada en el formulario de creacion/edicion de un Equipo
export interface FormularioNuevoEquipo {
  nombre: string;
  modelo: string;
  marca: string;
  ubiId: string;
  teqId: string;
  provCuit: string;
  fechaCompra: string;
  fechaVencGarantia: string;
  validezGarantia: boolean;
  tipoGarantia: string;
  estado: string;
  prioridad: string;
}
