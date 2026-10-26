import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  AreaChart,
  BarChart,
  PieChart,
  Bar,
  Line,
  Area,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  LabelList,
} from 'recharts';
import {
  Activity,
  Timer,
  Hourglass,
  CheckCircle2,
  Ticket as TicketIcon,
  Gauge,
  TrendingUp,
  TrendingDown,
  FileText,
  AlertTriangle,
  Clock,
  ShieldAlert,
  Repeat,
  ChevronRight,
  Monitor,
  Wrench,
  Briefcase,
  Inbox,
  Calendar,
  ChevronDown,
  ChevronLeft,
} from 'lucide-react';
import { useAutenticacion } from '../../context/ContextoAutenticacion';
import { useNotificacion } from '../../context/ContextoNotificacion';
import { supabaseCliente } from '../../lib/supabaseCliente';
import { CuboAnimado } from '../../components/CuboAnimado';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { TipoSeccionBarraLateral } from '../../components/BarraLateral';
import { PeriodoMeses, RangoFechaPersonalizado } from './tiposAnalitica';
import { guardarFiltroSesion } from '../../lib/cacheFiltrosSesion';
import { filtrosIniciales } from '../../lib/utilsFiltros';
import {
  META_RESOLUCION_DIAS,
  procesarDatosAnalitica,
  RegistroORCrudo,
  RegistroTicketCrudo,
  RegistroLineaTareaCrudo,
  RegistroFallaORCrudo,
} from './calculosAnalitica';
import { exportarInformeAnaliticaPDF } from './generadorInformePDF';
import estilos from './VistaAnalitica.module.css';

interface VistaAnaliticaProps {
  alCambiarSeccion?: (seccion: TipoSeccionBarraLateral) => void;
  alNavegarAOR?: (orId: string) => void;
}

// Paleta diferenciada de Prisma para especialidades (colores distintivos usados en la app)
const PALETA_ESPECIALIDADES = [
  '#3cc2c2', // Cian brillante Prisma
  '#c9754f', // Naranja/terracota
  '#2563eb', // Azul fuerte
  '#fbbf24', // Ámbar/amarillo
  '#a78bfa', // Violeta
  '#8ba3a6', // Gris / Otros
];

const COLOR_PRIMARIO_BRILLANTE = '#3cc2c2';
const COLOR_ALERTA = '#c9754f';
const COLOR_LINEA = '#1b383c';
const COLOR_BLANCO = '#ffffff';

const axisTick = { fill: '#8ba3a6', fontSize: 11, fontFamily: "'JetBrains Mono', monospace" };

function formatearNumero(valor: number, decimales = 0): string {
  return Number(valor || 0).toLocaleString('es-AR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

// Hook para respetar preferencias de reducción de movimiento
function useMovimientoReducido(): boolean {
  const [reducir, setReducir] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mediaQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducir(mediaQuery.matches);

    const listener = (evento: MediaQueryListEvent) => setReducir(evento.matches);
    mediaQuery.addEventListener('change', listener);
    return () => mediaQuery.removeEventListener('change', listener);
  }, []);

  return reducir;
}

