// Tipos e interfaces estrictos para la vista de Analítica (Dashboard ejecutivo)

export type PeriodoMeses = 3 | 6 | 12 | 'personalizado';

export interface RangoFechaPersonalizado {
  desde: string; // YYYY-MM-DD
  hasta: string; // YYYY-MM-DD
}

export interface MesAnalitica {
  claveMes: string; // "YYYY-MM"
  etiquetaMes: string; // "Nov", "Dic", "Ene*"
  esParcial: boolean;
  ticketsCreados: number;
  orFinalizadas: number;
  orCorrectivasFinalizadas: number;
  orPreventivasFinalizadas: number;
  tiempoPromedioResolucionDias: number; // OR_fecha_fin - OR_fecha_alta
  tiempoPromedioEjecucionHoras: number; // LINTAR_fin - LINTAR_ini de técnicos internos
  tareasTecnicosInternos: number;
  tareasEmpresasExternas: number;
  porcentajeExternas: number;
  cierreVsDemandaPorcentaje: number;
}

export interface EspecialidadCarga {
  id: number | string;
  nombre: string;
  cantidadTareas: number;
  porcentaje: number;
  horasPromedio: number;
}

export interface EquipoCriticoFalla {
  equipoId: number;
  nombre: string;
  tipoEquipo: string;
  cantidadFallas: number;
}

export interface FallaPareto {
  fallaId: number;
  nombre: string;
  nombreCorto: string;
  casos: number;
  porcentaje: number;
  porcentajeAcumulado: number;
  esVital: boolean; // dentro del 80% acumulado
}

export interface AlertasAtencion {
  ticketsSinOR: number;
  orDemoradasMasDe7Dias: number;
  preventivosProximos7Dias: number;
  equiposGarantiaVencida: number;
}

export interface ResumenPeriodo {
  promedioResolucionDias: number;
  promedioEjecucionHoras: number;
  totalOrFinalizadas: number;
  totalTicketsCreados: number;
  cierreVsDemanda: number;
  totalTareasTecnicos: number;
  totalTareasExternas: number;
  totalTareas: number;
  porcentajeTecnicos: number;
  porcentajeExternas: number;
  // Variación vs período inmediatamente anterior (en %)
  deltas: {
    resolucion: number | null;
    ejecucion: number | null;
    orFinalizadas: number | null;
    tickets: number | null;
    cierreVsDemanda: number | null;
  } | null;
}

export interface DatosAnaliticaProcesados {
  seriesMensuales: MesAnalitica[];
  resumen: ResumenPeriodo;
  especialidadesCarga: EspecialidadCarga[];
  especialidadesDemora: EspecialidadCarga[];
  equiposCriticos: EquipoCriticoFalla[];
  fallasPareto: FallaPareto[];
  alertas: AlertasAtencion;
  insights: {
    demanda: string;
    resolucion: string;
    ejecucion: string;
    equipos: string;
    pareto: string;
    tercerizacion: string;
    especialidad: string;
  };
}
