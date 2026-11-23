// Tipos e interfaces estrictos para el Panel de Analítica dividido en 3 vistas

export type VistaActivaAnalitica = 'mantenimientos' | 'tareas' | 'tecnicos';

export type PeriodoMeses = 1 | 3 | 6 | 12 | 'personalizado';

export type FiltroTipoMantenimiento = 'todos' | 'correctivo' | 'preventivo';

export type FiltroPrioridadOR = 'todas' | '0' | '1' | '2';

export interface RangoFechaPersonalizado {
  desde: string; // YYYY-MM-DD
  hasta: string; // YYYY-MM-DD
}

export interface OpcionFiltroSimple {
  id: string;
  nombre: string;
}

export interface MesAnalitica {
  claveMes: string; // "YYYY-MM"
  etiquetaMes: string; // "Nov", "Dic", "Ene*"
  esParcial: boolean;
  ticketsCreados: number;
  ticketsAtendidos: number;
  tiempoPromedioAtencionTicketHoras: number; // OR_fecha_alta - TCK_fecha_Hora_creado (en horas)
  orCreadas: number;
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
  tareasCompletadas: number;
  tareasPendientes: number;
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
  orPreventivasPendientes: number;
  orEnRevision: number;
  orPrioridadAltaAbiertas: number;
}

// =============================================================
// Métricas específicas para la Vista de Tareas (Vista 2)
// =============================================================

export interface MetricaTareaGenerica {
  tareaId: number | string;
  nombre: string;
  nombreCorto: string;
  especialidadId: number | string;
  especialidadNombre: string;
  aparicionesEnOR: number;
  porcentajeFrecuencia: number;
  tareasCompletadas: number;
  tareasEnCursoOPendientes: number;
  tasaCompletitud: number;
  horasPromedio: number;
  conteoConTiempos: number;
  // Impacto de esta tarea en la duración de la OR que la contiene
  diasPromedioORConTarea: number;
  probabilidadDemoraOR: number; // % de OR con esta tarea que superan la duración media/meta de OR
  orEvaluadasConTarea: number;
}

export interface DistribucionComplejidadOR {
  etiqueta: string; // "1 tarea", "2 tareas", "3 tareas", "4+ tareas"
  descripcion: string;
  cantidadOR: number;
  porcentaje: number;
  diasPromedioResolucionOR: number;
  probabilidadDemoraOR: number; // % de OR en este tramo que tardan más que la media/meta
}

export interface ResumenTareasPeriodo {
  totalTareasPeriodo: number;
  tareasCompletadasPeriodo: number;
  tareasPendientesPeriodo: number;
  tasaCumplimientoTareas: number;
  promedioTareasPorOR: number;
  maxTareasEnUnaOR: number;
  totalORConTareas: number;
  tiempoPromedioTareaHoras: number;
  probabilidadDemoraORCompuesta: number; // % de probabilidad de demora cuando una OR tiene >1 tarea o tareas críticas
  probabilidadDemoraORSimple: number; // % de probabilidad de demora cuando una OR tiene 1 sola tarea
  deltas: {
    totalTareas: number | null;
    cumplimiento: number | null;
    promedioTareasPorOR: number | null;
    tiempoPromedioHoras: number | null;
  } | null;
}

// =============================================================
// Métricas específicas para la Vista de Técnicos (Vista 3)
// =============================================================

export interface DesempenoTecnicoItem {
  legajo: number;
  nombre: string;
  correo: string;
  telefono: string;
  urlFoto: string | null;
  estaDisponible: boolean;
  activo: boolean;
  especialidades: string[];
  especialidadesIds: string[];
  tareasAsignadasPeriodo: number;
  tareasCompletadasPeriodo: number;
  tareasEnCursoPeriodo: number;
  tasaCumplimiento: number;
  horasPromedioTarea: number;
  horasTotalesRegistradas: number;
  conteoTareasConTiempo: number;
  horasPromedioDemoraInicio: number;
  horasTotalesDemoraInicio: number;
  conteoTareasConDemoraInicio: number;
}

export interface DesempenoEmpresaExternaItem {
  cuit: number;
  nombre: string;
  tareasAsignadas: number;
  tareasCompletadas: number;
  porcentajeDelTotalExterno: number;
}

export interface ResumenTecnicosPeriodo {
  totalTareasTecnicosPeriodo: number;
  tareasCompletadasTecnicosPeriodo: number;
  tareasPendientesTecnicosPeriodo: number;
  tareasSuspendidasTecnicosPeriodo: number;
  tasaCumplimientoTecnicos: number;
  promedioHorasTecnicos: number;
  tecnicosConActividad: number;
  totalTecnicosPlantel: number;
  totalTareasExternasPeriodo: number;
  porcentajeTecnicosPeriodo: number;
  porcentajeExternasPeriodo: number;
  deltas: {
    tareasCompletadas: number | null;
    tareasSuspendidas?: number | null;
    tasaCumplimiento: number | null;
    promedioHoras: number | null;
    tercerizacion: number | null;
  } | null;
}

// =============================================================
// Resumen general y contenedor de datos procesados
// =============================================================

export interface ResumenPeriodo {
  promedioAtencionTicketHoras: number;
  ticketsVinculadosPeriodo: number;
  ticketsAtendidosPeriodo: number;
  tasaTicketsAtendidos: number; // % de tickets del período que ya tienen OR o fueron resueltos
  promedioResolucionDias: number;
  promedioEjecucionHoras: number;
  totalOrCreadas: number;
  totalOrFinalizadas: number;
  tasaCierreOR: number; // % de OR finalizadas sobre las OR activas/dadas de alta en el período
  totalOrCorrectivasFinalizadas: number;
  totalOrPreventivasFinalizadas: number;
  totalTicketsCreados: number;
  cierreVsDemanda: number;
  totalFallasPeriodo: number;
  equiposConFallasCount: number;
  totalTareasTecnicos: number;
  totalTareasExternas: number;
  totalTareas: number;
  porcentajeTecnicos: number;
  porcentajeExternas: number;
  // Variación vs período inmediatamente anterior (en %)
  deltas: {
    atencionTicket: number | null;
    resolucion: number | null;
    ejecucion: number | null;
    orFinalizadas: number | null;
    tasaCierreOR: number | null;
    tickets: number | null;
    ticketsAtendidos?: number | null;
    fallas: number | null;
    cierreVsDemanda: number | null;
  } | null;
}

export interface DatosAnaliticaProcesados {
  // Series y resumen para Vista 1 (Mantenimientos) y PDF
  seriesMensuales: MesAnalitica[];
  resumen: ResumenPeriodo;
  equiposCriticos: EquipoCriticoFalla[];
  fallasPareto: FallaPareto[];
  alertas: AlertasAtencion;

  // Datos para Vista 2 (Tareas)
  resumenTareas: ResumenTareasPeriodo;
  tareasMasFrecuentes: MetricaTareaGenerica[];
  tareasMasLentas: MetricaTareaGenerica[];
  tareasMayorRiesgoDemoraOR: MetricaTareaGenerica[];
  catalogoTareasAnalitica: MetricaTareaGenerica[];
  complejidadOR: DistribucionComplejidadOR[];
  especialidadesTareas: EspecialidadCarga[];

  // Datos para Vista 3 (Técnicos)
  resumenTecnicos: ResumenTecnicosPeriodo;
  rankingTecnicos: DesempenoTecnicoItem[];
  empresasExternasRanking: DesempenoEmpresaExternaItem[];
  especialidadesCarga: EspecialidadCarga[];
  especialidadesDemora: EspecialidadCarga[];

  // Insights ejecutivos para reportes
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
