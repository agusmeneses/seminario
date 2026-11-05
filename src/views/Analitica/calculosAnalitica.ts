import {
  PeriodoMeses,
  RangoFechaPersonalizado,
  MesAnalitica,
  EspecialidadCarga,
  EquipoCriticoFalla,
  FallaPareto,
  AlertasAtencion,
  ResumenPeriodo,
  DatosAnaliticaProcesados,
} from './tiposAnalitica';

export const META_RESOLUCION_DIAS = 5;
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
  OR_fecha_fin: string | null;
  OR_activo: boolean;
  Equipo?: {
    EQP_ID: number;
    EQP_nombre: string;
    Tipo_Equipo?: { TEQ_ID: number; TEQ_nombre: string } | { TEQ_ID: number; TEQ_nombre: string }[] | null;
  } | {
    EQP_ID: number;
    EQP_nombre: string;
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
}

export interface RegistroFallaORCrudo {
  FA_ID: number;
  OR_ID: number;
  detalle_falla: string;
  FAOR_activo: boolean;
  Falla?: { FA_ID: number; FA_nombre: string } | { FA_ID: number; FA_nombre: string }[] | null;
}

export interface ParametrosProcesamientoAnalitica {
  periodo: PeriodoMeses;
  rangoPersonalizado?: RangoFechaPersonalizado | null;
  fechaReferencia?: Date;
  filtroTipoOR?: 'todas' | 'correctivas' | 'preventivas';
  listaOR: RegistroORCrudo[];
  listaTickets: RegistroTicketCrudo[];
  listaLineasTarea: RegistroLineaTareaCrudo[];
  listaFallasOR: RegistroFallaORCrudo[];
  alertas: AlertasAtencion;
}