// Hook de conteo animado para cifras clave
function useContadorAnimado(objetivo: number, reducir: boolean, duracionMs = 800): number {
  const [valor, setValor] = useState<number>(reducir ? objetivo : 0);
  const refPrevio = useRef<number>(reducir ? objetivo : 0);

  useEffect(() => {
    if (reducir) {
      setValor(objetivo);
      refPrevio.current = objetivo;
      return;
    }

    const valorInicial = refPrevio.current;
    const tiempoInicio = performance.now();
    let frameId: number;

    const tick = (ahora: number) => {
      const progreso = Math.min((ahora - tiempoInicio) / duracionMs, 1);
      const factorSuavizado = 1 - Math.pow(1 - progreso, 3);
      const actual = valorInicial + (objetivo - valorInicial) * factorSuavizado;
      setValor(actual);
      refPrevio.current = actual;

      if (progreso < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [objetivo, reducir, duracionMs]);

  return valor;
}

// Componente para tick personalizado en eje Y de Equipos (Nombre + Tipo)
interface EquipoTickProps {
  x?: string | number;
  y?: string | number;
  payload?: { value?: string | number };
  listaEquipos: { equipoId: number; nombre: string; tipoEquipo: string }[];
  alSeleccionarEquipo?: (equipoId: number) => void;
}

const EquipoTickEje: React.FC<EquipoTickProps> = ({ x = 0, y = 0, payload, listaEquipos, alSeleccionarEquipo }) => {
  if (!payload || payload.value === undefined) return null;
  const nombreEquipo = String(payload.value);
  const item = listaEquipos.find((i) => i.nombre === nombreEquipo);
  const nombreAcortado = nombreEquipo.length > 22 ? `${nombreEquipo.slice(0, 20)}…` : nombreEquipo;

  return (
    <g
      transform={`translate(${x},${y})`}
      style={{ cursor: item?.equipoId ? 'pointer' : 'default' }}
      onClick={() => item?.equipoId && alSeleccionarEquipo?.(item.equipoId)}
    >
      <text x={-10} y={-2} textAnchor="end" fill="#ffffff" fontSize={12} fontFamily="inherit">
        {nombreAcortado}
      </text>
      <text x={-10} y={12} textAnchor="end" fill="#5a7376" fontSize={9.5} fontFamily="'JetBrains Mono', monospace">
        {item?.tipoEquipo || ''}
      </text>
    </g>
  );
};

const NOMBRES_MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];
const NOMBRES_DIAS_SEMANA = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];

export const VistaAnalitica: React.FC<VistaAnaliticaProps> = ({ alCambiarSeccion }) => {
  const { usuario } = useAutenticacion();
  const { mostrarNotificacion } = useNotificacion();
  const reducirAnimaciones = useMovimientoReducido();

  const [periodo, setPeriodo] = useState<PeriodoMeses>(6);
  const [rangoPersonalizado, setRangoPersonalizado] = useState<RangoFechaPersonalizado | null>(null);
  const [modalCalendarioAbierto, setModalCalendarioAbierto] = useState<boolean>(false);

  const hoyISO = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [mesVisible, setMesVisible] = useState<Date>(() => {
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  });
  const [inicioTemporal, setInicioTemporal] = useState<string | null>(null);
  const [diaHover, setDiaHover] = useState<string | null>(null);

  const [estaCargando, setEstaCargando] = useState<boolean>(true);

  // Navegación con filtros aplicados a las diferentes vistas
  const manejarIrADetalleEquipo = (equipoId: number) => {
    sessionStorage.setItem('prisma_equipo_abrir', String(equipoId));
    alCambiarSeccion?.('equipos_gestion');
  };

  const manejarNavegarATicketsPendientes = () => {
    guardarFiltroSesion('filtro_tickets_valores', {
      estado: ['0'], // Pendientes / abiertos
    });
    alCambiarSeccion?.('tickets');
  };

  const manejarNavegarAORDemoradas = () => {
    guardarFiltroSesion('filtro_or_valores', {
      estado: ['0'], // Abiertas
    });
    alCambiarSeccion?.('ordenes_reparacion');
  };

  const manejarNavegarAPreventivos = () => {
    const hace7Dias = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    guardarFiltroSesion('filtro_planes_valores', {
      ...filtrosIniciales,
      periodo: [hace7Dias, hoyISO],
    });
    alCambiarSeccion?.('planes_preventivos');
  };

  const manejarNavegarAGarantiasVencidas = () => {
    guardarFiltroSesion('filtro_equipos_valores', {
      ...filtrosIniciales,
      garantia: ['vencida'],
    });
    alCambiarSeccion?.('equipos_gestion');
  };

  // Datos crudos traídos de Supabase
  const [listaOR, setListaOR] = useState<RegistroORCrudo[]>([]);
  const [listaTickets, setListaTickets] = useState<RegistroTicketCrudo[]>([]);
  const [listaLineasTarea, setListaLineasTarea] = useState<RegistroLineaTareaCrudo[]>([]);
  const [listaFallasOR, setListaFallasOR] = useState<RegistroFallaORCrudo[]>([]);
  const [alertasAtencion, setAlertasAtencion] = useState({
    ticketsSinOR: 0,
    orDemoradasMasDe7Dias: 0,
    preventivosProximos7Dias: 0,
    equiposGarantiaVencida: 0,
  });

  // Control de leyendas activas / ocultas
  const [ocultosDemanda, setOcultosDemanda] = useState<{ tickets: boolean; orFin: boolean }>({
    tickets: false,
    orFin: false,
  });

  // Hover interactivo para donuts
  const [hoverEspecialidadIndex, setHoverEspecialidadIndex] = useState<number | null>(null);
  const [hoverEjecutorIndex, setHoverEjecutorIndex] = useState<number | null>(null);

  // Carga de datos concurrente y optimizada desde Supabase
  const cargarDatos = useCallback(async () => {
    setEstaCargando(true);

    try {
      const hoy = new Date();
      const hoyISO = hoy.toISOString();
      const haceSieteDias = new Date(hoy.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const enSieteDias = new Date(hoy.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const hoyFechaSolo = hoyISO.slice(0, 10);

      const [
        respOR,
        respTickets,
        respLineasTarea,
        respFallasOR,
        respTckSinOR,
        respORDemoradas,
        respPrevProximos,
        respGarantiasVencidas,
      ] = await Promise.all([
        supabaseCliente
          .from('OR')
          .select('OR_ID, PLMNTPR_ID, EQUIPO_ID, OR_descripcion, OR_estado, OR_prioridad, OR_fecha_alta, OR_fecha_fin, OR_activo, Equipo(EQP_ID, EQP_nombre, Tipo_Equipo(TEQ_ID, TEQ_nombre))')
          .eq('OR_activo', true),

        supabaseCliente
          .from('Ticket')
          .select('TCK_ID, TCK_fecha_Hora_creado, TCK_estado, TCK_activo, OR_ID, EQP_ID')
          .eq('TCK_activo', true),

        supabaseCliente
          .from('Linea_Tarea')
          .select('OR_ID, LINTAR_NRO, TAR_ID, TEC_LEG, EMPEX_CUIT, LINTAR_fecha_hr_ini_real, LINTAR_fecha_hr_fin_real, LINTAR_estado, LINTAR_activo, Tarea_Generica(TAR_ID, TAR_nombre, ESP_ID, Especialidad(ESP_ID, ESP_nombre))')
          .eq('LINTAR_activo', true),

        supabaseCliente
          .from('FallaOR')
          .select('FA_ID, OR_ID, detalle_falla, FAOR_activo, Falla(FA_ID, FA_nombre)')
          .eq('FAOR_activo', true),

        supabaseCliente
          .from('Ticket')
          .select('TCK_ID', { count: 'exact', head: true })
          .eq('TCK_activo', true)
          .is('OR_ID', null)
          .in('TCK_estado', [0, 1]),

        supabaseCliente
          .from('OR')
          .select('OR_ID', { count: 'exact', head: true })
          .eq('OR_activo', true)
          .in('OR_estado', [0, 4])
          .lt('OR_fecha_alta', haceSieteDias),

        supabaseCliente
          .from('Historial_Mantenimiento_Preventivo')
          .select('HMP_ID', { count: 'exact', head: true })
          .eq('HMP_activo', true)
          .gte('HMP_proxima_fecha', hoyFechaSolo)
          .lte('HMP_proxima_fecha', enSieteDias),

        supabaseCliente
          .from('Equipo')
          .select('EQP_ID', { count: 'exact', head: true })
          .eq('EQP_activo', true)
          .not('EQP_fecha_venc_garantia', 'is', null)
          .lte('EQP_fecha_venc_garantia', hoyFechaSolo),
      ]);

      if (respOR.error) throw new Error(`OR: ${respOR.error.message}`);
      if (respTickets.error) throw new Error(`Tickets: ${respTickets.error.message}`);
      if (respLineasTarea.error) throw new Error(`Tareas: ${respLineasTarea.error.message}`);
      if (respFallasOR.error) throw new Error(`Fallas: ${respFallasOR.error.message}`);

      setListaOR((respOR.data as RegistroORCrudo[]) || []);
      setListaTickets((respTickets.data as RegistroTicketCrudo[]) || []);
      setListaLineasTarea((respLineasTarea.data as RegistroLineaTareaCrudo[]) || []);
      setListaFallasOR((respFallasOR.data as RegistroFallaORCrudo[]) || []);

      setAlertasAtencion({
        ticketsSinOR: respTckSinOR.count || 0,
        orDemoradasMasDe7Dias: respORDemoradas.count || 0,
        preventivosProximos7Dias: respPrevProximos.count || 0,
        equiposGarantiaVencida: respGarantiasVencidas.count || 0,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al cargar los datos de analítica.';
      console.error('Error al cargar analítica:', msg);
      mostrarNotificacion('No se pudieron sincronizar todos los datos de analítica.', 'error');
    } finally {
      setEstaCargando(false);
    }
  }, [mostrarNotificacion]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Procesamiento reactivo en memoria
  const datosProcesados = useMemo(() => {
    return procesarDatosAnalitica({
      periodo,
      rangoPersonalizado,
      listaOR,
      listaTickets,
      listaLineasTarea,
      listaFallasOR,
      alertas: alertasAtencion,
    });
  }, [periodo, rangoPersonalizado, listaOR, listaTickets, listaLineasTarea, listaFallasOR, alertasAtencion]);

  // Contadores animados para las tarjetas KPI superiores
  const valResolucion = useContadorAnimado(datosProcesados.resumen.promedioResolucionDias, reducirAnimaciones);
  const valEjecucion = useContadorAnimado(datosProcesados.resumen.promedioEjecucionHoras, reducirAnimaciones);
  const valOrFin = useContadorAnimado(datosProcesados.resumen.totalOrFinalizadas, reducirAnimaciones);
  const valTickets = useContadorAnimado(datosProcesados.resumen.totalTicketsCreados, reducirAnimaciones);
  const valCierre = useContadorAnimado(datosProcesados.resumen.cierreVsDemanda, reducirAnimaciones);

  // Lógica del mini calendario interactivo mensual
  const hoyAnio = useMemo(() => new Date().getFullYear(), []);
  const hoyMes = useMemo(() => new Date().getMonth(), []);
  const anioVisible = mesVisible.getFullYear();
  const mesVisibleNumero = mesVisible.getMonth();
  const primerDiaSemana = new Date(anioVisible, mesVisibleNumero, 1).getDay();
  const diasEnMesVisible = new Date(anioVisible, mesVisibleNumero + 1, 0).getDate();

  const celdasMes: (number | null)[] = useMemo(() => {
    const arr: (number | null)[] = [];
    for (let i = 0; i < primerDiaSemana; i++) arr.push(null);
    for (let i = 1; i <= diasEnMesVisible; i++) arr.push(i);
    return arr;
  }, [primerDiaSemana, diasEnMesVisible]);

  const puedeAvanzarMes = anioVisible < hoyAnio || (anioVisible === hoyAnio && mesVisibleNumero < hoyMes);

  const irMesAnterior = (e: React.MouseEvent) => {
    e.stopPropagation();
    setMesVisible((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
  };

  const irMesSiguiente = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!puedeAvanzarMes) return;
    setMesVisible((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
  };

  const manejarClicDia = (dia: number) => {
    const fechaISO = `${anioVisible}-${String(mesVisibleNumero + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    if (fechaISO > hoyISO) return;

    if (!inicioTemporal) {
      setInicioTemporal(fechaISO);
    } else {
      if (fechaISO < inicioTemporal) {
        setInicioTemporal(fechaISO);
      } else {
        setRangoPersonalizado({ desde: inicioTemporal, hasta: fechaISO });
        setPeriodo('personalizado');
        setInicioTemporal(null);
        setDiaHover(null);
        setModalCalendarioAbierto(false);
      }
    }
  };

  const seleccionarHoy = (e: React.MouseEvent) => {
    e.stopPropagation();
    setRangoPersonalizado({ desde: hoyISO, hasta: hoyISO });
    setPeriodo('personalizado');
    setInicioTemporal(null);
    setDiaHover(null);
    setModalCalendarioAbierto(false);
  };

  const { resumen, seriesMensuales } = datosProcesados;

  // Sparkline data adaptada: cuando el período seleccionado tiene 1 solo mes,
  // Recharts colapsa porque no puede trazar un Area SVG con 1 solo punto horizontal.
  // Duplicamos el punto con claves de extremo inicio y fin para trazar una línea horizontal continua perfecta.
  const seriesSparklines = useMemo(() => {
    if (seriesMensuales.length === 1) {
      const u = seriesMensuales[0];
      return [
        { ...u, claveMes: `${u.claveMes}_ini` },
        { ...u, claveMes: `${u.claveMes}_fin` },
      ];
    }
    if (seriesMensuales.length === 0) {
      return [
        {
          claveMes: 'vacio_ini',
          etiquetaMes: '',
          esParcial: false,
          ticketsCreados: 0,
          orFinalizadas: 0,
          orCorrectivasFinalizadas: 0,
          orPreventivasFinalizadas: 0,
          tiempoPromedioResolucionDias: 0,
          tiempoPromedioEjecucionHoras: 0,
          tareasTecnicosInternos: 0,
          tareasEmpresasExternas: 0,
          porcentajeExternas: 0,
          cierreVsDemandaPorcentaje: 0,
        },
        {
          claveMes: 'vacio_fin',
          etiquetaMes: '',
          esParcial: false,
          ticketsCreados: 0,
          orFinalizadas: 0,
          orCorrectivasFinalizadas: 0,
          orPreventivasFinalizadas: 0,
          tiempoPromedioResolucionDias: 0,
          tiempoPromedioEjecucionHoras: 0,
          tareasTecnicosInternos: 0,
          tareasEmpresasExternas: 0,
          porcentajeExternas: 0,
          cierreVsDemandaPorcentaje: 0,
        },
      ];
    }
    return seriesMensuales;
  }, [seriesMensuales]);

  // Especialidades agrupadas: límite de 3 o 4 grupos y el remanente en "Otros"
  const especialidadesAgrupadas = useMemo(() => {
    const lista = datosProcesados.especialidadesCarga;
    if (!lista || lista.length === 0) return [];
    if (lista.length <= 4) return lista;

    const principales = lista.slice(0, 3);
    const resto = lista.slice(3);
    const tareasOtros = resto.reduce((acc, esp) => acc + esp.cantidadTareas, 0);
    const pctOtros = Number(resto.reduce((acc, esp) => acc + esp.porcentaje, 0).toFixed(1));

    return [
      ...principales,
      {
        id: 'otros',
        nombre: 'Otros',
        cantidadTareas: tareasOtros,
        porcentaje: pctOtros,
        horasPromedio: 0,
      },
    ];
  }, [datosProcesados.especialidadesCarga]);

  if (estaCargando) {
    return (
      <div className={estilos.contenedorCargando}>
        <CuboAnimado size={48} modo="cargando" />
        <span>Cargando métricas y tendencias de analítica...</span>
      </div>
    );
  }

  return (
    <main className={estilos.areaContenido}>
      <div className={estilos.envoltorioContenido}>
        {/* Cabecera unificada con la card de usuario oficial */}
        <SeccionCabecera titulo="Panel de Análisis" />

        {/* 2. Controles de Período y Exportación a PDF */}
        <div className={estilos.filaControles}>
          <div className={estilos.contenedorSelectorPeriodo}>
            <div className={estilos.segmentadoPeriodo}>
              {([3, 6, 12] as PeriodoMeses[]).map((cant) => (
                <button
                  key={cant}
                  type="button"
                  className={`${estilos.botonSegmentado} ${
                    periodo === cant ? estilos.botonSegmentadoActivo : ''
                  }`}
                  onClick={() => {
                    setPeriodo(cant);
                    setModalCalendarioAbierto(false);
                  }}
                >
                  {cant} meses
                </button>
              ))}

              <div className={estilos.envoltorioBotonPersonalizado}>
                <button
                  type="button"
                  className={`${estilos.botonSegmentado} ${
                    periodo === 'personalizado' ? estilos.botonSegmentadoActivo : ''
                  }`}
                  onClick={() => setModalCalendarioAbierto((prev) => !prev)}
                  title="Seleccionar un rango de fechas personalizado"
                >
                  <Calendar size={13} className={estilos.iconoBtnPeriodo} />
                  <span>
                    {periodo === 'personalizado' && rangoPersonalizado
                      ? `${rangoPersonalizado.desde} al ${rangoPersonalizado.hasta}`
                      : 'Seleccionar período'}
                  </span>
                  <ChevronDown size={13} />
                </button>

                {modalCalendarioAbierto && (
                  <div
                    className={estilos.panelCalendarioRango}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className={estilos.cabeceraCalendario}>
                      <button
                        type="button"
                        className={estilos.botonNavCalendario}
                        onClick={irMesAnterior}
                        title="Mes anterior"
                      >
                        <ChevronLeft size={14} />
                      </button>
                      <span className={estilos.tituloCalendario}>
                        {NOMBRES_MESES[mesVisibleNumero]} {anioVisible}
                      </span>
                      <button
                        type="button"
                        className={estilos.botonNavCalendario}
                        onClick={irMesSiguiente}
                        disabled={!puedeAvanzarMes}
                        title={puedeAvanzarMes ? 'Mes siguiente' : 'No se permiten fechas futuras'}
                      >
                        <ChevronRight size={14} />
                      </button>
                    </div>

                    <div className={estilos.indicadorGuiaRango}>
                      {inicioTemporal
                        ? 'Haga clic para seleccionar la fecha de fin'
                        : 'Haga clic para seleccionar la fecha de inicio'}
                    </div>

                    <div className={estilos.gridCalendario}>
                      {NOMBRES_DIAS_SEMANA.map((dia) => (
                        <div key={dia} className={estilos.celdaDiaSemana}>
                          {dia}
                        </div>
                      ))}

                      {celdasMes.map((dia, idx) => {
                        if (dia === null) {
                          return <div key={`vacio-${idx}`} />;
                        }

                        const fechaISO = `${anioVisible}-${String(mesVisibleNumero + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
                        const esFuturo = fechaISO > hoyISO;

                        const desdeEfectivo = inicioTemporal || rangoPersonalizado?.desde;
                        const hastaEfectivo = !inicioTemporal ? rangoPersonalizado?.hasta : null;

                        const esInicio = desdeEfectivo === fechaISO;
                        const esFin = hastaEfectivo === fechaISO;
                        const limiteFin = diaHover || hastaEfectivo;
                        const estaEnRango =
                          Boolean(desdeEfectivo && limiteFin) &&
                          fechaISO > desdeEfectivo! &&
                          fechaISO < limiteFin!;

                        let claseCelda = estilos.celdaDia;
                        if (esFuturo) {
                          claseCelda = `${estilos.celdaDia} ${estilos.celdaDiaFuturo}`;
                        } else if (esInicio || esFin) {
                          claseCelda = `${estilos.celdaDia} ${estilos.celdaDiaExtremo}`;
                        } else if (estaEnRango) {
                          claseCelda = `${estilos.celdaDia} ${estilos.celdaDiaEnRango}`;
                        }

                        return (
                          <button
                            key={fechaISO}
                            type="button"
                            className={claseCelda}
                            disabled={esFuturo}
                            onClick={() => manejarClicDia(dia)}
                            onMouseEnter={() => {
                              if (inicioTemporal && fechaISO >= inicioTemporal && !esFuturo) {
                                setDiaHover(fechaISO);
                              }
                            }}
                            onMouseLeave={() => setDiaHover(null)}
                            title={esFuturo ? 'Fecha no permitida (posterior a hoy)' : fechaISO}
                          >
                            {dia}
                          </button>
                        );
                      })}
                    </div>

                    <div className={estilos.pieCalendario}>
                      <button
                        type="button"
                        className={estilos.btnAccionCalendario}
                        onClick={seleccionarHoy}
                      >
                        Hoy
                      </button>
                      <button
                        type="button"
                        className={estilos.btnAccionCalendario}
                        onClick={() => {
                          setInicioTemporal(null);
                          setDiaHover(null);
                          setModalCalendarioAbierto(false);
                        }}
                      >
                        Cerrar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            className={estilos.botonExportar}
            onClick={() =>
              exportarInformeAnaliticaPDF({
                datos: datosProcesados,
                periodo,
                rangoPersonalizado,
                nombreUsuario: usuario?.nombre,
                rolUsuario: usuario?.rol,
              })
            }
            title="Generar y descargar informe ejecutivo en PDF"
          >
            <FileText size={15} />
            <span>Exportar Informe PDF</span>
          </button>
        </div>

      {/* 3. Fila superior de 5 KPIs con Sparklines */}
      <section className={estilos.gridKpis} aria-label="Indicadores clave de rendimiento">
        {/* KPI 1: Resolución de OR */}
        <div className={estilos.tarjetaKpi}>
          <div className={estilos.kpiCabecera}>
            <span className={estilos.kpiEtiqueta}>Resolución de OR</span>
            <Timer size={16} className={estilos.kpiIcono} />
          </div>
          <div className={estilos.kpiCifraWrapper}>
            <span className={estilos.kpiNumero}>{formatearNumero(valResolucion, 1)}</span>
            <span className={estilos.kpiUnidad}>días prom.</span>
          </div>
          <div className={estilos.kpiDeltaContenedor}>
            {resumen.deltas?.resolucion !== null && resumen.deltas?.resolucion !== undefined ? (
              <span
                className={
                  resumen.deltas.resolucion <= 0
                    ? estilos.badgeDeltaPositivo
                    : estilos.badgeDeltaNegativo
                }
              >
                {resumen.deltas.resolucion <= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {resumen.deltas.resolucion > 0 ? '+' : ''}
                {formatearNumero(resumen.deltas.resolucion, 1)}%
                <span className={estilos.deltaSufijo}>vs. prev.</span>
              </span>
            ) : (
              <span className={estilos.sinDeltaTexto} title="No se registran datos en el período anterior para calcular la variación porcentual">Sin período previo</span>
            )}
          </div>
          <div className={estilos.kpiSparkline}>
            <ResponsiveContainer width="100%" height={38}>
              <AreaChart data={seriesSparklines} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="sparkResol" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLOR_PRIMARIO_BRILLANTE} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={COLOR_PRIMARIO_BRILLANTE} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="tiempoPromedioResolucionDias"
                  stroke={COLOR_PRIMARIO_BRILLANTE}
                  strokeWidth={1.6}
                  fill="url(#sparkResol)"
                  isAnimationActive={!reducirAnimaciones}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* KPI 2: Ejecución de tareas (solo técnicos internos) */}
        <div className={estilos.tarjetaKpi}>
          <div className={estilos.kpiCabecera}>
            <span className={estilos.kpiEtiqueta}>Ejecución tareas</span>
            <Hourglass size={16} className={estilos.kpiIcono} />
          </div>
          <div className={estilos.kpiCifraWrapper}>
            <span className={estilos.kpiNumero}>{formatearNumero(valEjecucion, 1)}</span>
            <span className={estilos.kpiUnidad}>h / tarea</span>
          </div>
          <div className={estilos.kpiDeltaContenedor}>
            {resumen.deltas?.ejecucion !== null && resumen.deltas?.ejecucion !== undefined ? (
              <span
                className={
                  resumen.deltas.ejecucion <= 0
                    ? estilos.badgeDeltaPositivo
                    : estilos.badgeDeltaNegativo
                }
              >
                {resumen.deltas.ejecucion <= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {resumen.deltas.ejecucion > 0 ? '+' : ''}
                {formatearNumero(resumen.deltas.ejecucion, 1)}%
                <span className={estilos.deltaSufijo}>vs. prev.</span>
              </span>
            ) : (
              <span className={estilos.sinDeltaTexto} title="No se registran datos en el período anterior para calcular la variación porcentual">Sin período previo</span>
            )}
          </div>
          <div className={estilos.kpiSparkline}>
            <ResponsiveContainer width="100%" height={38}>
              <AreaChart data={seriesSparklines} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="sparkEjec" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLOR_PRIMARIO_BRILLANTE} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={COLOR_PRIMARIO_BRILLANTE} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="tiempoPromedioEjecucionHoras"
                  stroke={COLOR_PRIMARIO_BRILLANTE}
                  strokeWidth={1.6}
                  fill="url(#sparkEjec)"
                  isAnimationActive={!reducirAnimaciones}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* KPI 3: OR finalizadas */}
        <div className={estilos.tarjetaKpi}>
          <div className={estilos.kpiCabecera}>
            <span className={estilos.kpiEtiqueta}>OR finalizadas</span>
            <CheckCircle2 size={16} className={estilos.kpiIcono} />
          </div>
          <div className={estilos.kpiCifraWrapper}>
            <span className={estilos.kpiNumero}>{formatearNumero(valOrFin)}</span>
            <span className={estilos.kpiUnidad}>cerradas</span>
          </div>
          <div className={estilos.kpiDeltaContenedor}>
            {resumen.deltas?.orFinalizadas !== null && resumen.deltas?.orFinalizadas !== undefined ? (
              <span
                className={
                  resumen.deltas.orFinalizadas >= 0
                    ? estilos.badgeDeltaPositivo
                    : estilos.badgeDeltaNegativo
                }
              >
                {resumen.deltas.orFinalizadas >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {resumen.deltas.orFinalizadas > 0 ? '+' : ''}
                {formatearNumero(resumen.deltas.orFinalizadas, 1)}%
                <span className={estilos.deltaSufijo}>vs. prev.</span>
              </span>
            ) : (
              <span className={estilos.sinDeltaTexto} title="No se registran datos en el período anterior para calcular la variación porcentual">Sin período previo</span>
            )}
          </div>
          <div className={estilos.kpiSparkline}>
            <ResponsiveContainer width="100%" height={38}>
              <AreaChart data={seriesSparklines} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="sparkOr" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLOR_PRIMARIO_BRILLANTE} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={COLOR_PRIMARIO_BRILLANTE} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="orFinalizadas"
                  stroke={COLOR_PRIMARIO_BRILLANTE}
                  strokeWidth={1.6}
                  fill="url(#sparkOr)"
                  isAnimationActive={!reducirAnimaciones}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* KPI 4: Tickets creados */}
        <div className={estilos.tarjetaKpi}>
          <div className={estilos.kpiCabecera}>
            <span className={estilos.kpiEtiqueta}>Tickets creados</span>
            <TicketIcon size={16} className={estilos.kpiIcono} />
          </div>
          <div className={estilos.kpiCifraWrapper}>
            <span className={estilos.kpiNumero}>{formatearNumero(valTickets)}</span>
            <span className={estilos.kpiUnidad}>recibidos</span>
          </div>
          <div className={estilos.kpiDeltaContenedor}>
            {resumen.deltas?.tickets !== null && resumen.deltas?.tickets !== undefined ? (
              <span className={estilos.badgeDeltaNeutro}>
                {resumen.deltas.tickets >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {resumen.deltas.tickets > 0 ? '+' : ''}
                {formatearNumero(resumen.deltas.tickets, 1)}%
                <span className={estilos.deltaSufijo}>vs. prev.</span>
              </span>
            ) : (
              <span className={estilos.sinDeltaTexto} title="No se registran datos en el período anterior para calcular la variación porcentual">Sin período previo</span>
            )}
          </div>
          <div className={estilos.kpiSparkline}>
            <ResponsiveContainer width="100%" height={38}>
              <AreaChart data={seriesSparklines} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="sparkTck" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLOR_PRIMARIO_BRILLANTE} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={COLOR_PRIMARIO_BRILLANTE} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="ticketsCreados"
                  stroke={COLOR_PRIMARIO_BRILLANTE}
                  strokeWidth={1.6}
                  fill="url(#sparkTck)"
                  isAnimationActive={!reducirAnimaciones}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* KPI 5: Cierre vs Demanda */}
        <div className={estilos.tarjetaKpi}>
          <div className={estilos.kpiCabecera}>
            <span className={estilos.kpiEtiqueta}>Cierre vs demanda</span>
            <Gauge size={16} className={estilos.kpiIcono} />
          </div>
          <div className={estilos.kpiCifraWrapper}>
            <span className={estilos.kpiNumero}>{formatearNumero(valCierre)}</span>
            <span className={estilos.kpiUnidad}>%</span>
          </div>
          <div className={estilos.kpiDeltaContenedor}>
            {resumen.deltas?.cierreVsDemanda !== null && resumen.deltas?.cierreVsDemanda !== undefined ? (
              <span
                className={
                  resumen.deltas.cierreVsDemanda >= 0
                    ? estilos.badgeDeltaPositivo
                    : estilos.badgeDeltaNegativo
                }
              >
                {resumen.deltas.cierreVsDemanda >= 0 ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                {resumen.deltas.cierreVsDemanda > 0 ? '+' : ''}
                {formatearNumero(resumen.deltas.cierreVsDemanda, 1)}%
                <span className={estilos.deltaSufijo}>vs. prev.</span>
              </span>
            ) : (
              <span className={estilos.sinDeltaTexto} title="No se registran datos en el período anterior para calcular la variación porcentual">Sin período previo</span>
            )}
          </div>
          <div className={estilos.kpiSparkline}>
            <ResponsiveContainer width="100%" height={38}>
              <AreaChart data={seriesSparklines} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="sparkCierre" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLOR_PRIMARIO_BRILLANTE} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={COLOR_PRIMARIO_BRILLANTE} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area
                  type="monotone"
                  dataKey="cierreVsDemandaPorcentaje"
                  stroke={COLOR_PRIMARIO_BRILLANTE}
                  strokeWidth={1.6}
                  fill="url(#sparkCierre)"
                  isAnimationActive={!reducirAnimaciones}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>

      {/* 4. Grilla principal de gráficos (HUs) */}
      <div className={estilos.gridGraficos}>
        {/* GRÁFICO 1: Demanda vs Productividad (HU 5 y 6) */}
        <section className={`${estilos.tarjetaGrafico} ${estilos.colSpan8}`}>
          <div className={estilos.graficoCabecera}>
            <div className={estilos.graficoTituloArea}>
              <div className={estilos.graficoIconoWrapper}>
                <Activity size={16} />
              </div>
              <div className={estilos.graficoTitulosTexto}>
                <h3 className={estilos.graficoTitulo}>Demanda vs. productividad</h3>
                <span className={estilos.graficoSubtitulo}>
                  Tickets creados y órdenes de reparación finalizadas por mes
                </span>
              </div>
            </div>

            <div className={estilos.leyendaContenedor}>
              <button
                type="button"
                className={
                  ocultosDemanda.tickets
                    ? estilos.chipLeyendaTicketsInactivo
                    : estilos.chipLeyendaTicketsActivo
                }
                onClick={() => setOcultosDemanda((prev) => ({ ...prev, tickets: !prev.tickets }))}
              >
                <span className={estilos.puntoLeyendaTickets} />
                <span>Tickets creados</span>
              </button>

              <button
                type="button"
                className={
                  ocultosDemanda.orFin
                    ? estilos.chipLeyendaORInactivo
                    : estilos.chipLeyendaORActivo
                }
                onClick={() => setOcultosDemanda((prev) => ({ ...prev, orFin: !prev.orFin }))}
              >
                <span className={estilos.puntoLeyendaOR} />
                <span>OR finalizadas</span>
              </button>
            </div>
          </div>

          <div className={estilos.graficoContenidoGrande}>
            <ResponsiveContainer width="100%" height={280}>
              <ComposedChart data={seriesMensuales} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="gDemandaBar" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLOR_PRIMARIO_BRILLANTE} stopOpacity={0.95} />
                    <stop offset="100%" stopColor="#2d7a7b" stopOpacity={0.55} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={COLOR_LINEA} strokeDasharray="3 3" vertical={false} opacity={0.6} />
                <XAxis dataKey="etiquetaMes" tick={axisTick} axisLine={{ stroke: COLOR_LINEA }} tickLine={false} />
                <YAxis tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip
                  cursor={{ fill: 'rgba(60, 194, 194, 0.08)' }}
                  content={({ active, payload, label }) => {
                    if (!active || !payload || !payload.length) return null;
                    return (
                      <div className={estilos.tooltipPersonalizado}>
                        <div className={estilos.tooltipTitulo}>Mes: {label}</div>
                        {payload.map((p, idx) => (
                          <div key={String(p.dataKey ?? idx)} className={estilos.tooltipItem}>
                            <span
                              className={
                                p.dataKey === 'ticketsCreados'
                                  ? estilos.tooltipMuestraTickets
                                  : estilos.tooltipMuestraOR
                              }
                            />
                            <span className={estilos.tooltipNombre}>{p.name}:</span>
                            <span className={estilos.tooltipValor}>{p.value}</span>
                          </div>
                        ))}
                      </div>
                    );
                  }}
                />
                <Bar
                  dataKey="ticketsCreados"
                  name="Tickets creados"
                  fill="url(#gDemandaBar)"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={32}
                  hide={ocultosDemanda.tickets}
                  isAnimationActive={!reducirAnimaciones}
                />
                <Line
                  type="monotone"
                  dataKey="orFinalizadas"
                  name="OR finalizadas"
                  stroke={COLOR_BLANCO}
                  strokeWidth={2.4}
                  dot={{ r: 3.5, fill: '#070e10', stroke: COLOR_BLANCO, strokeWidth: 2 }}
                  activeDot={{ r: 5 }}
                  hide={ocultosDemanda.orFin}
                  isAnimationActive={!reducirAnimaciones}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* PANEL: Atención Requerida */}
        <section className={`${estilos.tarjetaGrafico} ${estilos.colSpan4}`}>
          <div className={estilos.graficoCabecera}>
            <div className={estilos.graficoTituloArea}>
              <div className={estilos.graficoIconoWrapper}>
                <AlertTriangle size={16} />
              </div>
              <div className={estilos.graficoTitulosTexto}>
                <h3 className={estilos.graficoTitulo}>Atención requerida</h3>
                <span className={estilos.graficoSubtitulo}>Lo que conviene revisar hoy</span>
              </div>
            </div>
          </div>

          <div className={estilos.listaAlertas}>
            {/* 1. Tickets sin OR vinculada */}
            <button
              type="button"
              className={estilos.filaAlerta}
              onClick={manejarNavegarATicketsPendientes}
              title="Ir a Tickets filtrando pendientes de vincular"
            >
              <div
                className={
                  alertasAtencion.ticketsSinOR > 0
                    ? estilos.iconoAlertaWrapperAlerta
                    : estilos.iconoAlertaWrapperOk
                }
              >
                <TicketIcon size={14} />
              </div>
              <span className={estilos.textoAlerta}>Tickets pendientes sin OR vinculada</span>
              <span
                className={
                  alertasAtencion.ticketsSinOR > 0
                    ? estilos.conteoAlertaAlerta
                    : estilos.conteoAlertaOk
                }
              >
                {alertasAtencion.ticketsSinOR}
              </span>
              <ChevronRight size={14} className={estilos.flechaAlerta} />
            </button>

            {/* 2. OR abiertas hace más de 7 días */}
            <button
              type="button"
              className={estilos.filaAlerta}
              onClick={manejarNavegarAORDemoradas}
              title="Ir a Órdenes de Reparación filtrando órdenes abiertas"
            >
              <div
                className={
                  alertasAtencion.orDemoradasMasDe7Dias > 0
                    ? estilos.iconoAlertaWrapperAlerta
                    : estilos.iconoAlertaWrapperOk
                }
              >
                <Clock size={14} />
              </div>
              <span className={estilos.textoAlerta}>OR abiertas hace más de 7 días</span>
              <span
                className={
                  alertasAtencion.orDemoradasMasDe7Dias > 0
                    ? estilos.conteoAlertaAlerta
                    : estilos.conteoAlertaOk
                }
              >
                {alertasAtencion.orDemoradasMasDe7Dias}
              </span>
              <ChevronRight size={14} className={estilos.flechaAlerta} />
            </button>

            {/* 3. Preventivos en los próximos 7 días */}
            <button
              type="button"
              className={estilos.filaAlerta}
              onClick={manejarNavegarAPreventivos}
              title="Ir a Planes Preventivos programados"
            >
              <div className={estilos.iconoAlertaWrapperOk}>
                <Repeat size={14} />
              </div>
              <span className={estilos.textoAlerta}>Preventivos en los próximos 7 días</span>
              <span className={estilos.conteoAlertaOk}>
                {alertasAtencion.preventivosProximos7Dias}
              </span>
              <ChevronRight size={14} className={estilos.flechaAlerta} />
            </button>

            {/* 4. Garantías vencidas */}
            <button
              type="button"
              className={estilos.filaAlerta}
              onClick={manejarNavegarAGarantiasVencidas}
              title="Ir a Equipos filtrando con garantía vencida"
            >
              <div className={estilos.iconoAlertaWrapperInfo}>
                <ShieldAlert size={14} />
              </div>
              <span className={estilos.textoAlerta}>Equipos con garantía vencida</span>
              <span className={estilos.conteoAlertaInfo}>
                {alertasAtencion.equiposGarantiaVencida}
              </span>
              <ChevronRight size={14} className={estilos.flechaAlerta} />
            </button>
          </div>
        </section>

        {/* GRÁFICO 2: Resolución de OR (HU 1) */}
        <section className={`${estilos.tarjetaGrafico} ${estilos.colSpan6}`}>
          <div className={estilos.graficoCabecera}>
            <div className={estilos.graficoTituloArea}>
              <div className={estilos.graficoIconoWrapper}>
                <Timer size={16} />
              </div>
              <div className={estilos.graficoTitulosTexto}>
                <h3 className={estilos.graficoTitulo}>Tiempo promedio de resolución de OR</h3>
                <span className={estilos.graficoSubtitulo}>
                  Días entre el alta y la finalización de la orden por mes
                </span>
              </div>
            </div>
          </div>

          <div className={estilos.graficoContenidoMediano}>
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={seriesMensuales} margin={{ top: 12, right: 12, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="gResolArea" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={COLOR_PRIMARIO_BRILLANTE} stopOpacity={0.4} />
                    <stop offset="100%" stopColor={COLOR_PRIMARIO_BRILLANTE} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke={COLOR_LINEA} strokeDasharray="3 3" vertical={false} opacity={0.6} />
                <XAxis dataKey="etiquetaMes" tick={axisTick} axisLine={{ stroke: COLOR_LINEA }} tickLine={false} />
                <YAxis
                  tick={axisTick}
                  axisLine={false}
                  tickLine={false}
                  unit=" d"
                  domain={[
                    0,
                    (dataMax: number) =>
                      Math.max(
                        META_RESOLUCION_DIAS + 1,
                        Math.ceil((Number.isFinite(dataMax) ? dataMax : 0) + 1)
                      ),
                  ]}
                />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload || !payload.length) return null;
                    const val = Number(payload[0]?.value || 0);
                    return (
                      <div className={estilos.tooltipPersonalizado}>
                        <div className={estilos.tooltipTitulo}>Mes: {label}</div>
                        <div className={estilos.tooltipItem}>
                          <span className={estilos.tooltipMuestraTickets} />
                          <span className={estilos.tooltipNombre}>Resolución:</span>
                          <span className={estilos.tooltipValor}>{formatearNumero(val, 1)} días</span>
                        </div>
                      </div>
                    );
                  }}
                />
                <ReferenceLine
                  y={META_RESOLUCION_DIAS}
                  stroke={COLOR_ALERTA}
                  strokeDasharray="5 4"
                  label={{
                    value: `Meta ${META_RESOLUCION_DIAS} d`,
                    position: 'insideTopRight',
                    fill: COLOR_ALERTA,
                    fontSize: 10.5,
                    fontFamily: "'JetBrains Mono', monospace",
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="tiempoPromedioResolucionDias"
                  name="Resolución"
                  stroke={COLOR_PRIMARIO_BRILLANTE}
                  strokeWidth={2.2}
                  fill="url(#gResolArea)"
                  dot={{ r: 3.5, fill: '#070e10', stroke: COLOR_PRIMARIO_BRILLANTE, strokeWidth: 2 }}
                  activeDot={{ r: 5 }}
                  isAnimationActive={!reducirAnimaciones}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* GRÁFICO 3: Ejecución de tareas por especialidad (HU 2) */}
        <section className={`${estilos.tarjetaGrafico} ${estilos.colSpan6}`}>
          <div className={estilos.graficoCabecera}>
            <div className={estilos.graficoTituloArea}>
              <div className={estilos.graficoIconoWrapper}>
                <Hourglass size={16} />
              </div>
              <div className={estilos.graficoTitulosTexto}>
                <h3 className={estilos.graficoTitulo}>Tiempo promedio de ejecución de tareas</h3>
                <span className={estilos.graficoSubtitulo}>
                  Horas por tarea técnica según especialidad (técnicos internos)
                </span>
              </div>
            </div>
          </div>

          <div className={estilos.graficoContenidoMediano}>
            {datosProcesados.especialidadesDemora.length === 0 ? (
              <div className={estilos.estadoVacioGrafico}>
                <Hourglass size={32} className={estilos.iconoVacioGrafico} />
                <span>Sin registros de horas de inicio y fin real en tareas técnicas para este período.</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={260}>
                <BarChart
                  data={datosProcesados.especialidadesDemora}
                  layout="vertical"
                  margin={{ top: 26, right: 60, left: 4, bottom: 0 }}
                >
                  <CartesianGrid stroke={COLOR_LINEA} strokeDasharray="3 3" horizontal={false} opacity={0.6} />
                  <XAxis
                    type="number"
                    hide
                    domain={[
                      0,
                      (dataMax: number) =>
                        Number.isFinite(dataMax) && dataMax > 0 ? Math.ceil(dataMax * 1.25) : 5,
                    ]}
                  />
                  <YAxis
                    type="category"
                    dataKey="nombre"
                    width={170}
                    tick={{ fill: '#d1e2e3', fontSize: 11.5 }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => (v.length > 22 ? `${v.slice(0, 20)}…` : v)}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(60, 194, 194, 0.08)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const d = payload[0]?.payload as { nombre: string; horasPromedio: number };
                      return (
                        <div className={estilos.tooltipPersonalizado}>
                          <div className={estilos.tooltipTitulo}>{d.nombre}</div>
                          <div className={estilos.tooltipItem}>
                            <span className={estilos.tooltipMuestraTickets} />
                            <span className={estilos.tooltipNombre}>Demora media:</span>
                            <span className={estilos.tooltipValor}>{formatearNumero(d.horasPromedio, 1)} h</span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <ReferenceLine
                    x={resumen.promedioEjecucionHoras}
                    stroke={COLOR_BLANCO}
                    strokeOpacity={0.6}
                    strokeDasharray="4 4"
                    label={{
                      value: `Prom. ${formatearNumero(resumen.promedioEjecucionHoras, 1)} h`,
                      position: 'top',
                      dy: -4,
                      fill: '#d1e2e3',
                      fontSize: 11,
                      fontFamily: "'JetBrains Mono', monospace",
                    }}
                  />
                  <Bar
                    dataKey="horasPromedio"
                    name="Horas"
                    radius={[0, 4, 4, 0]}
                    barSize={18}
                    isAnimationActive={false}
                  >
                    {datosProcesados.especialidadesDemora.map((esp) => (
                      <Cell
                        key={esp.nombre}
                        fill={
                          resumen.promedioEjecucionHoras > 0 && esp.horasPromedio > resumen.promedioEjecucionHoras * 1.2
                            ? COLOR_ALERTA
                            : COLOR_PRIMARIO_BRILLANTE
                        }
                        fillOpacity={0.85}
                      />
                    ))}
                    <LabelList
                      dataKey="horasPromedio"
                      position="right"
                      formatter={(v) => `${formatearNumero(Number(v), 1)} h`}
                      fill={COLOR_BLANCO}
                      fontSize={11}
                      fontFamily="'JetBrains Mono', monospace"
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* GRÁFICO 4: Equipos con mayor cantidad de fallas (HU 3) */}
        <section className={`${estilos.tarjetaGrafico} ${estilos.colSpan5}`}>
          <div className={estilos.graficoCabecera}>
            <div className={estilos.graficoTituloArea}>
              <div className={estilos.graficoIconoWrapper}>
                <Monitor size={16} />
              </div>
              <div className={estilos.graficoTitulosTexto}>
                <h3 className={estilos.graficoTitulo}>Equipos con más fallas</h3>
                <span className={estilos.graficoSubtitulo}>Activos críticos del período</span>
              </div>
            </div>
          </div>

          <div className={estilos.graficoContenidoGrande}>
            {datosProcesados.equiposCriticos.length === 0 ? (
              <div className={estilos.estadoVacioGrafico}>
                <Inbox size={32} className={estilos.iconoVacioGrafico} />
                <span>Sin fallas registradas en equipos durante este período.</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <BarChart
                  data={datosProcesados.equiposCriticos}
                  layout="vertical"
                  margin={{ top: 4, right: 38, left: 0, bottom: 0 }}
                >
                  <XAxis
                    type="number"
                    hide
                    domain={[
                      0,
                      (dataMax: number) =>
                        Number.isFinite(dataMax) && dataMax > 0 ? Math.ceil(dataMax * 1.15) : 5,
                    ]}
                  />
                  <YAxis
                    type="category"
                    dataKey="nombre"
                    width={180}
                    axisLine={false}
                    tickLine={false}
                    tick={(props) => (
                      <EquipoTickEje
                        {...props}
                        listaEquipos={datosProcesados.equiposCriticos}
                        alSeleccionarEquipo={manejarIrADetalleEquipo}
                      />
                    )}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(60, 194, 194, 0.08)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const d = payload[0]?.payload as { nombre: string; tipoEquipo: string; cantidadFallas: number };
                      return (
                        <div className={estilos.tooltipPersonalizado}>
                          <div className={estilos.tooltipTitulo}>{d.nombre}</div>
                          <div className={estilos.tooltipItem}>
                            <span className={estilos.tooltipMuestraTickets} />
                            <span className={estilos.tooltipNombre}>Fallas reportadas:</span>
                            <span className={estilos.tooltipValor}>{d.cantidadFallas}</span>
                          </div>
                          <div className={estilos.tooltipSubtitulo}>
                            Tipo: {d.tipoEquipo} · Click para ver detalle
                          </div>
                        </div>
                      );
                    }}
                  />
                  <Bar
                    dataKey="cantidadFallas"
                    name="Fallas"
                    radius={[0, 4, 4, 0]}
                    barSize={16}
                    isAnimationActive={false}
                    onClick={(_data, index) => {
                      const item = datosProcesados.equiposCriticos[index];
                      if (item?.equipoId) {
                        manejarIrADetalleEquipo(item.equipoId);
                      }
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    {datosProcesados.equiposCriticos.map((e, index) => (
                      <Cell
                        key={e.nombre}
                        fill={index < 2 ? COLOR_ALERTA : COLOR_PRIMARIO_BRILLANTE}
                        fillOpacity={index < 2 ? 0.95 : 0.75}
                      />
                    ))}
                    <LabelList
                      dataKey="cantidadFallas"
                      position="right"
                      fill={COLOR_BLANCO}
                      fontSize={11.5}
                      fontFamily="'JetBrains Mono', monospace"
                    />
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* GRÁFICO 5: Pareto de Fallas más frecuentes (HU 4) */}
        <section className={`${estilos.tarjetaGrafico} ${estilos.colSpan7}`}>
          <div className={estilos.graficoCabecera}>
            <div className={estilos.graficoTituloArea}>
              <div className={estilos.graficoIconoWrapper}>
                <AlertTriangle size={16} />
              </div>
              <div className={estilos.graficoTitulosTexto}>
                <h3 className={estilos.graficoTitulo}>Fallas más frecuentes</h3>
                <span className={estilos.graficoSubtitulo}>
                  Identificación de las fallas críticas que concentran el 80% de las incidencias
                </span>
              </div>
            </div>
          </div>

          <div className={estilos.graficoContenidoGrande}>
            {datosProcesados.fallasPareto.length === 0 ? (
              <div className={estilos.estadoVacioGrafico}>
                <Inbox size={32} className={estilos.iconoVacioGrafico} />
                <span>Sin fallas catalogadas durante este período.</span>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart data={datosProcesados.fallasPareto} margin={{ top: 10, right: 6, left: -16, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gVital" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLOR_PRIMARIO_BRILLANTE} stopOpacity={0.95} />
                      <stop offset="100%" stopColor="#2d7a7b" stopOpacity={0.6} />
                    </linearGradient>
                    <linearGradient id="gTrivial" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={COLOR_PRIMARIO_BRILLANTE} stopOpacity={0.45} />
                      <stop offset="100%" stopColor={COLOR_LINEA} stopOpacity={0.5} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke={COLOR_LINEA} strokeDasharray="3 3" vertical={false} opacity={0.6} />
                  <XAxis
                    dataKey="nombreCorto"
                    interval={0}
                    angle={-22}
                    textAnchor="end"
                    height={54}
                    tick={{ ...axisTick, fontSize: 10 }}
                    axisLine={{ stroke: COLOR_LINEA }}
                    tickLine={false}
                  />
                  <YAxis yAxisId="l" tick={axisTick} axisLine={false} tickLine={false} allowDecimals={false} />
                  <YAxis yAxisId="r" orientation="right" domain={[0, 100]} tick={axisTick} axisLine={false} tickLine={false} unit="%" />
                  <Tooltip
                    cursor={{ fill: 'rgba(60, 194, 194, 0.08)' }}
                    content={({ active, payload }) => {
                      if (!active || !payload || !payload.length) return null;
                      const f = payload[0]?.payload as { nombre: string; casos: number; porcentajeAcumulado: number };
                      return (
                        <div className={estilos.tooltipPersonalizado}>
                          <div className={estilos.tooltipTitulo}>{f.nombre}</div>
                          <div className={estilos.tooltipItem}>
                            <span className={estilos.tooltipMuestraTickets} />
                            <span className={estilos.tooltipNombre}>Casos reportados:</span>
                            <span className={estilos.tooltipValor}>{f.casos}</span>
                          </div>
                          <div className={estilos.tooltipItem}>
                            <span className={estilos.tooltipMuestraOR} />
                            <span className={estilos.tooltipNombre}>% Acumulado:</span>
                            <span className={estilos.tooltipValor}>{formatearNumero(f.porcentajeAcumulado, 1)}%</span>
                          </div>
                        </div>
                      );
                    }}
                  />
                  <ReferenceLine yAxisId="r" y={80} stroke={COLOR_ALERTA} strokeDasharray="5 4" strokeOpacity={0.8} />
                  <Bar
                    yAxisId="l"
                    dataKey="casos"
                    name="Casos"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={32}
                    isAnimationActive={!reducirAnimaciones}
                  >
                    {datosProcesados.fallasPareto.map((f) => (
                      <Cell key={f.nombre} fill={f.esVital ? 'url(#gVital)' : 'url(#gTrivial)'} />
                    ))}
                  </Bar>
                  <Line
                    yAxisId="r"
                    type="monotone"
                    dataKey="porcentajeAcumulado"
                    name="Acumulado"
                    stroke={COLOR_BLANCO}
                    strokeWidth={2}
                    dot={{ r: 3, fill: '#070e10', stroke: COLOR_BLANCO, strokeWidth: 2 }}
                    isAnimationActive={!reducirAnimaciones}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </section>

        {/* GRÁFICO 6: Técnicos vs. Empresas Externas (HU 7) */}
        <section className={`${estilos.tarjetaGrafico} ${estilos.colSpan6}`}>
          <div className={estilos.graficoCabecera}>
            <div className={estilos.graficoTituloArea}>
              <div className={estilos.graficoIconoWrapper}>
                <Wrench size={16} />
              </div>
              <div className={estilos.graficoTitulosTexto}>
                <h3 className={estilos.graficoTitulo}>Técnicos internos vs. empresas externas</h3>
                <span className={estilos.graficoSubtitulo}>
                  Distribución de tareas activas según ejecutor asignado
                </span>
              </div>
            </div>
          </div>

          <div className={estilos.contenedorDonutFila}>
            <div className={estilos.areaGraficoDonut}>
              <ResponsiveContainer width={190} height={190}>
                <PieChart>
                  <Pie
                    data={[
                      { name: 'Técnicos internos', value: resumen.totalTareasTecnicos },
                      { name: 'Empresas externas', value: resumen.totalTareasExternas },
                    ]}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={58}
                    outerRadius={82}
                    paddingAngle={3}
                    stroke="none"
                    startAngle={90}
                    endAngle={-270}
                    onMouseEnter={(_, idx) => setHoverEjecutorIndex(idx)}
                    onMouseLeave={() => setHoverEjecutorIndex(null)}
                    isAnimationActive={!reducirAnimaciones}
                  >
                    <Cell
                      fill={COLOR_PRIMARIO_BRILLANTE}
                      fillOpacity={hoverEjecutorIndex === null || hoverEjecutorIndex === 0 ? 1 : 0.35}
                    />
                    <Cell
                      fill="#e9f3f2"
                      fillOpacity={hoverEjecutorIndex === null || hoverEjecutorIndex === 1 ? 1 : 0.35}
                    />
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className={estilos.centroDonut}>
                <span className={estilos.centroCifra}>{formatearNumero(resumen.porcentajeTecnicos, 0)}%</span>
                <span className={estilos.centroEtiqueta}>técnicos</span>
              </div>
            </div>

            <div className={estilos.desgloseDonut}>
              <div
                className={`${estilos.itemDesgloseInteractivo} ${
                  hoverEjecutorIndex !== null && hoverEjecutorIndex !== 0 ? estilos.itemDesgloseAtenuado : ''
                } ${hoverEjecutorIndex === 0 ? estilos.itemDesgloseDestacado : ''}`}
                onMouseEnter={() => setHoverEjecutorIndex(0)}
                onMouseLeave={() => setHoverEjecutorIndex(null)}
              >
                <div className={estilos.filaDesgloseSuperior}>
                  <span className={estilos.indicadorTecnicos} />
                  <span
                    className={`${estilos.nombreDesglose} ${
                      hoverEjecutorIndex === 0 ? estilos.nombreDesgloseDestacado : ''
                    }`}
                  >
                    Técnicos internos
                  </span>
                  <span className={estilos.pctDesglose}>{formatearNumero(resumen.porcentajeTecnicos, 1)}%</span>
                </div>
                <span className={estilos.subtextoDesglose}>
                  {formatearNumero(resumen.totalTareasTecnicos)} {resumen.totalTareasTecnicos === 1 ? 'tarea activa' : 'tareas activas'}
                </span>
              </div>

              <div
                className={`${estilos.itemDesgloseInteractivo} ${
                  hoverEjecutorIndex !== null && hoverEjecutorIndex !== 1 ? estilos.itemDesgloseAtenuado : ''
                } ${hoverEjecutorIndex === 1 ? estilos.itemDesgloseDestacado : ''}`}
                onMouseEnter={() => setHoverEjecutorIndex(1)}
                onMouseLeave={() => setHoverEjecutorIndex(null)}
              >
                <div className={estilos.filaDesgloseSuperior}>
                  <span className={estilos.indicadorExternas} />
                  <span
                    className={`${estilos.nombreDesglose} ${
                      hoverEjecutorIndex === 1 ? estilos.nombreDesgloseDestacado : ''
                    }`}
                  >
                    Empresas externas
                  </span>
                  <span className={estilos.pctDesglose}>{formatearNumero(resumen.porcentajeExternas, 1)}%</span>
                </div>
                <span className={estilos.subtextoDesglose}>
                  {formatearNumero(resumen.totalTareasExternas)} {resumen.totalTareasExternas === 1 ? 'tarea activa' : 'tareas activas'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* GRÁFICO 7: Distribución de tareas por especialidad (HU 8) */}
        <section className={`${estilos.tarjetaGrafico} ${estilos.colSpan6}`}>
          <div className={estilos.graficoCabecera}>
            <div className={estilos.graficoTituloArea}>
              <div className={estilos.graficoIconoWrapper}>
                <Briefcase size={16} />
              </div>
              <div className={estilos.graficoTitulosTexto}>
                <h3 className={estilos.graficoTitulo}>Distribución por especialidad</h3>
                <span className={estilos.graficoSubtitulo}>Tareas activas de técnicos propios</span>
              </div>
            </div>
          </div>

          <div className={estilos.contenedorDonutFila}>
            <div className={estilos.areaGraficoDonut}>
              <ResponsiveContainer width={190} height={190}>
                <PieChart>
                  <Pie
                    data={especialidadesAgrupadas}
                    dataKey="cantidadTareas"
                    nameKey="nombre"
                    innerRadius={58}
                    outerRadius={82}
                    paddingAngle={3}
                    stroke="none"
                    onMouseEnter={(_, idx) => setHoverEspecialidadIndex(idx)}
                    onMouseLeave={() => setHoverEspecialidadIndex(null)}
                    isAnimationActive={!reducirAnimaciones}
                  >
                    {especialidadesAgrupadas.map((esp, i) => {
                      const color = esp.nombre === 'Otros' || esp.id === 'otros'
                        ? '#8ba3a6'
                        : PALETA_ESPECIALIDADES[i % PALETA_ESPECIALIDADES.length];
                      return (
                        <Cell
                          key={esp.nombre}
                          fill={color}
                          fillOpacity={hoverEspecialidadIndex === null || hoverEspecialidadIndex === i ? 1 : 0.35}
                        />
                      );
                    })}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>
              <div className={estilos.centroDonut}>
                <span className={estilos.centroCifra}>
                  {formatearNumero(
                    especialidadesAgrupadas.reduce((acc, esp) => acc + esp.cantidadTareas, 0)
                  )}
                </span>
                <span className={estilos.centroEtiqueta}>activas</span>
              </div>
            </div>

            <div className={estilos.desgloseDonut}>
              {especialidadesAgrupadas.map((esp, i) => {
                const esOtros = esp.nombre === 'Otros' || esp.id === 'otros';
                const claseColor = esOtros
                  ? estilos.indicadorEspecialidadOtros
                  : (estilos[`indicadorEspecialidad${i % PALETA_ESPECIALIDADES.length}` as keyof typeof estilos] || '');
                const estaAtenuado = hoverEspecialidadIndex !== null && hoverEspecialidadIndex !== i;
                const estaDestacado = hoverEspecialidadIndex === i;

                return (
                  <div
                    key={esp.nombre}
                    className={`${estilos.itemDesgloseInteractivo} ${
                      estaAtenuado ? estilos.itemDesgloseAtenuado : ''
                    } ${estaDestacado ? estilos.itemDesgloseDestacado : ''}`}
                    onMouseEnter={() => setHoverEspecialidadIndex(i)}
                    onMouseLeave={() => setHoverEspecialidadIndex(null)}
                  >
                    <div className={estilos.filaDesgloseSuperior}>
                      <span className={`${estilos.indicadorEspecialidad} ${claseColor}`} />
                      <span
                        className={`${estilos.nombreDesglose} ${
                          estaDestacado ? estilos.nombreDesgloseDestacado : ''
                        }`}
                        title={esp.nombre}
                      >
                        {esp.nombre}
                      </span>
                      <span className={estilos.pctDesglose}>{formatearNumero(esp.porcentaje, 1)}%</span>
                    </div>
                    <span className={estilos.subtextoDesglose}>
                      {formatearNumero(esp.cantidadTareas)} {esp.cantidadTareas === 1 ? 'tarea activa' : 'tareas activas'}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </div>
      </div>
    </main>
  );
};

export default VistaAnalitica;
