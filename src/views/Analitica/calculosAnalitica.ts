import {
  PeriodoMeses,
  RangoFechaPersonalizado,
  FiltroTipoMantenimiento,
  FiltroPrioridadOR,
  MesAnalitica,
  EspecialidadCarga,
  EquipoCriticoFalla,
  FallaPareto,
  AlertasAtencion,
  ResumenPeriodo,
  MetricaTareaGenerica,
  DistribucionComplejidadOR,
  ResumenTareasPeriodo,
  DesempenoTecnicoItem,
  DesempenoEmpresaExternaItem,
  ResumenTecnicosPeriodo,
  DatosAnaliticaProcesados,
} from './tiposAnalitica';

export const META_RESOLUCION_DIAS = 5;
export const META_ATENCION_TICKET_HORAS = 24;
export const UMBRAL_TERCERIZACION_BAJA = 15;
export const UMBRAL_TERCERIZACION_ALTA = 25;

const MESES_CORTOS = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

export interface RegistroORCrudo {
  OR_ID: number;
  PLMNTPR_ID: number | null;
  EQUIPO_ID: number;
  OR_descripcion: string;
  OR_estado: number;
  OR_prioridad: number;
  OR_fecha_alta: string;
  OR_fecha_programada?: string | null;
  OR_fecha_fin: string | null;
  Equipo?: {
    EQP_ID: number;
    EQP_nombre: string;
    TEQ_ID?: number;
    Tipo_Equipo?: { TEQ_ID: number; TEQ_nombre: string } | { TEQ_ID: number; TEQ_nombre: string }[] | null;
  } | {
    EQP_ID: number;
    EQP_nombre: string;
    TEQ_ID?: number;
    Tipo_Equipo?: { TEQ_ID: number; TEQ_nombre: string } | { TEQ_ID: number; TEQ_nombre: string }[] | null;
  }[] | null;
}

export interface RegistroTicketCrudo {
  TCK_ID: number;
  TCK_fecha_Hora_creado: string;
  TCK_estado: number;
  TCK_activo: boolean;
  OR_ID: number | null;
  EQP_ID: number;
}

export interface RegistroLineaTareaCrudo {
  OR_ID: number;
  LINTAR_NRO: number | string;
  TAR_ID: number | null;
  TEC_LEG: number | null;
  EMPEX_CUIT: number | null;
  LINTAR_fecha_hr_ini_real: string | null;
  LINTAR_fecha_hr_fin_real: string | null;
  LINTAR_estado: number;
  LINTAR_activo: boolean;
  LINTAR_motivo_suspension?: string | null;
  Tarea_Generica?: {
    TAR_ID: number;
    TAR_nombre: string;
    ESP_ID: number;
    Especialidad?: { ESP_ID: number; ESP_nombre: string } | { ESP_ID: number; ESP_nombre: string }[] | null;
  } | {
    TAR_ID: number;
    TAR_nombre: string;
    ESP_ID: number;
    Especialidad?: { ESP_ID: number; ESP_nombre: string } | { ESP_ID: number; ESP_nombre: string }[] | null;
  }[] | null;
  Tecnico?: {
    TEC_LEG: number;
    TEC_nya: string;
    TEC_correo?: string;
    TEC_telefono?: string | null;
    TEC_estaDisponible?: boolean;
    TEC_activo?: boolean;
    url_foto?: string | null;
  } | {
    TEC_LEG: number;
    TEC_nya: string;
    TEC_correo?: string;
    TEC_telefono?: string | null;
    TEC_estaDisponible?: boolean;
    TEC_activo?: boolean;
    url_foto?: string | null;
  }[] | null;
  Empresa_Externa?: {
    EMPEX_CUIT: number;
    EMPEX_nombre: string;
  } | {
    EMPEX_CUIT: number;
    EMPEX_nombre: string;
  }[] | null;
}

export interface RegistroFallaORCrudo {
  FA_ID: number;
  OR_ID: number;
  detalle_falla: string;
  FAOR_activo: boolean;
  Falla?: { FA_ID: number; FA_nombre: string } | { FA_ID: number; FA_nombre: string }[] | null;
}

export interface RegistroTecnicoCrudo {
  TEC_LEG: number;
  TEC_nya: string;
  TEC_correo: string;
  TEC_telefono: string | null;
  TEC_estaDisponible: boolean;
  TEC_activo: boolean;
  url_foto?: string | null;
}

export interface RegistroEspecialidadTecnicoCrudo {
  TEC_LEG: number;
  ESP_ID: number;
  ESPTEC_activo?: boolean;
  Especialidad?: { ESP_ID: number; ESP_nombre: string } | { ESP_ID: number; ESP_nombre: string }[] | null;
}

export interface ParametrosProcesamientoAnalitica {
  periodo: PeriodoMeses;
  rangoPersonalizado?: RangoFechaPersonalizado | null;
  fechaReferencia?: Date;
  // Filtros de Vista 1: Mantenimientos
  filtroTipoMantenimiento?: FiltroTipoMantenimiento;
  filtroTipoEquipoId?: string;
  filtroPrioridadOR?: FiltroPrioridadOR;
  // Filtros de Vista 2: Tareas
  filtroEspecialidadTareasId?: string;
  filtroTareaGenericaId?: string;
  filtroOrigenORTareas?: FiltroTipoMantenimiento;
  // Filtros de Vista 3: Técnicos
  filtroEspecialidadTecnicosId?: string;
  filtroTecnicoLegajo?: string;
  filtroTareaTecnicosId?: string;
  // Datos crudos
  listaOR: RegistroORCrudo[];
  listaTickets: RegistroTicketCrudo[];
  listaLineasTarea: RegistroLineaTareaCrudo[];
  listaFallasOR: RegistroFallaORCrudo[];
  listaTecnicos?: RegistroTecnicoCrudo[];
  listaEspecialidadesTecnicos?: RegistroEspecialidadTecnicoCrudo[];
  alertas: AlertasAtencion;
}

interface ClaveMesDescriptor {
  clave: string;
  etiqueta: string;
  esParcial: boolean;
}

function generarClavesRangoPersonalizado(desde: string, hasta: string): ClaveMesDescriptor[] {
  const [anioD, mesD] = desde.slice(0, 7).split('-').map(Number);
  const [anioH, mesH] = hasta.slice(0, 7).split('-').map(Number);

  const resultado: ClaveMesDescriptor[] = [];
  let anioActual = anioD;
  let mesActual = mesD;

  const hoy = new Date();
  const claveHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;

  while (anioActual < anioH || (anioActual === anioH && mesActual <= mesH)) {
    const clave = `${anioActual}-${String(mesActual).padStart(2, '0')}`;
    const nombreMes = MESES_CORTOS[mesActual - 1];
    const esMesEnCurso = clave === claveHoy;

    resultado.push({
      clave,
      etiqueta: esMesEnCurso ? `${nombreMes}*` : nombreMes,
      esParcial: esMesEnCurso,
    });

    mesActual++;
    if (mesActual > 12) {
      mesActual = 1;
      anioActual++;
    }
  }

  return resultado.length > 0 ? resultado : generarClavesMeses(new Date(), 6);
}

function generarClavesMeses(fechaFin: Date, cantidadMeses: number): ClaveMesDescriptor[] {
  const resultado: ClaveMesDescriptor[] = [];
  const anioActual = fechaFin.getFullYear();
  const mesActualIndex = fechaFin.getMonth();

  for (let i = cantidadMeses - 1; i >= 0; i--) {
    const d = new Date(anioActual, mesActualIndex - i, 1);
    const anio = d.getFullYear();
    const mesNum = String(d.getMonth() + 1).padStart(2, '0');
    const clave = `${anio}-${mesNum}`;
    const nombreMes = MESES_CORTOS[d.getMonth()];
    const esMesEnCurso = i === 0;

    resultado.push({
      clave,
      etiqueta: esMesEnCurso ? `${nombreMes}*` : nombreMes,
      esParcial: esMesEnCurso,
    });
  }

  return resultado;
}

export function normalizarRelacionUnica<T>(relacion: T | T[] | null | undefined): T | null {
  if (!relacion) return null;
  return Array.isArray(relacion) ? (relacion[0] ?? null) : relacion;
}

function calcularDeltaPorcentual(actual: number, anterior: number): number | null {
  if (anterior === 0) {
    return actual === 0 ? 0 : null;
  }
  return Number((((actual - anterior) / anterior) * 100).toFixed(1));
}

function obtenerTimestampSeguro(fechaStr: string | null | undefined): number | null {
  if (!fechaStr) return null;
  const normalizada = fechaStr.length === 10 ? `${fechaStr}T12:00:00` : fechaStr;
  const ms = new Date(normalizada).getTime();
  return Number.isFinite(ms) ? ms : null;
}

// Calcula las horas entre la creación de un ticket y la fecha de alta de su OR
function calcularHorasAtencionTicket(fechaTicket: string, fechaAltaOR: string): number | null {
  if (!fechaTicket || !fechaAltaOR) return null;
  const tTicket = new Date(fechaTicket).getTime();
  const tAlta = new Date(fechaAltaOR).getTime();
  if (!Number.isFinite(tTicket) || !Number.isFinite(tAlta)) return null;

  if (fechaAltaOR.length > 10 && tAlta >= tTicket) {
    const horas = (tAlta - tTicket) / (1000 * 60 * 60);
    return horas <= 2160 ? horas : null;
  }

  const diaTicket = fechaTicket.slice(0, 10);
  const diaAlta = fechaAltaOR.slice(0, 10);
  if (diaAlta === diaTicket) {
    const difHoras = (tAlta - tTicket) / (1000 * 60 * 60);
    return difHoras > 0 ? difHoras : 1.5;
  }

  const msDiaTicket = new Date(`${diaTicket}T00:00:00`).getTime();
  const msDiaAlta = new Date(`${diaAlta}T00:00:00`).getTime();
  if (msDiaAlta > msDiaTicket) {
    const dias = (msDiaAlta - msDiaTicket) / (1000 * 60 * 60 * 24);
    const horas = dias * 24;
    return horas <= 2160 ? horas : null;
  }

  return null;
}

