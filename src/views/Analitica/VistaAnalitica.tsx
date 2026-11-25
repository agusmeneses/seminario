import React, {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import {
  ResponsiveContainer,
  BarChart,
  PieChart,
  Bar,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  LabelList,
} from "recharts";
import {
  Activity,
  Timer,
  Info,
  Hourglass,
  CheckCircle2,
  Gauge,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  ShieldAlert,
  Repeat,
  ChevronRight,
  Monitor,
  Wrench,
  Briefcase,
  Inbox,
  ChevronDown,
  Award,
  RotateCcw,
  Ticket as TicketIcon,
  PauseCircle,
  Check,
  X,
  ArrowUp,
  ArrowDown,
  ChevronsUpDown,
  CalendarClock,
  FileCheck,
  Flame,
  SlidersHorizontal,
  Download,
} from "lucide-react";
import { useAutenticacion } from "../../context/ContextoAutenticacion";
import { useNotificacion } from "../../context/ContextoNotificacion";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { obtenerFechaLocalISO } from "../../lib/utilsFechas";
import { CuboAnimado } from "../../components/CuboAnimado";
import { Modal } from "../../components/Modal";
import { ModalFiltros } from "../../components/ModalFiltros";
import { GrupoFiltro, ValoresFiltro } from "../../lib/utilsFiltros";
import { SelectorPeriodoAnalitica } from "../../components/SelectorPeriodoAnalitica";
import { SeccionCabecera } from "../../components/SeccionCabecera";
import { Tabs, TabConfig } from "../../components/Tabs";
import { useEsMovil } from "../../hooks/useEsMovil";
import { Avatar, obtenerIniciales } from "../../components/Avatar";
import { ModalFichaLaboral } from "../../components/ModalFichaLaboral";
import { TipoSeccionBarraLateral } from "../../components/BarraLateral";
import { Usuario } from "../../types/usuario";
import {
  VistaActivaAnalitica,
  PeriodoMeses,
  RangoFechaPersonalizado,
  FiltroTipoMantenimiento,
  OpcionFiltroSimple,
  DesempenoTecnicoItem,
  AlertasAtencion,
} from "./tiposAnalitica";
import {
  calcularProximoEquipoPlan,
  EquipoParaPlan,
  HistorialPreventivoParaPlan,
  ORParaPlan,
} from "../Mantenimientos/Planes/utilsPlanes";
import { guardarFiltroSesion } from "../../lib/cacheFiltrosSesion";
import { filtrosIniciales } from "../../lib/utilsFiltros";
import {
  normalizarRelacionUnica,
  procesarDatosAnalitica,
  RegistroORCrudo,
  RegistroTicketCrudo,
  RegistroLineaTareaCrudo,
  RegistroFallaORCrudo,
  RegistroTecnicoCrudo,
  RegistroEspecialidadTecnicoCrudo,
} from "./calculosAnalitica";
import { exportarInformeAnaliticaPDF } from "./generadorInformePDF";
import estilos from "./VistaAnalitica.module.css";

interface VistaAnaliticaProps {
  seccionActiva?: TipoSeccionBarraLateral;
  alCambiarSeccion?: (seccion: TipoSeccionBarraLateral) => void;
  alNavegarAOR?: (orId: string) => void;
}

const PALETA_ESPECIALIDADES = [
  "#3cc2c2",
  "#c9754f",
  "#2563eb",
  "#fbbf24",
  "#a78bfa",
  "#8ba3a6",
];

const COLOR_PRIMARIO_BRILLANTE = "#3cc2c2";
const COLOR_BARRA_SECUNDARIA = "#e6efef";
const COLOR_ALERTA = "#c9754f";
const COLOR_LINEA = "#1b383c";
const COLOR_BLANCO = "#ffffff";
const LIMITE_RANKING_VISIBLE = 5;

type ColumnaOrdenRanking =
  | "tecnico"
  | "tiempo"
  | "cumplimiento"
  | "completadas"
  | "demoraInicio";

const axisTick = {
  fill: "#8ba3a6",
  fontSize: 11,
  fontFamily: "'JetBrains Mono', monospace",
};

const CONFIG_TABS_ANALITICA: TabConfig<VistaActivaAnalitica>[] = [
  {
    id: "mantenimientos",
    etiqueta: "Mantenimientos y Equipos",
    Icono: Activity,
  },
  { id: "tecnicos", etiqueta: "Desempeño de Técnicos", Icono: Wrench },
];

function formatearNumero(valor: number, decimales = 0): string {
  return Number(valor || 0).toLocaleString("es-AR", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

function esPicoAlto(valor: number, valores: number[]): boolean {
  if (valor <= 0) return false;
  const positivos = valores.filter((v) => v > 0);
  if (positivos.length < 2) return false;
  const maxVal = Math.max(...positivos);
  const minVal = Math.min(...positivos);
  if (maxVal === minVal) return false;
  const promedio = positivos.reduce((acc, v) => acc + v, 0) / positivos.length;
  return valor >= promedio * 1.2 || valor === maxVal;
}

function useMovimientoReducido(): boolean {
  const [reducir, setReducir] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducir(mediaQuery.matches);

    const listener = (evento: MediaQueryListEvent) =>
      setReducir(evento.matches);
    mediaQuery.addEventListener("change", listener);
    return () => mediaQuery.removeEventListener("change", listener);
  }, []);

  return reducir;
}

function useContadorAnimado(
  objetivo: number,
  reducir: boolean,
  duracionMs = 650,
): number {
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

interface SelectorDesplegableAnaliticaProps {
  prefijo: string;
  etiquetaCategoria: string;
  valor: string;
  valorPorDefecto: string;
  opciones: { valor: string; texto: string }[];
  alCambiar: (nuevoValor: string) => void;
}

const SelectorDesplegableAnalitica: React.FC<
  SelectorDesplegableAnaliticaProps
> = ({
  prefijo,
  etiquetaCategoria,
  valor,
  valorPorDefecto,
  opciones,
  alCambiar,
}) => {
  const [abierto, setAbierto] = useState<boolean>(false);
  const contenedorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    const manejarClickFuera = (evento: MouseEvent) => {
      if (
        contenedorRef.current &&
        !contenedorRef.current.contains(evento.target as Node)
      ) {
        setAbierto(false);
      }
    };
    document.addEventListener("mousedown", manejarClickFuera);
    return () => document.removeEventListener("mousedown", manejarClickFuera);
  }, [abierto]);

  const opcionSeleccionada =
    opciones.find((op) => op.valor === valor) || opciones[0];
  const estaActivo = valor !== valorPorDefecto;

  return (
    <div className={estilos.contenedorDropdownFiltro} ref={contenedorRef}>
      <button
        type="button"
        className={`${estilos.botonDropdownFiltro} ${
          estaActivo || abierto ? estilos.botonDropdownFiltroActivo : ""
        }`}
        onClick={() => setAbierto((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        title={`${etiquetaCategoria}: ${opcionSeleccionada?.texto || ""}`}
      >
        <span className={estilos.contenidoBotonDropdown}>
          <span className={estilos.prefijoDropdown}>{prefijo}:</span>
          <span className={estilos.textoBotonDropdown}>
            {opcionSeleccionada?.texto || etiquetaCategoria}
          </span>
        </span>
        <ChevronDown
          size={13}
          className={`${estilos.flechaDropdown} ${abierto ? estilos.flechaDropdownAbierta : ""}`}
        />
      </button>

      {abierto && (
        <div className={estilos.menuDropdownFiltro} role="listbox">
          <div className={estilos.encabezadoMenuDropdown}>
            {etiquetaCategoria}
          </div>
          {opciones.map((op) => {
            const seleccionada = op.valor === valor;
            return (
              <button
                key={op.valor}
                type="button"
                role="option"
                aria-selected={seleccionada}
                className={`${estilos.opcionDropdownFiltro} ${
                  seleccionada ? estilos.opcionDropdownActiva : ""
                }`}
                onClick={() => {
                  alCambiar(op.valor);
                  setAbierto(false);
                }}
              >
                <span className={estilos.textoOpcionDropdown}>{op.texto}</span>
                {seleccionada && (
                  <Check size={13} className={estilos.iconoCheckDropdown} />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface EquipoTickProps {
  x?: string | number;
  y?: string | number;
  payload?: { value?: string | number };
  listaEquipos: { equipoId: number; nombre: string; tipoEquipo: string }[];
  alSeleccionarEquipo?: (equipoId: number) => void;
}

const EquipoTickEje: React.FC<EquipoTickProps> = ({
  x = 0,
  y = 0,
  payload,
  listaEquipos,
  alSeleccionarEquipo,
}) => {
  if (!payload || payload.value === undefined) return null;
  const nombreEquipo = String(payload.value);
  const item = listaEquipos.find((i) => i.nombre === nombreEquipo);
  const nombreAcortado =
    nombreEquipo.length > 22 ? `${nombreEquipo.slice(0, 20)}…` : nombreEquipo;

  return (
    <g
      transform={`translate(${x},${y})`}
      className={
        item?.equipoId ? estilos.tickInteractivo : estilos.tickEstandar
      }
      onClick={() => item?.equipoId && alSeleccionarEquipo?.(item.equipoId)}
    >
      <text
        x={-10}
        y={-2}
        textAnchor="end"
        fill="#ffffff"
        fontSize={12}
        fontFamily="inherit"
      >
        {nombreAcortado}
      </text>
      <text
        x={-10}
        y={12}
        textAnchor="end"
        fill="#5a7376"
        fontSize={9.5}
        fontFamily="'JetBrains Mono', monospace"
      >
        {item?.tipoEquipo || ""}
      </text>
    </g>
  );
};

interface BadgeDeltaProps {
  delta: number | null | undefined;
  mejorSiBaja?: boolean | null;
}

const BadgeVariacionDelta: React.FC<BadgeDeltaProps> = ({
  delta,
  mejorSiBaja = false,
}) => {
  if (delta === null || delta === undefined || !Number.isFinite(delta)) {
    return <span className={estilos.badgeDeltaNeutro}>Sin datos previos</span>;
  }

  if (Math.abs(delta) < 0.1) {
    return (
      <span className={estilos.badgeDeltaNeutro}>
        0% <span className={estilos.deltaSufijo}>vs. prev.</span>
      </span>
    );
  }

  const sube = delta > 0;
  let clase = estilos.badgeDeltaNeutro;
  if (mejorSiBaja === true) {
    clase = sube ? estilos.badgeDeltaNegativo : estilos.badgeDeltaPositivo;
  } else if (mejorSiBaja === false) {
    clase = sube ? estilos.badgeDeltaPositivo : estilos.badgeDeltaNegativo;
  }

  return (
    <span className={clase}>
      {sube ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
      {sube ? "+" : ""}
      {formatearNumero(delta, 1)}%
      <span className={estilos.deltaSufijo}>vs. prev.</span>
    </span>
  );
};

export const VistaAnalitica: React.FC<VistaAnaliticaProps> = ({
  seccionActiva,
  alCambiarSeccion,
  alNavegarAOR,
}) => {
  const { usuario } = useAutenticacion();
  const esMovil = useEsMovil();
  const { mostrarNotificacion } = useNotificacion();
  const reducirAnimaciones = useMovimientoReducido();

  // Pestaña activa: Mantenimientos o Técnicos
  const [vistaActiva, setVistaActiva] = useState<VistaActivaAnalitica>(() =>
    seccionActiva === "analitica_tecnicos" ? "tecnicos" : "mantenimientos",
  );

  useEffect(() => {
    if (seccionActiva === "analitica_tecnicos") {
      setVistaActiva("tecnicos");
    } else if (
      seccionActiva === "analitica_mantenimientos" ||
      seccionActiva === "analitica"
    ) {
      setVistaActiva("mantenimientos");
    }
  }, [seccionActiva]);

  // Filtro global de Período (1, 3, 6, 12 meses o rango personalizado)
  const [periodo, setPeriodo] = useState<PeriodoMeses>(6);
  const [rangoPersonalizado, setRangoPersonalizado] =
    useState<RangoFechaPersonalizado | null>(null);

  // Filtros contextuales de Vista 1 (Mantenimientos y Equipos: Mantenimiento + Tipo de equipo)
  const [filtroTipoMantenimiento, setFiltroTipoMantenimiento] =
    useState<FiltroTipoMantenimiento>("todos");
  const [filtroTipoEquipoId, setFiltroTipoEquipoId] = useState<string>("todos");

  // Filtros contextuales de Vista 2 (Desempeño de Técnicos: Especialidad + Tipo de tarea)
  const [filtroEspecialidadTecnicosId, setFiltroEspecialidadTecnicosId] =
    useState<string>("todas");
  const [filtroTareaTecnicosId, setFiltroTareaTecnicosId] =
    useState<string>("todas");

  // Criterio de ordenamiento para la tabla y modal de técnicos
  const [ordenRanking, setOrdenRanking] = useState<{
    columna: ColumnaOrdenRanking;
    direccion: "asc" | "desc";
  }>({
    columna: "tiempo",
    direccion: "asc",
  });

  // Ordenamiento para el gráfico visual de Carga por Técnico (ascendente / descendente)
  const [ordenCargaTecnicos, setOrdenCargaTecnicos] = useState<"desc" | "asc">(
    "desc",
  );

  // Ficha laboral de técnico desde el ranking
  const [modalRankingAbierto, setModalRankingAbierto] =
    useState<boolean>(false);
  const [busquedaRanking, setBusquedaRanking] = useState<string>("");
  const [datosEmpresa, setDatosEmpresa] = useState<{
    nombre: string;
    urlLogo: string | null;
  }>({
    nombre: "Empresa",
    urlLogo: null,
  });
  const [tecnicoFichaSeleccionado, setTecnicoFichaSeleccionado] =
    useState<Usuario | null>(null);

  const hoyISO = useMemo(() => obtenerFechaLocalISO(), []);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);

  // Navegación accionable hacia otros módulos
  const manejarIrADetalleEquipo = (equipoId: number) => {
    sessionStorage.setItem("prisma_equipo_abrir", String(equipoId));
    alCambiarSeccion?.("equipos_gestion");
  };

  const manejarNavegarATicketsPendientes = () => {
    guardarFiltroSesion("filtro_tickets_valores", {
      ...filtrosIniciales,
      estado: ["0"],
    });
    alCambiarSeccion?.("tickets");
  };

  const manejarNavegarAPreventivos = () => {
    const enSieteDias = obtenerFechaLocalISO(
      new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    );
    guardarFiltroSesion("filtro_planes_valores", {
      ...filtrosIniciales,
      periodo: [hoyISO, enSieteDias],
    });
    alCambiarSeccion?.("planes_preventivos");
  };

  const manejarNavegarAGarantiasVencidas = () => {
    guardarFiltroSesion("filtro_equipos_valores", {
      ...filtrosIniciales,
      garantia: ["vencida"],
    });
    alCambiarSeccion?.("equipos_gestion");
  };

  const manejarNavegarAORPreventivasPendientes = () => {
    guardarFiltroSesion("filtro_or_valores_v2", {
      ...filtrosIniciales,
      estado: ["4"],
    });
    guardarFiltroSesion("filtro_or_valores", {
      ...filtrosIniciales,
      estado: ["4"],
    });
    alCambiarSeccion?.("ordenes_reparacion");
  };

  const manejarNavegarAOREnRevision = () => {
    guardarFiltroSesion("filtro_or_valores_v2", {
      ...filtrosIniciales,
      estado: ["5"],
    });
    guardarFiltroSesion("filtro_or_valores", {
      ...filtrosIniciales,
      estado: ["5"],
    });
    alCambiarSeccion?.("ordenes_reparacion");
  };

  const manejarNavegarAORPrioridadAlta = () => {
    guardarFiltroSesion("filtro_or_valores_v2", {
      ...filtrosIniciales,
      estado: ["0"],
      prioridad: ["2"],
    });
    guardarFiltroSesion("filtro_or_valores", {
      ...filtrosIniciales,
      estado: ["0"],
      prioridad: ["2"],
    });
    alCambiarSeccion?.("ordenes_reparacion");
  };

  // Datos crudos traídos de Supabase
  const [listaOR, setListaOR] = useState<RegistroORCrudo[]>([]);
  const [listaTickets, setListaTickets] = useState<RegistroTicketCrudo[]>([]);
  const [listaLineasTarea, setListaLineasTarea] = useState<
    RegistroLineaTareaCrudo[]
  >([]);
  const [listaFallasOR, setListaFallasOR] = useState<RegistroFallaORCrudo[]>(
    [],
  );
  const [listaTecnicos, setListaTecnicos] = useState<RegistroTecnicoCrudo[]>(
    [],
  );
  const [listaEspecialidadesTecnicos, setListaEspecialidadesTecnicos] =
    useState<RegistroEspecialidadTecnicoCrudo[]>([]);
  const [alertasAtencion, setAlertasAtencion] = useState<AlertasAtencion>({
    ticketsSinOR: 0,
    orDemoradasMasDe7Dias: 0,
    preventivosProximos7Dias: 0,
    equiposGarantiaVencida: 0,
    orPreventivasPendientes: 0,
    orEnRevision: 0,
    orPrioridadAltaAbiertas: 0,
  });

  // Control de leyendas activas / ocultas en gráfico de flujo de órdenes
  const [ocultosFlujoOR, setOcultosFlujoOR] = useState<{
    orCreadas: boolean;
    orFin: boolean;
  }>({
    orCreadas: false,
    orFin: false,
  });

  // Hover interactivo para donuts
  const [hoverEspecialidadIndex, setHoverEspecialidadIndex] = useState<
    number | null
  >(null);
  const [hoverEjecutorIndex, setHoverEjecutorIndex] = useState<number | null>(
    null,
  );

  // Carga de datos concurrente desde Supabase
  const cargarDatos = useCallback(async () => {
    setEstaCargando(true);

    try {
      const hoy = new Date();
      const enSieteDias = obtenerFechaLocalISO(
        new Date(hoy.getTime() + 7 * 24 * 60 * 60 * 1000),
      );
      const hoyFechaSolo = obtenerFechaLocalISO(hoy);

      const [
        respOR,
        respTickets,
        respLineasTarea,
        respFallasOR,
        respTecnicos,
        respEspTecnicos,
        respTckSinOR,
        respORPreventivasPendientes,
        respOREnRevision,
        respORPrioridadAltaAbiertas,
        respGarantiasVencidas,
        respPlanesPrev,
        respEquiposPrev,
        respHMP,
      ] = await Promise.all([
        supabaseCliente
          .from("OR")
          .select(
            "OR_ID, PLMNTPR_ID, EQUIPO_ID, OR_descripcion, OR_estado, OR_prioridad, OR_fecha_alta, OR_fecha_programada, OR_fecha_fin, Equipo(EQP_ID, EQP_nombre, TEQ_ID, Tipo_Equipo(TEQ_ID, TEQ_nombre))",
          ),

        supabaseCliente
          .from("Ticket")
          .select(
            "TCK_ID, TCK_fecha_Hora_creado, TCK_estado, TCK_activo, OR_ID, EQP_ID",
          )
          .eq("TCK_activo", true),

        supabaseCliente
          .from("Linea_Tarea")
          .select(
            "OR_ID, LINTAR_NRO, TAR_ID, TEC_LEG, EMPEX_CUIT, LINTAR_fecha_hr_ini_real, LINTAR_fecha_hr_fin_real, LINTAR_estado, LINTAR_activo, LINTAR_motivo_suspension, Tarea_Generica(TAR_ID, TAR_nombre, ESP_ID, Especialidad(ESP_ID, ESP_nombre)), Tecnico(TEC_LEG, TEC_nya, TEC_correo, TEC_telefono, TEC_estaDisponible, TEC_activo, url_foto), Empresa_Externa(EMPEX_CUIT, EMPEX_nombre)",
          )
          .eq("LINTAR_activo", true),

        supabaseCliente
          .from("FallaOR")
          .select(
            "FA_ID, OR_ID, detalle_falla, FAOR_activo, Falla(FA_ID, FA_nombre)",
          )
          .eq("FAOR_activo", true),

        supabaseCliente
          .from("Tecnico")
          .select(
            "TEC_LEG, TEC_nya, TEC_correo, TEC_telefono, TEC_estaDisponible, TEC_activo, url_foto",
          )
          .eq("TEC_activo", true)
          .order("TEC_nya", { ascending: true }),

        supabaseCliente
          .from("Especialidades_Tecnicos")
          .select(
            "TEC_LEG, ESP_ID, ESPTEC_activo, Especialidad(ESP_ID, ESP_nombre)",
          )
          .eq("ESPTEC_activo", true),

        supabaseCliente
          .from("Ticket")
          .select("TCK_ID", { count: "exact", head: true })
          .eq("TCK_activo", true)
          .is("OR_ID", null)
          .eq("TCK_estado", 0),

        supabaseCliente
          .from("OR")
          .select("OR_ID", { count: "exact", head: true })
          .not("PLMNTPR_ID", "is", null)
          .eq("OR_estado", 4),

        supabaseCliente
          .from("OR")
          .select("OR_ID", { count: "exact", head: true })
          .eq("OR_estado", 5),

        supabaseCliente
          .from("OR")
          .select("OR_ID", { count: "exact", head: true })
          .eq("OR_estado", 0)
          .eq("OR_prioridad", 2),

        supabaseCliente
          .from("Equipo")
          .select("EQP_ID", { count: "exact", head: true })
          .eq("EQP_activo", true)
          .not("EQP_fecha_venc_garantia", "is", null)
          .lte("EQP_fecha_venc_garantia", hoyFechaSolo),

        supabaseCliente
          .from("PlanMantPrev")
          .select("PLMNTPR_ID, TEQ_ID, PLMNTPR_periodo_meses, PLMNTPR_activo")
          .eq("PLMNTPR_activo", true),

        supabaseCliente
          .from("Equipo")
          .select(
            "EQP_ID, TEQ_ID, EQP_nombre, EQP_fecha_compra, EQP_activo, EQP_estado",
          )
          .eq("EQP_activo", true),

        supabaseCliente
          .from("Historial_Mantenimiento_Preventivo")
          .select(
            "PLMNTPR_ID, EQP_ID, HMP_fecha_hora, HMP_proxima_fecha, HMP_activo",
          )
          .eq("HMP_activo", true),
      ]);

      if (respOR.error) throw new Error(`OR: ${respOR.error.message}`);
      if (respTickets.error)
        throw new Error(`Tickets: ${respTickets.error.message}`);
      if (respLineasTarea.error)
        throw new Error(`Tareas: ${respLineasTarea.error.message}`);
      if (respFallasOR.error)
        throw new Error(`Fallas: ${respFallasOR.error.message}`);

      setListaOR((respOR.data as unknown as RegistroORCrudo[]) || []);
      setListaTickets(
        (respTickets.data as unknown as RegistroTicketCrudo[]) || [],
      );
      setListaLineasTarea(
        (respLineasTarea.data as unknown as RegistroLineaTareaCrudo[]) || [],
      );
      setListaFallasOR(
        (respFallasOR.data as unknown as RegistroFallaORCrudo[]) || [],
      );
      setListaTecnicos(
        (respTecnicos.data as unknown as RegistroTecnicoCrudo[]) || [],
      );
      setListaEspecialidadesTecnicos(
        (respEspTecnicos.data as unknown as RegistroEspecialidadTecnicoCrudo[]) ||
          [],
      );

      if (usuario?.cuitEmpresa) {
        const { data: empresa } = await supabaseCliente
          .from("Empresa")
          .select("EMP_nombre, url_logo")
          .eq("EMP_CUIT", usuario.cuitEmpresa)
          .maybeSingle();
        if (empresa) {
          setDatosEmpresa({
            nombre: empresa.EMP_nombre,
            urlLogo: empresa.url_logo || null,
          });
        }
      }

      let conteoPreventivosProximos = 0;
      const planesPrevData = (respPlanesPrev.data || []) as {
        PLMNTPR_ID: number;
        TEQ_ID: number;
        PLMNTPR_periodo_meses: number;
        PLMNTPR_activo: boolean;
      }[];
      const equiposPrevData = (respEquiposPrev.data ||
        []) as unknown as EquipoParaPlan[];
      const hmpData = (respHMP.data ||
        []) as unknown as HistorialPreventivoParaPlan[];
      const orsPrevData = (respOR.data || []) as unknown as ORParaPlan[];

      if (planesPrevData.length > 0) {
        for (const plan of planesPrevData) {
          const proximo = calcularProximoEquipoPlan(
            plan.PLMNTPR_ID,
            plan.TEQ_ID,
            plan.PLMNTPR_periodo_meses,
            equiposPrevData,
            hmpData,
            orsPrevData,
          );
          if (
            proximo?.fecha &&
            proximo.fecha >= hoyFechaSolo &&
            proximo.fecha <= enSieteDias
          ) {
            conteoPreventivosProximos++;
          }
        }
      }

      setAlertasAtencion({
        ticketsSinOR: respTckSinOR.count || 0,
        orDemoradasMasDe7Dias: 0,
        preventivosProximos7Dias: conteoPreventivosProximos,
        equiposGarantiaVencida: respGarantiasVencidas.count || 0,
        orPreventivasPendientes: respORPreventivasPendientes.count || 0,
        orEnRevision: respOREnRevision.count || 0,
        orPrioridadAltaAbiertas: respORPrioridadAltaAbiertas.count || 0,
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Error al cargar los datos de analítica.";
      console.error("Error al cargar analítica:", msg);
      mostrarNotificacion(
        "No se pudieron sincronizar todos los datos de analítica.",
        "error",
      );
    } finally {
      setEstaCargando(false);
    }
  }, [mostrarNotificacion, usuario?.cuitEmpresa]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Catálogos dinámicos de opciones para los filtros contextuales
  const opcionesTipoEquipo = useMemo<OpcionFiltroSimple[]>(() => {
    const mapa = new Map<string, string>();
    listaOR.forEach((orden) => {
      const eq = normalizarRelacionUnica(orden.Equipo);
      const teq = eq ? normalizarRelacionUnica(eq.Tipo_Equipo) : null;
      if (teq?.TEQ_ID && teq?.TEQ_nombre) {
        mapa.set(String(teq.TEQ_ID), teq.TEQ_nombre);
      }
    });
    return Array.from(mapa.entries())
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [listaOR]);

  const opcionesEspecialidades = useMemo<OpcionFiltroSimple[]>(() => {
    const mapa = new Map<string, string>();
    listaEspecialidadesTecnicos.forEach((rel) => {
      const esp = normalizarRelacionUnica(rel.Especialidad);
      if (esp?.ESP_ID && esp?.ESP_nombre) {
        mapa.set(String(esp.ESP_ID), esp.ESP_nombre);
      }
    });
    listaLineasTarea.forEach((lt) => {
      const tar = normalizarRelacionUnica(lt.Tarea_Generica);
      const esp = tar ? normalizarRelacionUnica(tar.Especialidad) : null;
      if (esp?.ESP_ID && esp?.ESP_nombre) {
        mapa.set(String(esp.ESP_ID), esp.ESP_nombre);
      }
    });
    return Array.from(mapa.entries())
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [listaEspecialidadesTecnicos, listaLineasTarea]);

  const opcionesTareasParaVistaTecnicos = useMemo<OpcionFiltroSimple[]>(() => {
    const mapa = new Map<string, string>();
    listaLineasTarea.forEach((lt) => {
      const tar = normalizarRelacionUnica(lt.Tarea_Generica);
      if (tar?.TAR_ID && tar?.TAR_nombre) {
        const esp = normalizarRelacionUnica(tar.Especialidad);
        const espId = String(esp?.ESP_ID ?? tar.ESP_ID ?? "");
        if (
          filtroEspecialidadTecnicosId === "todas" ||
          espId === filtroEspecialidadTecnicosId
        ) {
          mapa.set(String(tar.TAR_ID), tar.TAR_nombre);
        }
      }
    });
    return Array.from(mapa.entries())
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [listaLineasTarea, filtroEspecialidadTecnicosId]);

  // Procesamiento reactivo en memoria (afectado por el período y los filtros de cada vista)
  const datosProcesados = useMemo(() => {
    return procesarDatosAnalitica({
      periodo,
      rangoPersonalizado:
        periodo === "personalizado" ? rangoPersonalizado : null,
      filtroTipoMantenimiento,
      filtroTipoEquipoId,
      filtroPrioridadOR: "todas",
      filtroEspecialidadTareasId: filtroEspecialidadTecnicosId,
      filtroTareaGenericaId: filtroTareaTecnicosId,
      filtroOrigenORTareas: "todos",
      filtroEspecialidadTecnicosId,
      filtroTecnicoLegajo: "todos",
      filtroTareaTecnicosId,
      listaOR,
      listaTickets,
      listaLineasTarea,
      listaFallasOR,
      listaTecnicos,
      listaEspecialidadesTecnicos,
      alertas: alertasAtencion,
    });
  }, [
    periodo,
    rangoPersonalizado,
    filtroTipoMantenimiento,
    filtroTipoEquipoId,
    filtroEspecialidadTecnicosId,
    filtroTareaTecnicosId,
    listaOR,
    listaTickets,
    listaLineasTarea,
    listaFallasOR,
    listaTecnicos,
    listaEspecialidadesTecnicos,
    alertasAtencion,
  ]);

  const { resumen, seriesMensuales, resumenTareas, resumenTecnicos } =
    datosProcesados;

  // Contadores animados para Vista 1 (Mantenimientos — 4 KPIs)
  const valAtencionTck = useContadorAnimado(
    resumen.promedioAtencionTicketHoras,
    reducirAnimaciones,
  );
  const valTiempoCierreOR = useContadorAnimado(
    resumen.promedioResolucionDias,
    reducirAnimaciones,
  );
  const valTasaCierreOR = useContadorAnimado(
    resumen.tasaCierreOR,
    reducirAnimaciones,
  );
  const valTasaTicketsAtendidos = useContadorAnimado(
    resumen.tasaTicketsAtendidos,
    reducirAnimaciones,
  );

  // Contadores animados para Vista 2 (Técnicos — 4 KPIs)
  const valHorasTecProm = useContadorAnimado(
    resumenTecnicos.promedioHorasTecnicos,
    reducirAnimaciones,
  );
  const valTareasSuspendidas = useContadorAnimado(
    resumenTecnicos.tareasSuspendidasTecnicosPeriodo,
    reducirAnimaciones,
  );
  const valTercerizacion = useContadorAnimado(
    resumenTecnicos.porcentajeExternasPeriodo,
    reducirAnimaciones,
  );
  const valCumplimientoTecnicos = useContadorAnimado(
    resumenTecnicos.tasaCumplimientoTecnicos,
    reducirAnimaciones,
  );

  // Especialidades agrupadas para el Donut de Vista de Técnicos
  const especialidadesAgrupadas = useMemo(() => {
    const lista = datosProcesados.especialidadesCarga;
    if (!lista || lista.length === 0) return [];
    if (lista.length <= 4) return lista;

    const principales = lista.slice(0, 3);
    const resto = lista.slice(3);
    const tareasOtros = resto.reduce((acc, esp) => acc + esp.cantidadTareas, 0);
    const completadasOtros = resto.reduce(
      (acc, esp) => acc + esp.tareasCompletadas,
      0,
    );
    const pendientesOtros = resto.reduce(
      (acc, esp) => acc + esp.tareasPendientes,
      0,
    );
    const pctOtros = Number(
      resto.reduce((acc, esp) => acc + esp.porcentaje, 0).toFixed(1),
    );

    return [
      ...principales,
      {
        id: "otros",
        nombre: "Otros",
        cantidadTareas: tareasOtros,
        tareasCompletadas: completadasOtros,
        tareasPendientes: pendientesOtros,
        porcentaje: pctOtros,
        horasPromedio: 0,
      },
    ];
  }, [datosProcesados.especialidadesCarga]);

  // Especialidad con mayor asignación en el período
  const topEspecialidadCarga = useMemo(() => {
    const lista = datosProcesados.especialidadesCarga;
    if (!lista || lista.length === 0 || lista[0].cantidadTareas === 0)
      return null;
    return lista[0];
  }, [datosProcesados.especialidadesCarga]);

  // Ranking de técnicos ordenado según la columna y dirección seleccionada
  const rankingTecnicosOrdenado = useMemo(() => {
    const copia = [...datosProcesados.rankingTecnicos];
    const { columna, direccion } = ordenRanking;
    const factor = direccion === "asc" ? 1 : -1;

    return copia.sort((a, b) => {
      const aSinAsignar = a.tareasAsignadasPeriodo === 0;
      const bSinAsignar = b.tareasAsignadasPeriodo === 0;

      // Los técnicos sin asignaciones en el período siempre se posicionan al final
      if (aSinAsignar !== bSinAsignar) {
        return aSinAsignar ? 1 : -1;
      }
      if (aSinAsignar && bSinAsignar) {
        return a.nombre.localeCompare(b.nombre);
      }

      switch (columna) {
        case "tecnico":
          return a.nombre.localeCompare(b.nombre) * factor;

        case "tiempo":
          if (a.horasPromedioTarea === 0 && b.horasPromedioTarea === 0) {
            return (
              (b.tareasCompletadasPeriodo - a.tareasCompletadasPeriodo) * factor
            );
          }
          if (a.horasPromedioTarea === 0) return 1;
          if (b.horasPromedioTarea === 0) return -1;
          return (a.horasPromedioTarea - b.horasPromedioTarea) * factor;

        case "cumplimiento":
          return (
            (a.tasaCumplimiento - b.tasaCumplimiento) * factor ||
            (a.tareasCompletadasPeriodo - b.tareasCompletadasPeriodo) * factor
          );

        case "completadas":
          return (
            (a.tareasCompletadasPeriodo - b.tareasCompletadasPeriodo) *
              factor ||
            (a.tareasAsignadasPeriodo - b.tareasAsignadasPeriodo) * factor
          );

        case "demoraInicio":
          if (
            a.conteoTareasConDemoraInicio === 0 &&
            b.conteoTareasConDemoraInicio === 0
          ) {
            return (
              (b.tareasCompletadasPeriodo - a.tareasCompletadasPeriodo) * factor
            );
          }
          if (a.conteoTareasConDemoraInicio === 0) return 1;
          if (b.conteoTareasConDemoraInicio === 0) return -1;
          return (
            (a.horasPromedioDemoraInicio - b.horasPromedioDemoraInicio) * factor
          );

        default:
          return (a.horasPromedioTarea - b.horasPromedioTarea) * factor;
      }
    });
  }, [datosProcesados.rankingTecnicos, ordenRanking]);

  // Datos para el ranking visual de Carga por Técnico (Top 5 según orden ascendente o descendente)
  const datosCargaPorTecnico = useMemo(() => {
    return [...datosProcesados.rankingTecnicos]
      .filter((t) => t.tareasAsignadasPeriodo > 0)
      .sort((a, b) => {
        if (ordenCargaTecnicos === "asc") {
          return (
            a.tareasAsignadasPeriodo - b.tareasAsignadasPeriodo ||
            a.tareasCompletadasPeriodo - b.tareasCompletadasPeriodo ||
            a.nombre.localeCompare(b.nombre)
          );
        }
        return (
          b.tareasAsignadasPeriodo - a.tareasAsignadasPeriodo ||
          b.tareasCompletadasPeriodo - a.tareasCompletadasPeriodo ||
          a.nombre.localeCompare(b.nombre)
        );
      })
      .slice(0, 5)
      .map((t) => ({
        legajo: t.legajo,
        nombre: t.nombre,
        completadas: t.tareasCompletadasPeriodo,
        pendientes: t.tareasEnCursoPeriodo,
        total: t.tareasAsignadasPeriodo,
      }));
  }, [datosProcesados.rankingTecnicos, ordenCargaTecnicos]);

  const topEquiposCriticos = useMemo(
    () => datosProcesados.equiposCriticos.slice(0, 6),
    [datosProcesados.equiposCriticos],
  );

  const mediaEquiposFallas = useMemo(() => {
    if (topEquiposCriticos.length === 0) return 0;
    const suma = topEquiposCriticos.reduce(
      (acc, e) => acc + e.cantidadFallas,
      0,
    );
    return Number((suma / topEquiposCriticos.length).toFixed(1));
  }, [topEquiposCriticos]);

  const topFallasFrecuentes = useMemo(
    () => datosProcesados.fallasPareto.slice(0, 8),
    [datosProcesados.fallasPareto],
  );

  const mediaFallasFrecuentes = useMemo(() => {
    if (topFallasFrecuentes.length === 0) return 0;
    const suma = topFallasFrecuentes.reduce((acc, f) => acc + f.casos, 0);
    return Number((suma / topFallasFrecuentes.length).toFixed(1));
  }, [topFallasFrecuentes]);

  const cantidadEnBloqueInvertible = useMemo(() => {
    if (ordenRanking.columna === "tiempo") {
      return rankingTecnicosOrdenado.filter(
        (t) => t.tareasAsignadasPeriodo > 0 && t.horasPromedioTarea > 0,
      ).length;
    }
    if (ordenRanking.columna === "demoraInicio") {
      return rankingTecnicosOrdenado.filter(
        (t) =>
          t.tareasAsignadasPeriodo > 0 && t.conteoTareasConDemoraInicio > 0,
      ).length;
    }
    return rankingTecnicosOrdenado.filter(
      (t) => t.tareasAsignadasPeriodo > 0,
    ).length;
  }, [rankingTecnicosOrdenado, ordenRanking.columna]);

  const direccionNaturalRanking: "asc" | "desc" =
    ordenRanking.columna === "cumplimiento" ||
    ordenRanking.columna === "completadas"
      ? "desc"
      : "asc";
  const esOrdenRankingInvertido =
    ordenRanking.direccion !== direccionNaturalRanking;

  const obtenerPosicionRanking = (tec: DesempenoTecnicoItem): number => {
    const indice = rankingTecnicosOrdenado.findIndex(
      (t) => t.legajo === tec.legajo,
    );
    if (indice === -1) return 0;
    if (esOrdenRankingInvertido && indice < cantidadEnBloqueInvertible) {
      return cantidadEnBloqueInvertible - indice;
    }
    return indice + 1;
  };

  // Estado de si existen filtros contextuales activos en la vista actual
  const hayFiltrosContextualesActivos = useMemo(() => {
    if (vistaActiva === "mantenimientos") {
      return (
        filtroTipoMantenimiento !== "todos" || filtroTipoEquipoId !== "todos"
      );
    }
    return (
      filtroEspecialidadTecnicosId !== "todas" ||
      filtroTareaTecnicosId !== "todas"
    );
  }, [
    vistaActiva,
    filtroTipoMantenimiento,
    filtroTipoEquipoId,
    filtroEspecialidadTecnicosId,
    filtroTareaTecnicosId,
  ]);

  const limpiarFiltrosVistaActual = () => {
    if (vistaActiva === "mantenimientos") {
      setFiltroTipoMantenimiento("todos");
      setFiltroTipoEquipoId("todos");
    } else {
      setFiltroEspecialidadTecnicosId("todas");
      setFiltroTareaTecnicosId("todas");
    }
  };

  const tecnicosModal = useMemo(() => {
    const termino = busquedaRanking.trim().toLowerCase();
    if (!termino) return rankingTecnicosOrdenado;
    return rankingTecnicosOrdenado.filter(
      (t) =>
        t.nombre.toLowerCase().includes(termino) ||
        String(t.legajo).includes(termino),
    );
  }, [rankingTecnicosOrdenado, busquedaRanking]);

  const textoFiltrosActivos = useMemo(() => {
    if (vistaActiva === "mantenimientos") {
      const mant =
        filtroTipoMantenimiento === "todos"
          ? "Todos"
          : filtroTipoMantenimiento === "correctivo"
            ? "Correctivo"
            : "Preventivo";
      const teq =
        opcionesTipoEquipo.find((o) => o.id === filtroTipoEquipoId)?.nombre ??
        "Todos";
      return "Mantenimiento: " + mant + " · Tipo de equipo: " + teq;
    }
    const esp =
      opcionesEspecialidades.find((o) => o.id === filtroEspecialidadTecnicosId)
        ?.nombre ?? "Todas";
    const tar =
      opcionesTareasParaVistaTecnicos.find(
        (o) => o.id === filtroTareaTecnicosId,
      )?.nombre ?? "Todos";
    return "Especialidad: " + esp + " · Tipo de tarea: " + tar;
  }, [
    vistaActiva,
    filtroTipoMantenimiento,
    filtroTipoEquipoId,
    filtroEspecialidadTecnicosId,
    filtroTareaTecnicosId,
    opcionesTipoEquipo,
    opcionesEspecialidades,
    opcionesTareasParaVistaTecnicos,
  ]);

  const abrirFichaTecnico = (tec: DesempenoTecnicoItem) => {
    setModalRankingAbierto(false);
    setTecnicoFichaSeleccionado({
      id: `tecnico-${tec.legajo}`,
      legajo: String(tec.legajo),
      nombre: tec.nombre,
      tipo: "Técnico",
      correo: tec.correo,
      telefono: tec.telefono,
      estaDisponible: tec.estaDisponible,
      activo: tec.activo,
      urlFoto: tec.urlFoto,
      especialidades: tec.especialidades,
      especialidadesIds: tec.especialidadesIds,
    });
  };

  const alternarOrdenRanking = (columna: ColumnaOrdenRanking) => {
    setOrdenRanking((prev) => {
      if (prev.columna === columna) {
        return {
          columna,
          direccion: prev.direccion === "asc" ? "desc" : "asc",
        };
      }
      const direccionInicial: "asc" | "desc" =
        columna === "cumplimiento" || columna === "completadas"
          ? "desc"
          : "asc";
      return { columna, direccion: direccionInicial };
    });
  };

  const renderCabeceraOrdenable = (
    columna: ColumnaOrdenRanking,
    texto: string,
    ocultarMovil = false,
  ) => {
    const activa = ordenRanking.columna === columna;
    const Icono = !activa
      ? ChevronsUpDown
      : ordenRanking.direccion === "asc"
        ? ArrowUp
        : ArrowDown;
    return (
      <th
        className={ocultarMovil ? estilos.ocultarMovil : undefined}
        aria-sort={
          activa
            ? ordenRanking.direccion === "asc"
              ? "ascending"
              : "descending"
            : "none"
        }
      >
        <button
          type="button"
          className={`${estilos.botonCabeceraOrden} ${activa ? estilos.botonCabeceraOrdenActivo : ""}`}
          onClick={() => alternarOrdenRanking(columna)}
        >
          <span>{texto}</span>
          <Icono size={12} />
        </button>
      </th>
    );
  };

  const renderTablaRanking = (lista: DesempenoTecnicoItem[]) => {
    const maxCompletadas = Math.max(
      ...rankingTecnicosOrdenado.map((t) => t.tareasCompletadasPeriodo),
      1,
    );

    return (
      <div className={estilos.envoltorioTablaAnalitica}>
        <table className={estilos.tablaAnalitica}>
          <thead>
            <tr>
              <th className={`${estilos.celdaCentro} ${estilos.ocultarMovil}`}>
                #
              </th>
              {renderCabeceraOrdenable("tecnico", "Técnico")}
              {renderCabeceraOrdenable("tiempo", "Tiempo por tarea", true)}
              {renderCabeceraOrdenable(
                "demoraInicio",
                "Demora en inicio",
                true,
              )}
              {renderCabeceraOrdenable("cumplimiento", "Cumplimiento")}
              {renderCabeceraOrdenable("completadas", "Completadas")}
            </tr>
          </thead>
          <tbody>
            {lista.map((tec) => {
              const posicion = obtenerPosicionRanking(tec);
              let claseBadgeCumplimiento = estilos.badgeCumplimientoBajo;
              if (tec.tasaCumplimiento >= 90) {
                claseBadgeCumplimiento = estilos.badgeCumplimientoOptimo;
              } else if (tec.tasaCumplimiento >= 80) {
                claseBadgeCumplimiento = estilos.badgeCumplimientoMedio;
              }

              return (
                <tr
                  key={tec.legajo}
                  className={estilos.filaInteractiva}
                  onClick={() => abrirFichaTecnico(tec)}
                  title="Haga clic para abrir la ficha laboral e historial del técnico"
                >
                  <td
                    className={`${estilos.celdaCentro} ${estilos.ocultarMovil}`}
                  >
                    <span className={estilos.badgePosicion}>{posicion}</span>
                  </td>
                  <td>
                    <div className={estilos.celdaTecnicoInfo}>
                      <span className={estilos.ocultarMovil}>
                        <Avatar
                          initials={obtenerIniciales(tec.nombre)}
                          urlImagen={tec.urlFoto}
                          size={32}
                          tipo="tecnico"
                          title={tec.nombre}
                        />
                      </span>
                      <div className={estilos.filaNombreLegajoInline}>
                        <span className={estilos.nombreTecnicoFila}>
                          {tec.nombre}
                        </span>
                        <span className={estilos.subtextoTecnicoFila}>
                          Legajo #{tec.legajo}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td
                    className={`${estilos.celdaValorTabla} ${estilos.ocultarMovil}`}
                  >
                    {tec.horasPromedioTarea > 0
                      ? `${formatearNumero(tec.horasPromedioTarea, 1)} h`
                      : "s/t"}
                  </td>
                  <td
                    className={`${estilos.celdaValorTabla} ${estilos.ocultarMovil}`}
                  >
                    {tec.conteoTareasConDemoraInicio > 0
                      ? `${formatearNumero(tec.horasPromedioDemoraInicio, 1)} h`
                      : "s/t"}
                  </td>
                  <td>
                    {tec.tareasAsignadasPeriodo > 0 ? (
                      <span className={claseBadgeCumplimiento}>
                        {tec.tasaCumplimiento}%
                      </span>
                    ) : (
                      <span className={estilos.subtextoTecnicoFila}>—</span>
                    )}
                  </td>
                  <td>
                    <div className={estilos.celdaCompletadasEnLinea}>
                      <progress
                        className={estilos.barraProgresoTabla}
                        value={tec.tareasCompletadasPeriodo}
                        max={maxCompletadas}
                      />
                      <span className={estilos.cifraCompletadasFraccion}>
                        {tec.tareasCompletadasPeriodo}/
                        {tec.tareasAsignadasPeriodo}
                      </span>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  const renderFilaTecnicoModal = (
    tec: DesempenoTecnicoItem,
    posicion: number,
    esTop3: boolean,
    esSinAsignacion: boolean,
  ) => {
    let clasePill = estilos.pillCumplimientoMock;
    if (tec.tasaCumplimiento >= 90) {
      clasePill = `${estilos.pillCumplimientoMock} ${estilos.pillCumplimientoOk}`;
    } else if (tec.tasaCumplimiento < 80) {
      clasePill = `${estilos.pillCumplimientoMock} ${estilos.pillCumplimientoWarn}`;
    }

    const maxCompletadas = Math.max(
      ...rankingTecnicosOrdenado.map((t) => t.tareasCompletadasPeriodo),
      1,
    );

    return (
      <tr
        key={tec.legajo}
        className={`${estilos.modalFilaInteractiva} ${esSinAsignacion ? estilos.filaTecnicoIdle : ""}`}
        onClick={() => abrirFichaTecnico(tec)}
        title="Haga clic para abrir la ficha laboral e historial del técnico"
      >
        <td className={estilos.celdaCentro}>
          <div
            className={`${estilos.badgePosicionMock} ${
              esTop3 && !esSinAsignacion ? estilos.badgePosicionMockTop : ""
            }`}
          >
            {posicion}
          </div>
        </td>
        <td>
          <div className={estilos.celdaQuienMock}>
            <Avatar
              initials={obtenerIniciales(tec.nombre)}
              urlImagen={tec.urlFoto}
              size={32}
              tipo="tecnico"
              title={tec.nombre}
            />
            <div className={estilos.textosQuienMock}>
              <span className={estilos.nombreQuienMock}>{tec.nombre}</span>
              <small className={estilos.legajoQuienMock}>
                Legajo #{tec.legajo}
              </small>
            </div>
          </div>
        </td>
        <td>
          {tec.horasPromedioTarea > 0 ? (
            <span className={estilos.celdaValorTabla}>
              {formatearNumero(tec.horasPromedioTarea, 1)} h
            </span>
          ) : (
            <span className={estilos.textoSinTiempos}>Sin tiempos</span>
          )}
        </td>
        <td>
          {tec.conteoTareasConDemoraInicio > 0 ? (
            <span className={estilos.celdaValorTabla}>
              {formatearNumero(tec.horasPromedioDemoraInicio, 1)} h
            </span>
          ) : (
            <span className={estilos.textoSinTiempos}>Sin registros</span>
          )}
        </td>
        <td>
          {tec.tareasAsignadasPeriodo > 0 ? (
            <span className={clasePill}>{tec.tasaCumplimiento}%</span>
          ) : (
            <span className={estilos.subtextoTecnicoFila}>—</span>
          )}
        </td>
        <td>
          {tec.tareasAsignadasPeriodo > 0 ? (
            <div className={estilos.contenedorBarraMock}>
              <progress
                className={estilos.barraProgresoMock}
                value={tec.tareasCompletadasPeriodo}
                max={maxCompletadas}
              />
              <span className={estilos.cifraCompletadasMock}>
                {tec.tareasCompletadasPeriodo}/{tec.tareasAsignadasPeriodo}
              </span>
            </div>
          ) : (
            <span className={estilos.subtextoTecnicoFila}>—</span>
          )}
        </td>
      </tr>
    );
  };

  const [modalFiltrosMovilAbierto, setModalFiltrosMovilAbierto] =
    useState<boolean>(false);

  const gruposFiltrosMovil = useMemo<GrupoFiltro[]>(() => {
    if (vistaActiva === "mantenimientos") {
      return [
        {
          id: "mantenimiento",
          etiqueta: "Tipo de mantenimiento",
          tipo: "chips",
          opciones: [
            { valor: "correctivo", etiqueta: "Correctivo" },
            { valor: "preventivo", etiqueta: "Preventivo" },
          ],
        },
        {
          id: "tipoEquipo",
          etiqueta: "Tipo de equipo",
          tipo: "select",
          opciones: opcionesTipoEquipo.map((teq) => ({
            valor: teq.id,
            etiqueta: teq.nombre,
          })),
        },
      ];
    }
    return [
      {
        id: "especialidad",
        etiqueta: "Especialidad técnica",
        tipo: "select",
        opciones: opcionesEspecialidades.map((esp) => ({
          valor: esp.id,
          etiqueta: esp.nombre,
        })),
      },
      {
        id: "tarea",
        etiqueta: "Tipo de tarea",
        tipo: "select",
        opciones: opcionesTareasParaVistaTecnicos.map((tar) => ({
          valor: tar.id,
          etiqueta: tar.nombre,
        })),
      },
    ];
  }, [
    vistaActiva,
    opcionesTipoEquipo,
    opcionesEspecialidades,
    opcionesTareasParaVistaTecnicos,
  ]);

  const valoresFiltrosMovil = useMemo<ValoresFiltro>((): ValoresFiltro => {
    if (vistaActiva === "mantenimientos") {
      return {
        mantenimiento:
          filtroTipoMantenimiento === "todos" ? [] : [filtroTipoMantenimiento],
        tipoEquipo: filtroTipoEquipoId === "todos" ? [] : [filtroTipoEquipoId],
      };
    }
    return {
      especialidad:
        filtroEspecialidadTecnicosId === "todas"
          ? []
          : [filtroEspecialidadTecnicosId],
      tarea: filtroTareaTecnicosId === "todas" ? [] : [filtroTareaTecnicosId],
    };
  }, [
    vistaActiva,
    filtroTipoMantenimiento,
    filtroTipoEquipoId,
    filtroEspecialidadTecnicosId,
    filtroTareaTecnicosId,
  ]);

  const cantidadFiltrosMovil = useMemo(() => {
    if (vistaActiva === "mantenimientos") {
      return (
        (filtroTipoMantenimiento !== "todos" ? 1 : 0) +
        (filtroTipoEquipoId !== "todos" ? 1 : 0)
      );
    }
    return (
      (filtroEspecialidadTecnicosId !== "todas" ? 1 : 0) +
      (filtroTareaTecnicosId !== "todas" ? 1 : 0)
    );
  }, [
    vistaActiva,
    filtroTipoMantenimiento,
    filtroTipoEquipoId,
    filtroEspecialidadTecnicosId,
    filtroTareaTecnicosId,
  ]);

  const manejarAplicarFiltrosMovil = (nuevos: ValoresFiltro) => {
    if (vistaActiva === "mantenimientos") {
      const mant = nuevos.mantenimiento || [];
      setFiltroTipoMantenimiento(
        mant.length === 1 ? (mant[0] as FiltroTipoMantenimiento) : "todos",
      );
      const teq = nuevos.tipoEquipo || [];
      setFiltroTipoEquipoId(teq.length > 0 ? teq[teq.length - 1] : "todos");
    } else {
      const esp = nuevos.especialidad || [];
      const nuevaEsp = esp.length > 0 ? esp[esp.length - 1] : "todas";
      if (nuevaEsp !== filtroEspecialidadTecnicosId) {
        setFiltroEspecialidadTecnicosId(nuevaEsp);
        setFiltroTareaTecnicosId("todas");
      } else {
        const tar = nuevos.tarea || [];
        setFiltroTareaTecnicosId(
          tar.length > 0 ? tar[tar.length - 1] : "todas",
        );
      }
    }
  };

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
        {/* 1. Cabecera unificada con la card de usuario oficial */}
        <SeccionCabecera titulo="Panel de Análisis" />

        {/* 2. Navegación por las 2 Vistas de Analítica (Mantenimientos y Técnicos) */}
        <div className={estilos.barraSuperiorVistas}>
          <div className={estilos.contenedorTabsWrapper}>
            <Tabs
              tabs={CONFIG_TABS_ANALITICA}
              tabActivo={vistaActiva}
              alCambiarTab={(nuevoTab) => {
                setVistaActiva(nuevoTab);
                alCambiarSeccion?.(
                  nuevoTab === "tecnicos"
                    ? "analitica_tecnicos"
                    : "analitica_mantenimientos",
                );
              }}
            />
          </div>
        </div>

        {/* 3. Barra de Filtros Unificada */}
        <section
          className={estilos.barraFiltrosContextuales}
          aria-label="Filtros del panel de análisis"
        >
          {esMovil ? (
            <div className={estilos.filaControlesMovil}>
              <SelectorPeriodoAnalitica
                periodo={periodo}
                rangoPersonalizado={rangoPersonalizado}
                alCambiarPeriodo={setPeriodo}
                alCambiarRango={setRangoPersonalizado}
              />

              <div className={estilos.accionesDerechaMovil}>
                <div className={estilos.contenedorFiltrarMovil}>
                  <button
                    type="button"
                    className={`${estilos.botonIconoMovil} ${
                      modalFiltrosMovilAbierto
                        ? estilos.botonIconoMovilActivo
                        : ""
                    }`}
                    onClick={() => setModalFiltrosMovilAbierto(true)}
                    aria-label="Filtrar analítica"
                    title="Filtrar"
                  >
                    <SlidersHorizontal size={16} strokeWidth={1.6} />
                  </button>
                  {cantidadFiltrosMovil > 0 && (
                    <span
                      className={estilos.indicadorFiltrosMovil}
                      aria-label={`${cantidadFiltrosMovil} filtros aplicados`}
                    >
                      {cantidadFiltrosMovil}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  className={estilos.botonExportarMovil}
                  onClick={() =>
                    exportarInformeAnaliticaPDF({
                      datos: {
                        ...datosProcesados,
                        rankingTecnicos: rankingTecnicosOrdenado,
                      },
                      vistaActiva,
                      periodo,
                      rangoPersonalizado:
                        periodo === "personalizado" ? rangoPersonalizado : null,
                      nombreUsuario: usuario?.nombre,
                      rolUsuario: usuario?.rol,
                      nombreEmpresa: datosEmpresa.nombre,
                      logoEmpresaUrl: datosEmpresa.urlLogo,
                      filtrosAplicadosTexto: textoFiltrosActivos,
                    })
                  }
                  aria-label="Exportar informe PDF"
                  title="Exportar informe PDF"
                >
                  <Download size={16} strokeWidth={1.8} />
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className={estilos.grupoFiltrosIzquierda}>
                {/* Selector de Período: 1 mes | 3 meses | 6 meses | 12 meses | Calendario personalizado */}
                <SelectorPeriodoAnalitica
                  periodo={periodo}
                  rangoPersonalizado={rangoPersonalizado}
                  alCambiarPeriodo={setPeriodo}
                  alCambiarRango={setRangoPersonalizado}
                />

                {vistaActiva === "mantenimientos" && (
                  <>
                    <div className={estilos.bloqueControl}>
                      <span className={estilos.etiquetaControl}>
                        Mantenimiento
                      </span>
                      <div className={estilos.segmentadoPeriodo}>
                        {(
                          [
                            { id: "todos", texto: "Todos" },
                            { id: "correctivo", texto: "Correctivo" },
                            { id: "preventivo", texto: "Preventivo" },
                          ] as { id: FiltroTipoMantenimiento; texto: string }[]
                        ).map((op) => (
                          <button
                            key={op.id}
                            type="button"
                            className={`${estilos.botonSegmentado} ${
                              filtroTipoMantenimiento === op.id
                                ? estilos.botonSegmentadoActivo
                                : ""
                            }`}
                            onClick={() => setFiltroTipoMantenimiento(op.id)}
                          >
                            {op.texto}
                          </button>
                        ))}
                      </div>
                    </div>

                    <SelectorDesplegableAnalitica
                      prefijo="Tipo de equipo"
                      etiquetaCategoria="Tipo de equipo"
                      valor={filtroTipoEquipoId}
                      valorPorDefecto="todos"
                      opciones={[
                        { valor: "todos", texto: "Todos" },
                        ...opcionesTipoEquipo.map((teq) => ({
                          valor: teq.id,
                          texto: teq.nombre,
                        })),
                      ]}
                      alCambiar={setFiltroTipoEquipoId}
                    />
                  </>
                )}

                {vistaActiva === "tecnicos" && (
                  <>
                    <SelectorDesplegableAnalitica
                      prefijo="Especialidad"
                      etiquetaCategoria="Especialidad técnica"
                      valor={filtroEspecialidadTecnicosId}
                      valorPorDefecto="todas"
                      opciones={[
                        { valor: "todas", texto: "Todas" },
                        ...opcionesEspecialidades.map((esp) => ({
                          valor: esp.id,
                          texto: esp.nombre,
                        })),
                      ]}
                      alCambiar={(val) => {
                        setFiltroEspecialidadTecnicosId(val);
                        setFiltroTareaTecnicosId("todas");
                      }}
                    />

                    <SelectorDesplegableAnalitica
                      prefijo="Tipo de tarea"
                      etiquetaCategoria="Tipo de tarea"
                      valor={filtroTareaTecnicosId}
                      valorPorDefecto="todas"
                      opciones={[
                        { valor: "todas", texto: "Todos" },
                        ...opcionesTareasParaVistaTecnicos.map((tar) => ({
                          valor: tar.id,
                          texto: tar.nombre,
                        })),
                      ]}
                      alCambiar={setFiltroTareaTecnicosId}
                    />
                  </>
                )}

                {hayFiltrosContextualesActivos && (
                  <button
                    type="button"
                    className={estilos.botonLimpiarFiltros}
                    onClick={limpiarFiltrosVistaActual}
                    title="Restablecer los filtros de esta vista"
                  >
                    <RotateCcw size={12} />
                    <span>Limpiar</span>
                  </button>
                )}
              </div>

              <button
                type="button"
                className={estilos.botonExportar}
                onClick={() =>
                  exportarInformeAnaliticaPDF({
                    datos: {
                      ...datosProcesados,
                      rankingTecnicos: rankingTecnicosOrdenado,
                    },
                    vistaActiva,
                    periodo,
                    rangoPersonalizado:
                      periodo === "personalizado" ? rangoPersonalizado : null,
                    nombreUsuario: usuario?.nombre,
                    rolUsuario: usuario?.rol,
                    nombreEmpresa: datosEmpresa.nombre,
                    logoEmpresaUrl: datosEmpresa.urlLogo,
                    filtrosAplicadosTexto: textoFiltrosActivos,
                  })
                }
                title="Generar y descargar informe ejecutivo en PDF del período seleccionado"
              >
                <span>Exportar informe PDF</span>
              </button>
            </>
          )}
        </section>

        {esMovil && (
          <ModalFiltros
            estaAbierto={modalFiltrosMovilAbierto}
            titulo={
              vistaActiva === "mantenimientos"
                ? "Filtrar mantenimientos"
                : "Filtrar técnicos"
            }
            grupos={gruposFiltrosMovil}
            valores={valoresFiltrosMovil}
            valoresIniciales={
              vistaActiva === "mantenimientos"
                ? { mantenimiento: [], tipoEquipo: [] }
                : { especialidad: [], tarea: [] }
            }
            alCerrar={() => setModalFiltrosMovilAbierto(false)}
            alAplicar={manejarAplicarFiltrosMovil}
          />
        )}

        {/* =============================================================
            VISTA 1: MANTENIMIENTOS Y EQUIPOS
            ============================================================= */}
        {vistaActiva === "mantenimientos" && (
          <>
            {/* Fila de 4 KPIs Cuantitativos de Mantenimientos */}
            <section
              className={estilos.gridKpis}
              aria-label="Indicadores clave de mantenimientos"
            >
              {/* KPI 1: Tiempo de Atención de Tickets (Ticket -> OR) */}
              <div className={estilos.tarjetaKpi}>
                <div className={estilos.kpiCabecera}>
                  <span className={estilos.kpiEtiqueta}>
                    Tiempo de atención de{" "}
                    <span className={estilos.kpiNoWrap}>
                      tickets
                      <span
                        className={estilos.kpiBotonInfo}
                        tabIndex={0}
                        role="button"
                        aria-label="Información sobre tiempo de atención de tickets"
                      >
                        <Info size={12} />
                        <span
                          className={estilos.kpiTooltipTexto}
                          role="tooltip"
                        >
                          <span className={estilos.kpiTooltipTitulo}>
                            Tiempo de atención
                          </span>
                          <span className={estilos.kpiTooltipCuerpo}>
                            Tiempo promedio transcurrido desde que un usuario
                            crea un ticket hasta que se genera y vincula su
                            orden de reparación (OR).
                          </span>
                        </span>
                      </span>
                    </span>
                  </span>
                  <Timer size={16} className={estilos.kpiIcono} />
                </div>
                <div className={estilos.kpiCifraWrapper}>
                  <span className={estilos.kpiNumero}>
                    {resumen.ticketsVinculadosPeriodo > 0
                      ? formatearNumero(valAtencionTck, 1)
                      : "—"}
                  </span>
                  <span className={estilos.kpiUnidad}>
                    {resumen.ticketsVinculadosPeriodo > 0
                      ? "h prom."
                      : "sin casos"}
                  </span>
                </div>
                <div className={estilos.kpiPieFila}>
                  <BadgeVariacionDelta
                    delta={resumen.deltas?.atencionTicket}
                    mejorSiBaja={true}
                  />
                </div>
              </div>

              {/* KPI 2: Tiempo de cierre de órdenes (Alta OR -> Fin OR) */}
              <div className={estilos.tarjetaKpi}>
                <div className={estilos.kpiCabecera}>
                  <span className={estilos.kpiEtiqueta}>
                    Tiempo de cierre de{" "}
                    <span className={estilos.kpiNoWrap}>
                      órdenes
                      <span
                        className={estilos.kpiBotonInfo}
                        tabIndex={0}
                        role="button"
                        aria-label="Información sobre tiempo de cierre de órdenes"
                      >
                        <Info size={12} />
                        <span
                          className={estilos.kpiTooltipTexto}
                          role="tooltip"
                        >
                          <span className={estilos.kpiTooltipTitulo}>
                            Tiempo de cierre
                          </span>
                          <span className={estilos.kpiTooltipCuerpo}>
                            Días promedio transcurridos desde la fecha de alta
                            de una orden de reparación hasta su finalización o
                            cierre definitivo.
                          </span>
                        </span>
                      </span>
                    </span>
                  </span>
                  <Hourglass size={16} className={estilos.kpiIcono} />
                </div>
                <div className={estilos.kpiCifraWrapper}>
                  <span className={estilos.kpiNumero}>
                    {resumen.totalOrFinalizadas > 0
                      ? formatearNumero(valTiempoCierreOR, 1)
                      : "—"}
                  </span>
                  <span className={estilos.kpiUnidad}>
                    {resumen.totalOrFinalizadas > 0
                      ? "días prom."
                      : "sin cierres"}
                  </span>
                </div>
                <div className={estilos.kpiPieFila}>
                  <BadgeVariacionDelta
                    delta={resumen.deltas?.resolucion}
                    mejorSiBaja={true}
                  />
                </div>
              </div>

              {/* KPI 3: Tasa de Cierre de OR */}
              <div className={estilos.tarjetaKpi}>
                <div className={estilos.kpiCabecera}>
                  <span className={estilos.kpiEtiqueta}>
                    Tasa de cierre de{" "}
                    <span className={estilos.kpiNoWrap}>
                      OR
                      <span
                        className={estilos.kpiBotonInfo}
                        tabIndex={0}
                        role="button"
                        aria-label="Información sobre tasa de cierre de OR"
                      >
                        <Info size={12} />
                        <span
                          className={estilos.kpiTooltipTexto}
                          role="tooltip"
                        >
                          <span className={estilos.kpiTooltipTitulo}>
                            Tasa de cierre
                          </span>
                          <span className={estilos.kpiTooltipCuerpo}>
                            Porcentaje de órdenes de reparación resueltas y
                            cerradas sobre el total de órdenes gestionadas en el
                            período.
                          </span>
                        </span>
                      </span>
                    </span>
                  </span>
                  <Gauge size={16} className={estilos.kpiIcono} />
                </div>
                <div className={estilos.kpiCifraWrapper}>
                  <span className={estilos.kpiNumero}>
                    {formatearNumero(valTasaCierreOR)}
                  </span>
                  <span className={estilos.kpiUnidad}>% resueltas</span>
                  <span className={estilos.kpiDetalleFraccion}>
                    ({resumen.totalOrFinalizadas} de {resumen.totalOrCreadas})
                  </span>
                </div>
                <div className={estilos.kpiPieFila}>
                  <BadgeVariacionDelta
                    delta={resumen.deltas?.tasaCierreOR}
                    mejorSiBaja={false}
                  />
                </div>
              </div>

              {/* KPI 4: Tasa de tickets atendidos */}
              <div className={estilos.tarjetaKpi}>
                <div className={estilos.kpiCabecera}>
                  <span className={estilos.kpiEtiqueta}>
                    Tasa de tickets{" "}
                    <span className={estilos.kpiNoWrap}>
                      atendidos
                      <span
                        className={estilos.kpiBotonInfo}
                        tabIndex={0}
                        role="button"
                        aria-label="Información sobre tasa de tickets atendidos"
                      >
                        <Info size={12} />
                        <span
                          className={estilos.kpiTooltipTexto}
                          role="tooltip"
                        >
                          <span className={estilos.kpiTooltipTitulo}>
                            Tickets atendidos
                          </span>
                          <span className={estilos.kpiTooltipCuerpo}>
                            Porcentaje de tickets del período vinculados a una
                            orden de reparación o resueltos.
                          </span>
                        </span>
                      </span>
                    </span>
                  </span>
                  <CheckCircle2 size={16} className={estilos.kpiIcono} />
                </div>
                <div className={estilos.kpiCifraWrapper}>
                  <span className={estilos.kpiNumero}>
                    {formatearNumero(valTasaTicketsAtendidos)}
                  </span>
                  <span className={estilos.kpiUnidad}>% atendidos</span>
                  <span className={estilos.kpiDetalleFraccion}>
                    ({resumen.ticketsAtendidosPeriodo} de{" "}
                    {resumen.totalTicketsCreados})
                  </span>
                </div>
                <div className={estilos.kpiPieFila}>
                  <BadgeVariacionDelta
                    delta={resumen.deltas?.ticketsAtendidos}
                    mejorSiBaja={false}
                  />
                </div>
              </div>
            </section>

            {/* Grilla de gráficos de Mantenimientos */}
            <div className={estilos.gridGraficos}>
              {/* 1. Flujo de Órdenes: Abiertas vs. Finalizadas */}
              <section
                className={`${estilos.tarjetaGrafico} ${estilos.colSpan8}`}
              >
                <div className={estilos.graficoCabecera}>
                  <div className={estilos.graficoTituloArea}>
                    <div className={estilos.graficoIconoWrapper}>
                      <Activity size={16} />
                    </div>
                    <div className={estilos.graficoTitulosTexto}>
                      <h3 className={estilos.graficoTitulo}>
                        Flujo de órdenes: abiertas vs. finalizadas
                      </h3>
                      <span className={estilos.graficoSubtitulo}>
                        Comparativa mensual entre órdenes de reparación abiertas
                        y órdenes finalizadas
                      </span>
                    </div>
                  </div>

                  <div className={estilos.leyendaContenedor}>
                    <button
                      type="button"
                      className={
                        ocultosFlujoOR.orCreadas
                          ? estilos.chipLeyendaTicketsInactivo
                          : estilos.chipLeyendaTicketsActivo
                      }
                      onClick={() =>
                        setOcultosFlujoOR((prev) => ({
                          ...prev,
                          orCreadas: !prev.orCreadas,
                        }))
                      }
                    >
                      <span className={estilos.puntoLeyendaTickets} />
                      <span>OR abiertas</span>
                    </button>

                    <button
                      type="button"
                      className={
                        ocultosFlujoOR.orFin
                          ? estilos.chipLeyendaORInactivo
                          : estilos.chipLeyendaORActivo
                      }
                      onClick={() =>
                        setOcultosFlujoOR((prev) => ({
                          ...prev,
                          orFin: !prev.orFin,
                        }))
                      }
                    >
                      <span className={estilos.puntoLeyendaOR} />
                      <span>OR finalizadas</span>
                    </button>
                  </div>
                </div>

                <div className={estilos.graficoContenidoFlexible}>
                  <div className={estilos.envoltorioGraficoAbsoluto}>
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={seriesMensuales}
                        margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                        barGap={5}
                      >
                        <CartesianGrid
                          stroke={COLOR_LINEA}
                          strokeDasharray="3 3"
                          vertical={false}
                          opacity={0.6}
                        />
                        <XAxis
                          dataKey="etiquetaMes"
                          tick={axisTick}
                          axisLine={{ stroke: COLOR_LINEA }}
                          tickLine={false}
                        />
                        <YAxis
                          tick={axisTick}
                          axisLine={false}
                          tickLine={false}
                          allowDecimals={false}
                        />
                        <Tooltip
                          cursor={{ fill: "rgba(60, 194, 194, 0.08)" }}
                          content={({ active, payload, label }) => {
                            if (!active || !payload || !payload.length)
                              return null;
                            return (
                              <div className={estilos.tooltipPersonalizado}>
                                <div className={estilos.tooltipTitulo}>
                                  Mes: {label}
                                </div>
                                {payload.map((p, idx) => (
                                  <div
                                    key={String(p.dataKey ?? idx)}
                                    className={estilos.tooltipItem}
                                  >
                                    <span
                                      className={
                                        p.dataKey === "orCreadas"
                                          ? estilos.tooltipMuestraTickets
                                          : estilos.tooltipMuestraOR
                                      }
                                    />
                                    <span className={estilos.tooltipNombre}>
                                      {p.name}:
                                    </span>
                                    <span className={estilos.tooltipValor}>
                                      {p.value} OR
                                    </span>
                                  </div>
                                ))}
                              </div>
                            );
                          }}
                        />
                        <Bar
                          dataKey="orCreadas"
                          name="OR abiertas"
                          fill={COLOR_PRIMARIO_BRILLANTE}
                          radius={[4, 4, 0, 0]}
                          barSize={16}
                          hide={ocultosFlujoOR.orCreadas}
                          isAnimationActive={!reducirAnimaciones}
                        />
                        <Bar
                          dataKey="orFinalizadas"
                          name="OR finalizadas"
                          fill={COLOR_BARRA_SECUNDARIA}
                          radius={[4, 4, 0, 0]}
                          barSize={16}
                          hide={ocultosFlujoOR.orFin}
                          isAnimationActive={!reducirAnimaciones}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </section>

              {/* 2. Atención Requerida Hoy */}
              <section
                className={`${estilos.tarjetaGrafico} ${estilos.colSpan4}`}
              >
                <div className={estilos.graficoCabecera}>
                  <div className={estilos.graficoTituloArea}>
                    <div className={estilos.graficoIconoWrapper}>
                      <AlertTriangle size={16} />
                    </div>
                    <div className={estilos.graficoTitulosTexto}>
                      <h3 className={estilos.graficoTitulo}>
                        Atención requerida
                      </h3>
                      <span className={estilos.graficoSubtitulo}>
                        Pendientes operativos para revisar hoy
                      </span>
                    </div>
                  </div>
                </div>

                <div className={estilos.listaAlertas}>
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
                    <span className={estilos.textoAlerta}>
                      Tickets pendientes sin OR vinculada
                    </span>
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

                  <button
                    type="button"
                    className={estilos.filaAlerta}
                    onClick={manejarNavegarAORPrioridadAlta}
                    title="Ir a Órdenes de Reparación filtrando abiertas con prioridad alta"
                  >
                    <div
                      className={
                        alertasAtencion.orPrioridadAltaAbiertas > 0
                          ? estilos.iconoAlertaWrapperAlerta
                          : estilos.iconoAlertaWrapperOk
                      }
                    >
                      <Flame size={14} />
                    </div>
                    <span className={estilos.textoAlerta}>
                      OR con prioridad alta abiertas
                    </span>
                    <span
                      className={
                        alertasAtencion.orPrioridadAltaAbiertas > 0
                          ? estilos.conteoAlertaAlerta
                          : estilos.conteoAlertaOk
                      }
                    >
                      {alertasAtencion.orPrioridadAltaAbiertas}
                    </span>
                    <ChevronRight size={14} className={estilos.flechaAlerta} />
                  </button>

                  <button
                    type="button"
                    className={estilos.filaAlerta}
                    onClick={manejarNavegarAORPreventivasPendientes}
                    title="Ir a Órdenes de Reparación filtrando preventivas pendientes de asignación"
                  >
                    <div
                      className={
                        alertasAtencion.orPreventivasPendientes > 0
                          ? estilos.iconoAlertaWrapperAlerta
                          : estilos.iconoAlertaWrapperOk
                      }
                    >
                      <CalendarClock size={14} />
                    </div>
                    <span className={estilos.textoAlerta}>
                      OR preventivas pendientes
                    </span>
                    <span
                      className={
                        alertasAtencion.orPreventivasPendientes > 0
                          ? estilos.conteoAlertaAlerta
                          : estilos.conteoAlertaOk
                      }
                    >
                      {alertasAtencion.orPreventivasPendientes}
                    </span>
                    <ChevronRight size={14} className={estilos.flechaAlerta} />
                  </button>

                  <button
                    type="button"
                    className={estilos.filaAlerta}
                    onClick={manejarNavegarAOREnRevision}
                    title="Ir a Órdenes de Reparación filtrando órdenes en revisión"
                  >
                    <div
                      className={
                        alertasAtencion.orEnRevision > 0
                          ? estilos.iconoAlertaWrapperAlerta
                          : estilos.iconoAlertaWrapperOk
                      }
                    >
                      <FileCheck size={14} />
                    </div>
                    <span className={estilos.textoAlerta}>OR en revisión</span>
                    <span
                      className={
                        alertasAtencion.orEnRevision > 0
                          ? estilos.conteoAlertaAlerta
                          : estilos.conteoAlertaOk
                      }
                    >
                      {alertasAtencion.orEnRevision}
                    </span>
                    <ChevronRight size={14} className={estilos.flechaAlerta} />
                  </button>

                  <button
                    type="button"
                    className={estilos.filaAlerta}
                    onClick={manejarNavegarAPreventivos}
                    title="Ir a Planes Preventivos programados en los próximos 7 días"
                  >
                    <div className={estilos.iconoAlertaWrapperOk}>
                      <Repeat size={14} />
                    </div>
                    <span className={estilos.textoAlerta}>
                      Preventivos en los próximos 7 días
                    </span>
                    <span className={estilos.conteoAlertaOk}>
                      {alertasAtencion.preventivosProximos7Dias}
                    </span>
                    <ChevronRight size={14} className={estilos.flechaAlerta} />
                  </button>

                  <button
                    type="button"
                    className={estilos.filaAlerta}
                    onClick={manejarNavegarAGarantiasVencidas}
                    title="Ir a Equipos filtrando con garantía vencida"
                  >
                    <div className={estilos.iconoAlertaWrapperInfo}>
                      <ShieldAlert size={14} />
                    </div>
                    <span className={estilos.textoAlerta}>
                      Equipos con garantía vencida
                    </span>
                    <span className={estilos.conteoAlertaInfo}>
                      {alertasAtencion.equiposGarantiaVencida}
                    </span>
                    <ChevronRight size={14} className={estilos.flechaAlerta} />
                  </button>
                </div>
              </section>

              {/* 3. Equipos con más fallas */}
              <section
                className={`${estilos.tarjetaGrafico} ${estilos.colSpan5}`}
              >
                <div className={estilos.graficoCabecera}>
                  <div className={estilos.graficoTituloArea}>
                    <div className={estilos.graficoIconoWrapper}>
                      <Monitor size={16} />
                    </div>
                    <div className={estilos.graficoTitulosTexto}>
                      <h3 className={estilos.graficoTitulo}>
                        Equipos con más fallas
                      </h3>
                      <span className={estilos.graficoSubtitulo}>
                        Activos con mayor recurrencia de incidentes en el
                        período
                      </span>
                    </div>
                  </div>
                </div>

                <div className={estilos.graficoContenidoGrande}>
                  {topEquiposCriticos.length === 0 ? (
                    <div className={estilos.estadoVacioGrafico}>
                      <Inbox size={32} className={estilos.iconoVacioGrafico} />
                      <span>
                        Sin fallas registradas en equipos para los filtros
                        seleccionados.
                      </span>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart
                        data={topEquiposCriticos}
                        layout="vertical"
                        margin={{
                          top: 22,
                          right: esMovil ? 28 : 38,
                          left: 0,
                          bottom: 0,
                        }}
                      >
                        <XAxis
                          type="number"
                          hide
                          domain={[
                            0,
                            (dataMax: number) =>
                              Number.isFinite(dataMax) && dataMax > 0
                                ? Math.ceil(dataMax * 1.15)
                                : 5,
                          ]}
                        />
                        <YAxis
                          type="category"
                          dataKey="nombre"
                          width={esMovil ? 115 : 180}
                          axisLine={false}
                          tickLine={false}
                          tick={(props) => (
                            <EquipoTickEje
                              {...props}
                              listaEquipos={topEquiposCriticos}
                              alSeleccionarEquipo={manejarIrADetalleEquipo}
                            />
                          )}
                        />
                        <Tooltip
                          cursor={{ fill: "rgba(60, 194, 194, 0.08)" }}
                          content={({ active, payload }) => {
                            if (!active || !payload || !payload.length)
                              return null;
                            const d = payload[0]?.payload as {
                              nombre: string;
                              tipoEquipo: string;
                              cantidadFallas: number;
                            };
                            return (
                              <div className={estilos.tooltipPersonalizado}>
                                <div className={estilos.tooltipTitulo}>
                                  {d.nombre}
                                </div>
                                <div className={estilos.tooltipItem}>
                                  <span
                                    className={estilos.tooltipMuestraTickets}
                                  />
                                  <span className={estilos.tooltipNombre}>
                                    Fallas en el período:
                                  </span>
                                  <span className={estilos.tooltipValor}>
                                    {d.cantidadFallas}
                                  </span>
                                </div>
                                <div className={estilos.tooltipSubtitulo}>
                                  Tipo: {d.tipoEquipo} · Click para abrir equipo
                                </div>
                              </div>
                            );
                          }}
                        />
                        {mediaEquiposFallas > 0 && (
                          <ReferenceLine
                            x={mediaEquiposFallas}
                            stroke={COLOR_BLANCO}
                            strokeOpacity={0.6}
                            strokeDasharray="4 4"
                            label={{
                              value: `Media ${formatearNumero(mediaEquiposFallas, 1)}`,
                              position: "top",
                              dy: -4,
                              fill: "#d1e2e3",
                              fontSize: 10.5,
                              fontFamily: "'JetBrains Mono', monospace",
                            }}
                          />
                        )}
                        <Bar
                          dataKey="cantidadFallas"
                          name="Fallas"
                          radius={[0, 4, 4, 0]}
                          barSize={16}
                          isAnimationActive={false}
                          className={estilos.tickInteractivo}
                          onClick={(_data, index) => {
                            const item = topEquiposCriticos[index];
                            if (item?.equipoId) {
                              manejarIrADetalleEquipo(item.equipoId);
                            }
                          }}
                        >
                          {topEquiposCriticos.map((e) => {
                            const valoresEquipos = topEquiposCriticos.map(
                              (eq) => eq.cantidadFallas,
                            );
                            const esPico = esPicoAlto(
                              e.cantidadFallas,
                              valoresEquipos,
                            );
                            return (
                              <Cell
                                key={e.nombre}
                                fill={
                                  esPico
                                    ? COLOR_ALERTA
                                    : COLOR_PRIMARIO_BRILLANTE
                                }
                                fillOpacity={esPico ? 0.95 : 0.75}
                              />
                            );
                          })}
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

              {/* 4. Fallas más frecuentes (Top 8) */}
              <section
                className={`${estilos.tarjetaGrafico} ${estilos.colSpan7}`}
              >
                <div className={estilos.graficoCabecera}>
                  <div className={estilos.graficoTituloArea}>
                    <div className={estilos.graficoIconoWrapper}>
                      <AlertTriangle size={16} />
                    </div>
                    <div className={estilos.graficoTitulosTexto}>
                      <h3 className={estilos.graficoTitulo}>
                        Fallas más frecuentes
                      </h3>
                      <span className={estilos.graficoSubtitulo}>
                        Causas de incidentes en el período
                      </span>
                    </div>
                  </div>
                </div>

                <div className={estilos.graficoContenidoGrande}>
                  {topFallasFrecuentes.length === 0 ? (
                    <div className={estilos.estadoVacioGrafico}>
                      <Inbox size={32} className={estilos.iconoVacioGrafico} />
                      <span>
                        Sin fallas catalogadas para los filtros seleccionados.
                      </span>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={280}>
                      <BarChart
                        data={topFallasFrecuentes}
                        margin={{ top: 10, right: 16, left: -16, bottom: 0 }}
                      >
                        <defs>
                          <linearGradient
                            id="gDestacada"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor={COLOR_PRIMARIO_BRILLANTE}
                              stopOpacity={0.95}
                            />
                            <stop
                              offset="100%"
                              stopColor="#2d7a7b"
                              stopOpacity={0.65}
                            />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          stroke={COLOR_LINEA}
                          strokeDasharray="3 3"
                          vertical={false}
                          opacity={0.6}
                        />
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
                        <YAxis
                          tick={axisTick}
                          axisLine={false}
                          tickLine={false}
                          allowDecimals={false}
                        />
                        <Tooltip
                          cursor={{ fill: "rgba(60, 194, 194, 0.08)" }}
                          content={({ active, payload }) => {
                            if (!active || !payload || !payload.length)
                              return null;
                            const f = payload[0]?.payload as {
                              nombre: string;
                              casos: number;
                              porcentaje: number;
                            };
                            if (!f) return null;
                            return (
                              <div className={estilos.tooltipPersonalizado}>
                                <div className={estilos.tooltipTitulo}>
                                  {f.nombre}
                                </div>
                                <div className={estilos.tooltipItem}>
                                  <span
                                    className={estilos.tooltipMuestraTickets}
                                  />
                                  <span className={estilos.tooltipNombre}>
                                    Incidencias:
                                  </span>
                                  <span className={estilos.tooltipValor}>
                                    {f.casos} (
                                    {formatearNumero(f.porcentaje, 1)}%)
                                  </span>
                                </div>
                              </div>
                            );
                          }}
                        />
                        {mediaFallasFrecuentes > 0 && (
                          <ReferenceLine
                            y={mediaFallasFrecuentes}
                            stroke={COLOR_BLANCO}
                            strokeOpacity={0.6}
                            strokeDasharray="4 4"
                            label={{
                              value: `Media ${formatearNumero(mediaFallasFrecuentes, 1)}`,
                              position: "insideTopRight",
                              fill: "#d1e2e3",
                              fontSize: 10.5,
                              fontFamily: "'JetBrains Mono', monospace",
                            }}
                          />
                        )}
                        <Bar
                          dataKey="casos"
                          name="Incidencias"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={32}
                          isAnimationActive={!reducirAnimaciones}
                        >
                          {topFallasFrecuentes.map((f) => {
                            const valoresFallas = topFallasFrecuentes.map(
                              (item) => item.casos,
                            );
                            const esPico = esPicoAlto(f.casos, valoresFallas);
                            return (
                              <Cell
                                key={f.fallaId ?? f.nombre}
                                fill={esPico ? COLOR_ALERTA : "url(#gDestacada)"}
                                fillOpacity={esPico ? 0.95 : 1}
                              />
                            );
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </section>

              {/* 5. Evolución del Tiempo de Atención de Tickets (Ticket -> OR) */}
              <section
                className={`${estilos.tarjetaGrafico} ${estilos.colSpan6}`}
              >
                <div className={estilos.graficoCabecera}>
                  <div className={estilos.graficoTituloArea}>
                    <div className={estilos.graficoIconoWrapper}>
                      <Timer size={16} />
                    </div>
                    <div className={estilos.graficoTitulosTexto}>
                      <h3 className={estilos.graficoTitulo}>
                        Tiempo promedio de atención de tickets
                      </h3>
                      <span className={estilos.graficoSubtitulo}>
                        Horas promedio desde la creación del ticket hasta
                        levantar su OR por mes
                      </span>
                    </div>
                  </div>
                </div>

                <div className={estilos.graficoContenidoMediano}>
                  {resumen.ticketsVinculadosPeriodo === 0 ? (
                    <div className={estilos.estadoVacioGrafico}>
                      <Timer size={32} className={estilos.iconoVacioGrafico} />
                      <span>
                        Sin tickets convertidos a OR en el período seleccionado.
                      </span>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart
                        data={seriesMensuales}
                        margin={{ top: 12, right: 16, left: -14, bottom: 0 }}
                      >
                        <CartesianGrid
                          stroke={COLOR_LINEA}
                          strokeDasharray="3 3"
                          vertical={false}
                          opacity={0.6}
                        />
                        <XAxis
                          dataKey="etiquetaMes"
                          tick={axisTick}
                          axisLine={{ stroke: COLOR_LINEA }}
                          tickLine={false}
                        />
                        <YAxis
                          tick={axisTick}
                          axisLine={false}
                          tickLine={false}
                          unit=" h"
                          domain={[
                            0,
                            (dataMax: number) =>
                              Math.max(
                                4,
                                Math.ceil(
                                  (Number.isFinite(dataMax) ? dataMax : 0) *
                                    1.15,
                                ),
                              ),
                          ]}
                        />
                        <Tooltip
                          cursor={{ fill: "rgba(60, 194, 194, 0.08)" }}
                          content={({ active, payload, label }) => {
                            if (!active || !payload || !payload.length)
                              return null;
                            const mesObj = payload[0]?.payload as {
                              tiempoPromedioAtencionTicketHoras: number;
                              ticketsAtendidos: number;
                            };
                            return (
                              <div className={estilos.tooltipPersonalizado}>
                                <div className={estilos.tooltipTitulo}>
                                  Mes: {label}
                                </div>
                                <div className={estilos.tooltipItem}>
                                  <span
                                    className={estilos.tooltipMuestraTickets}
                                  />
                                  <span className={estilos.tooltipNombre}>
                                    Atención prom.:
                                  </span>
                                  <span className={estilos.tooltipValor}>
                                    {formatearNumero(
                                      mesObj.tiempoPromedioAtencionTicketHoras,
                                      1,
                                    )}{" "}
                                    h
                                  </span>
                                </div>
                                <div className={estilos.tooltipSubtitulo}>
                                  Tickets vinculados en el mes:{" "}
                                  {mesObj.ticketsAtendidos}
                                </div>
                              </div>
                            );
                          }}
                        />
                        {resumen.promedioAtencionTicketHoras > 0 && (
                          <ReferenceLine
                            y={resumen.promedioAtencionTicketHoras}
                            stroke={COLOR_BLANCO}
                            strokeOpacity={0.6}
                            strokeDasharray="4 4"
                            label={{
                              value: `Media ${formatearNumero(resumen.promedioAtencionTicketHoras, 1)} h`,
                              position: "insideTopRight",
                              fill: "#d1e2e3",
                              fontSize: 10.5,
                              fontFamily: "'JetBrains Mono', monospace",
                            }}
                          />
                        )}
                        <Bar
                          dataKey="tiempoPromedioAtencionTicketHoras"
                          name="Atención"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={28}
                          isAnimationActive={!reducirAnimaciones}
                        >
                          {seriesMensuales.map((m) => {
                            const valoresAtencion = seriesMensuales.map(
                              (s) => s.tiempoPromedioAtencionTicketHoras,
                            );
                            const esPico = esPicoAlto(
                              m.tiempoPromedioAtencionTicketHoras,
                              valoresAtencion,
                            );
                            return (
                              <Cell
                                key={m.claveMes}
                                fill={
                                  esPico
                                    ? COLOR_ALERTA
                                    : COLOR_PRIMARIO_BRILLANTE
                                }
                              />
                            );
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </section>

              {/* 6. Tiempo promedio de cierre de OR (Mismo tipo de gráfico de barras que Atención de tickets) */}
              <section
                className={`${estilos.tarjetaGrafico} ${estilos.colSpan6}`}
              >
                <div className={estilos.graficoCabecera}>
                  <div className={estilos.graficoTituloArea}>
                    <div className={estilos.graficoIconoWrapper}>
                      <Hourglass size={16} />
                    </div>
                    <div className={estilos.graficoTitulosTexto}>
                      <h3 className={estilos.graficoTitulo}>
                        Tiempo promedio de cierre de OR
                      </h3>
                      <span className={estilos.graficoSubtitulo}>
                        Días promedio entre alta y finalización de órdenes por
                        mes
                      </span>
                    </div>
                  </div>
                </div>

                <div className={estilos.graficoContenidoMediano}>
                  {resumen.totalOrFinalizadas === 0 ? (
                    <div className={estilos.estadoVacioGrafico}>
                      <Hourglass
                        size={32}
                        className={estilos.iconoVacioGrafico}
                      />
                      <span>
                        Sin órdenes finalizadas para los filtros seleccionados.
                      </span>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart
                        data={seriesMensuales}
                        margin={{ top: 12, right: 16, left: -14, bottom: 0 }}
                      >
                        <CartesianGrid
                          stroke={COLOR_LINEA}
                          strokeDasharray="3 3"
                          vertical={false}
                          opacity={0.6}
                        />
                        <XAxis
                          dataKey="etiquetaMes"
                          tick={axisTick}
                          axisLine={{ stroke: COLOR_LINEA }}
                          tickLine={false}
                        />
                        <YAxis
                          tick={axisTick}
                          axisLine={false}
                          tickLine={false}
                          unit=" d"
                          domain={[
                            0,
                            (dataMax: number) =>
                              Math.max(
                                2,
                                Math.ceil(
                                  (Number.isFinite(dataMax) ? dataMax : 0) *
                                    1.15,
                                ),
                              ),
                          ]}
                        />
                        <Tooltip
                          cursor={{ fill: "rgba(60, 194, 194, 0.08)" }}
                          content={({ active, payload, label }) => {
                            if (!active || !payload || !payload.length)
                              return null;
                            const mesObj = payload[0]?.payload as {
                              tiempoPromedioResolucionDias: number;
                              orFinalizadas: number;
                            };
                            return (
                              <div className={estilos.tooltipPersonalizado}>
                                <div className={estilos.tooltipTitulo}>
                                  Mes: {label}
                                </div>
                                <div className={estilos.tooltipItem}>
                                  <span
                                    className={estilos.tooltipMuestraTickets}
                                  />
                                  <span className={estilos.tooltipNombre}>
                                    Cierre prom.:
                                  </span>
                                  <span className={estilos.tooltipValor}>
                                    {formatearNumero(
                                      mesObj.tiempoPromedioResolucionDias,
                                      1,
                                    )}{" "}
                                    d
                                  </span>
                                </div>
                                <div className={estilos.tooltipSubtitulo}>
                                  OR finalizadas en el mes:{" "}
                                  {mesObj.orFinalizadas}
                                </div>
                              </div>
                            );
                          }}
                        />
                        {resumen.promedioResolucionDias > 0 && (
                          <ReferenceLine
                            y={resumen.promedioResolucionDias}
                            stroke={COLOR_BLANCO}
                            strokeOpacity={0.6}
                            strokeDasharray="4 4"
                            label={{
                              value: `Media ${formatearNumero(resumen.promedioResolucionDias, 1)} d`,
                              position: "insideTopRight",
                              fill: "#d1e2e3",
                              fontSize: 10.5,
                              fontFamily: "'JetBrains Mono', monospace",
                            }}
                          />
                        )}
                        <Bar
                          dataKey="tiempoPromedioResolucionDias"
                          name="Resolución"
                          radius={[4, 4, 0, 0]}
                          maxBarSize={28}
                          isAnimationActive={!reducirAnimaciones}
                        >
                          {seriesMensuales.map((m) => {
                            const valoresResolucion = seriesMensuales.map(
                              (s) => s.tiempoPromedioResolucionDias,
                            );
                            const esPico = esPicoAlto(
                              m.tiempoPromedioResolucionDias,
                              valoresResolucion,
                            );
                            return (
                              <Cell
                                key={m.claveMes}
                                fill={
                                  esPico
                                    ? COLOR_ALERTA
                                    : COLOR_PRIMARIO_BRILLANTE
                                }
                              />
                            );
                          })}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>
              </section>
            </div>
          </>
        )}

        {/* =============================================================
            VISTA 2: DESEMPEÑO DE TÉCNICOS
            ============================================================= */}
        {vistaActiva === "tecnicos" && (
          <>
            {/* Fila de 4 KPIs Cuantitativos de Técnicos */}
            <section
              className={estilos.gridKpis}
              aria-label="Indicadores clave de técnicos"
            >
              {/* KPI 1: Tiempo medio por tarea */}
              <div className={estilos.tarjetaKpi}>
                <div className={estilos.kpiCabecera}>
                  <span className={estilos.kpiEtiqueta}>
                    Tiempo medio por{" "}
                    <span className={estilos.kpiNoWrap}>
                      tarea
                      <span
                        className={estilos.kpiBotonInfo}
                        tabIndex={0}
                        role="button"
                        aria-label="Información sobre tiempo medio por tarea"
                      >
                        <Info size={12} />
                        <span
                          className={estilos.kpiTooltipTexto}
                          role="tooltip"
                        >
                          <span className={estilos.kpiTooltipTitulo}>
                            Tiempo por tarea
                          </span>
                          <span className={estilos.kpiTooltipCuerpo}>
                            Promedio de horas reales insumidas por los técnicos
                            en ejecutar cada línea de tarea con tiempos
                            registrados.
                          </span>
                        </span>
                      </span>
                    </span>
                  </span>
                  <Timer size={16} className={estilos.kpiIcono} />
                </div>
                <div className={estilos.kpiCifraWrapper}>
                  <span className={estilos.kpiNumero}>
                    {resumenTecnicos.promedioHorasTecnicos > 0
                      ? formatearNumero(valHorasTecProm, 1)
                      : "—"}
                  </span>
                  <span className={estilos.kpiUnidad}>
                    {resumenTecnicos.promedioHorasTecnicos > 0
                      ? "h / tarea"
                      : "sin tiempos"}
                  </span>
                </div>
                <div className={estilos.kpiPieFila}>
                  <BadgeVariacionDelta
                    delta={resumenTecnicos.deltas?.promedioHoras}
                    mejorSiBaja={true}
                  />
                </div>
              </div>

              {/* KPI 2: Tareas suspendidas */}
              <div className={estilos.tarjetaKpi}>
                <div className={estilos.kpiCabecera}>
                  <span className={estilos.kpiEtiqueta}>
                    Tareas{" "}
                    <span className={estilos.kpiNoWrap}>
                      suspendidas
                      <span
                        className={estilos.kpiBotonInfo}
                        tabIndex={0}
                        role="button"
                        aria-label="Información sobre tareas suspendidas"
                      >
                        <Info size={12} />
                        <span
                          className={estilos.kpiTooltipTexto}
                          role="tooltip"
                        >
                          <span className={estilos.kpiTooltipTitulo}>
                            Tareas suspendidas
                          </span>
                          <span className={estilos.kpiTooltipCuerpo}>
                            Cantidad de tareas que sufrieron suspensiones o se
                            encuentran pausadas en el período.
                          </span>
                        </span>
                      </span>
                    </span>
                  </span>
                  <PauseCircle size={16} className={estilos.kpiIcono} />
                </div>
                <div className={estilos.kpiCifraWrapper}>
                  <span className={estilos.kpiNumero}>
                    {formatearNumero(valTareasSuspendidas)}
                  </span>
                  <span className={estilos.kpiUnidad}>tareas</span>
                </div>
                <div className={estilos.kpiPieFila}>
                  <BadgeVariacionDelta
                    delta={resumenTecnicos.deltas?.tareasSuspendidas}
                    mejorSiBaja={true}
                  />
                </div>
              </div>

              {/* KPI 3: Tasa de tercerización */}
              <div className={estilos.tarjetaKpi}>
                <div className={estilos.kpiCabecera}>
                  <span className={estilos.kpiEtiqueta}>
                    Tasa de{" "}
                    <span className={estilos.kpiNoWrap}>
                      tercerización
                      <span
                        className={estilos.kpiBotonInfo}
                        tabIndex={0}
                        role="button"
                        aria-label="Información sobre tasa de tercerización"
                      >
                        <Info size={12} />
                        <span
                          className={estilos.kpiTooltipTexto}
                          role="tooltip"
                        >
                          <span className={estilos.kpiTooltipTitulo}>
                            Tasa de tercerización
                          </span>
                          <span className={estilos.kpiTooltipCuerpo}>
                            Porcentaje de tareas del período derivadas y
                            ejecutadas por empresas externas contratadas frente
                            al total de tareas.
                          </span>
                        </span>
                      </span>
                    </span>
                  </span>
                  <Briefcase size={16} className={estilos.kpiIcono} />
                </div>
                <div className={estilos.kpiCifraWrapper}>
                  <span className={estilos.kpiNumero}>
                    {formatearNumero(valTercerizacion, 1)}
                  </span>
                  <span className={estilos.kpiUnidad}>% empresas ext.</span>
                </div>
                <div className={estilos.kpiPieFila}>
                  <BadgeVariacionDelta
                    delta={resumenTecnicos.deltas?.tercerizacion}
                    mejorSiBaja={true}
                  />
                </div>
              </div>

              {/* KPI 4: Cumplimiento de tareas */}
              <div className={estilos.tarjetaKpi}>
                <div className={estilos.kpiCabecera}>
                  <span className={estilos.kpiEtiqueta}>
                    Cumplimiento de{" "}
                    <span className={estilos.kpiNoWrap}>
                      tareas
                      <span
                        className={estilos.kpiBotonInfo}
                        tabIndex={0}
                        role="button"
                        aria-label="Información sobre cumplimiento de tareas"
                      >
                        <Info size={12} />
                        <span
                          className={estilos.kpiTooltipTexto}
                          role="tooltip"
                        >
                          <span className={estilos.kpiTooltipTitulo}>
                            Cumplimiento
                          </span>
                          <span className={estilos.kpiTooltipCuerpo}>
                            Porcentaje de tareas completadas exitosamente
                            respecto al total de tareas asignadas a técnicos en
                            el período.
                          </span>
                        </span>
                      </span>
                    </span>
                  </span>
                  <Award size={16} className={estilos.kpiIcono} />
                </div>
                <div className={estilos.kpiCifraWrapper}>
                  <span className={estilos.kpiNumero}>
                    {formatearNumero(valCumplimientoTecnicos)}
                  </span>
                  <span className={estilos.kpiUnidad}>% completadas</span>
                  <span className={estilos.kpiDetalleFraccion}>
                    ({resumenTecnicos.tareasCompletadasTecnicosPeriodo} de{" "}
                    {resumenTecnicos.totalTareasTecnicosPeriodo})
                  </span>
                </div>
                <div className={estilos.kpiPieFila}>
                  <BadgeVariacionDelta
                    delta={resumenTecnicos.deltas?.tasaCumplimiento}
                    mejorSiBaja={false}
                  />
                </div>
              </div>
            </section>

            {/* Grilla de Ranking y Gráficos de Técnicos */}
            <div className={estilos.gridGraficos}>
              {/* 1. Desempeño por técnico */}
              <section
                className={`${estilos.tarjetaGrafico} ${estilos.colSpan12}`}
              >
                <div className={estilos.graficoCabecera}>
                  <div className={estilos.graficoTituloArea}>
                    <div className={estilos.graficoIconoWrapper}>
                      <Award size={16} />
                    </div>
                    <div className={estilos.graficoTitulosTexto}>
                      <h3 className={estilos.graficoTitulo}>
                        Desempeño por técnico
                      </h3>
                      <span className={estilos.graficoSubtitulo}>
                        Tareas completadas, cumplimiento y tiempo por tarea en
                        el período
                      </span>
                    </div>
                  </div>
                </div>

                {rankingTecnicosOrdenado.length === 0 ? (
                  <div className={estilos.estadoVacioGrafico}>
                    <Inbox size={32} className={estilos.iconoVacioGrafico} />
                    <span>
                      No se encontraron técnicos para los filtros seleccionados.
                    </span>
                  </div>
                ) : (
                  <>
                    {renderTablaRanking(
                      rankingTecnicosOrdenado.slice(0, LIMITE_RANKING_VISIBLE),
                    )}
                    {rankingTecnicosOrdenado.length >
                      LIMITE_RANKING_VISIBLE && (
                      <div className={estilos.pieRanking}>
                        <span className={estilos.subtextoTecnicoFila}>
                          Mostrando {LIMITE_RANKING_VISIBLE} de{" "}
                          {rankingTecnicosOrdenado.length} técnicos
                        </span>
                        <button
                          type="button"
                          className={estilos.botonVerTodos}
                          onClick={() => {
                            setBusquedaRanking("");
                            setModalRankingAbierto(true);
                          }}
                        >
                          Ver todos los técnicos (
                          {rankingTecnicosOrdenado.length})
                          <ChevronRight size={14} />
                        </button>
                      </div>
                    )}
                  </>
                )}
              </section>

              {/* 2. Tiempo promedio de ejecución por tipo de tarea */}
              <section
                className={`${estilos.tarjetaGrafico} ${estilos.colSpan6}`}
              >
                <div className={estilos.graficoCabecera}>
                  <div className={estilos.graficoTituloArea}>
                    <div className={estilos.graficoIconoWrapper}>
                      <Hourglass size={16} />
                    </div>
                    <div className={estilos.graficoTitulosTexto}>
                      <h3 className={estilos.graficoTitulo}>
                        Tiempo promedio de ejecución por tipo de tarea
                      </h3>
                      <span className={estilos.graficoSubtitulo}>
                        Tareas genéricas que demandan mayor cantidad de horas
                        reales en el período
                      </span>
                    </div>
                  </div>
                </div>

                <div className={estilos.graficoContenidoMediano}>
                  {datosProcesados.tareasMasLentas.length === 0 ? (
                    <div className={estilos.estadoVacioGrafico}>
                      <Hourglass
                        size={32}
                        className={estilos.iconoVacioGrafico}
                      />
                      <span>
                        Sin tareas con fecha de inicio y fin real para los
                        filtros seleccionados.
                      </span>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart
                        data={datosProcesados.tareasMasLentas}
                        layout="vertical"
                        margin={{
                          top: 24,
                          right: esMovil ? 44 : 64,
                          left: esMovil ? 0 : 4,
                          bottom: 0,
                        }}
                      >
                        <CartesianGrid
                          stroke={COLOR_LINEA}
                          strokeDasharray="3 3"
                          horizontal={false}
                          opacity={0.6}
                        />
                        <XAxis
                          type="number"
                          hide
                          domain={[
                            0,
                            (dataMax: number) =>
                              Number.isFinite(dataMax) && dataMax > 0
                                ? Math.ceil(dataMax * 1.25)
                                : 5,
                          ]}
                        />
                        <YAxis
                          type="category"
                          dataKey="nombreCorto"
                          width={esMovil ? 115 : 175}
                          tick={{
                            fill: "#d1e2e3",
                            fontSize: esMovil ? 10.5 : 11.5,
                          }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: "rgba(60, 194, 194, 0.08)" }}
                          content={({ active, payload }) => {
                            if (!active || !payload || !payload.length)
                              return null;
                            const t = payload[0]?.payload as {
                              nombre: string;
                              especialidadNombre: string;
                              horasPromedio: number;
                              conteoConTiempos: number;
                            };
                            return (
                              <div className={estilos.tooltipPersonalizado}>
                                <div className={estilos.tooltipTitulo}>
                                  {t.nombre}
                                </div>
                                <div className={estilos.tooltipItem}>
                                  <span
                                    className={estilos.tooltipMuestraTickets}
                                  />
                                  <span className={estilos.tooltipNombre}>
                                    Duración promedio:
                                  </span>
                                  <span className={estilos.tooltipValor}>
                                    {formatearNumero(t.horasPromedio, 1)} h
                                  </span>
                                </div>
                                <div className={estilos.tooltipSubtitulo}>
                                  Especialidad: {t.especialidadNombre} (
                                  {t.conteoConTiempos} mediciones)
                                </div>
                              </div>
                            );
                          }}
                        />
                        {resumenTareas.tiempoPromedioTareaHoras > 0 && (
                          <ReferenceLine
                            x={resumenTareas.tiempoPromedioTareaHoras}
                            stroke={COLOR_BLANCO}
                            strokeOpacity={0.6}
                            strokeDasharray="4 4"
                            label={{
                              value: `Media ${formatearNumero(resumenTareas.tiempoPromedioTareaHoras, 1)} h`,
                              position: "top",
                              dy: -4,
                              fill: "#d1e2e3",
                              fontSize: 10.5,
                              fontFamily: "'JetBrains Mono', monospace",
                            }}
                          />
                        )}
                        <Bar
                          dataKey="horasPromedio"
                          name="Horas"
                          radius={[0, 4, 4, 0]}
                          barSize={18}
                          isAnimationActive={false}
                        >
                          {datosProcesados.tareasMasLentas.map((tar) => (
                            <Cell
                              key={String(tar.tareaId)}
                              fill={
                                resumenTareas.tiempoPromedioTareaHoras > 0 &&
                                tar.horasPromedio >
                                  resumenTareas.tiempoPromedioTareaHoras * 1.2
                                  ? COLOR_ALERTA
                                  : COLOR_PRIMARIO_BRILLANTE
                              }
                            />
                          ))}
                          <LabelList
                            dataKey="horasPromedio"
                            position="right"
                            formatter={(v) =>
                              `${formatearNumero(Number(v), 1)} h`
                            }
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

              {/* 3. Carga por técnico (mismo estilo que el resto de gráficos horizontales) */}
              <section
                className={`${estilos.tarjetaGrafico} ${estilos.colSpan6}`}
              >
                <div className={estilos.graficoCabecera}>
                  <div className={estilos.graficoTituloArea}>
                    <div className={estilos.graficoIconoWrapper}>
                      <Wrench size={16} />
                    </div>
                    <div className={estilos.graficoTitulosTexto}>
                      <h3 className={estilos.graficoTitulo}>
                        Carga por técnico
                      </h3>
                      <span className={estilos.graficoSubtitulo}>
                        Tareas asignadas: completadas y pendientes
                      </span>
                    </div>
                  </div>
                  <div className={estilos.leyendaContenedor}>
                    <span className={estilos.chipLeyendaTicketsActivo}>
                      <span className={estilos.puntoLeyendaTickets} />
                      <span>Completadas</span>
                    </span>
                    <span className={estilos.chipLeyendaPendientes}>
                      <span className={estilos.puntoLeyendaPendientes} />
                      <span>Pendientes</span>
                    </span>
                  </div>
                </div>

                <div className={estilos.graficoContenidoMediano}>
                  {datosCargaPorTecnico.length === 0 ? (
                    <div className={estilos.estadoVacioGrafico}>
                      <Inbox size={32} className={estilos.iconoVacioGrafico} />
                      <span>
                        Sin tareas asignadas a técnicos en el período
                        seleccionado.
                      </span>
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height={260}>
                      <BarChart
                        data={datosCargaPorTecnico}
                        layout="vertical"
                        margin={{
                          top: 24,
                          right: esMovil ? 36 : 64,
                          left: esMovil ? 0 : 4,
                          bottom: 0,
                        }}
                      >
                        <CartesianGrid
                          stroke={COLOR_LINEA}
                          strokeDasharray="3 3"
                          horizontal={false}
                          opacity={0.6}
                        />
                        <XAxis
                          type="number"
                          hide
                          domain={[
                            0,
                            (dataMax: number) =>
                              Number.isFinite(dataMax) && dataMax > 0
                                ? Math.ceil(dataMax * 1.25)
                                : 5,
                          ]}
                        />
                        <YAxis
                          type="category"
                          dataKey="nombre"
                          width={esMovil ? 105 : 175}
                          tick={{
                            fill: "#d1e2e3",
                            fontSize: esMovil ? 10.5 : 11.5,
                          }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: "rgba(60, 194, 194, 0.08)" }}
                          content={({ active, payload }) => {
                            if (!active || !payload || !payload.length)
                              return null;
                            const d = payload[0]?.payload as {
                              nombre: string;
                              completadas: number;
                              pendientes: number;
                              total: number;
                            };
                            return (
                              <div className={estilos.tooltipPersonalizado}>
                                <div className={estilos.tooltipTitulo}>
                                  {d.nombre}
                                </div>
                                <div className={estilos.tooltipItem}>
                                  <span
                                    className={estilos.tooltipMuestraTickets}
                                  />
                                  <span className={estilos.tooltipNombre}>
                                    Completadas:
                                  </span>
                                  <span className={estilos.tooltipValor}>
                                    {d.completadas}
                                  </span>
                                </div>
                                <div className={estilos.tooltipItem}>
                                  <span
                                    className={estilos.tooltipMuestraAlerta}
                                  />
                                  <span className={estilos.tooltipNombre}>
                                    Pendientes:
                                  </span>
                                  <span className={estilos.tooltipValor}>
                                    {d.pendientes}
                                  </span>
                                </div>
                                <div className={estilos.tooltipSubtitulo}>
                                  Total asignadas: {d.total}
                                </div>
                              </div>
                            );
                          }}
                        />
                        <Bar
                          dataKey="completadas"
                          name="Completadas"
                          stackId="carga"
                          fill={COLOR_PRIMARIO_BRILLANTE}
                          barSize={18}
                          isAnimationActive={false}
                        />
                        <Bar
                          dataKey="pendientes"
                          name="Pendientes"
                          stackId="carga"
                          fill={COLOR_ALERTA}
                          radius={[0, 4, 4, 0]}
                          barSize={18}
                          isAnimationActive={false}
                        >
                          <LabelList
                            dataKey="total"
                            position="right"
                            fill={COLOR_BLANCO}
                            fontSize={11}
                            fontFamily="'JetBrains Mono', monospace"
                          />
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </div>

                {datosCargaPorTecnico.length > 0 && (
                  <div className={estilos.pieCargaPorTecnico}>
                    <button
                      type="button"
                      className={estilos.botonOrdenCarga}
                      onClick={() =>
                        setOrdenCargaTecnicos((prev) =>
                          prev === "desc" ? "asc" : "desc",
                        )
                      }
                      title={
                        ordenCargaTecnicos === "desc"
                          ? "Orden actual: Mayor a menor carga. Clic para ordenar de menor a mayor."
                          : "Orden actual: Menor a mayor carga. Clic para ordenar de mayor a menor."
                      }
                      aria-label="Alternar orden ascendente o descendente de carga"
                    >
                      {ordenCargaTecnicos === "desc" ? (
                        <>
                          <ArrowDown
                            size={12}
                            className={estilos.iconoOrdenCarga}
                          />
                          <span>Mayor a menor</span>
                        </>
                      ) : (
                        <>
                          <ArrowUp
                            size={12}
                            className={estilos.iconoOrdenCarga}
                          />
                          <span>Menor a mayor</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </section>

              {/* 4. Distribución de tareas por Especialidad en el período */}
              <section
                className={`${estilos.tarjetaGrafico} ${estilos.colSpan6}`}
              >
                <div className={estilos.graficoCabecera}>
                  <div className={estilos.graficoTituloArea}>
                    <div className={estilos.graficoIconoWrapper}>
                      <Briefcase size={16} />
                    </div>
                    <div className={estilos.graficoTitulosTexto}>
                      <h3 className={estilos.graficoTitulo}>
                        Distribución de tareas por especialidad
                      </h3>
                      <span className={estilos.graficoSubtitulo}>
                        Proporción de tareas de técnicos internos en el período
                        seleccionado
                      </span>
                    </div>
                  </div>
                </div>

                {especialidadesAgrupadas.length === 0 ? (
                  <div className={estilos.estadoVacioGrafico}>
                    <Inbox size={32} className={estilos.iconoVacioGrafico} />
                    <span>
                      Sin tareas de técnicos internos en el período
                      seleccionado.
                    </span>
                  </div>
                ) : (
                  <>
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
                              onMouseEnter={(_, idx) =>
                                setHoverEspecialidadIndex(idx)
                              }
                              onMouseLeave={() =>
                                setHoverEspecialidadIndex(null)
                              }
                              isAnimationActive={!reducirAnimaciones}
                            >
                              {especialidadesAgrupadas.map((esp, i) => {
                                const color =
                                  esp.nombre === "Otros" || esp.id === "otros"
                                    ? "#8ba3a6"
                                    : PALETA_ESPECIALIDADES[
                                        i % PALETA_ESPECIALIDADES.length
                                      ];
                                return (
                                  <Cell
                                    key={esp.nombre}
                                    fill={color}
                                    fillOpacity={
                                      hoverEspecialidadIndex === null ||
                                      hoverEspecialidadIndex === i
                                        ? 1
                                        : 0.35
                                    }
                                  />
                                );
                              })}
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                        <div className={estilos.centroDonut}>
                          <span className={estilos.centroCifra}>
                            {formatearNumero(
                              especialidadesAgrupadas.reduce(
                                (acc, esp) => acc + esp.cantidadTareas,
                                0,
                              ),
                            )}
                          </span>
                          <span className={estilos.centroEtiqueta}>tareas</span>
                        </div>
                      </div>

                      <div className={estilos.desgloseDonut}>
                        {especialidadesAgrupadas.map((esp, i) => {
                          const esOtros =
                            esp.nombre === "Otros" || esp.id === "otros";
                          const claseColor = esOtros
                            ? estilos.indicadorEspecialidadOtros
                            : estilos[
                                `indicadorEspecialidad${
                                  i % PALETA_ESPECIALIDADES.length
                                }` as keyof typeof estilos
                              ] || "";
                          const estaAtenuado =
                            hoverEspecialidadIndex !== null &&
                            hoverEspecialidadIndex !== i;
                          const estaDestacado = hoverEspecialidadIndex === i;

                          return (
                            <div
                              key={esp.nombre}
                              className={`${estilos.itemDesgloseInteractivo} ${
                                estaAtenuado ? estilos.itemDesgloseAtenuado : ""
                              } ${estaDestacado ? estilos.itemDesgloseDestacado : ""}`}
                              onMouseEnter={() => setHoverEspecialidadIndex(i)}
                              onMouseLeave={() =>
                                setHoverEspecialidadIndex(null)
                              }
                            >
                              <div className={estilos.filaDesgloseSuperior}>
                                <span
                                  className={`${estilos.indicadorEspecialidad} ${claseColor}`}
                                />
                                <span
                                  className={`${estilos.nombreDesglose} ${
                                    estaDestacado
                                      ? estilos.nombreDesgloseDestacado
                                      : ""
                                  }`}
                                  title={esp.nombre}
                                >
                                  {esp.nombre}
                                </span>
                                <span className={estilos.pctDesglose}>
                                  {formatearNumero(esp.porcentaje, 1)}%
                                </span>
                              </div>
                              <span className={estilos.subtextoDesglose}>
                                {formatearNumero(esp.cantidadTareas)} tareas (
                                {esp.tareasCompletadas} completadas)
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {topEspecialidadCarga && (
                      <div className={estilos.bloqueSublistaExternas}>
                        <span className={estilos.tituloSublistaExternas}>
                          Especialidad con mayor asignación en el período
                        </span>
                        <div className={estilos.filaEmpresaExterna}>
                          <span className={estilos.nombreEmpresaExterna}>
                            {topEspecialidadCarga.nombre}
                          </span>
                          <span className={estilos.cifraEmpresaExterna}>
                            {topEspecialidadCarga.cantidadTareas}{" "}
                            {topEspecialidadCarga.cantidadTareas === 1
                              ? "tarea"
                              : "tareas"}{" "}
                            (
                            {formatearNumero(
                              topEspecialidadCarga.porcentaje,
                              0,
                            )}
                            %)
                          </span>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </section>

              {/* 5. Técnicos Internos vs. Empresas Externas en el período */}
              <section
                className={`${estilos.tarjetaGrafico} ${estilos.colSpan6}`}
              >
                <div className={estilos.graficoCabecera}>
                  <div className={estilos.graficoTituloArea}>
                    <div className={estilos.graficoIconoWrapper}>
                      <Wrench size={16} />
                    </div>
                    <div className={estilos.graficoTitulosTexto}>
                      <h3 className={estilos.graficoTitulo}>
                        Técnicos internos vs. empresas externas
                      </h3>
                      <span className={estilos.graficoSubtitulo}>
                        Comparativa de tareas del período según ejecutor
                        asignado
                      </span>
                    </div>
                  </div>
                </div>

                {resumenTecnicos.totalTareasTecnicosPeriodo +
                  resumenTecnicos.totalTareasExternasPeriodo ===
                0 ? (
                  <div className={estilos.estadoVacioGrafico}>
                    <Inbox size={32} className={estilos.iconoVacioGrafico} />
                    <span>
                      Sin tareas registradas en el período seleccionado.
                    </span>
                  </div>
                ) : (
                  <>
                    <div className={estilos.contenedorDonutFila}>
                      <div className={estilos.areaGraficoDonut}>
                        <ResponsiveContainer width={190} height={190}>
                          <PieChart>
                            <Pie
                              data={[
                                {
                                  name: "Técnicos internos",
                                  value:
                                    resumenTecnicos.totalTareasTecnicosPeriodo,
                                },
                                {
                                  name: "Empresas externas",
                                  value:
                                    resumenTecnicos.totalTareasExternasPeriodo,
                                },
                              ]}
                              dataKey="value"
                              nameKey="name"
                              innerRadius={58}
                              outerRadius={82}
                              paddingAngle={3}
                              stroke="none"
                              startAngle={90}
                              endAngle={-270}
                              onMouseEnter={(_, idx) =>
                                setHoverEjecutorIndex(idx)
                              }
                              onMouseLeave={() => setHoverEjecutorIndex(null)}
                              isAnimationActive={!reducirAnimaciones}
                            >
                              <Cell
                                fill={COLOR_PRIMARIO_BRILLANTE}
                                fillOpacity={
                                  hoverEjecutorIndex === null ||
                                  hoverEjecutorIndex === 0
                                    ? 1
                                    : 0.35
                                }
                              />
                              <Cell
                                fill="#e9f3f2"
                                fillOpacity={
                                  hoverEjecutorIndex === null ||
                                  hoverEjecutorIndex === 1
                                    ? 1
                                    : 0.35
                                }
                              />
                            </Pie>
                          </PieChart>
                        </ResponsiveContainer>
                        <div className={estilos.centroDonut}>
                          <span className={estilos.centroCifra}>
                            {formatearNumero(
                              resumenTecnicos.porcentajeTecnicosPeriodo,
                              0,
                            )}
                            %
                          </span>
                          <span className={estilos.centroEtiqueta}>
                            técnicos
                          </span>
                        </div>
                      </div>

                      <div className={estilos.desgloseDonut}>
                        <div
                          className={`${estilos.itemDesgloseInteractivo} ${
                            hoverEjecutorIndex !== null &&
                            hoverEjecutorIndex !== 0
                              ? estilos.itemDesgloseAtenuado
                              : ""
                          } ${hoverEjecutorIndex === 0 ? estilos.itemDesgloseDestacado : ""}`}
                          onMouseEnter={() => setHoverEjecutorIndex(0)}
                          onMouseLeave={() => setHoverEjecutorIndex(null)}
                        >
                          <div className={estilos.filaDesgloseSuperior}>
                            <span className={estilos.indicadorTecnicos} />
                            <span
                              className={`${estilos.nombreDesglose} ${
                                hoverEjecutorIndex === 0
                                  ? estilos.nombreDesgloseDestacado
                                  : ""
                              }`}
                            >
                              Técnicos internos
                            </span>
                            <span className={estilos.pctDesglose}>
                              {formatearNumero(
                                resumenTecnicos.porcentajeTecnicosPeriodo,
                                1,
                              )}
                              %
                            </span>
                          </div>
                          <span className={estilos.subtextoDesglose}>
                            {formatearNumero(
                              resumenTecnicos.totalTareasTecnicosPeriodo,
                            )}{" "}
                            tareas en el período
                          </span>
                        </div>

                        <div
                          className={`${estilos.itemDesgloseInteractivo} ${
                            hoverEjecutorIndex !== null &&
                            hoverEjecutorIndex !== 1
                              ? estilos.itemDesgloseAtenuado
                              : ""
                          } ${hoverEjecutorIndex === 1 ? estilos.itemDesgloseDestacado : ""}`}
                          onMouseEnter={() => setHoverEjecutorIndex(1)}
                          onMouseLeave={() => setHoverEjecutorIndex(null)}
                        >
                          <div className={estilos.filaDesgloseSuperior}>
                            <span className={estilos.indicadorExternas} />
                            <span
                              className={`${estilos.nombreDesglose} ${
                                hoverEjecutorIndex === 1
                                  ? estilos.nombreDesgloseDestacado
                                  : ""
                              }`}
                            >
                              Empresas externas
                            </span>
                            <span className={estilos.pctDesglose}>
                              {formatearNumero(
                                resumenTecnicos.porcentajeExternasPeriodo,
                                1,
                              )}
                              %
                            </span>
                          </div>
                          <span className={estilos.subtextoDesglose}>
                            {formatearNumero(
                              resumenTecnicos.totalTareasExternasPeriodo,
                            )}{" "}
                            tareas en el período
                          </span>
                        </div>
                      </div>
                    </div>

                    {datosProcesados.empresasExternasRanking.length > 0 && (
                      <div className={estilos.bloqueSublistaExternas}>
                        <span className={estilos.tituloSublistaExternas}>
                          Empresa externa con mayor asignación
                        </span>
                        {datosProcesados.empresasExternasRanking
                          .slice(0, 1)
                          .map((emp) => (
                            <div
                              key={emp.cuit}
                              className={estilos.filaEmpresaExterna}
                            >
                              <span className={estilos.nombreEmpresaExterna}>
                                {emp.nombre}
                              </span>
                              <span className={estilos.cifraEmpresaExterna}>
                                {emp.tareasAsignadas}{" "}
                                {emp.tareasAsignadas === 1 ? "tarea" : "tareas"}{" "}
                                (
                                {formatearNumero(
                                  emp.porcentajeDelTotalExterno,
                                  0,
                                )}
                                %)
                              </span>
                            </div>
                          ))}
                      </div>
                    )}
                  </>
                )}
              </section>
            </div>
          </>
        )}

        {/* Modal de Ficha Laboral al hacer clic en un técnico del Ranking */}
        {tecnicoFichaSeleccionado && (
          <ModalFichaLaboral
            estaAbierto={Boolean(tecnicoFichaSeleccionado)}
            alCerrar={() => setTecnicoFichaSeleccionado(null)}
            tipo="tecnico"
            tecnico={tecnicoFichaSeleccionado}
            alNavegarAOR={alNavegarAOR}
          />
        )}

        {/* Modal con el ranking completo de técnicos */}
        <Modal
          estaAbierto={modalRankingAbierto}
          alCerrar={() => setModalRankingAbierto(false)}
          ariaLabelledby="titulo-modal-ranking"
          anchoMaximo="min(980px, calc(100vw - 32px))"
          claseOverlay={estilos.overlayRankingModal}
          className={estilos.dialogoRankingModal}
          cerrarAlClicFuera
        >
          <div className={estilos.modalRankingCabecera}>
            <div>
              <h2
                id="titulo-modal-ranking"
                className={estilos.modalRankingTitulo}
              >
                Ranking completo de técnicos
              </h2>
              <p className={estilos.modalRankingSubtitulo}>
                {rankingTecnicosOrdenado.length}{" "}
                {rankingTecnicosOrdenado.length === 1 ? "técnico" : "técnicos"}{" "}
                ·{" "}
                {
                  rankingTecnicosOrdenado.filter(
                    (t) => t.tareasAsignadasPeriodo > 0,
                  ).length
                }{" "}
                con asignaciones en el período
              </p>
            </div>
            <button
              type="button"
              className={estilos.botonCerrarModalRanking}
              onClick={() => setModalRankingAbierto(false)}
              aria-label="Cerrar modal de técnicos"
            >
              <X size={18} />
            </button>
          </div>

          <div className={estilos.modalRankingBarraHerramientas}>
            <input
              type="search"
              className={estilos.inputBusquedaRanking}
              placeholder="Buscar por nombre o legajo..."
              aria-label="Buscar técnico"
              value={busquedaRanking}
              onChange={(e) => setBusquedaRanking(e.target.value)}
            />
          </div>

          <div className={estilos.modalRankingCuerpoTabla}>
            {esMovil ? (
              <div className={estilos.modalListaMovil}>
                {tecnicosModal.map((tec) => {
                  const posicion = obtenerPosicionRanking(tec);
                  const esTop3 = posicion <= 3 && tec.tareasAsignadasPeriodo > 0;
                  let clasePill = estilos.pillCumplimientoMock;
                  if (tec.tasaCumplimiento >= 90) {
                    clasePill = `${estilos.pillCumplimientoMock} ${estilos.pillCumplimientoOk}`;
                  } else if (tec.tasaCumplimiento < 80) {
                    clasePill = `${estilos.pillCumplimientoMock} ${estilos.pillCumplimientoWarn}`;
                  }

                  return (
                    <button
                      key={tec.legajo}
                      type="button"
                      className={`${estilos.modalCardTecnicoMovil} ${
                        tec.tareasAsignadasPeriodo === 0 ? estilos.filaTecnicoIdle : ""
                      }`}
                      onClick={() => abrirFichaTecnico(tec)}
                    >
                      <div className={estilos.modalCardCabeceraMovil}>
                        <div className={estilos.modalCardIdentidadMovil}>
                          <span
                            className={`${estilos.badgePosicionMock} ${
                              esTop3 ? estilos.badgePosicionMockTop : ""
                            }`}
                          >
                            {posicion}
                          </span>
                          <div className={estilos.textosQuienMock}>
                            <span className={estilos.nombreQuienMock}>{tec.nombre}</span>
                            <small className={estilos.legajoQuienMock}>Legajo #{tec.legajo}</small>
                          </div>
                        </div>
                        {tec.tareasAsignadasPeriodo > 0 ? (
                          <span className={clasePill}>{tec.tasaCumplimiento}%</span>
                        ) : (
                          <span className={estilos.textoSinTiempos}>—</span>
                        )}
                      </div>

                      <div className={estilos.modalCardMetricasMovil}>
                        <div className={estilos.modalCardMetricaItem}>
                          <span className={estilos.modalCardMetricaLabel}>TIEMPO / TAREA</span>
                          <span className={estilos.modalCardMetricaValor}>
                            {tec.horasPromedioTarea > 0
                              ? `${formatearNumero(tec.horasPromedioTarea, 1)} h`
                              : "s/t"}
                          </span>
                        </div>
                        <div className={estilos.modalCardMetricaItem}>
                          <span className={estilos.modalCardMetricaLabel}>DEMORA INICIO</span>
                          <span className={estilos.modalCardMetricaValor}>
                            {tec.conteoTareasConDemoraInicio > 0
                              ? `${formatearNumero(tec.horasPromedioDemoraInicio, 1)} h`
                              : "s/t"}
                          </span>
                        </div>
                        <div className={estilos.modalCardMetricaItem}>
                          <span className={estilos.modalCardMetricaLabel}>COMPLETADAS</span>
                          <span className={estilos.modalCardMetricaValor}>
                            {tec.tareasCompletadasPeriodo}/{tec.tareasAsignadasPeriodo}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}

                {tecnicosModal.length === 0 && (
                  <div className={estilos.estadoVacioTablaModal}>
                    Ningún técnico coincide con la búsqueda.
                  </div>
                )}
              </div>
            ) : (
              <table className={estilos.modalTabla}>
                <thead>
                  <tr>
                    <th className={estilos.celdaCentro}>#</th>
                    {renderCabeceraOrdenable("tecnico", "Técnico")}
                    {renderCabeceraOrdenable("tiempo", "Tiempo por tarea")}
                    {renderCabeceraOrdenable("demoraInicio", "Demora en inicio")}
                    {renderCabeceraOrdenable("cumplimiento", "Cumplimiento")}
                    {renderCabeceraOrdenable("completadas", "Completadas")}
                  </tr>
                </thead>
                <tbody>
                  {tecnicosModal.map((tec) => {
                    const posicion = obtenerPosicionRanking(tec);
                    return renderFilaTecnicoModal(
                      tec,
                      posicion,
                      posicion <= 3,
                      tec.tareasAsignadasPeriodo === 0,
                    );
                  })}

                  {tecnicosModal.length === 0 && (
                    <tr>
                      <td colSpan={6} className={estilos.estadoVacioTablaModal}>
                        Ningún técnico coincide con la búsqueda.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>

          <div className={estilos.modalRankingPie}>
            <span>
              {tecnicosModal.length} de {rankingTecnicosOrdenado.length}{" "}
              técnicos
            </span>
          </div>
        </Modal>
      </div>
    </main>
  );
};