// Genera las claves de mes en formato "YYYY-MM" para un rango personalizado desde-hasta
function generarClavesRangoPersonalizado(desde: string, hasta: string): { clave: string; etiqueta: string; esParcial: boolean }[] {
  const [anioD, mesD] = desde.slice(0, 7).split('-').map(Number);
  const [anioH, mesH] = hasta.slice(0, 7).split('-').map(Number);

  const resultado: { clave: string; etiqueta: string; esParcial: boolean }[] = [];
  let anioActual = anioD;
  let mesActual = mesD; // 1 a 12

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

// Genera las claves de mes en formato "YYYY-MM" para los últimos N meses
function generarClavesMeses(fechaFin: Date, cantidadMeses: number): { clave: string; etiqueta: string; esParcial: boolean }[] {
  const resultado: { clave: string; etiqueta: string; esParcial: boolean }[] = [];
  const anioActual = fechaFin.getFullYear();
  const mesActualIndex = fechaFin.getMonth(); // 0 a 11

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

function normalizarRelacionUnica<T>(relacion: T | T[] | null | undefined): T | null {
  if (!relacion) return null;
  return Array.isArray(relacion) ? (relacion[0] ?? null) : relacion;
}

function calcularDeltaPorcentual(actual: number, anterior: number): number | null {
  if (anterior === 0) {
    return actual === 0 ? 0 : null;
  }
  return Number((((actual - anterior) / anterior) * 100).toFixed(1));
}

export function procesarDatosAnalitica(params: ParametrosProcesamientoAnalitica): DatosAnaliticaProcesados {
  const {
    periodo,
    rangoPersonalizado,
    fechaReferencia = new Date(),
    filtroTipoOR = 'todas',
    listaOR,
    listaTickets,
    listaLineasTarea,
    listaFallasOR,
    alertas,
  } = params;

  // Generamos los meses actuales y los meses del período previo para comparación
  let mesesActuales: { clave: string; etiqueta: string; esParcial: boolean }[];
  let mesesPrevios: { clave: string; etiqueta: string; esParcial: boolean }[];

  if (periodo === 'personalizado' && rangoPersonalizado?.desde && rangoPersonalizado?.hasta) {
    mesesActuales = generarClavesRangoPersonalizado(rangoPersonalizado.desde, rangoPersonalizado.hasta);
    const cant = mesesActuales.length;
    const [anioD, mesD] = rangoPersonalizado.desde.slice(0, 7).split('-').map(Number);
    const dInicioPrev = new Date(anioD, mesD - 2, 1);
    mesesPrevios = generarClavesMeses(dInicioPrev, cant);
  } else {
    const cantMeses = typeof periodo === 'number' ? periodo : 6;
    mesesActuales = generarClavesMeses(fechaReferencia, cantMeses);
    const dInicio = new Date(fechaReferencia.getFullYear(), fechaReferencia.getMonth() - cantMeses, 1);
    mesesPrevios = generarClavesMeses(dInicio, cantMeses);
  }

  const clavesActualesSet = new Set(mesesActuales.map((m) => m.clave));

  // Mapa rápido de OR por ID para búsquedas en tareas y fallas
  const mapaOR = new Map<number, RegistroORCrudo>();
  listaOR.forEach((orden) => {
    mapaOR.set(orden.OR_ID, orden);
  });

  // Estructuras de acumulación mensual
  interface AcumuladorMes {
    clave: string;
    etiqueta: string;
    esParcial: boolean;
    tickets: number;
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

  const crearAcumulador = (m: { clave: string; etiqueta: string; esParcial: boolean }): AcumuladorMes => ({
    clave: m.clave,
    etiqueta: m.etiqueta,
    esParcial: m.esParcial,
    tickets: 0,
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

  // 1. Acumular Tickets
  listaTickets.forEach((tck) => {
    if (!tck.TCK_fecha_Hora_creado) return;
    const claveMes = tck.TCK_fecha_Hora_creado.slice(0, 7);
    if (mapaMesesActuales.has(claveMes)) {
      mapaMesesActuales.get(claveMes)!.tickets += 1;
    } else if (mapaMesesPrevios.has(claveMes)) {
      mapaMesesPrevios.get(claveMes)!.tickets += 1;
    }
  });

  // 2. Acumular Órdenes de Reparación (Cerradas)
  listaOR.forEach((orden) => {
    if (!orden.OR_activo) return;
    const esPreventiva = Boolean(orden.PLMNTPR_ID);
    if (filtroTipoOR === 'correctivas' && esPreventiva) return;
    if (filtroTipoOR === 'preventivas' && !esPreventiva) return;

    // Si la orden está cerrada (1), medimos su resolución y mes de finalización
    if (orden.OR_estado === 1 && orden.OR_fecha_fin) {
      const claveMesFin = orden.OR_fecha_fin.slice(0, 7);
      const acc = mapaMesesActuales.get(claveMesFin) || mapaMesesPrevios.get(claveMesFin);
      if (acc) {
        acc.orFin += 1;
        if (esPreventiva) {
          acc.orPrevFin += 1;
        } else {
          acc.orCorrFin += 1;
        }

        if (orden.OR_fecha_alta) {
          const tAlta = new Date(orden.OR_fecha_alta).getTime();
          const tFin = new Date(orden.OR_fecha_fin).getTime();
          if (tFin >= tAlta) {
            const diasResolucion = (tFin - tAlta) / (1000 * 60 * 60 * 24);
            acc.sumaResolDias += diasResolucion;
            acc.conteoResolDias += 1;
          }
        }
      }
    }
  });

  // 3. Acumular Tareas:
  // - Gráfico 6 (Técnicos vs Externas): cuenta tareas activas de técnicos vs empresas externas
  // - Gráfico 7 (Distribución por especialidad): cuenta tareas activas de técnicos propios
  // - Gráfico 3 (Demora de ejecución): cuenta duración real de tareas de técnicos con fecha ini y fin
  const especialidadesHorasMap = new Map<string, { id: number | string; sumaHoras: number; conteoHoras: number; totalTareas: number }>();
  const especialidadesCargaMap = new Map<string, { id: number | string; totalTareas: number }>();

  let tareasActivasTecnicos = 0;
  let tareasActivasExternas = 0;

  listaLineasTarea.forEach((lt) => {
    if (!lt.LINTAR_activo) return;

    const orden = mapaOR.get(lt.OR_ID);
    const esTecnico = Boolean(lt.TEC_LEG);
    const esExterna = Boolean(lt.EMPEX_CUIT) && !esTecnico;

    const tarGen = normalizarRelacionUnica(lt.Tarea_Generica);
    const esp = tarGen ? normalizarRelacionUnica(tarGen.Especialidad) : null;
    const nombreEsp = esp?.ESP_nombre || 'General / Sin especialidad';
    const idEsp = esp?.ESP_ID || 'gen';

    // A. Tareas activas (abiertas, en curso o suspendidas en órdenes no canceladas ni finalizadas)
    const estaActiva =
      (lt.LINTAR_estado === 0 || lt.LINTAR_estado === 1 || lt.LINTAR_estado === 2) &&
      !lt.LINTAR_fecha_hr_fin_real &&
      orden?.OR_estado !== 1 &&
      orden?.OR_estado !== 3; // OR no cerrada ni cancelada

    if (estaActiva) {
      if (esTecnico) {
        tareasActivasTecnicos += 1;
        // Para distribución por especialidad
        if (!especialidadesCargaMap.has(nombreEsp)) {
          especialidadesCargaMap.set(nombreEsp, { id: idEsp, totalTareas: 0 });
        }
        especialidadesCargaMap.get(nombreEsp)!.totalTareas += 1;
      } else if (esExterna) {
        tareasActivasExternas += 1;
      }
    }

    // B. Acumulación mensual de tareas terminadas para series
    const estaTerminada = lt.LINTAR_estado === 3 || Boolean(lt.LINTAR_fecha_hr_fin_real);
    const fechaRefFin = lt.LINTAR_fecha_hr_fin_real || orden?.OR_fecha_fin;

    if (estaTerminada && fechaRefFin) {
      const claveMes = fechaRefFin.slice(0, 7);
      const acc = mapaMesesActuales.get(claveMes) || mapaMesesPrevios.get(claveMes);
      if (acc) {
        if (esTecnico) acc.tareasTecnicos += 1;
        if (esExterna) acc.tareasExternas += 1;
      }
    }

    // C. Tiempo de ejecución (HU 2): SOLO técnicos internos y con fechas reales
    if (esTecnico && lt.LINTAR_fecha_hr_ini_real && lt.LINTAR_fecha_hr_fin_real) {
      const claveMes = lt.LINTAR_fecha_hr_fin_real.slice(0, 7);
      if (clavesActualesSet.has(claveMes)) {
        const tIni = new Date(lt.LINTAR_fecha_hr_ini_real).getTime();
        const tFin = new Date(lt.LINTAR_fecha_hr_fin_real).getTime();
        if (tFin >= tIni) {
          const horas = (tFin - tIni) / (1000 * 60 * 60);
          // Filtrado de seguridad para anomalías extremas (> 720h / 30 días continuos)
          if (horas > 0 && horas <= 720) {
            const acc = mapaMesesActuales.get(claveMes);
            if (acc) {
              acc.sumaEjecHoras += horas;
              acc.conteoEjecHoras += 1;
            }

            if (!especialidadesHorasMap.has(nombreEsp)) {
              especialidadesHorasMap.set(nombreEsp, { id: idEsp, sumaHoras: 0, conteoHoras: 0, totalTareas: 0 });
            }
            const reg = especialidadesHorasMap.get(nombreEsp)!;
            reg.sumaHoras += horas;
            reg.conteoHoras += 1;
          }
        }
      }
    }
  });

  // 4. Equipos críticos y Fallas más frecuentes (FallaOR) en el período actual
  const fallasConteoMap = new Map<number, { id: number; nombre: string; casos: number }>();
  const equiposConteoMap = new Map<number, { id: number; nombre: string; tipoEquipo: string; fallas: number }>();

  listaFallasOR.forEach((fo) => {
    if (!fo.FAOR_activo) return;
    const orden = mapaOR.get(fo.OR_ID);
    if (!orden || !orden.OR_fecha_alta) return;
    const claveMes = orden.OR_fecha_alta.slice(0, 7);
    if (!clavesActualesSet.has(claveMes)) return;

    // Falla
    const fallaItem = normalizarRelacionUnica(fo.Falla);
    const faId = fo.FA_ID;
    const faNombre = fallaItem?.FA_nombre || fo.detalle_falla || `Falla #${faId}`;
    if (!fallasConteoMap.has(faId)) {
      fallasConteoMap.set(faId, { id: faId, nombre: faNombre, casos: 0 });
    }
    fallasConteoMap.get(faId)!.casos += 1;

    // Equipo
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

  // Formatear series mensuales actuales
  const seriesMensuales: MesAnalitica[] = mesesActuales.map((m) => {
    const acc = mapaMesesActuales.get(m.clave)!;
    const resol = acc.conteoResolDias > 0 ? Number((acc.sumaResolDias / acc.conteoResolDias).toFixed(1)) : 0;
    const ejec = acc.conteoEjecHoras > 0 ? Number((acc.sumaEjecHoras / acc.conteoEjecHoras).toFixed(1)) : 0;
    const totalTareas = acc.tareasTecnicos + acc.tareasExternas;
    const pctExt = totalTareas > 0 ? Number(((acc.tareasExternas / totalTareas) * 100).toFixed(1)) : 0;
    const cierre = acc.tickets > 0 ? Number(((acc.orFin / acc.tickets) * 100).toFixed(0)) : (acc.orFin > 0 ? 100 : 0);

    return {
      claveMes: acc.clave,
      etiquetaMes: acc.etiqueta,
      esParcial: acc.esParcial,
      ticketsCreados: acc.tickets,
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

  // Totales período actual
  let totalTicketsAct = 0;
  let totalOrFinAct = 0;
  let sumaResolPondAct = 0;
  let pesoResolAct = 0;
  let sumaEjecPondAct = 0;
  let pesoEjecAct = 0;
  let totalTecAct = 0;
  let totalExtAct = 0;

  mapaMesesActuales.forEach((acc) => {
    totalTicketsAct += acc.tickets;
    totalOrFinAct += acc.orFin;
    sumaResolPondAct += acc.sumaResolDias;
    pesoResolAct += acc.conteoResolDias;
    sumaEjecPondAct += acc.sumaEjecHoras;
    pesoEjecAct += acc.conteoEjecHoras;
    totalTecAct += acc.tareasTecnicos;
    totalExtAct += acc.tareasExternas;
  });

  // Totales período previo
  let totalTicketsPrev = 0;
  let totalOrFinPrev = 0;
  let sumaResolPondPrev = 0;
  let pesoResolPrev = 0;
  let sumaEjecPondPrev = 0;
  let pesoEjecPrev = 0;

  mapaMesesPrevios.forEach((acc) => {
    totalTicketsPrev += acc.tickets;
    totalOrFinPrev += acc.orFin;
    sumaResolPondPrev += acc.sumaResolDias;
    pesoResolPrev += acc.conteoResolDias;
    sumaEjecPondPrev += acc.sumaEjecHoras;
    pesoEjecPrev += acc.conteoEjecHoras;
  });

  const promResolAct = pesoResolAct > 0 ? Number((sumaResolPondAct / pesoResolAct).toFixed(1)) : 0;
  const promResolPrev = pesoResolPrev > 0 ? Number((sumaResolPondPrev / pesoResolPrev).toFixed(1)) : 0;

  const promEjecAct = pesoEjecAct > 0 ? Number((sumaEjecPondAct / pesoEjecAct).toFixed(1)) : 0;
  const promEjecPrev = pesoEjecPrev > 0 ? Number((sumaEjecPondPrev / pesoEjecPrev).toFixed(1)) : 0;

  const cierreAct = totalTicketsAct > 0 ? Number(((totalOrFinAct / totalTicketsAct) * 100).toFixed(0)) : (totalOrFinAct > 0 ? 100 : 0);
  const cierrePrev = totalTicketsPrev > 0 ? Number(((totalOrFinPrev / totalTicketsPrev) * 100).toFixed(0)) : (totalOrFinPrev > 0 ? 100 : 0);

  const totalTareasActivas = tareasActivasTecnicos + tareasActivasExternas;
  const pctExtActivas = totalTareasActivas > 0 ? Number(((tareasActivasExternas / totalTareasActivas) * 100).toFixed(1)) : 0;
  const pctTecActivas = totalTareasActivas > 0 ? Number(((tareasActivasTecnicos / totalTareasActivas) * 100).toFixed(1)) : 0;

  const deltas = {
    resolucion: calcularDeltaPorcentual(promResolAct, promResolPrev),
    ejecucion: calcularDeltaPorcentual(promEjecAct, promEjecPrev),
    orFinalizadas: calcularDeltaPorcentual(totalOrFinAct, totalOrFinPrev),
    tickets: calcularDeltaPorcentual(totalTicketsAct, totalTicketsPrev),
    cierreVsDemanda: calcularDeltaPorcentual(cierreAct, cierrePrev),
  };

  const resumen: ResumenPeriodo = {
    promedioResolucionDias: promResolAct,
    promedioEjecucionHoras: promEjecAct,
    totalOrFinalizadas: totalOrFinAct,
    totalTicketsCreados: totalTicketsAct,
    cierreVsDemanda: cierreAct,
    totalTareasTecnicos: tareasActivasTecnicos,
    totalTareasExternas: tareasActivasExternas,
    totalTareas: totalTareasActivas,
    porcentajeTecnicos: pctTecActivas,
    porcentajeExternas: pctExtActivas,
    deltas: (pesoResolPrev > 0 || totalTicketsPrev > 0 || totalOrFinPrev > 0) ? deltas : null,
  };

  // Especialidades: Carga de trabajo actual (técnicos propios con tareas abiertas o en proceso)
  const totalTareasTecnicosActivas = Array.from(especialidadesCargaMap.values()).reduce(
    (acc, val) => acc + val.totalTareas,
    0
  );
  const especialidadesCarga: EspecialidadCarga[] = Array.from(especialidadesCargaMap.entries())
    .map(([nombre, datos]) => {
      const pct =
        totalTareasTecnicosActivas > 0
          ? Number(((datos.totalTareas / totalTareasTecnicosActivas) * 100).toFixed(1))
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
        porcentaje: pct,
        horasPromedio: horasProm,
      };
    })
    .sort((a, b) => b.cantidadTareas - a.cantidadTareas);

  // Especialidades: Demora promedio por tarea (HU 2)
  const especialidadesDemora: EspecialidadCarga[] = Array.from(especialidadesHorasMap.entries())
    .map(([nombre, datos]) => {
      const horasProm = datos.conteoHoras > 0 ? Number((datos.sumaHoras / datos.conteoHoras).toFixed(1)) : 0;
      const cargaReg = especialidadesCargaMap.get(nombre);
      return {
        id: datos.id,
        nombre,
        cantidadTareas: cargaReg ? cargaReg.totalTareas : datos.conteoHoras,
        porcentaje: 0,
        horasPromedio: horasProm,
      };
    })
    .sort((a, b) => b.horasPromedio - a.horasPromedio);

  // Equipos críticos (HU 3): Top 6 ordenados por mayor cantidad de fallas
  const equiposCriticos: EquipoCriticoFalla[] = Array.from(equiposConteoMap.values())
    .sort((a, b) => b.fallas - a.fallas)
    .slice(0, 6)
    .map((e) => ({
      equipoId: e.id,
      nombre: e.nombre,
      tipoEquipo: e.tipoEquipo,
      cantidadFallas: e.fallas,
    }));

  // Fallas frecuentes Pareto (HU 4)
  const listaFallasOrdenadas = Array.from(fallasConteoMap.values()).sort((a, b) => b.casos - a.casos);
  const totalCasosFallas = listaFallasOrdenadas.reduce((acc, f) => acc + f.casos, 0);

  let acumuladoCasos = 0;
  const fallasPareto: FallaPareto[] = listaFallasOrdenadas.map((f) => {
    acumuladoCasos += f.casos;
    const porcentaje = totalCasosFallas > 0 ? Number(((f.casos / totalCasosFallas) * 100).toFixed(1)) : 0;
    const porcentajeAcumulado = totalCasosFallas > 0 ? Number(((acumuladoCasos / totalCasosFallas) * 100).toFixed(1)) : 0;
    // Es vital si el acumulado ANTES de este ítem era menor que 80% (o si este mismo ítem lo alcanza)
    const prevAcumulado = totalCasosFallas > 0 ? ((acumuladoCasos - f.casos) / totalCasosFallas) * 100 : 0;
    const esVital = prevAcumulado < 80;

    // Nombre corto legible para eje X
    const nombreCorto = f.nombre.length > 15 ? `${f.nombre.slice(0, 13)}…` : f.nombre;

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

  // Generación de Insights automáticos basados en datos reales
  const diffDemanda = totalTicketsAct - totalOrFinAct;
  const insightDemanda =
    diffDemanda > 0
      ? `Entraron ${diffDemanda} tickets más de los que se finalizaron como OR en el período: conviene priorizar el backlog de órdenes.`
      : diffDemanda < 0
      ? `Se finalizaron ${Math.abs(diffDemanda)} OR más que los tickets recibidos: la capacidad del equipo está reduciendo el backlog.`
      : `Demanda y capacidad de cierre equilibradas: la misma cantidad de tickets creados que de OR finalizadas.`;

  const ultimoMes = seriesMensuales[seriesMensuales.length - 1];
  const insightResol =
    promResolAct > 0
      ? `Promedio del período: ${promResolAct} días (${promResolAct <= META_RESOLUCION_DIAS ? 'dentro' : 'por encima'} de la meta de ${META_RESOLUCION_DIAS} d). Último mes (${ultimoMes?.etiquetaMes || ''}): ${ultimoMes?.tiempoPromedioResolucionDias || 0} d.`
      : `Sin órdenes cerradas con fechas registradas en este período.`;

  const especialidadMasLenta = especialidadesDemora[0];
  const insightEjec =
    especialidadMasLenta && especialidadMasLenta.horasPromedio > 0
      ? `"${especialidadMasLenta.nombre}" registra la mayor demora con ${especialidadMasLenta.horasPromedio} h por tarea (${promEjecAct > 0 ? (especialidadMasLenta.horasPromedio / promEjecAct).toFixed(1) : 1}× la media general).`
      : `Registrá los tiempos de inicio y fin en las tareas técnicas para visualizar las especialidades con mayor demora.`;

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
      ? `Las empresas externas tienen asignadas el ${resumen.porcentajeExternas}% de las tareas activas: dependencia ${nivelTercerizacion} de servicios tercerizados.`
      : `Sin tareas activas actualmente.`;

  const topEspecialidadCarga = especialidadesCarga[0];
  const insightEspecialidad =
    topEspecialidadCarga && topEspecialidadCarga.cantidadTareas > 0
      ? `"${topEspecialidadCarga.nombre}" concentra el ${topEspecialidadCarga.porcentaje}% de la carga operativa (${topEspecialidadCarga.cantidadTareas} tareas).`
      : `Sin registro de tareas por especialidad en este período.`;

  return {
    seriesMensuales,
    resumen,
    especialidadesCarga,
    especialidadesDemora,
    equiposCriticos,
    fallasPareto,
    alertas,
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

// Exportación a CSV compatible con Excel en español
export function exportarAnaliticaCSV(series: MesAnalitica[], periodo: number): void {
  try {
    const encabezados = [
      'Mes',
      'Tickets creados',
      'OR finalizadas (Total)',
      'OR Correctivas',
      'OR Preventivas',
      'Resolución promedio (días)',
      'Ejecución promedio técnicos (horas)',
      'Tareas técnicos internos',
      'Tareas empresas externas',
      'Porcentaje tercerizadas (%)',
      'Cierre vs demanda (%)',
    ];

    const filas = series.map((m) => [
      m.etiquetaMes.replace('*', ' (parcial)'),
      m.ticketsCreados,
      m.orFinalizadas,
      m.orCorrectivasFinalizadas,
      m.orPreventivasFinalizadas,
      m.tiempoPromedioResolucionDias.toString().replace('.', ','),
      m.tiempoPromedioEjecucionHoras.toString().replace('.', ','),
      m.tareasTecnicosInternos,
      m.tareasEmpresasExternas,
      m.porcentajeExternas.toString().replace('.', ','),
      m.cierreVsDemandaPorcentaje.toString().replace('.', ','),
    ]);

    const contenidoCSV = [
      encabezados.join(';'),
      ...filas.map((f) => f.join(';')),
    ].join('\r\n');

    const blob = new Blob(['\ufeff' + contenidoCSV], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `analitica-prisma-${periodo}m-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  } catch (error) {
    console.error('Error al exportar analítica CSV:', error);
  }
}