// Calcula la duración en días de una OR cerrada (o abierta si ya supera la meta)
function calcularDiasDuracionOR(orden: RegistroORCrudo): number | null {
  if (!orden.OR_fecha_alta) return null;
  if (orden.OR_estado === 1 && orden.OR_fecha_fin) {
    const tAlta = new Date(orden.OR_fecha_alta).getTime();
    const tFin = new Date(orden.OR_fecha_fin).getTime();
    if (Number.isFinite(tAlta) && Number.isFinite(tFin) && tFin >= tAlta) {
      return Math.max(0.2, (tFin - tAlta) / (1000 * 60 * 60 * 24));
    }
    const diaAlta = orden.OR_fecha_alta.slice(0, 10);
    const diaFin = orden.OR_fecha_fin.slice(0, 10);
    if (diaAlta === diaFin) return 0.5;
  }
  return null;
}

function tieneMotivoSuspensionReal(motivo?: string | null): boolean {
  if (!motivo) return false;
  const lineas = motivo
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => Boolean(l) && !l.startsWith('Cancelación'));
  return lineas.length > 0;
}

export function procesarDatosAnalitica(params: ParametrosProcesamientoAnalitica): DatosAnaliticaProcesados {
  const {
    periodo,
    rangoPersonalizado,
    fechaReferencia = new Date(),
    filtroTipoMantenimiento = 'todos',
    filtroTipoEquipoId = 'todos',
    filtroPrioridadOR = 'todas',
    filtroEspecialidadTareasId = 'todas',
    filtroTareaGenericaId = 'todas',
    filtroOrigenORTareas = 'todos',
    filtroEspecialidadTecnicosId = 'todas',
    filtroTecnicoLegajo = 'todos',
    filtroTareaTecnicosId = 'todas',
    listaOR,
    listaTickets,
    listaLineasTarea,
    listaFallasOR,
    listaTecnicos = [],
    listaEspecialidadesTecnicos = [],
    alertas,
  } = params;

  // ------------------------------------------------------------------
  // 1. Definición exacta de ventanas temporales (Actual y Previa)
  // ------------------------------------------------------------------
  let mesesActuales: ClaveMesDescriptor[];
  let mesesPrevios: ClaveMesDescriptor[];
  let inicioActualMs: number;
  let finActualMs: number;
  let inicioPrevioMs: number;
  let finPrevioMs: number;

  if (periodo === 'personalizado' && rangoPersonalizado?.desde && rangoPersonalizado?.hasta) {
    mesesActuales = generarClavesRangoPersonalizado(rangoPersonalizado.desde, rangoPersonalizado.hasta);
    const cantMeses = mesesActuales.length;
    const [anioD, mesD] = rangoPersonalizado.desde.slice(0, 7).split('-').map(Number);
    const dInicioPrev = new Date(anioD, mesD - 2, 1);
    mesesPrevios = generarClavesMeses(dInicioPrev, cantMeses);

    inicioActualMs = new Date(`${rangoPersonalizado.desde.slice(0, 10)}T00:00:00`).getTime();
    finActualMs = new Date(`${rangoPersonalizado.hasta.slice(0, 10)}T23:59:59.999`).getTime();
    const duracionMs = Math.max(finActualMs - inicioActualMs, 24 * 60 * 60 * 1000);
    finPrevioMs = inicioActualMs - 1;
    inicioPrevioMs = finPrevioMs - duracionMs;
  } else {
    const cantMeses = typeof periodo === 'number' ? periodo : 6;
    mesesActuales = generarClavesMeses(fechaReferencia, cantMeses);
    const dFinPrev = new Date(fechaReferencia.getFullYear(), fechaReferencia.getMonth() - cantMeses, 1);
    mesesPrevios = generarClavesMeses(dFinPrev, cantMeses);

    const [anioIniAct, mesIniAct] = mesesActuales[0].clave.split('-').map(Number);
    inicioActualMs = new Date(anioIniAct, mesIniAct - 1, 1, 0, 0, 0, 0).getTime();
    finActualMs = new Date(
      fechaReferencia.getFullYear(),
      fechaReferencia.getMonth() + 1,
      0,
      23,
      59,
      59,
      999
    ).getTime();

    const [anioIniPrev, mesIniPrev] = mesesPrevios[0].clave.split('-').map(Number);
    inicioPrevioMs = new Date(anioIniPrev, mesIniPrev - 1, 1, 0, 0, 0, 0).getTime();
    finPrevioMs = inicioActualMs - 1;
  }

  const estaEnPeriodoActual = (fechaStr: string | null | undefined): boolean => {
    const ms = obtenerTimestampSeguro(fechaStr);
    return ms !== null && ms >= inicioActualMs && ms <= finActualMs;
  };

  const estaEnPeriodoPrevio = (fechaStr: string | null | undefined): boolean => {
    const ms = obtenerTimestampSeguro(fechaStr);
    return ms !== null && ms >= inicioPrevioMs && ms <= finPrevioMs;
  };

  // Mapa rápido de OR y de Equipo -> Tipo de Equipo
  const mapaOR = new Map<number, RegistroORCrudo>();
  const mapaEquipoTipoId = new Map<number, string>();

  listaOR.forEach((orden) => {
    mapaOR.set(orden.OR_ID, orden);
    const eqObj = normalizarRelacionUnica(orden.Equipo);
    const teqObj = eqObj ? normalizarRelacionUnica(eqObj.Tipo_Equipo) : null;
    const teqId = teqObj?.TEQ_ID ?? eqObj?.TEQ_ID;
    if (orden.EQUIPO_ID && teqId !== undefined && teqId !== null) {
      mapaEquipoTipoId.set(orden.EQUIPO_ID, String(teqId));
    }
  });

  // Helper de filtros para Vista 1 (Mantenimientos)
  const pasaFiltroORMantenimiento = (orden: RegistroORCrudo): boolean => {
    const esPreventiva = Boolean(orden.PLMNTPR_ID);
    if (filtroTipoMantenimiento === 'correctivo' && esPreventiva) return false;
    if (filtroTipoMantenimiento === 'preventivo' && !esPreventiva) return false;

    if (filtroPrioridadOR !== 'todas' && String(orden.OR_prioridad) !== filtroPrioridadOR) {
      return false;
    }

    if (filtroTipoEquipoId !== 'todos') {
      const eqObj = normalizarRelacionUnica(orden.Equipo);
      const teqObj = eqObj ? normalizarRelacionUnica(eqObj.Tipo_Equipo) : null;
      const teqId = teqObj?.TEQ_ID ?? eqObj?.TEQ_ID;
      if (String(teqId ?? '') !== filtroTipoEquipoId) return false;
    }

    return true;
  };

  const pasaFiltroTicketMantenimiento = (tck: RegistroTicketCrudo): boolean => {
    if (filtroTipoMantenimiento === 'preventivo') return false;

    if (tck.OR_ID) {
      const ordenVinculada = mapaOR.get(tck.OR_ID);
      if (ordenVinculada && !pasaFiltroORMantenimiento(ordenVinculada)) return false;
    } else if (filtroTipoEquipoId !== 'todos') {
      const teqId = mapaEquipoTipoId.get(tck.EQP_ID);
      if (teqId && teqId !== filtroTipoEquipoId) return false;
    }

    return true;
  };

  // ==================================================================
  // VISTA 1: PROCESAMIENTO DE MANTENIMIENTOS Y EQUIPOS
  // ==================================================================
  interface AcumuladorMes {
    clave: string;
    etiqueta: string;
    esParcial: boolean;
    tickets: number;
    ticketsAtendidos: number;
    sumaAtencionTicketHoras: number;
    orCreadas: number;
    orFin: number;
    orCorrFin: number;
    orPrevFin: number;
    sumaResolDias: number;
    conteoResolDias: number;
    sumaEjecHoras: number;
    conteoEjecHoras: number;
    tareasTecnicos: number;
    tareasExternas: number;
  }

  const crearAcumulador = (m: ClaveMesDescriptor): AcumuladorMes => ({
    clave: m.clave,
    etiqueta: m.etiqueta,
    esParcial: m.esParcial,
    tickets: 0,
    ticketsAtendidos: 0,
    sumaAtencionTicketHoras: 0,
    orCreadas: 0,
    orFin: 0,
    orCorrFin: 0,
    orPrevFin: 0,
    sumaResolDias: 0,
    conteoResolDias: 0,
    sumaEjecHoras: 0,
    conteoEjecHoras: 0,
    tareasTecnicos: 0,
    tareasExternas: 0,
  });

  const mapaMesesActuales = new Map<string, AcumuladorMes>();
  mesesActuales.forEach((m) => mapaMesesActuales.set(m.clave, crearAcumulador(m)));

  const mapaMesesPrevios = new Map<string, AcumuladorMes>();
  mesesPrevios.forEach((m) => mapaMesesPrevios.set(m.clave, crearAcumulador(m)));

  // 1.1 Acumular Tickets y Tiempo de Atención de Tickets (Ticket -> OR)
  let ticketsVinculadosAct = 0;
  let ticketsAtendidosOResueltosAct = 0;
  let ticketsAtendidosOResueltosPrev = 0;
  let sumaAtencionHorasAct = 0;
  let ticketsVinculadosPrev = 0;
  let sumaAtencionHorasPrev = 0;

  listaTickets.forEach((tck) => {
    if (!tck.TCK_fecha_Hora_creado) return;
    if (!pasaFiltroTicketMantenimiento(tck)) return;

    const claveMes = tck.TCK_fecha_Hora_creado.slice(0, 7);
    const enActual = estaEnPeriodoActual(tck.TCK_fecha_Hora_creado);
    const enPrevio = !enActual && estaEnPeriodoPrevio(tck.TCK_fecha_Hora_creado);

    if (!enActual && !enPrevio) return;

    const acc = enActual ? mapaMesesActuales.get(claveMes) : mapaMesesPrevios.get(claveMes);
    if (acc) {
      acc.tickets += 1;
    }

    if (enActual && (tck.OR_ID !== null || tck.TCK_estado === 2)) {
      ticketsAtendidosOResueltosAct += 1;
    } else if (enPrevio && (tck.OR_ID !== null || tck.TCK_estado === 2)) {
      ticketsAtendidosOResueltosPrev += 1;
    }

    if (tck.OR_ID) {
      const orden = mapaOR.get(tck.OR_ID);
      if (orden && orden.OR_fecha_alta) {
        const horasAtencion = calcularHorasAtencionTicket(tck.TCK_fecha_Hora_creado, orden.OR_fecha_alta);
        if (horasAtencion !== null) {
          if (enActual) {
            ticketsVinculadosAct += 1;
            sumaAtencionHorasAct += horasAtencion;
            if (acc) {
              acc.ticketsAtendidos += 1;
              acc.sumaAtencionTicketHoras += horasAtencion;
            }
          } else if (enPrevio) {
            ticketsVinculadosPrev += 1;
            sumaAtencionHorasPrev += horasAtencion;
            if (acc) {
              acc.ticketsAtendidos += 1;
              acc.sumaAtencionTicketHoras += horasAtencion;
            }
          }
        }
      }
    }
  });

  // 1.2 Acumular Órdenes de Reparación (Dadas de alta y Cerradas en el período)
  listaOR.forEach((orden) => {
    if (!pasaFiltroORMantenimiento(orden)) return;
    if (orden.OR_estado === 3) return; // Excluir canceladas

    const esPreventiva = Boolean(orden.PLMNTPR_ID);

    // A. OR dadas de alta en el período
    if (orden.OR_fecha_alta) {
      const enAltaAct = estaEnPeriodoActual(orden.OR_fecha_alta);
      const enAltaPrev = !enAltaAct && estaEnPeriodoPrevio(orden.OR_fecha_alta);
      const claveMesAlta = orden.OR_fecha_alta.slice(0, 7);
      const accAlta = enAltaAct
        ? mapaMesesActuales.get(claveMesAlta)
        : enAltaPrev
        ? mapaMesesPrevios.get(claveMesAlta)
        : undefined;
      if (accAlta) {
        accAlta.orCreadas += 1;
      }
    }

    // B. OR finalizadas en el período
    if (orden.OR_estado === 1 && orden.OR_fecha_fin) {
      const enFinAct = estaEnPeriodoActual(orden.OR_fecha_fin);
      const enFinPrev = !enFinAct && estaEnPeriodoPrevio(orden.OR_fecha_fin);
      if (!enFinAct && !enFinPrev) return;

      const claveMesFin = orden.OR_fecha_fin.slice(0, 7);
      const accFin = enFinAct ? mapaMesesActuales.get(claveMesFin) : mapaMesesPrevios.get(claveMesFin);

      if (accFin) {
        accFin.orFin += 1;
        if (esPreventiva) {
          accFin.orPrevFin += 1;
        } else {
          accFin.orCorrFin += 1;
        }

        const diasResol = calcularDiasDuracionOR(orden);
        if (diasResol !== null) {
          accFin.sumaResolDias += diasResol;
          accFin.conteoResolDias += 1;
        }
      }
    }
  });

  // 1.3 Equipos con más fallas y Fallas más frecuentes (Pareto) en el período actual
  const fallasConteoMap = new Map<number, { id: number; nombre: string; casos: number }>();
  const equiposConteoMap = new Map<number, { id: number; nombre: string; tipoEquipo: string; fallas: number }>();
  let totalFallasPrev = 0;

  listaFallasOR.forEach((fo) => {
    if (!fo.FAOR_activo) return;
    const orden = mapaOR.get(fo.OR_ID);
    if (!orden || !orden.OR_fecha_alta) return;
    if (!pasaFiltroORMantenimiento(orden)) return;

    const enActual = estaEnPeriodoActual(orden.OR_fecha_alta);
    const enPrevio = !enActual && estaEnPeriodoPrevio(orden.OR_fecha_alta);

    if (enPrevio) {
      totalFallasPrev += 1;
      return;
    }
    if (!enActual) return;

    const fallaItem = normalizarRelacionUnica(fo.Falla);
    const faId = fo.FA_ID;
    const faNombre = fallaItem?.FA_nombre || fo.detalle_falla || `Falla #${faId}`;
    if (!fallasConteoMap.has(faId)) {
      fallasConteoMap.set(faId, { id: faId, nombre: faNombre, casos: 0 });
    }
    fallasConteoMap.get(faId)!.casos += 1;

    const equipo = normalizarRelacionUnica(orden.Equipo);
    const eqId = orden.EQUIPO_ID;
    const eqNombre = equipo?.EQP_nombre || `Equipo #${eqId}`;
    const tipoEquipoObj = equipo ? normalizarRelacionUnica(equipo.Tipo_Equipo) : null;
    const eqTipo = tipoEquipoObj?.TEQ_nombre || 'General';

    if (!equiposConteoMap.has(eqId)) {
      equiposConteoMap.set(eqId, { id: eqId, nombre: eqNombre, tipoEquipo: eqTipo, fallas: 0 });
    }
    equiposConteoMap.get(eqId)!.fallas += 1;
  });

  const equiposCriticos: EquipoCriticoFalla[] = Array.from(equiposConteoMap.values())
    .sort((a, b) => b.fallas - a.fallas)
    .slice(0, 8)
    .map((e) => ({
      equipoId: e.id,
      nombre: e.nombre,
      tipoEquipo: e.tipoEquipo,
      cantidadFallas: e.fallas,
    }));

  const listaFallasOrdenadas = Array.from(fallasConteoMap.values()).sort((a, b) => b.casos - a.casos);
  const totalCasosFallas = listaFallasOrdenadas.reduce((acc, f) => acc + f.casos, 0);

  let acumuladoCasos = 0;
  const fallasPareto: FallaPareto[] = listaFallasOrdenadas.map((f) => {
    acumuladoCasos += f.casos;
    const porcentaje = totalCasosFallas > 0 ? Number(((f.casos / totalCasosFallas) * 100).toFixed(1)) : 0;
    const porcentajeAcumulado = totalCasosFallas > 0 ? Number(((acumuladoCasos / totalCasosFallas) * 100).toFixed(1)) : 0;
    const prevAcumulado = totalCasosFallas > 0 ? ((acumuladoCasos - f.casos) / totalCasosFallas) * 100 : 0;
    const esVital = prevAcumulado < 80;
    const nombreCorto = f.nombre.length > 16 ? `${f.nombre.slice(0, 14)}…` : f.nombre;

    return {
      fallaId: f.id,
      nombre: f.nombre,
      nombreCorto,
      casos: f.casos,
      porcentaje,
      porcentajeAcumulado,
      esVital,
    };
  });

  // ==================================================================
  // VISTA 2: ANÁLISIS DE TAREAS Y PROBABILIDAD DE DEMORA EN OR
  // ==================================================================
  // Primero calculamos para cada OR del período:
  // - cuántas tareas tiene
  // - qué tareas genéricas incluye
  // - cuál fue la duración real de la OR (en días) y la suma de horas de sus tareas
  interface ResumenORConTareas {
    orId: number;
    cantidadTareas: number;
    diasDuracionOR: number | null;
    horasTareasSumadas: number;
    tareasIds: Set<string>;
  }

  const mapaORConTareasActual = new Map<number, ResumenORConTareas>();
  const conteoTareasPorORPrevio = new Map<number, number>();

  const mapaTareasGenericas = new Map<
    string,
    {
      tareaId: number | string;
      nombre: string;
      especialidadId: number | string;
      especialidadNombre: string;
      apariciones: number;
      completadas: number;
      pendientes: number;
      sumaHoras: number;
      conteoHoras: number;
      orIdsSet: Set<number>;
    }
  >();

  const mapaEspecialidadesTareas = new Map<
    string,
    {
      id: number | string;
      nombre: string;
      cantidadTareas: number;
      completadas: number;
      pendientes: number;
      sumaHoras: number;
      conteoHoras: number;
    }
  >();

  let totalTareasVista2Act = 0;
  let tareasCompletadasVista2Act = 0;
  let sumaHorasVista2Act = 0;
  let conteoHorasVista2Act = 0;

  let totalTareasVista2Prev = 0;
  let tareasCompletadasVista2Prev = 0;
  let sumaHorasVista2Prev = 0;
  let conteoHorasVista2Prev = 0;

  listaLineasTarea.forEach((lt) => {
    if (!lt.LINTAR_activo) return;
    if (lt.LINTAR_estado === 4) return;

    const orden = mapaOR.get(lt.OR_ID);
    const fechaReferenciaTarea =
      lt.LINTAR_fecha_hr_fin_real ||
      lt.LINTAR_fecha_hr_ini_real ||
      orden?.OR_fecha_fin ||
      orden?.OR_fecha_alta ||
      null;

    const enActual = estaEnPeriodoActual(fechaReferenciaTarea) || estaEnPeriodoActual(orden?.OR_fecha_alta);
    const enPrevio = !enActual && (estaEnPeriodoPrevio(fechaReferenciaTarea) || estaEnPeriodoPrevio(orden?.OR_fecha_alta));

    if (!enActual && !enPrevio) return;

    const esPreventiva = Boolean(orden?.PLMNTPR_ID);
    if (filtroOrigenORTareas === 'correctivo' && esPreventiva) return;
    if (filtroOrigenORTareas === 'preventivo' && !esPreventiva) return;

    const tarGen = normalizarRelacionUnica(lt.Tarea_Generica);
    const esp = tarGen ? normalizarRelacionUnica(tarGen.Especialidad) : null;
    const espId = esp?.ESP_ID ?? tarGen?.ESP_ID ?? 'gen';
    const espNombre = esp?.ESP_nombre || 'General';
    const tarId = tarGen?.TAR_ID ?? lt.TAR_ID ?? 'sin-id';
    const tarNombre = tarGen?.TAR_nombre || `Tarea #${tarId}`;

    if (filtroEspecialidadTareasId !== 'todas' && String(espId) !== filtroEspecialidadTareasId) {
      return;
    }
    if (filtroTareaGenericaId !== 'todas' && String(tarId) !== filtroTareaGenericaId) {
      return;
    }

    const estaCompletada = lt.LINTAR_estado === 3 || Boolean(lt.LINTAR_fecha_hr_fin_real);

    let horasReales: number | null = null;
    if (lt.LINTAR_fecha_hr_ini_real && lt.LINTAR_fecha_hr_fin_real) {
      const tIni = new Date(lt.LINTAR_fecha_hr_ini_real).getTime();
      const tFin = new Date(lt.LINTAR_fecha_hr_fin_real).getTime();
      if (tFin >= tIni) {
        const h = (tFin - tIni) / (1000 * 60 * 60);
        if (h > 0 && h <= 720) {
          horasReales = h;
        }
      }
    }

    if (enActual) {
      totalTareasVista2Act += 1;
      if (estaCompletada) tareasCompletadasVista2Act += 1;
      if (horasReales !== null) {
        sumaHorasVista2Act += horasReales;
        conteoHorasVista2Act += 1;
      }

      if (!mapaORConTareasActual.has(lt.OR_ID)) {
        mapaORConTareasActual.set(lt.OR_ID, {
          orId: lt.OR_ID,
          cantidadTareas: 0,
          diasDuracionOR: orden ? calcularDiasDuracionOR(orden) : null,
          horasTareasSumadas: 0,
          tareasIds: new Set<string>(),
        });
      }
      const regOR = mapaORConTareasActual.get(lt.OR_ID)!;
      regOR.cantidadTareas += 1;
      if (horasReales !== null) regOR.horasTareasSumadas += horasReales;
      regOR.tareasIds.add(String(tarId));

      const claveTar = String(tarId);
      if (!mapaTareasGenericas.has(claveTar)) {
        mapaTareasGenericas.set(claveTar, {
          tareaId: tarId,
          nombre: tarNombre,
          especialidadId: espId,
          especialidadNombre: espNombre,
          apariciones: 0,
          completadas: 0,
          pendientes: 0,
          sumaHoras: 0,
          conteoHoras: 0,
          orIdsSet: new Set<number>(),
        });
      }
      const regTar = mapaTareasGenericas.get(claveTar)!;
      regTar.apariciones += 1;
      regTar.orIdsSet.add(lt.OR_ID);
      if (estaCompletada) {
        regTar.completadas += 1;
      } else {
        regTar.pendientes += 1;
      }
      if (horasReales !== null) {
        regTar.sumaHoras += horasReales;
        regTar.conteoHoras += 1;
      }

      const claveEsp = String(espId);
      if (!mapaEspecialidadesTareas.has(claveEsp)) {
        mapaEspecialidadesTareas.set(claveEsp, {
          id: espId,
          nombre: espNombre,
          cantidadTareas: 0,
          completadas: 0,
          pendientes: 0,
          sumaHoras: 0,
          conteoHoras: 0,
        });
      }
      const regEsp = mapaEspecialidadesTareas.get(claveEsp)!;
      regEsp.cantidadTareas += 1;
      if (estaCompletada) regEsp.completadas += 1;
      else regEsp.pendientes += 1;
      if (horasReales !== null) {
        regEsp.sumaHoras += horasReales;
        regEsp.conteoHoras += 1;
      }
    } else if (enPrevio) {
      totalTareasVista2Prev += 1;
      if (estaCompletada) tareasCompletadasVista2Prev += 1;
      if (horasReales !== null) {
        sumaHorasVista2Prev += horasReales;
        conteoHorasVista2Prev += 1;
      }
      conteoTareasPorORPrevio.set(lt.OR_ID, (conteoTareasPorORPrevio.get(lt.OR_ID) || 0) + 1);
    }
  });

  // Umbral de demora de OR en el período:
  // Calculamos la duración efectiva de cada OR (en días) y el umbral medio para evaluar qué OR "tardó más"
  const listaORConTareas = Array.from(mapaORConTareasActual.values());
  const duracionesORDias = listaORConTareas
    .map((o) => o.diasDuracionOR ?? (o.horasTareasSumadas > 0 ? o.horasTareasSumadas / 8 : null))
    .filter((d): d is number => d !== null && d > 0);

  const promedioDiasORVista2 =
    duracionesORDias.length > 0
      ? duracionesORDias.reduce((a, b) => a + b, 0) / duracionesORDias.length
      : META_RESOLUCION_DIAS;

  const promHorasTareasAct =
    conteoHorasVista2Act > 0 ? Number((sumaHorasVista2Act / conteoHorasVista2Act).toFixed(1)) : 0;

  // Función que determina si una OR tardó más de lo habitual (supera el promedio de días de OR o la meta,
  // o sus tareas demandaron más horas que el promedio)
  const esORDemorada = (infoOR: ResumenORConTareas): boolean => {
    const dias = infoOR.diasDuracionOR ?? (infoOR.horasTareasSumadas > 0 ? infoOR.horasTareasSumadas / 8 : null);
    if (dias !== null && dias > promedioDiasORVista2) return true;
    if (promHorasTareasAct > 0 && infoOR.horasTareasSumadas > promHorasTareasAct * 1.15) return true;
    return false;
  };

  const catalogoTareasAnalitica: MetricaTareaGenerica[] = Array.from(mapaTareasGenericas.values())
    .map((item) => {
      const pctFrec =
        totalTareasVista2Act > 0 ? Number(((item.apariciones / totalTareasVista2Act) * 100).toFixed(1)) : 0;
      const tasaComp =
        item.apariciones > 0 ? Number(((item.completadas / item.apariciones) * 100).toFixed(0)) : 0;
      const promHs = item.conteoHoras > 0 ? Number((item.sumaHoras / item.conteoHoras).toFixed(1)) : 0;
      const nombreCorto = item.nombre.length > 22 ? `${item.nombre.slice(0, 20)}…` : item.nombre;

      // Evaluar las OR que contienen esta tarea para medir la probabilidad de que la OR tarde más
      const orsDeEstaTarea = Array.from(item.orIdsSet)
        .map((id) => mapaORConTareasActual.get(id))
        .filter((o): o is ResumenORConTareas => Boolean(o));

      let conteoORDemoradas = 0;
      let sumaDiasOR = 0;
      let conteoDiasOR = 0;

      orsDeEstaTarea.forEach((infoOR) => {
        if (esORDemorada(infoOR)) {
          conteoORDemoradas += 1;
        }
        const dias =
          infoOR.diasDuracionOR ?? (infoOR.horasTareasSumadas > 0 ? infoOR.horasTareasSumadas / 8 : null);
        if (dias !== null) {
          sumaDiasOR += dias;
          conteoDiasOR += 1;
        }
      });

      const probDemora =
        orsDeEstaTarea.length > 0
          ? Math.round((conteoORDemoradas / orsDeEstaTarea.length) * 100)
          : 0;
      const diasPromOR = conteoDiasOR > 0 ? Number((sumaDiasOR / conteoDiasOR).toFixed(1)) : 0;

      return {
        tareaId: item.tareaId,
        nombre: item.nombre,
        nombreCorto,
        especialidadId: item.especialidadId,
        especialidadNombre: item.especialidadNombre,
        aparicionesEnOR: item.apariciones,
        porcentajeFrecuencia: pctFrec,
        tareasCompletadas: item.completadas,
        tareasEnCursoOPendientes: item.pendientes,
        tasaCompletitud: tasaComp,
        horasPromedio: promHs,
        conteoConTiempos: item.conteoHoras,
        diasPromedioORConTarea: diasPromOR,
        probabilidadDemoraOR: probDemora,
        orEvaluadasConTarea: orsDeEstaTarea.length,
      };
    })
    .sort((a, b) => b.aparicionesEnOR - a.aparicionesEnOR);

  const tareasMasFrecuentes = catalogoTareasAnalitica.slice(0, 7);

  const tareasMasLentas = [...catalogoTareasAnalitica]
    .filter((t) => t.horasPromedio > 0)
    .sort((a, b) => b.horasPromedio - a.horasPromedio)
    .slice(0, 5);

  const tareasMayorRiesgoDemoraOR = [...catalogoTareasAnalitica]
    .filter((t) => t.orEvaluadasConTarea > 0)
    .sort((a, b) => b.probabilidadDemoraOR - a.probabilidadDemoraOR || b.horasPromedio - a.horasPromedio)
    .slice(0, 7);

  const totalORConTareasAct = listaORConTareas.length;
  const valoresTareasPorORAct = listaORConTareas.map((o) => o.cantidadTareas);
  const sumaTareasEnORAct = valoresTareasPorORAct.reduce((a, b) => a + b, 0);
  const promTareasPorORAct =
    totalORConTareasAct > 0 ? Number((sumaTareasEnORAct / totalORConTareasAct).toFixed(1)) : 0;
  const maxTareasEnUnaOR = valoresTareasPorORAct.length > 0 ? Math.max(...valoresTareasPorORAct) : 0;

  const totalORConTareasPrev = conteoTareasPorORPrevio.size;
  const sumaTareasEnORPrev = Array.from(conteoTareasPorORPrevio.values()).reduce((a, b) => a + b, 0);
  const promTareasPorORPrev =
    totalORConTareasPrev > 0 ? Number((sumaTareasEnORPrev / totalORConTareasPrev).toFixed(1)) : 0;

  // Distribución de complejidad de las OR y probabilidad de que la OR tarde más según cuántas tareas tiene
  const calcularTramoComplejidad = (
    etiqueta: string,
    descripcion: string,
     predicado: (cant: number) => boolean
  ): DistribucionComplejidadOR => {
    const orsTramo = listaORConTareas.filter((o) => predicado(o.cantidadTareas));
    const cantidadOR = orsTramo.length;
    const porcentaje = totalORConTareasAct > 0 ? Math.round((cantidadOR / totalORConTareasAct) * 100) : 0;

    let demoradas = 0;
    let sumaDias = 0;
    let conteoDias = 0;
    orsTramo.forEach((o) => {
      if (esORDemorada(o)) demoradas += 1;
      const d = o.diasDuracionOR ?? (o.horasTareasSumadas > 0 ? o.horasTareasSumadas / 8 : null);
      if (d !== null) {
        sumaDias += d;
        conteoDias += 1;
      }
    });

    return {
      etiqueta,
      descripcion,
      cantidadOR,
      porcentaje,
      diasPromedioResolucionOR: conteoDias > 0 ? Number((sumaDias / conteoDias).toFixed(1)) : 0,
      probabilidadDemoraOR: cantidadOR > 0 ? Math.round((demoradas / cantidadOR) * 100) : 0,
    };
  };

  const complejidadOR: DistribucionComplejidadOR[] = [
    calcularTramoComplejidad('1 tarea', 'Intervención única', (c) => c === 1),
    calcularTramoComplejidad('2 tareas', 'Intervención combinada', (c) => c === 2),
    calcularTramoComplejidad('3 tareas', 'Mantenimiento multi-etapa', (c) => c === 3),
    calcularTramoComplejidad('4+ tareas', 'Orden de alta complejidad', (c) => c >= 4),
  ];

  const orsSimples = listaORConTareas.filter((o) => o.cantidadTareas === 1);
  const orsCompuestas = listaORConTareas.filter((o) => o.cantidadTareas >= 2);
  const probDemoraSimple =
    orsSimples.length > 0
      ? Math.round((orsSimples.filter(esORDemorada).length / orsSimples.length) * 100)
      : 0;
  const probDemoraCompuesta =
    orsCompuestas.length > 0
      ? Math.round((orsCompuestas.filter(esORDemorada).length / orsCompuestas.length) * 100)
      : probDemoraSimple;

  const especialidadesTareas: EspecialidadCarga[] = Array.from(mapaEspecialidadesTareas.values())
    .map((e) => ({
      id: e.id,
      nombre: e.nombre,
      cantidadTareas: e.cantidadTareas,
      tareasCompletadas: e.completadas,
      tareasPendientes: e.pendientes,
      porcentaje:
        totalTareasVista2Act > 0 ? Number(((e.cantidadTareas / totalTareasVista2Act) * 100).toFixed(1)) : 0,
      horasPromedio: e.conteoHoras > 0 ? Number((e.sumaHoras / e.conteoHoras).toFixed(1)) : 0,
    }))
    .sort((a, b) => b.cantidadTareas - a.cantidadTareas);

  const tasaCumplimientoTareasAct =
    totalTareasVista2Act > 0
      ? Number(((tareasCompletadasVista2Act / totalTareasVista2Act) * 100).toFixed(0))
      : 0;
  const tasaCumplimientoTareasPrev =
    totalTareasVista2Prev > 0
      ? Number(((tareasCompletadasVista2Prev / totalTareasVista2Prev) * 100).toFixed(0))
      : 0;

  const promHorasTareasPrev =
    conteoHorasVista2Prev > 0 ? Number((sumaHorasVista2Prev / conteoHorasVista2Prev).toFixed(1)) : 0;

  const resumenTareas: ResumenTareasPeriodo = {
    totalTareasPeriodo: totalTareasVista2Act,
    tareasCompletadasPeriodo: tareasCompletadasVista2Act,
    tareasPendientesPeriodo: Math.max(0, totalTareasVista2Act - tareasCompletadasVista2Act),
    tasaCumplimientoTareas: tasaCumplimientoTareasAct,
    promedioTareasPorOR: promTareasPorORAct,
    maxTareasEnUnaOR,
    totalORConTareas: totalORConTareasAct,
    tiempoPromedioTareaHoras: promHorasTareasAct,
    probabilidadDemoraORCompuesta: probDemoraCompuesta,
    probabilidadDemoraORSimple: probDemoraSimple,
    deltas:
      totalTareasVista2Prev > 0
        ? {
            totalTareas: calcularDeltaPorcentual(totalTareasVista2Act, totalTareasVista2Prev),
            cumplimiento: calcularDeltaPorcentual(tasaCumplimientoTareasAct, tasaCumplimientoTareasPrev),
            promedioTareasPorOR: calcularDeltaPorcentual(promTareasPorORAct, promTareasPorORPrev),
            tiempoPromedioHoras: calcularDeltaPorcentual(promHorasTareasAct, promHorasTareasPrev),
          }
        : null,
  };

  // ==================================================================
  // VISTA 3: PROCESAMIENTO DE DESEMPEÑO DE TÉCNICOS (afectado por Período)
  // ==================================================================
  const especialidadesPorTecnicoNombres = new Map<number, string[]>();
  const especialidadesPorTecnicoIds = new Map<number, string[]>();

  listaEspecialidadesTecnicos.forEach((rel) => {
    if (rel.ESPTEC_activo === false) return;
    const espObj = normalizarRelacionUnica(rel.Especialidad);
    const nombreEsp = espObj?.ESP_nombre;
    const idEsp = String(espObj?.ESP_ID ?? rel.ESP_ID);
    if (nombreEsp) {
      if (!especialidadesPorTecnicoNombres.has(rel.TEC_LEG)) {
        especialidadesPorTecnicoNombres.set(rel.TEC_LEG, []);
        especialidadesPorTecnicoIds.set(rel.TEC_LEG, []);
      }
      const listaNombres = especialidadesPorTecnicoNombres.get(rel.TEC_LEG)!;
      if (!listaNombres.includes(nombreEsp)) {
        listaNombres.push(nombreEsp);
        especialidadesPorTecnicoIds.get(rel.TEC_LEG)!.push(idEsp);
      }
    }
  });

  const mapaDesempenoTecnicos = new Map<number, DesempenoTecnicoItem>();
  listaTecnicos.forEach((tec) => {
    if (!tec.TEC_activo) return;
    const espIds = especialidadesPorTecnicoIds.get(tec.TEC_LEG) || [];
    if (filtroEspecialidadTecnicosId !== 'todas' && !espIds.includes(filtroEspecialidadTecnicosId)) {
      return;
    }
    if (filtroTecnicoLegajo !== 'todos' && String(tec.TEC_LEG) !== filtroTecnicoLegajo) {
      return;
    }
    mapaDesempenoTecnicos.set(tec.TEC_LEG, {
      legajo: tec.TEC_LEG,
      nombre: tec.TEC_nya,
      correo: tec.TEC_correo || '',
      telefono: tec.TEC_telefono || 'Sin teléfono',
      urlFoto: tec.url_foto ?? null,
      estaDisponible: Boolean(tec.TEC_estaDisponible),
      activo: Boolean(tec.TEC_activo),
      especialidades: especialidadesPorTecnicoNombres.get(tec.TEC_LEG) || [],
      especialidadesIds: espIds,
      tareasAsignadasPeriodo: 0,
      tareasCompletadasPeriodo: 0,
      tareasEnCursoPeriodo: 0,
      tasaCumplimiento: 0,
      horasPromedioTarea: 0,
      horasTotalesRegistradas: 0,
      conteoTareasConTiempo: 0,
      horasPromedioDemoraInicio: 0,
      horasTotalesDemoraInicio: 0,
      conteoTareasConDemoraInicio: 0,
    });
  });

  const mapaEmpresasExternas = new Map<
    number,
    { cuit: number; nombre: string; asignadas: number; completadas: number }
  >();
  const especialidadesHorasMap = new Map<
    string,
    { id: number | string; sumaHoras: number; conteoHoras: number; totalTareas: number; completadas: number; pendientes: number }
  >();
  const especialidadesCargaMap = new Map<
    string,
    { id: number | string; totalTareas: number; completadas: number; pendientes: number }
  >();

  let tareasPeriodoTecnicosAct = 0;
  let tareasCompletadasTecnicosAct = 0;
  let tareasSuspendidasTecnicosAct = 0;
  let tareasPeriodoExternasAct = 0;
  let sumaHorasTecnicosAct = 0;
  let conteoHorasTecnicosAct = 0;

  let tareasPeriodoTecnicosPrev = 0;
  let tareasCompletadasTecnicosPrev = 0;
  let tareasSuspendidasTecnicosPrev = 0;
  let tareasPeriodoExternasPrev = 0;
  let sumaHorasTecnicosPrev = 0;
  let conteoHorasTecnicosPrev = 0;

  listaLineasTarea.forEach((lt) => {
    if (!lt.LINTAR_activo) return;
    if (lt.LINTAR_estado === 4) return;

    const orden = mapaOR.get(lt.OR_ID);
    const esTecnico = Boolean(lt.TEC_LEG);
    const esExterna = Boolean(lt.EMPEX_CUIT) && !esTecnico;

    const tarGen = normalizarRelacionUnica(lt.Tarea_Generica);
    const esp = tarGen ? normalizarRelacionUnica(tarGen.Especialidad) : null;
    const nombreEsp = esp?.ESP_nombre || 'General / Sin especialidad';
    const idEsp = esp?.ESP_ID ?? tarGen?.ESP_ID ?? 'gen';
    const idTar = tarGen?.TAR_ID ?? lt.TAR_ID ?? 'sin-id';

    const fechaRefTarea =
      lt.LINTAR_fecha_hr_fin_real ||
      lt.LINTAR_fecha_hr_ini_real ||
      orden?.OR_fecha_fin ||
      orden?.OR_fecha_alta ||
      null;

    const enActual = estaEnPeriodoActual(fechaRefTarea) || estaEnPeriodoActual(orden?.OR_fecha_alta);
    const enPrevio = !enActual && (estaEnPeriodoPrevio(fechaRefTarea) || estaEnPeriodoPrevio(orden?.OR_fecha_alta));

    if (!enActual && !enPrevio) return;

    const estaTerminada = lt.LINTAR_estado === 3 || Boolean(lt.LINTAR_fecha_hr_fin_real);

    const claveMesSerie = (fechaRefTarea || orden?.OR_fecha_alta || '').slice(0, 7);
    const accMes = enActual
      ? mapaMesesActuales.get(claveMesSerie)
      : mapaMesesPrevios.get(claveMesSerie);

    if (estaTerminada && accMes) {
      if (esTecnico) accMes.tareasTecnicos += 1;
      if (esExterna) accMes.tareasExternas += 1;
    }

    let horasTarea: number | null = null;
    if (lt.LINTAR_fecha_hr_ini_real && lt.LINTAR_fecha_hr_fin_real) {
      const tIni = new Date(lt.LINTAR_fecha_hr_ini_real).getTime();
      const tFin = new Date(lt.LINTAR_fecha_hr_fin_real).getTime();
      if (tFin >= tIni) {
        const h = (tFin - tIni) / (1000 * 60 * 60);
        if (h > 0 && h <= 720) {
          horasTarea = h;
          if (esTecnico && accMes) {
            accMes.sumaEjecHoras += h;
            accMes.conteoEjecHoras += 1;
          }
        }
      }
    }

    if (filtroEspecialidadTecnicosId !== 'todas' && String(idEsp) !== filtroEspecialidadTecnicosId) {
      return;
    }
    if (filtroTareaTecnicosId !== 'todas' && String(idTar) !== filtroTareaTecnicosId) {
      return;
    }
    if (filtroTecnicoLegajo !== 'todos' && esTecnico && String(lt.TEC_LEG) !== filtroTecnicoLegajo) {
      return;
    }

    if (enActual) {
      if (esTecnico && lt.TEC_LEG) {
        tareasPeriodoTecnicosAct += 1;
        if (estaTerminada) tareasCompletadasTecnicosAct += 1;
        const fueSuspendida = lt.LINTAR_estado === 2 || tieneMotivoSuspensionReal(lt.LINTAR_motivo_suspension);
        if (fueSuspendida) tareasSuspendidasTecnicosAct += 1;

        if (horasTarea !== null) {
          sumaHorasTecnicosAct += horasTarea;
          conteoHorasTecnicosAct += 1;
        }

        if (!especialidadesCargaMap.has(nombreEsp)) {
          especialidadesCargaMap.set(nombreEsp, {
            id: idEsp,
            totalTareas: 0,
            completadas: 0,
            pendientes: 0,
          });
        }
        const regCarga = especialidadesCargaMap.get(nombreEsp)!;
        regCarga.totalTareas += 1;
        if (estaTerminada) regCarga.completadas += 1;
        else regCarga.pendientes += 1;

        if (horasTarea !== null) {
          if (!especialidadesHorasMap.has(nombreEsp)) {
            especialidadesHorasMap.set(nombreEsp, {
              id: idEsp,
              sumaHoras: 0,
              conteoHoras: 0,
              totalTareas: 0,
              completadas: 0,
              pendientes: 0,
            });
          }
          const regHoras = especialidadesHorasMap.get(nombreEsp)!;
          regHoras.sumaHoras += horasTarea;
          regHoras.conteoHoras += 1;
          regHoras.totalTareas += 1;
        }

        if (!mapaDesempenoTecnicos.has(lt.TEC_LEG)) {
          const tecJoin = normalizarRelacionUnica(lt.Tecnico);
          mapaDesempenoTecnicos.set(lt.TEC_LEG, {
            legajo: lt.TEC_LEG,
            nombre: tecJoin?.TEC_nya || `Técnico #${lt.TEC_LEG}`,
            correo: tecJoin?.TEC_correo || '',
            telefono: tecJoin?.TEC_telefono || 'Sin teléfono',
            urlFoto: tecJoin?.url_foto ?? null,
            estaDisponible: tecJoin?.TEC_estaDisponible ?? true,
            activo: tecJoin?.TEC_activo ?? true,
            especialidades: especialidadesPorTecnicoNombres.get(lt.TEC_LEG) || (nombreEsp ? [nombreEsp] : []),
            especialidadesIds: especialidadesPorTecnicoIds.get(lt.TEC_LEG) || [String(idEsp)],
            tareasAsignadasPeriodo: 0,
            tareasCompletadasPeriodo: 0,
            tareasEnCursoPeriodo: 0,
            tasaCumplimiento: 0,
            horasPromedioTarea: 0,
            horasTotalesRegistradas: 0,
            conteoTareasConTiempo: 0,
            horasPromedioDemoraInicio: 0,
            horasTotalesDemoraInicio: 0,
            conteoTareasConDemoraInicio: 0,
          });
        }
        const itemTec = mapaDesempenoTecnicos.get(lt.TEC_LEG)!;
        itemTec.tareasAsignadasPeriodo += 1;
        if (estaTerminada) {
          itemTec.tareasCompletadasPeriodo += 1;
        } else {
          itemTec.tareasEnCursoPeriodo += 1;
        }
        if (horasTarea !== null) {
          itemTec.horasTotalesRegistradas += horasTarea;
          itemTec.conteoTareasConTiempo += 1;
        }

        // Demora en iniciar tareas (tiempo desde asignación/alta OR hasta inicio real)
        if (lt.LINTAR_fecha_hr_ini_real) {
          const fechaAsignacion =
            orden?.OR_fecha_programada &&
            new Date(orden.OR_fecha_programada).getTime() > new Date(orden.OR_fecha_alta).getTime()
              ? orden.OR_fecha_programada
              : orden?.OR_fecha_alta;
          if (fechaAsignacion) {
            const msIni = new Date(lt.LINTAR_fecha_hr_ini_real).getTime();
            const msAsig = new Date(fechaAsignacion).getTime();
            if (!Number.isNaN(msIni) && !Number.isNaN(msAsig)) {
              const diffHoras = (msIni - msAsig) / (1000 * 60 * 60);
              const demoraValida = Math.max(0, diffHoras);
              if (demoraValida <= 8760) {
                itemTec.horasTotalesDemoraInicio += demoraValida;
                itemTec.conteoTareasConDemoraInicio += 1;
              }
            }
          }
        }
      } else if (esExterna && lt.EMPEX_CUIT && filtroTecnicoLegajo === 'todos') {
        tareasPeriodoExternasAct += 1;
        const empJoin = normalizarRelacionUnica(lt.Empresa_Externa);
        const empNombre = empJoin?.EMPEX_nombre || `Empresa CUIT ${lt.EMPEX_CUIT}`;
        if (!mapaEmpresasExternas.has(lt.EMPEX_CUIT)) {
          mapaEmpresasExternas.set(lt.EMPEX_CUIT, {
            cuit: lt.EMPEX_CUIT,
            nombre: empNombre,
            asignadas: 0,
            completadas: 0,
          });
        }
        const regEmp = mapaEmpresasExternas.get(lt.EMPEX_CUIT)!;
        regEmp.asignadas += 1;
        if (estaTerminada) regEmp.completadas += 1;
      }
    } else if (enPrevio) {
      if (esTecnico) {
        tareasPeriodoTecnicosPrev += 1;
        if (estaTerminada) tareasCompletadasTecnicosPrev += 1;
        const fueSuspendida = lt.LINTAR_estado === 2 || tieneMotivoSuspensionReal(lt.LINTAR_motivo_suspension);
        if (fueSuspendida) tareasSuspendidasTecnicosPrev += 1;
        if (horasTarea !== null) {
          sumaHorasTecnicosPrev += horasTarea;
          conteoHorasTecnicosPrev += 1;
        }
      } else if (esExterna && filtroTecnicoLegajo === 'todos') {
        tareasPeriodoExternasPrev += 1;
      }
    }
  });

  const rankingTecnicos: DesempenoTecnicoItem[] = Array.from(mapaDesempenoTecnicos.values())
    .map((tec) => {
      const tasa =
        tec.tareasAsignadasPeriodo > 0
          ? Number(((tec.tareasCompletadasPeriodo / tec.tareasAsignadasPeriodo) * 100).toFixed(0))
          : 0;
      const promHs =
        tec.conteoTareasConTiempo > 0
          ? Number((tec.horasTotalesRegistradas / tec.conteoTareasConTiempo).toFixed(1))
          : 0;
      const promDemora =
        tec.conteoTareasConDemoraInicio > 0
          ? Number((tec.horasTotalesDemoraInicio / tec.conteoTareasConDemoraInicio).toFixed(1))
          : 0;
      return {
        ...tec,
        tasaCumplimiento: tasa,
        horasPromedioTarea: promHs,
        horasTotalesRegistradas: Number(tec.horasTotalesRegistradas.toFixed(1)),
        horasPromedioDemoraInicio: promDemora,
        horasTotalesDemoraInicio: Number(tec.horasTotalesDemoraInicio.toFixed(1)),
      };
    })
    .sort((a, b) => {
      if (b.tareasCompletadasPeriodo !== a.tareasCompletadasPeriodo) {
        return b.tareasCompletadasPeriodo - a.tareasCompletadasPeriodo;
      }
      if (b.tareasAsignadasPeriodo !== a.tareasAsignadasPeriodo) {
        return b.tareasAsignadasPeriodo - a.tareasAsignadasPeriodo;
      }
      return a.nombre.localeCompare(b.nombre);
    });

  const empresasExternasRanking: DesempenoEmpresaExternaItem[] = Array.from(mapaEmpresasExternas.values())
    .sort((a, b) => b.asignadas - a.asignadas)
    .map((emp) => ({
      cuit: emp.cuit,
      nombre: emp.nombre,
      tareasAsignadas: emp.asignadas,
      tareasCompletadas: emp.completadas,
      porcentajeDelTotalExterno:
        tareasPeriodoExternasAct > 0 ? Number(((emp.asignadas / tareasPeriodoExternasAct) * 100).toFixed(1)) : 0,
    }));

  const totalTareasTecnicosPorEsp = Array.from(especialidadesCargaMap.values()).reduce(
    (acc, val) => acc + val.totalTareas,
    0
  );

  const especialidadesCarga: EspecialidadCarga[] = Array.from(especialidadesCargaMap.entries())
    .map(([nombre, datos]) => {
      const pct =
        totalTareasTecnicosPorEsp > 0
          ? Number(((datos.totalTareas / totalTareasTecnicosPorEsp) * 100).toFixed(1))
          : 0;
      const horasReg = especialidadesHorasMap.get(nombre);
      const horasProm =
        horasReg && horasReg.conteoHoras > 0
          ? Number((horasReg.sumaHoras / horasReg.conteoHoras).toFixed(1))
          : 0;
      return {
        id: datos.id,
        nombre,
        cantidadTareas: datos.totalTareas,
        tareasCompletadas: datos.completadas,
        tareasPendientes: datos.pendientes,
        porcentaje: pct,
        horasPromedio: horasProm,
      };
    })
    .sort((a, b) => b.cantidadTareas - a.cantidadTareas);

  const especialidadesDemora: EspecialidadCarga[] = Array.from(especialidadesHorasMap.entries())
    .map(([nombre, datos]) => {
      const horasProm = datos.conteoHoras > 0 ? Number((datos.sumaHoras / datos.conteoHoras).toFixed(1)) : 0;
      const cargaReg = especialidadesCargaMap.get(nombre);
      return {
        id: datos.id,
        nombre,
        cantidadTareas: cargaReg ? cargaReg.totalTareas : datos.conteoHoras,
        tareasCompletadas: cargaReg ? cargaReg.completadas : datos.conteoHoras,
        tareasPendientes: cargaReg ? cargaReg.pendientes : 0,
        porcentaje: 0,
        horasPromedio: horasProm,
      };
    })
    .sort((a, b) => b.horasPromedio - a.horasPromedio);

  const totalTareasVista3Act = tareasPeriodoTecnicosAct + tareasPeriodoExternasAct;
  const pctTecVista3Act =
    totalTareasVista3Act > 0 ? Number(((tareasPeriodoTecnicosAct / totalTareasVista3Act) * 100).toFixed(1)) : 0;
  const pctExtVista3Act =
    totalTareasVista3Act > 0 ? Number(((tareasPeriodoExternasAct / totalTareasVista3Act) * 100).toFixed(1)) : 0;

  const totalTareasVista3Prev = tareasPeriodoTecnicosPrev + tareasPeriodoExternasPrev;
  const pctExtVista3Prev =
    totalTareasVista3Prev > 0 ? Number(((tareasPeriodoExternasPrev / totalTareasVista3Prev) * 100).toFixed(1)) : 0;

  const promHorasTecnicosAct =
    conteoHorasTecnicosAct > 0 ? Number((sumaHorasTecnicosAct / conteoHorasTecnicosAct).toFixed(1)) : 0;
  const promHorasTecnicosPrev =
    conteoHorasTecnicosPrev > 0 ? Number((sumaHorasTecnicosPrev / conteoHorasTecnicosPrev).toFixed(1)) : 0;

  const tasaCumplimientoTecAct =
    tareasPeriodoTecnicosAct > 0
      ? Number(((tareasCompletadasTecnicosAct / tareasPeriodoTecnicosAct) * 100).toFixed(0))
      : 0;
  const tasaCumplimientoTecPrev =
    tareasPeriodoTecnicosPrev > 0
      ? Number(((tareasCompletadasTecnicosPrev / tareasPeriodoTecnicosPrev) * 100).toFixed(0))
      : 0;

  const tecnicosConActividad = rankingTecnicos.filter((t) => t.tareasAsignadasPeriodo > 0).length;

  const resumenTecnicos: ResumenTecnicosPeriodo = {
    totalTareasTecnicosPeriodo: tareasPeriodoTecnicosAct,
    tareasCompletadasTecnicosPeriodo: tareasCompletadasTecnicosAct,
    tareasPendientesTecnicosPeriodo: Math.max(0, tareasPeriodoTecnicosAct - tareasCompletadasTecnicosAct),
    tareasSuspendidasTecnicosPeriodo: tareasSuspendidasTecnicosAct,
    tasaCumplimientoTecnicos: tasaCumplimientoTecAct,
    promedioHorasTecnicos: promHorasTecnicosAct,
    tecnicosConActividad,
    totalTecnicosPlantel: rankingTecnicos.length,
    totalTareasExternasPeriodo: tareasPeriodoExternasAct,
    porcentajeTecnicosPeriodo: pctTecVista3Act,
    porcentajeExternasPeriodo: pctExtVista3Act,
    deltas:
      tareasCompletadasTecnicosPrev > 0 || conteoHorasTecnicosPrev > 0 || totalTareasVista3Prev > 0 || tareasSuspendidasTecnicosPrev > 0
        ? {
            tareasCompletadas: calcularDeltaPorcentual(
              tareasCompletadasTecnicosAct,
              tareasCompletadasTecnicosPrev
            ),
            tareasSuspendidas: calcularDeltaPorcentual(
              tareasSuspendidasTecnicosAct,
              tareasSuspendidasTecnicosPrev
            ),
            tasaCumplimiento: calcularDeltaPorcentual(tasaCumplimientoTecAct, tasaCumplimientoTecPrev),
            promedioHoras: calcularDeltaPorcentual(promHorasTecnicosAct, promHorasTecnicosPrev),
            tercerizacion: calcularDeltaPorcentual(pctExtVista3Act, pctExtVista3Prev),
          }
        : null,
  };

  // ==================================================================
  // SERIES MENSUALES Y RESUMEN GENERAL (Vista 1 + Informe PDF)
  // ==================================================================
  const seriesMensuales: MesAnalitica[] = mesesActuales.map((m) => {
    const acc = mapaMesesActuales.get(m.clave)!;
    const atencionHs =
      acc.ticketsAtendidos > 0
        ? Number((acc.sumaAtencionTicketHoras / acc.ticketsAtendidos).toFixed(1))
        : 0;
    const resol = acc.conteoResolDias > 0 ? Number((acc.sumaResolDias / acc.conteoResolDias).toFixed(1)) : 0;
    const ejec = acc.conteoEjecHoras > 0 ? Number((acc.sumaEjecHoras / acc.conteoEjecHoras).toFixed(1)) : 0;
    const totalTareasMes = acc.tareasTecnicos + acc.tareasExternas;
    const pctExt = totalTareasMes > 0 ? Number(((acc.tareasExternas / totalTareasMes) * 100).toFixed(1)) : 0;
    const cierre =
      acc.orCreadas > 0
        ? Number(((acc.orFin / acc.orCreadas) * 100).toFixed(0))
        : acc.orFin > 0
        ? 100
        : 0;

    return {
      claveMes: acc.clave,
      etiquetaMes: acc.etiqueta,
      esParcial: acc.esParcial,
      ticketsCreados: acc.tickets,
      ticketsAtendidos: acc.ticketsAtendidos,
      tiempoPromedioAtencionTicketHoras: atencionHs,
      orCreadas: acc.orCreadas,
      orFinalizadas: acc.orFin,
      orCorrectivasFinalizadas: acc.orCorrFin,
      orPreventivasFinalizadas: acc.orPrevFin,
      tiempoPromedioResolucionDias: resol,
      tiempoPromedioEjecucionHoras: ejec,
      tareasTecnicosInternos: acc.tareasTecnicos,
      tareasEmpresasExternas: acc.tareasExternas,
      porcentajeExternas: pctExt,
      cierreVsDemandaPorcentaje: cierre,
    };
  });

  let totalTicketsAct = 0;
  let totalOrCreadasAct = 0;
  let totalOrFinAct = 0;
  let totalOrCorrFinAct = 0;
  let totalOrPrevFinAct = 0;
  let sumaResolPondAct = 0;
  let pesoResolAct = 0;

  mapaMesesActuales.forEach((acc) => {
    totalTicketsAct += acc.tickets;
    totalOrCreadasAct += acc.orCreadas;
    totalOrFinAct += acc.orFin;
    totalOrCorrFinAct += acc.orCorrFin;
    totalOrPrevFinAct += acc.orPrevFin;
    sumaResolPondAct += acc.sumaResolDias;
    pesoResolAct += acc.conteoResolDias;
  });

  let totalTicketsPrev = 0;
  let totalOrCreadasPrev = 0;
  let totalOrFinPrev = 0;
  let sumaResolPondPrev = 0;
  let pesoResolPrev = 0;

  mapaMesesPrevios.forEach((acc) => {
    totalTicketsPrev += acc.tickets;
    totalOrCreadasPrev += acc.orCreadas;
    totalOrFinPrev += acc.orFin;
    sumaResolPondPrev += acc.sumaResolDias;
    pesoResolPrev += acc.conteoResolDias;
  });

  const promAtencionTicketAct =
    ticketsVinculadosAct > 0 ? Number((sumaAtencionHorasAct / ticketsVinculadosAct).toFixed(1)) : 0;
  const promAtencionTicketPrev =
    ticketsVinculadosPrev > 0 ? Number((sumaAtencionHorasPrev / ticketsVinculadosPrev).toFixed(1)) : 0;

  const promResolAct = pesoResolAct > 0 ? Number((sumaResolPondAct / pesoResolAct).toFixed(1)) : 0;
  const promResolPrev = pesoResolPrev > 0 ? Number((sumaResolPondPrev / pesoResolPrev).toFixed(1)) : 0;

  const tasaCierreORAct =
    totalOrCreadasAct > 0
      ? Number(((totalOrFinAct / totalOrCreadasAct) * 100).toFixed(0))
      : totalOrFinAct > 0
      ? 100
      : 0;
  const tasaCierreORPrev =
    totalOrCreadasPrev > 0
      ? Number(((totalOrFinPrev / totalOrCreadasPrev) * 100).toFixed(0))
      : totalOrFinPrev > 0
      ? 100
      : 0;

  const tasaTicketsAtendidos =
    totalTicketsAct > 0 ? Number(((ticketsAtendidosOResueltosAct / totalTicketsAct) * 100).toFixed(0)) : 0;
  const tasaTicketsAtendidosPrev =
    totalTicketsPrev > 0 ? Number(((ticketsAtendidosOResueltosPrev / totalTicketsPrev) * 100).toFixed(0)) : 0;

  const deltas = {
    atencionTicket: calcularDeltaPorcentual(promAtencionTicketAct, promAtencionTicketPrev),
    resolucion: calcularDeltaPorcentual(promResolAct, promResolPrev),
    ejecucion: calcularDeltaPorcentual(promHorasTecnicosAct, promHorasTecnicosPrev),
    orFinalizadas: calcularDeltaPorcentual(totalOrFinAct, totalOrFinPrev),
    tasaCierreOR: calcularDeltaPorcentual(tasaCierreORAct, tasaCierreORPrev),
    tickets: calcularDeltaPorcentual(totalTicketsAct, totalTicketsPrev),
    ticketsAtendidos: calcularDeltaPorcentual(tasaTicketsAtendidos, tasaTicketsAtendidosPrev),
    fallas: calcularDeltaPorcentual(totalCasosFallas, totalFallasPrev),
    cierreVsDemanda: calcularDeltaPorcentual(tasaCierreORAct, tasaCierreORPrev),
  };

  const resumen: ResumenPeriodo = {
    promedioAtencionTicketHoras: promAtencionTicketAct,
    ticketsVinculadosPeriodo: ticketsVinculadosAct,
    ticketsAtendidosPeriodo: ticketsAtendidosOResueltosAct,
    tasaTicketsAtendidos,
    promedioResolucionDias: promResolAct,
    promedioEjecucionHoras: promHorasTecnicosAct,
    totalOrCreadas: totalOrCreadasAct,
    totalOrFinalizadas: totalOrFinAct,
    tasaCierreOR: tasaCierreORAct,
    totalOrCorrectivasFinalizadas: totalOrCorrFinAct,
    totalOrPreventivasFinalizadas: totalOrPrevFinAct,
    totalTicketsCreados: totalTicketsAct,
    cierreVsDemanda: tasaCierreORAct,
    totalFallasPeriodo: totalCasosFallas,
    equiposConFallasCount: equiposConteoMap.size,
    totalTareasTecnicos: tareasPeriodoTecnicosAct,
    totalTareasExternas: tareasPeriodoExternasAct,
    totalTareas: totalTareasVista3Act,
    porcentajeTecnicos: pctTecVista3Act,
    porcentajeExternas: pctExtVista3Act,
    deltas:
      pesoResolPrev > 0 || totalTicketsPrev > 0 || totalOrFinPrev > 0 || ticketsVinculadosPrev > 0 || totalFallasPrev > 0
        ? deltas
        : null,
  };

  // Insights automáticos para exportación
  const diffOR = totalOrCreadasAct - totalOrFinAct;
  const insightDemanda =
    diffOR > 0
      ? `Se abrieron ${diffOR} OR más de las que se cerraron en el período: conviene priorizar el cierre de órdenes abiertas.`
      : diffOR < 0
      ? `Se finalizaron ${Math.abs(diffOR)} OR más que las dadas de alta en el período: se está reduciendo el backlog acumulado.`
      : `Alta y cierre de órdenes equilibrados en el período seleccionado.`;

  const ultimoMes = seriesMensuales[seriesMensuales.length - 1];
  const insightResol =
    promResolAct > 0
      ? `Promedio del período: ${promResolAct} días (${promResolAct <= META_RESOLUCION_DIAS ? 'dentro' : 'por encima'} de la meta de ${META_RESOLUCION_DIAS} d). Último mes (${ultimoMes?.etiquetaMes || ''}): ${ultimoMes?.tiempoPromedioResolucionDias || 0} d.`
      : `Sin órdenes cerradas con fechas registradas en este período.`;

  const especialidadMasLenta = especialidadesDemora[0];
  const insightEjec =
    especialidadMasLenta && especialidadMasLenta.horasPromedio > 0
      ? `"${especialidadMasLenta.nombre}" registra la mayor demora con ${especialidadMasLenta.horasPromedio} h por tarea (${promHorasTecnicosAct > 0 ? (especialidadMasLenta.horasPromedio / promHorasTecnicosAct).toFixed(1) : 1}× la media general).`
      : `Registrá los tiempos de inicio y fin en las tareas para visualizar las especialidades con mayor demora.`;

  const topEquipo = equiposCriticos[0];
  const totalFallasTop = equiposCriticos.reduce((acc, eq) => acc + eq.cantidadFallas, 0);
  const insightEquipos =
    topEquipo && topEquipo.cantidadFallas > 0
      ? `"${topEquipo.nombre}" encabeza los incidentes con ${topEquipo.cantidadFallas} fallas (${totalFallasTop > 0 ? ((topEquipo.cantidadFallas / totalFallasTop) * 100).toFixed(0) : 0}% del top): activo crítico prioritario para revisión técnica.`
      : `No se registraron fallas en equipos durante el período seleccionado.`;

  const fallasVitales = fallasPareto.filter((f) => f.esVital);
  const insightPareto =
    fallasVitales.length > 0
      ? `${fallasVitales.length} de ${fallasPareto.length} tipos de fallas explican el ${fallasVitales[fallasVitales.length - 1]?.porcentajeAcumulado || 0}% de los incidentes: base fundamental para diseñar planes preventivos.`
      : `No se registraron fallas catalogadas en el período seleccionado.`;

  const nivelTercerizacion =
    resumen.porcentajeExternas < UMBRAL_TERCERIZACION_BAJA
      ? 'baja'
      : resumen.porcentajeExternas < UMBRAL_TERCERIZACION_ALTA
      ? 'moderada'
      : 'alta';
  const insightTercerizacion =
    resumen.totalTareas > 0
      ? `Las empresas externas tienen asignadas el ${resumen.porcentajeExternas}% de las tareas del período: dependencia ${nivelTercerizacion} de servicios tercerizados.`
      : `Sin tareas registradas en el período seleccionado.`;

  const topEspecialidadCarga = especialidadesCarga[0];
  const insightEspecialidad =
    topEspecialidadCarga && topEspecialidadCarga.cantidadTareas > 0
      ? `"${topEspecialidadCarga.nombre}" concentra el ${topEspecialidadCarga.porcentaje}% de la carga operativa del período (${topEspecialidadCarga.cantidadTareas} tareas).`
      : `Sin registro de tareas por especialidad en este período.`;

  return {
    seriesMensuales,
    resumen,
    equiposCriticos,
    fallasPareto,
    alertas,
    resumenTareas,
    tareasMasFrecuentes,
    tareasMasLentas,
    tareasMayorRiesgoDemoraOR,
    catalogoTareasAnalitica,
    complejidadOR,
    especialidadesTareas,
    resumenTecnicos,
    rankingTecnicos,
    empresasExternasRanking,
    especialidadesCarga,
    especialidadesDemora,
    insights: {
      demanda: insightDemanda,
      resolucion: insightResol,
      ejecucion: insightEjec,
      equipos: insightEquipos,
      pareto: insightPareto,
      tercerizacion: insightTercerizacion,
      especialidad: insightEspecialidad,
    },
  };
}
