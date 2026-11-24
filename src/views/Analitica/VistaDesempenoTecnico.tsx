import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  LabelList,
} from 'recharts';
import {
  Activity,
  Timer,
  Info,
  Hourglass,
  CheckCircle2,
  TrendingUp,
  TrendingDown,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  Check,
  PauseCircle,
  ClipboardList,
  Inbox,
  ArrowUp,
  ArrowDown,
  ChevronsUpDown,
  X,
  SlidersHorizontal,
} from 'lucide-react';
import { useAutenticacion } from '../../context/ContextoAutenticacion';
import { supabaseCliente } from '../../lib/supabaseCliente';
import { CuboAnimado } from '../../components/CuboAnimado';
import { Modal } from '../../components/Modal';
import { ModalFiltros } from '../../components/ModalFiltros';
import { GrupoFiltro, ValoresFiltro } from '../../lib/utilsFiltros';
import { useEsMovil } from '../../hooks/useEsMovil';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { SelectorPeriodoAnalitica } from '../../components/SelectorPeriodoAnalitica';
import { ModalDetalleTareaTecnico } from '../TareasTecnico/ModalDetalleTareaTecnico';
import { TareaTecnico } from '../../types/tareaTecnico';
import { EstadoLineaTarea, EstadoOR, PrioridadOR } from '../../types/or';
import { coincideBusqueda } from '../../lib/utilsBusqueda';
import {
  PeriodoMeses,
  RangoFechaPersonalizado,
  OpcionFiltroSimple,
} from './tiposAnalitica';
import { normalizarRelacionUnica } from './calculosAnalitica';
import { obtenerFechaLocalISO } from '../../lib/utilsFechas';
import estilos from './VistaDesempenoTecnico.module.css';

const COLOR_PRIMARIO_BRILLANTE = '#3cc2c2';
const COLOR_BARRA_SECUNDARIA = '#e6efef';
const COLOR_VERDE_MEJOR = '#34d399';
const COLOR_NARANJA_MAYOR = '#c9754f';
const COLOR_GRIS_EQUIPO = '#8ba3a6';
const COLOR_LINEA = '#1b383c';
const COLOR_BLANCO = '#ffffff';
const LIMITE_HISTORIAL_VISIBLE = 5;

const MESES_CORTOS = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

const MS_POR_DIA = 24 * 60 * 60 * 1000;

const estaEnRangoISO = (dia: string, desde: string, hasta: string): boolean =>
  dia !== '' && dia >= desde && dia <= hasta;

const tieneMotivoSuspensionReal = (motivo: string | null | undefined): boolean => {
  if (!motivo) return false;
  return motivo
    .split('\n')
    .some((linea) => {
      const limpia = linea.trim();
      return (
        limpia.length > 0 &&
        !limpia.startsWith('Cancelación') &&
        !/^\[[^\]]+\]\s*Reanudada$/i.test(limpia)
      );
    });
};

const tieneReapertura = (motivo: string | null | undefined): boolean =>
  Boolean(motivo && motivo.trim().length > 0);

const parsearTimestampEntradaMotivo = (entrada: string, anioReferencia: number): number | null => {
  const match = entrada.match(/^\[(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s+(.*?)\]/);
  if (!match) return null;

  const dia = parseInt(match[1], 10);
  const mes = parseInt(match[2], 10) - 1;
  const anioRaw = match[3] ? parseInt(match[3], 10) : anioReferencia;
  const anio = anioRaw < 100 ? 2000 + anioRaw : anioRaw;
  const parteHora = match[4].trim();

  const esPM = /p\.?\s*m\.?/i.test(parteHora);
  const esAM = /a\.?\s*m\.?/i.test(parteHora);
  const horaLimpia = parteHora.replace(/[^\d:]/g, '');
  const [hStr, mStr] = horaLimpia.split(':');
  let horas = parseInt(hStr || '0', 10);
  const minutos = parseInt(mStr || '0', 10);

  if (esPM && horas < 12) horas += 12;
  if (esAM && horas === 12) horas = 0;

  const fecha = new Date(anio, mes, dia, horas, minutos);
  return Number.isNaN(fecha.getTime()) ? null : fecha.getTime();
};

const calcularHorasPerdidasSuspension = (
  motivoSuspension: string | null | undefined,
  fechaReferenciaISO: string | null | undefined
): number | null => {
  if (!tieneMotivoSuspensionReal(motivoSuspension)) return 0;

  const anioRef = fechaReferenciaISO
    ? new Date(fechaReferenciaISO).getFullYear() || new Date().getFullYear()
    : new Date().getFullYear();

  const lineas = (motivoSuspension || '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !l.startsWith('Cancelación'));

  let inicioSuspensionMs: number | null = null;
  let totalHoras = 0;
  let paresCalculados = 0;

  lineas.forEach((linea) => {
    const esReanudacion = /^\[[^\]]+\]\s*Reanudada$/i.test(linea);
    const ts = parsearTimestampEntradaMotivo(linea, anioRef);
    if (ts === null) return;

    if (!esReanudacion) {
      if (inicioSuspensionMs === null) {
        inicioSuspensionMs = ts;
      }
    } else if (inicioSuspensionMs !== null) {
      const diffHoras = Math.max(0, (ts - inicioSuspensionMs) / (1000 * 60 * 60));
      if (diffHoras <= 8760) {
        totalHoras += diffHoras;
        paresCalculados += 1;
      }
      inicioSuspensionMs = null;
    }
  });

  if (paresCalculados === 0) return null;
  return Number(totalHoras.toFixed(1));
};

const formatearFechaHoraTabla = (iso: string | null | undefined): string => {
  if (!iso) return '—';
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '—';
  return fecha.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  });
};

const axisTick = { fill: '#8ba3a6', fontSize: 11, fontFamily: "'JetBrains Mono', monospace" };

type ColumnaOrdenHistorial =
  | 'tarea'
  | 'especialidad'
  | 'fechaFin'
  | 'demoraInicio'
  | 'duracion'
  | 'tiempoSuspension'
  | 'reabierta';

interface RegistroEquipoRelacion {
  EQP_ID: number;
  EQP_nombre: string;
  EQP_modelo?: string | null;
  EQP_marca?: string | null;
  TEQ_ID?: number | null;
  Tipo_Equipo?: { TEQ_ID: number; TEQ_nombre: string } | { TEQ_ID: number; TEQ_nombre: string }[] | null;
  Ubicacion?: {
    UBI_piso?: number | string | null;
    UBI_oficina?: string | null;
    Edificio?: { ED_nombre: string } | { ED_nombre: string }[] | null;
  } | {
    UBI_piso?: number | string | null;
    UBI_oficina?: string | null;
    Edificio?: { ED_nombre: string } | { ED_nombre: string }[] | null;
  }[] | null;
}

interface RegistroORRelacion {
  OR_ID?: number;
  PLMNTPR_ID: number | null;
  OR_descripcion?: string | null;
  OR_estado: number;
  OR_prioridad?: number;
  OR_fecha_alta: string;
  OR_fecha_programada?: string | null;
  OR_fecha_fin: string | null;
  EQUIPO_ID?: number;
  Equipo?: RegistroEquipoRelacion | RegistroEquipoRelacion[] | null;
}

interface RegistroTareaGenRelacion {
  TAR_ID: number;
  TAR_nombre?: string;
  TAR_descripcion?: string | null;
  ESP_ID: number;
  Especialidad?: {
    ESP_ID: number;
    ESP_nombre: string;
    ESP_icono?: string | null;
  } | {
    ESP_ID: number;
    ESP_nombre: string;
    ESP_icono?: string | null;
  }[] | null;
}

interface RegistroLineaTareaPropiaCrudo {
  OR_ID: number;
  LINTAR_NRO: number | string;
  TAR_ID: number | null;
  TEC_LEG: number | null;
  LINTAR_fecha_hr_ini_real: string | null;
  LINTAR_fecha_hr_fin_real: string | null;
  LINTAR_estado: number;
  LINTAR_activo: boolean;
  LINTAR_motivo_suspension?: string | null;
  LINTAR_motivo_reapertura?: string | null;
  OR?: RegistroORRelacion | RegistroORRelacion[] | null;
  Tarea_Generica?: RegistroTareaGenRelacion | RegistroTareaGenRelacion[] | null;
}

interface RegistroLineaEquipoCrudo {
  OR_ID: number;
  TAR_ID: number | null;
  TEC_LEG: number | null;
  LINTAR_fecha_hr_ini_real: string | null;
  LINTAR_fecha_hr_fin_real: string | null;
  LINTAR_estado: number;
  LINTAR_activo: boolean;
  OR?: {
    OR_estado: number;
    OR_fecha_alta: string;
    OR_fecha_fin: string | null;
  } | {
    OR_estado: number;
    OR_fecha_alta: string;
    OR_fecha_fin: string | null;
  }[] | null;
  Tarea_Generica?: {
    TAR_ID: number;
    ESP_ID: number;
  } | {
    TAR_ID: number;
    ESP_ID: number;
  }[] | null;
}

interface TareaGenericaCatalogoItem {
  id: string;
  nombre: string;
  especialidadId: string;
}

interface SerieMensualTecnico {
  claveMes: string;
  etiquetaMes: string;
  tareasAsignadas: number;
  tareasCompletadas: number;
  horasRegistradas: number;
}

interface TiempoTipoTareaItem {
  id: string;
  nombre: string;
  nombreCorto: string;
  especialidadNombre: string;
  horasPromedio: number;
  horasPromedioEquipo: number;
  conteoConTiempo: number;
}

interface ItemHistorialTareaCompletada {
  clave: string;
  orId: number;
  nombreTarea: string;
  especialidadNombre: string;
  fechaInicio: string | null;
  fechaInicioMs: number;
  fechaFin: string | null;
  fechaFinMs: number;
  demoraInicioHoras: number | null;
  duracionHoras: number | null;
  tiempoSuspensionHoras: number | null;
  fueReabierta: boolean;
  tareaDetalle: TareaTecnico;
}

function mapearLineaATareaTecnico(fila: RegistroLineaTareaPropiaCrudo): TareaTecnico {
  const orData = normalizarRelacionUnica(fila.OR);
  const eqData = orData ? normalizarRelacionUnica(orData.Equipo) : null;
  const ubiData = eqData ? normalizarRelacionUnica(eqData.Ubicacion) : null;
  const edData = ubiData ? normalizarRelacionUnica(ubiData.Edificio) : null;
  const tipoEqData = eqData ? normalizarRelacionUnica(eqData.Tipo_Equipo) : null;
  const tarData = normalizarRelacionUnica(fila.Tarea_Generica);
  const espData = tarData ? normalizarRelacionUnica(tarData.Especialidad) : null;

  const ubicacionTexto =
    [
      edData?.ED_nombre || '',
      ubiData?.UBI_piso !== undefined && ubiData?.UBI_piso !== null
        ? `Piso ${ubiData.UBI_piso}`
        : '',
      ubiData?.UBI_oficina ? `Of. ${ubiData.UBI_oficina}` : '',
    ]
      .filter(Boolean)
      .join(' - ') || 'Sin ubicación registrada';

  let motivoSuspensionLimpio: string | null = null;
  if (fila.LINTAR_motivo_suspension) {
    const lineasValidas = fila.LINTAR_motivo_suspension
      .split('\n')
      .filter((l) => !l.trim().startsWith('Cancelación'));
    motivoSuspensionLimpio = lineasValidas.length > 0 ? lineasValidas.join('\n') : null;
  }

  return {
    orId: fila.OR_ID,
    lintarNro: fila.LINTAR_NRO,
    tarId: fila.TAR_ID,
    tarNombre: tarData?.TAR_nombre || `Tarea #${fila.TAR_ID || fila.LINTAR_NRO}`,
    tarDescripcion: tarData?.TAR_descripcion || null,
    especialidadId: espData?.ESP_ID ?? null,
    especialidadNombre: espData?.ESP_nombre ?? null,
    especialidadIcono: espData?.ESP_icono ?? null,
    equipoId: orData?.EQUIPO_ID || eqData?.EQP_ID || 0,
    equipoNombre: eqData?.EQP_nombre || `Equipo #${orData?.EQUIPO_ID || 'S/N'}`,
    equipoModelo: eqData?.EQP_modelo || null,
    equipoMarca: eqData?.EQP_marca || null,
    tipoEquipoId: tipoEqData?.TEQ_ID ?? eqData?.TEQ_ID ?? null,
    tipoEquipoNombre: tipoEqData?.TEQ_nombre ?? null,
    ubicacionTexto,
    orDescripcion: orData?.OR_descripcion || '',
    orPrioridad: (orData?.OR_prioridad ?? 1) as PrioridadOR,
    orEstado: Number(orData?.OR_estado ?? 0) as EstadoOR,
    lintarEstado: Number(fila.LINTAR_estado ?? 0) as EstadoLineaTarea,
    orFechaAlta: orData?.OR_fecha_alta ?? null,
    fechaInicioReal: fila.LINTAR_fecha_hr_ini_real,
    fechaFinReal: fila.LINTAR_fecha_hr_fin_real,
    motivoReapertura: fila.LINTAR_motivo_reapertura ?? null,
    motivoSuspension: motivoSuspensionLimpio,
    motivoCancelacion: null,
    activo: fila.LINTAR_activo,
  };
}

function formatearNumero(valor: number, decimales = 0): string {
  return Number(valor || 0).toLocaleString('es-AR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

function calcularDeltaPorcentual(actual: number, anterior: number): number | null {
  if (anterior === 0) {
    return actual === 0 ? 0 : null;
  }
  return Number((((actual - anterior) / anterior) * 100).toFixed(1));
}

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

function useContadorAnimado(objetivo: number, reducir: boolean, duracionMs = 650): number {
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

interface SelectorDesplegableProps {
  prefijo: string;
  etiquetaCategoria: string;
  valor: string;
  valorPorDefecto: string;
  opciones: { valor: string; texto: string }[];
  alCambiar: (nuevoValor: string) => void;
}

const SelectorDesplegable: React.FC<SelectorDesplegableProps> = ({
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
      if (contenedorRef.current && !contenedorRef.current.contains(evento.target as Node)) {
        setAbierto(false);
      }
    };
    document.addEventListener('mousedown', manejarClickFuera);
    return () => document.removeEventListener('mousedown', manejarClickFuera);
  }, [abierto]);

  const opcionSeleccionada = opciones.find((op) => op.valor === valor) || opciones[0];
  const estaActivo = valor !== valorPorDefecto;

  return (
    <div className={estilos.contenedorDropdownFiltro} ref={contenedorRef}>
      <button
        type="button"
        className={`${estilos.botonDropdownFiltro} ${
          estaActivo || abierto ? estilos.botonDropdownFiltroActivo : ''
        }`}
        onClick={() => setAbierto((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={abierto}
        title={`${etiquetaCategoria}: ${opcionSeleccionada?.texto || ''}`}
      >
        <span className={estilos.contenidoBotonDropdown}>
          <span className={estilos.prefijoDropdown}>{prefijo}:</span>
          <span className={estilos.textoBotonDropdown}>
            {opcionSeleccionada?.texto || etiquetaCategoria}
          </span>
        </span>
        <ChevronDown
          size={13}
          className={`${estilos.flechaDropdown} ${abierto ? estilos.flechaDropdownAbierta : ''}`}
        />
      </button>

      {abierto && (
        <div className={estilos.menuDropdownFiltro} role="listbox">
          <div className={estilos.encabezadoMenuDropdown}>{etiquetaCategoria}</div>
          {opciones.map((op) => {
            const seleccionada = op.valor === valor;
            return (
              <button
                key={op.valor}
                type="button"
                role="option"
                aria-selected={seleccionada}
                className={`${estilos.opcionDropdownFiltro} ${
                  seleccionada ? estilos.opcionDropdownActiva : ''
                }`}
                onClick={() => {
                  alCambiar(op.valor);
                  setAbierto(false);
                }}
              >
                <span className={estilos.textoOpcionDropdown}>{op.texto}</span>
                {seleccionada && <Check size={13} className={estilos.iconoCheckDropdown} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface BadgeDeltaProps {
  delta: number | null | undefined;
  mejorSiBaja?: boolean;
}

const BadgeVariacionDelta: React.FC<BadgeDeltaProps> = ({ delta, mejorSiBaja = false }) => {
  if (delta === null || delta === undefined) {
    return (
      <span className={estilos.badgeDeltaNeutro} title="Sin datos en el período anterior para comparar">
        <span>Sin base previa</span>
      </span>
    );
  }

  if (delta === 0) {
    return (
      <span className={estilos.badgeDeltaNeutro}>
        <span>0%</span>
        <span className={estilos.deltaSufijo}>vs. período ant.</span>
      </span>
    );
  }

  const esPositivoNumerico = delta > 0;
  const esFavorable = mejorSiBaja ? !esPositivoNumerico : esPositivoNumerico;
  const clase = esFavorable ? estilos.badgeDeltaPositivo : estilos.badgeDeltaNegativo;
  const signo = esPositivoNumerico ? '+' : '';

  return (
    <span className={clase}>
      {esPositivoNumerico ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
      <span>
        {signo}
        {formatearNumero(delta, 1)}%
      </span>
      <span className={estilos.deltaSufijo}>vs. período ant.</span>
    </span>
  );
};

export const VistaDesempenoTecnico: React.FC = () => {
  const { usuario } = useAutenticacion();
  const esMovil = useEsMovil();
  const reducirAnimaciones = useMovimientoReducido();
  const [modalFiltrosMovilAbierto, setModalFiltrosMovilAbierto] = useState<boolean>(false);

  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [lineasCrudas, setLineasCrudas] = useState<RegistroLineaTareaPropiaCrudo[]>([]);
  const [lineasEquipoCrudas, setLineasEquipoCrudas] = useState<RegistroLineaEquipoCrudo[]>([]);
  const [especialidadesTecnico, setEspecialidadesTecnico] = useState<OpcionFiltroSimple[]>([]);
  const [catalogoTareasPropias, setCatalogoTareasPropias] = useState<TareaGenericaCatalogoItem[]>([]);

  // Controles de filtro (Período + Especialidades propias + Tipos de tarea propios)
  const [periodo, setPeriodo] = useState<PeriodoMeses>(6);
  const [rangoPersonalizado, setRangoPersonalizado] =
    useState<RangoFechaPersonalizado | null>(null);
  const [filtroEspecialidadId, setFiltroEspecialidadId] = useState<string>('todas');
  const [filtroTareaId, setFiltroTareaId] = useState<string>('todas');

  // Leyenda interactiva en Evolución de mis tareas
  const [ocultosEvolucion, setOcultosEvolucion] = useState<{
    asignadas: boolean;
    completadas: boolean;
  }>({
    asignadas: false,
    completadas: false,
  });

  // Ordenamiento de la tabla historial de tareas completadas
  const [columnaOrdenHistorial, setColumnaOrdenHistorial] =
    useState<ColumnaOrdenHistorial>('fechaFin');
  const [direccionOrdenHistorial, setDireccionOrdenHistorial] = useState<'asc' | 'desc'>('desc');

  // Modal de historial completo y detalle de tarea
  const [modalHistorialAbierto, setModalHistorialAbierto] = useState<boolean>(false);
  const [busquedaHistorialModal, setBusquedaHistorialModal] = useState<string>('');
  const [tareaDetalleSeleccionada, setTareaDetalleSeleccionada] = useState<TareaTecnico | null>(
    null
  );

  const cargarDatosTecnico = useCallback(async () => {
    if (!usuario?.legajo) {
      setEstaCargando(false);
      return;
    }

    setEstaCargando(true);
    try {
      const legajoNum = Number(usuario.legajo);
      const [resLineas, resLineasEquipo, resEspTec] = await Promise.all([
        supabaseCliente
          .from('Linea_Tarea')
          .select(`
            OR_ID,
            LINTAR_NRO,
            TAR_ID,
            TEC_LEG,
            LINTAR_fecha_hr_ini_real,
            LINTAR_fecha_hr_fin_real,
            LINTAR_estado,
            LINTAR_activo,
            LINTAR_motivo_suspension,
            LINTAR_motivo_reapertura,
            OR:OR_ID (
              OR_ID,
              PLMNTPR_ID,
              OR_descripcion,
              OR_estado,
              OR_prioridad,
              OR_fecha_alta,
              OR_fecha_programada,
              OR_fecha_fin,
              EQUIPO_ID,
              Equipo:EQUIPO_ID (
                EQP_ID,
                EQP_nombre,
                EQP_modelo,
                EQP_marca,
                TEQ_ID,
                Tipo_Equipo:TEQ_ID (
                  TEQ_ID,
                  TEQ_nombre
                ),
                Ubicacion:UBI_ID (
                  UBI_piso,
                  UBI_oficina,
                  Edificio:ED_ID (
                    ED_nombre
                  )
                )
              )
            ),
            Tarea_Generica:TAR_ID (
              TAR_ID,
              TAR_nombre,
              TAR_descripcion,
              ESP_ID,
              Especialidad:ESP_ID (
                ESP_ID,
                ESP_nombre,
                ESP_icono
              )
            )
          `)
          .eq('TEC_LEG', legajoNum)
          .eq('LINTAR_activo', true),
        supabaseCliente
          .from('Linea_Tarea')
          .select(`
            OR_ID,
            TAR_ID,
            TEC_LEG,
            LINTAR_fecha_hr_ini_real,
            LINTAR_fecha_hr_fin_real,
            LINTAR_estado,
            LINTAR_activo,
            OR:OR_ID (
              OR_estado,
              OR_fecha_alta,
              OR_fecha_fin
            ),
            Tarea_Generica:TAR_ID (
              TAR_ID,
              ESP_ID
            )
          `)
          .not('TEC_LEG', 'is', null)
          .eq('LINTAR_activo', true),
        supabaseCliente
          .from('Especialidades_Tecnicos')
          .select(`
            ESP_ID,
            ESPTEC_activo,
            Especialidad (
              ESP_ID,
              ESP_nombre
            )
          `)
          .eq('TEC_LEG', legajoNum)
          .eq('ESPTEC_activo', true),
      ]);

      const listaLineas =
        (resLineas.data as unknown as RegistroLineaTareaPropiaCrudo[]) || [];
      setLineasCrudas(listaLineas);

      const listaEquipo =
        (resLineasEquipo.data as unknown as RegistroLineaEquipoCrudo[]) || [];
      setLineasEquipoCrudas(listaEquipo);

      // Solo las especialidades asignadas al técnico
      const mapaEsp = new Map<string, string>();
      if (resEspTec.data) {
        (
          resEspTec.data as unknown as {
            ESP_ID: number;
            Especialidad?:
              | { ESP_ID: number; ESP_nombre: string }
              | { ESP_ID: number; ESP_nombre: string }[]
              | null;
          }[]
        ).forEach((item) => {
          const espObj = normalizarRelacionUnica(item.Especialidad);
          if (espObj?.ESP_nombre && espObj.ESP_ID) {
            mapaEsp.set(String(espObj.ESP_ID), espObj.ESP_nombre);
          }
        });
      }

      // Asegurar que si el técnico tiene tareas asignadas con especialidad, también se consideren
      listaLineas.forEach((lin) => {
        const tarObj = normalizarRelacionUnica(lin.Tarea_Generica);
        const espObj = tarObj ? normalizarRelacionUnica(tarObj.Especialidad) : null;
        if (espObj?.ESP_ID && espObj.ESP_nombre) {
          mapaEsp.set(String(espObj.ESP_ID), espObj.ESP_nombre);
        }
      });

      const listaEspOpciones = Array.from(mapaEsp.entries())
        .map(([id, nombre]) => ({ id, nombre }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre));
      setEspecialidadesTecnico(listaEspOpciones);

      // Cargar únicamente las tareas genéricas correspondientes a las especialidades del técnico
      const idsEspPropias = listaEspOpciones
        .map((e) => Number(e.id))
        .filter((n) => !Number.isNaN(n) && n > 0);
      const mapaTareas = new Map<string, TareaGenericaCatalogoItem>();

      if (idsEspPropias.length > 0) {
        const { data: dataTareasGen } = await supabaseCliente
          .from('Tarea_Generica')
          .select('TAR_ID, TAR_nombre, ESP_ID')
          .eq('TAR_activo', true)
          .in('ESP_ID', idsEspPropias)
          .order('TAR_nombre', { ascending: true });

        ((dataTareasGen as { TAR_ID: number; TAR_nombre: string; ESP_ID: number }[]) || []).forEach((t) => {
          mapaTareas.set(String(t.TAR_ID), {
            id: String(t.TAR_ID),
            nombre: t.TAR_nombre,
            especialidadId: String(t.ESP_ID),
          });
        });
      }

      // También incorporar tareas de sus líneas asignadas pertenecientes a sus especialidades
      listaLineas.forEach((lin) => {
        const tarObj = normalizarRelacionUnica(lin.Tarea_Generica);
        if (tarObj?.TAR_ID && tarObj.TAR_nombre && tarObj.ESP_ID) {
          if (mapaEsp.has(String(tarObj.ESP_ID))) {
            mapaTareas.set(String(tarObj.TAR_ID), {
              id: String(tarObj.TAR_ID),
              nombre: tarObj.TAR_nombre,
              especialidadId: String(tarObj.ESP_ID),
            });
          }
        }
      });

      const listaCatalogo = Array.from(mapaTareas.values()).sort((a, b) =>
        a.nombre.localeCompare(b.nombre)
      );
      setCatalogoTareasPropias(listaCatalogo);
    } catch (err) {
      console.error('Error al cargar desempeño del técnico:', err);
    } finally {
      setEstaCargando(false);
    }
  }, [usuario?.legajo]);

  useEffect(() => {
    cargarDatosTecnico();
  }, [cargarDatosTecnico]);

  // Opciones dinámicas para el filtro de Tipo de tarea (solo de las especialidades del técnico)
  const opcionesTiposTarea = useMemo<OpcionFiltroSimple[]>(() => {
    return catalogoTareasPropias
      .filter((t) => filtroEspecialidadId === 'todas' || t.especialidadId === filtroEspecialidadId)
      .map((t) => ({ id: t.id, nombre: t.nombre }));
  }, [catalogoTareasPropias, filtroEspecialidadId]);

  // Procesamiento reactivo de métricas propias, promedios del equipo por tarea e historial completado
  const datosProcesados = useMemo(() => {
    const ahora = new Date();
    const anioActual = ahora.getFullYear();
    const mesActualIdx = ahora.getMonth();

    const rangoActivo =
      periodo === 'personalizado' && rangoPersonalizado ? rangoPersonalizado : null;
    const cantidadMeses = typeof periodo === 'number' ? periodo : 6;

    const clavesActuales: { clave: string; etiqueta: string }[] = [];
    const clavesPreviasSet = new Set<string>();

    let desdePrevioISO = '';
    let hastaPrevioISO = '';

    if (rangoActivo) {
      const claveHoy = `${anioActual}-${String(mesActualIdx + 1).padStart(2, '0')}`;
      const [anioD, mesD] = rangoActivo.desde.slice(0, 7).split('-').map(Number);
      const [anioH, mesH] = rangoActivo.hasta.slice(0, 7).split('-').map(Number);
      let anioIter = anioD;
      let mesIter = mesD;
      while (anioIter < anioH || (anioIter === anioH && mesIter <= mesH)) {
        const clave = `${anioIter}-${String(mesIter).padStart(2, '0')}`;
        const nombreMes = MESES_CORTOS[mesIter - 1];
        clavesActuales.push({
          clave,
          etiqueta: clave === claveHoy ? `${nombreMes}*` : nombreMes,
        });
        mesIter += 1;
        if (mesIter > 12) {
          mesIter = 1;
          anioIter += 1;
        }
      }

      const msInicio = new Date(`${rangoActivo.desde}T12:00:00`).getTime();
      const msFin = new Date(`${rangoActivo.hasta}T12:00:00`).getTime();
      const diasRango = Math.round((msFin - msInicio) / MS_POR_DIA) + 1;
      hastaPrevioISO = obtenerFechaLocalISO(new Date(msInicio - MS_POR_DIA));
      desdePrevioISO = obtenerFechaLocalISO(new Date(msInicio - diasRango * MS_POR_DIA));
    } else {
      for (let i = cantidadMeses - 1; i >= 0; i--) {
        const d = new Date(anioActual, mesActualIdx - i, 1);
        const clave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const nombreMes = MESES_CORTOS[d.getMonth()];
        clavesActuales.push({
          clave,
          etiqueta: i === 0 ? `${nombreMes}*` : nombreMes,
        });
      }

      for (let i = cantidadMeses * 2 - 1; i >= cantidadMeses; i--) {
        const d = new Date(anioActual, mesActualIdx - i, 1);
        const clave = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        clavesPreviasSet.add(clave);
      }
    }

    const mapaSeriesActual = new Map<string, SerieMensualTecnico>();
    clavesActuales.forEach((c) => {
      mapaSeriesActual.set(c.clave, {
        claveMes: c.clave,
        etiquetaMes: c.etiqueta,
        tareasAsignadas: 0,
        tareasCompletadas: 0,
        horasRegistradas: 0,
      });
    });

    const evaluarVentana = (
      fechaRef: string | null,
      fechaAlta: string | null | undefined
    ): { enActual: boolean; enPrevio: boolean; claveMesRef: string; claveMesAlta: string } => {
      const claveMesRef = (fechaRef || '').slice(0, 7);
      const claveMesAlta = (fechaAlta || '').slice(0, 7);

      if (rangoActivo) {
        const diaRef = (fechaRef || '').slice(0, 10);
        const diaAlta = (fechaAlta || '').slice(0, 10);
        const enActual =
          estaEnRangoISO(diaRef, rangoActivo.desde, rangoActivo.hasta) ||
          estaEnRangoISO(diaAlta, rangoActivo.desde, rangoActivo.hasta);
        const enPrevio =
          !enActual &&
          (estaEnRangoISO(diaRef, desdePrevioISO, hastaPrevioISO) ||
            estaEnRangoISO(diaAlta, desdePrevioISO, hastaPrevioISO));
        return { enActual, enPrevio, claveMesRef, claveMesAlta };
      }

      const enActual = mapaSeriesActual.has(claveMesRef) || mapaSeriesActual.has(claveMesAlta);
      const enPrevio =
        !enActual &&
        (clavesPreviasSet.has(claveMesRef) || clavesPreviasSet.has(claveMesAlta));
      return { enActual, enPrevio, claveMesRef, claveMesAlta };
    };

    // Acumuladores período actual (técnico logueado)
    let totalAsignadasAct = 0;
    let totalCompletadasAct = 0;
    let totalSuspendidasAct = 0;
    let totalReabiertasAct = 0;
    let sumaHorasAct = 0;
    let conteoHorasAct = 0;
    let sumaDemoraInicioAct = 0;
    let conteoDemoraInicioAct = 0;

    // Acumuladores período previo (técnico logueado)
    let totalAsignadasPrev = 0;
    let totalCompletadasPrev = 0;
    let totalSuspendidasPrev = 0;
    let totalReabiertasPrev = 0;
    let sumaHorasPrev = 0;
    let conteoHorasPrev = 0;
    let sumaDemoraInicioPrev = 0;
    let conteoDemoraInicioPrev = 0;

    const mapaTareasGenericas = new Map<
      string,
      {
        id: string;
        nombre: string;
        especialidadNombre: string;
        sumaHoras: number;
        conteoHoras: number;
      }
    >();

    const historialCompletadas: ItemHistorialTareaCompletada[] = [];

    lineasCrudas.forEach((lt) => {
      if (!lt.LINTAR_activo || lt.LINTAR_estado === 4) return;

      const orObj = normalizarRelacionUnica(lt.OR);
      if (orObj?.OR_estado === 3) return;

      const tarObj = normalizarRelacionUnica(lt.Tarea_Generica);
      const espObj = tarObj ? normalizarRelacionUnica(tarObj.Especialidad) : null;
      const espId = String(espObj?.ESP_ID ?? tarObj?.ESP_ID ?? 'gen');
      const espNombre = espObj?.ESP_nombre || 'General';
      const tarId = String(tarObj?.TAR_ID ?? lt.TAR_ID ?? 'sin-id');
      const tarNombre = tarObj?.TAR_nombre || `Tarea #${lt.LINTAR_NRO}`;

      const estaCompletada = lt.LINTAR_estado === 3 || Boolean(lt.LINTAR_fecha_hr_fin_real);
      const fueSuspendida =
        lt.LINTAR_estado === 2 || tieneMotivoSuspensionReal(lt.LINTAR_motivo_suspension);
      const fueReabierta = tieneReapertura(lt.LINTAR_motivo_reapertura);

      // Filtros contextuales
      if (filtroEspecialidadId !== 'todas' && espId !== filtroEspecialidadId) return;
      if (filtroTareaId !== 'todas' && tarId !== filtroTareaId) return;

      const fechaReferencia =
        lt.LINTAR_fecha_hr_fin_real ||
        lt.LINTAR_fecha_hr_ini_real ||
        orObj?.OR_fecha_fin ||
        orObj?.OR_fecha_alta ||
        null;

      const { enActual, enPrevio, claveMesRef, claveMesAlta } = evaluarVentana(
        fechaReferencia,
        orObj?.OR_fecha_alta
      );

      if (!enActual && !enPrevio) return;

      // Duración real de la tarea en horas
      let horasEjecucion: number | null = null;
      if (lt.LINTAR_fecha_hr_ini_real && lt.LINTAR_fecha_hr_fin_real) {
        const tIni = new Date(lt.LINTAR_fecha_hr_ini_real).getTime();
        const tFin = new Date(lt.LINTAR_fecha_hr_fin_real).getTime();
        if (tFin >= tIni) {
          const h = (tFin - tIni) / (1000 * 60 * 60);
          if (h > 0 && h <= 720) {
            horasEjecucion = h;
          }
        }
      }

      // Demora en iniciar la tarea (desde alta o fecha programada de la OR hasta inicio real)
      let horasDemoraInicio: number | null = null;
      if (lt.LINTAR_fecha_hr_ini_real && orObj?.OR_fecha_alta) {
        const fechaBase =
          orObj.OR_fecha_programada &&
          new Date(orObj.OR_fecha_programada).getTime() >
            new Date(orObj.OR_fecha_alta).getTime()
            ? orObj.OR_fecha_programada
            : orObj.OR_fecha_alta;
        const msIni = new Date(lt.LINTAR_fecha_hr_ini_real).getTime();
        const msBase = new Date(fechaBase).getTime();
        if (!Number.isNaN(msIni) && !Number.isNaN(msBase)) {
          const diff = Math.max(0, (msIni - msBase) / (1000 * 60 * 60));
          if (diff <= 8760) {
            horasDemoraInicio = diff;
          }
        }
      }

      if (enActual) {
        totalAsignadasAct += 1;
        if (estaCompletada) totalCompletadasAct += 1;
        if (fueSuspendida) totalSuspendidasAct += 1;
        if (fueReabierta) totalReabiertasAct += 1;

        if (horasEjecucion !== null) {
          sumaHorasAct += horasEjecucion;
          conteoHorasAct += 1;
        }
        if (horasDemoraInicio !== null) {
          sumaDemoraInicioAct += horasDemoraInicio;
          conteoDemoraInicioAct += 1;
        }

        const claveSerie = mapaSeriesActual.has(claveMesRef) ? claveMesRef : claveMesAlta;
        const serieMes = mapaSeriesActual.get(claveSerie);
        if (serieMes) {
          serieMes.tareasAsignadas += 1;
          if (estaCompletada) serieMes.tareasCompletadas += 1;
          if (horasEjecucion !== null) {
            serieMes.horasRegistradas = Number(
              (serieMes.horasRegistradas + horasEjecucion).toFixed(1)
            );
          }
        }

        if (horasEjecucion !== null) {
          if (!mapaTareasGenericas.has(tarId)) {
            mapaTareasGenericas.set(tarId, {
              id: tarId,
              nombre: tarNombre,
              especialidadNombre: espNombre,
              sumaHoras: 0,
              conteoHoras: 0,
            });
          }
          const regTar = mapaTareasGenericas.get(tarId)!;
          regTar.sumaHoras += horasEjecucion;
          regTar.conteoHoras += 1;
        }

        if (estaCompletada) {
          const fechaIniStr = lt.LINTAR_fecha_hr_ini_real || null;
          const fechaFinStr = lt.LINTAR_fecha_hr_fin_real || orObj?.OR_fecha_fin || null;
          const fechaIniMs = fechaIniStr ? new Date(fechaIniStr).getTime() : 0;
          const fechaFinMs = fechaFinStr ? new Date(fechaFinStr).getTime() : 0;

          historialCompletadas.push({
            clave: `${lt.OR_ID}-${lt.LINTAR_NRO}`,
            orId: lt.OR_ID,
            nombreTarea: tarNombre,
            especialidadNombre: espNombre,
            fechaInicio: fechaIniStr,
            fechaInicioMs: Number.isFinite(fechaIniMs) ? fechaIniMs : 0,
            fechaFin: fechaFinStr,
            fechaFinMs: Number.isFinite(fechaFinMs) ? fechaFinMs : 0,
            demoraInicioHoras:
              horasDemoraInicio !== null ? Number(horasDemoraInicio.toFixed(1)) : null,
            duracionHoras:
              horasEjecucion !== null ? Number(horasEjecucion.toFixed(1)) : null,
            tiempoSuspensionHoras: calcularHorasPerdidasSuspension(
              lt.LINTAR_motivo_suspension,
              fechaFinStr || fechaIniStr
            ),
            fueReabierta,
            tareaDetalle: mapearLineaATareaTecnico(lt),
          });
        }
      } else if (enPrevio) {
        totalAsignadasPrev += 1;
        if (estaCompletada) totalCompletadasPrev += 1;
        if (fueSuspendida) totalSuspendidasPrev += 1;
        if (fueReabierta) totalReabiertasPrev += 1;
        if (horasEjecucion !== null) {
          sumaHorasPrev += horasEjecucion;
          conteoHorasPrev += 1;
        }
        if (horasDemoraInicio !== null) {
          sumaDemoraInicioPrev += horasDemoraInicio;
          conteoDemoraInicioPrev += 1;
        }
      }
    });

    // Promedio de horas del equipo POR TIPO DE TAREA en el mismo período y filtros
    const mapaEquipoPorTarea = new Map<string, { sumaHoras: number; conteo: number }>();

    lineasEquipoCrudas.forEach((lt) => {
      if (!lt.LINTAR_activo || lt.LINTAR_estado === 4) return;
      if (!lt.LINTAR_fecha_hr_ini_real || !lt.LINTAR_fecha_hr_fin_real) return;

      const orObj = normalizarRelacionUnica(lt.OR);
      if (orObj?.OR_estado === 3) return;

      const tarObj = normalizarRelacionUnica(lt.Tarea_Generica);
      const espId = String(tarObj?.ESP_ID ?? 'gen');
      const tarId = String(tarObj?.TAR_ID ?? lt.TAR_ID ?? 'sin-id');

      if (filtroEspecialidadId !== 'todas' && espId !== filtroEspecialidadId) return;
      if (filtroTareaId !== 'todas' && tarId !== filtroTareaId) return;

      const fechaRef =
        lt.LINTAR_fecha_hr_fin_real ||
        lt.LINTAR_fecha_hr_ini_real ||
        orObj?.OR_fecha_fin ||
        orObj?.OR_fecha_alta ||
        null;

      const { enActual } = evaluarVentana(fechaRef, orObj?.OR_fecha_alta);
      if (!enActual) return;

      const tIni = new Date(lt.LINTAR_fecha_hr_ini_real).getTime();
      const tFin = new Date(lt.LINTAR_fecha_hr_fin_real).getTime();
      if (tFin >= tIni) {
        const h = (tFin - tIni) / (1000 * 60 * 60);
        if (h > 0 && h <= 720) {
          const actual = mapaEquipoPorTarea.get(tarId) || { sumaHoras: 0, conteo: 0 };
          actual.sumaHoras += h;
          actual.conteo += 1;
          mapaEquipoPorTarea.set(tarId, actual);
        }
      }
    });

    const promedioHorasAct =
      conteoHorasAct > 0 ? Number((sumaHorasAct / conteoHorasAct).toFixed(1)) : 0;
    const promedioHorasPrev =
      conteoHorasPrev > 0 ? Number((sumaHorasPrev / conteoHorasPrev).toFixed(1)) : 0;

    const promedioDemoraInicioAct =
      conteoDemoraInicioAct > 0
        ? Number((sumaDemoraInicioAct / conteoDemoraInicioAct).toFixed(1))
        : 0;
    const promedioDemoraInicioPrev =
      conteoDemoraInicioPrev > 0
        ? Number((sumaDemoraInicioPrev / conteoDemoraInicioPrev).toFixed(1))
        : 0;

    const tieneBasePrevia = totalAsignadasPrev > 0;

    const tareasConTiempos: TiempoTipoTareaItem[] = Array.from(mapaTareasGenericas.values())
      .map((t) => {
        const horasMias =
          t.conteoHoras > 0 ? Number((t.sumaHoras / t.conteoHoras).toFixed(1)) : 0;
        const eqStats = mapaEquipoPorTarea.get(t.id);
        const horasEquipo =
          eqStats && eqStats.conteo > 0
            ? Number((eqStats.sumaHoras / eqStats.conteo).toFixed(1))
            : 0;
        return {
          id: t.id,
          nombre: t.nombre,
          nombreCorto: t.nombre.length > 24 ? `${t.nombre.slice(0, 22)}…` : t.nombre,
          especialidadNombre: t.especialidadNombre,
          horasPromedio: horasMias,
          horasPromedioEquipo: horasEquipo,
          conteoConTiempo: t.conteoHoras,
        };
      })
      .sort((a, b) => b.horasPromedio - a.horasPromedio)
      .slice(0, 6);

    return {
      seriesMensuales: Array.from(mapaSeriesActual.values()),
      resumen: {
        totalAsignadas: totalAsignadasAct,
        totalCompletadas: totalCompletadasAct,
        totalSuspendidas: totalSuspendidasAct,
        totalReabiertas: totalReabiertasAct,
        promedioHorasTarea: promedioHorasAct,
        conteoConTiempo: conteoHorasAct,
        promedioDemoraInicioHoras: promedioDemoraInicioAct,
        conteoConDemoraInicio: conteoDemoraInicioAct,
        deltas: tieneBasePrevia
          ? {
              promedioHoras:
                conteoHorasPrev > 0
                  ? calcularDeltaPorcentual(promedioHorasAct, promedioHorasPrev)
                  : null,
              demoraInicio:
                conteoDemoraInicioPrev > 0
                  ? calcularDeltaPorcentual(promedioDemoraInicioAct, promedioDemoraInicioPrev)
                  : null,
              tareasCompletadas: calcularDeltaPorcentual(
                totalCompletadasAct,
                totalCompletadasPrev
              ),
              tareasSuspendidas: calcularDeltaPorcentual(
                totalSuspendidasAct,
                totalSuspendidasPrev
              ),
              tareasReabiertas: calcularDeltaPorcentual(
                totalReabiertasAct,
                totalReabiertasPrev
              ),
            }
          : null,
      },
      tareasConTiempos,
      historialCompletadas,
    };
  }, [
    lineasCrudas,
    lineasEquipoCrudas,
    periodo,
    rangoPersonalizado,
    filtroEspecialidadId,
    filtroTareaId,
  ]);

  const { seriesMensuales, resumen, tareasConTiempos, historialCompletadas } = datosProcesados;

  // Contadores animados para los 5 KPIs
  const valTiempoMedio = useContadorAnimado(resumen.promedioHorasTarea, reducirAnimaciones);
  const valDemoraInicio = useContadorAnimado(
    resumen.promedioDemoraInicioHoras,
    reducirAnimaciones
  );
  const valCompletadas = useContadorAnimado(resumen.totalCompletadas, reducirAnimaciones);
  const valSuspendidas = useContadorAnimado(resumen.totalSuspendidas, reducirAnimaciones);
  const valReabiertas = useContadorAnimado(resumen.totalReabiertas, reducirAnimaciones);

  // Ordenamiento de la tabla historial de tareas completadas
  const manejarClickOrdenHistorial = (col: ColumnaOrdenHistorial) => {
    if (columnaOrdenHistorial === col) {
      setDireccionOrdenHistorial((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setColumnaOrdenHistorial(col);
      setDireccionOrdenHistorial(col === 'tarea' || col === 'especialidad' ? 'asc' : 'desc');
    }
  };

  const renderCabeceraHistorial = (
    col: ColumnaOrdenHistorial,
    etiqueta: string,
    ocultarMovil = false
  ): React.ReactNode => {
    const activa = columnaOrdenHistorial === col;
    return (
      <th className={ocultarMovil ? estilos.ocultarMovil : undefined}>
        <button
          type="button"
          className={`${estilos.botonCabeceraOrden} ${
            activa ? estilos.botonCabeceraOrdenActivo : ''
          }`}
          onClick={() => manejarClickOrdenHistorial(col)}
        >
          <span>{etiqueta}</span>
          {activa ? (
            direccionOrdenHistorial === 'asc' ? (
              <ArrowUp size={11} />
            ) : (
              <ArrowDown size={11} />
            )
          ) : (
            <ChevronsUpDown size={11} />
          )}
        </button>
      </th>
    );
  };

  const historialOrdenado = useMemo(() => {
    const copia = [...historialCompletadas];
    const factor = direccionOrdenHistorial === 'asc' ? 1 : -1;

    const compararNullable = (a: number | null, b: number | null): number => {
      if (a === null && b === null) return 0;
      if (a === null) return 1;
      if (b === null) return -1;
      return (a - b) * factor;
    };

    return copia.sort((a, b) => {
      switch (columnaOrdenHistorial) {
        case 'tarea':
          return a.nombreTarea.localeCompare(b.nombreTarea) * factor;
        case 'especialidad':
          return a.especialidadNombre.localeCompare(b.especialidadNombre) * factor;
        case 'fechaFin':
          return (a.fechaFinMs - b.fechaFinMs) * factor;
        case 'demoraInicio':
          return compararNullable(a.demoraInicioHoras, b.demoraInicioHoras);
        case 'duracion':
          return compararNullable(a.duracionHoras, b.duracionHoras);
        case 'tiempoSuspension':
          return compararNullable(a.tiempoSuspensionHoras, b.tiempoSuspensionHoras);
        case 'reabierta':
          return ((a.fueReabierta ? 1 : 0) - (b.fueReabierta ? 1 : 0)) * factor;
        default:
          return 0;
      }
    });
  }, [historialCompletadas, columnaOrdenHistorial, direccionOrdenHistorial]);

  const historialFiltradoModal = useMemo(() => {
    if (!busquedaHistorialModal.trim()) return historialOrdenado;
    return historialOrdenado.filter((item) =>
      coincideBusqueda(
        [item.nombreTarea, item.especialidadNombre, `OR ${item.orId}`, `#${item.orId}`],
        busquedaHistorialModal
      )
    );
  }, [historialOrdenado, busquedaHistorialModal]);

  const renderFilaHistorial = (item: ItemHistorialTareaCompletada, enModal = false) => (
    <tr
      key={item.clave}
      className={enModal ? estilos.modalFilaInteractiva : estilos.filaInteractiva}
      onClick={() => setTareaDetalleSeleccionada(item.tareaDetalle)}
      title="Clic para ver el detalle completo de la tarea"
    >
      <td>
        <div className={estilos.celdaTareaHistorial}>
          <span className={estilos.nombreTareaFila}>{item.nombreTarea}</span>
          <span className={estilos.subtextoORHistorial}>
            OR #{String(item.orId).padStart(3, '0')}
          </span>
        </div>
      </td>
      <td className={!enModal ? estilos.ocultarMovil : undefined}>
        <span className={estilos.chipEspecialidadTabla}>{item.especialidadNombre}</span>
      </td>
      <td>
        <span className={estilos.celdaFechaTabla}>
          {formatearFechaHoraTabla(item.fechaFin)}
        </span>
      </td>
      <td className={!enModal ? estilos.ocultarMovil : undefined}>
        {item.demoraInicioHoras !== null ? (
          <span className={estilos.celdaValorTabla}>
            {formatearNumero(item.demoraInicioHoras, 1)} h
          </span>
        ) : (
          <span className={estilos.textoSinTiempos}>—</span>
        )}
      </td>
      <td>
        {item.duracionHoras !== null ? (
          <span className={estilos.celdaValorTabla}>
            {formatearNumero(item.duracionHoras, 1)} h
          </span>
        ) : (
          <span className={estilos.textoSinTiempos}>—</span>
        )}
      </td>
      <td className={!enModal ? estilos.ocultarMovil : undefined}>
        {item.tiempoSuspensionHoras !== null ? (
          item.tiempoSuspensionHoras > 0 ? (
            <span className={estilos.celdaSuspensionAlerta}>
              {formatearNumero(item.tiempoSuspensionHoras, 1)} h
            </span>
          ) : (
            <span className={estilos.textoSinTiempos}>0 h</span>
          )
        ) : (
          <span
            className={estilos.textoSinTiempos}
            title="Esta tarea fue suspendida antes de habilitar el registro de horario de reanudación"
          >
            Sin registro
          </span>
        )}
      </td>
      <td className={!enModal ? estilos.ocultarMovil : undefined}>
        {item.fueReabierta ? (
          <span className={estilos.badgeReabiertaSi}>Sí</span>
        ) : (
          <span className={estilos.badgeReabiertaNo}>No</span>
        )}
      </td>
    </tr>
  );

  const hayFiltrosContextuales =
    filtroEspecialidadId !== 'todas' || filtroTareaId !== 'todas';

  const gruposFiltrosMovil = useMemo<GrupoFiltro[]>(() => {
    const grupos: GrupoFiltro[] = [];
    if (especialidadesTecnico.length > 0) {
      grupos.push({
        id: 'especialidad',
        etiqueta: 'Mis especialidades',
        tipo: 'select',
        opciones: especialidadesTecnico.map((esp) => ({
          valor: esp.id,
          etiqueta: esp.nombre,
        })),
      });
    }
    if (opcionesTiposTarea.length > 0) {
      grupos.push({
        id: 'tarea',
        etiqueta: 'Tipo de tarea',
        tipo: 'select',
        opciones: opcionesTiposTarea.map((tar) => ({
          valor: tar.id,
          etiqueta: tar.nombre,
        })),
      });
    }
    return grupos;
  }, [especialidadesTecnico, opcionesTiposTarea]);

  const valoresFiltrosMovil = useMemo<ValoresFiltro>(
    (): ValoresFiltro => ({
      especialidad: filtroEspecialidadId === 'todas' ? [] : [filtroEspecialidadId],
      tarea: filtroTareaId === 'todas' ? [] : [filtroTareaId],
    }),
    [filtroEspecialidadId, filtroTareaId]
  );

  const cantidadFiltrosMovil =
    (filtroEspecialidadId !== 'todas' ? 1 : 0) + (filtroTareaId !== 'todas' ? 1 : 0);

  const manejarAplicarFiltrosMovil = (nuevos: ValoresFiltro) => {
    const esp = nuevos.especialidad || [];
    const nuevaEsp = esp.length > 0 ? esp[esp.length - 1] : 'todas';
    if (nuevaEsp !== filtroEspecialidadId) {
      setFiltroEspecialidadId(nuevaEsp);
      setFiltroTareaId('todas');
    } else {
      const tar = nuevos.tarea || [];
      setFiltroTareaId(tar.length > 0 ? tar[tar.length - 1] : 'todas');
    }
  };

  const limpiarFiltros = () => {
    setFiltroEspecialidadId('todas');
    setFiltroTareaId('todas');
  };

  if (estaCargando) {
    return (
      <div className={estilos.contenedorCargando}>
        <CuboAnimado size={48} modo="cargando" />
        <span>Cargando métricas de tu desempeño...</span>
      </div>
    );
  }

  return (
    <main className={estilos.areaContenido}>
      <div className={estilos.envoltorioContenido}>
        {/* 1. Cabecera con perfil del usuario */}
        <SeccionCabecera titulo="Mi desempeño" />

        {/* 2. Barra de Filtros Contextuales (Sin botón de exportar ni filtro preventivo/correctivo) */}
        <section
          className={estilos.barraFiltrosContextuales}
          aria-label="Filtros de mi desempeño"
        >
          {esMovil ? (
            <div className={estilos.filaControlesMovil}>
              <SelectorPeriodoAnalitica
                periodo={periodo}
                rangoPersonalizado={rangoPersonalizado}
                alCambiarPeriodo={setPeriodo}
                alCambiarRango={setRangoPersonalizado}
              />

              {gruposFiltrosMovil.length > 0 && (
                <div className={estilos.contenedorFiltrarMovil}>
                  <button
                    type="button"
                    className={`${estilos.botonIconoMovil} ${
                      modalFiltrosMovilAbierto ? estilos.botonIconoMovilActivo : ''
                    }`}
                    onClick={() => setModalFiltrosMovilAbierto(true)}
                    aria-label="Filtrar mi desempeño"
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
              )}
            </div>
          ) : (
            <div className={estilos.grupoFiltrosIzquierda}>
              <SelectorPeriodoAnalitica
                periodo={periodo}
                rangoPersonalizado={rangoPersonalizado}
                alCambiarPeriodo={setPeriodo}
                alCambiarRango={setRangoPersonalizado}
              />

              {/* Filtro Especialidad (solo especialidades propias) */}
              {especialidadesTecnico.length > 0 && (
                <SelectorDesplegable
                  prefijo="Especialidad"
                  etiquetaCategoria="Mis especialidades"
                  valor={filtroEspecialidadId}
                  valorPorDefecto="todas"
                  opciones={[
                    { valor: 'todas', texto: 'Todas' },
                    ...especialidadesTecnico.map((esp) => ({
                      valor: esp.id,
                      texto: esp.nombre,
                    })),
                  ]}
                  alCambiar={(val) => {
                    setFiltroEspecialidadId(val);
                    setFiltroTareaId('todas');
                  }}
                />
              )}

              {/* Filtro Tipo de tarea (solo tareas de mis especialidades) */}
              {opcionesTiposTarea.length > 0 && (
                <SelectorDesplegable
                  prefijo="Tipo de tarea"
                  etiquetaCategoria="Tipo de tarea"
                  valor={filtroTareaId}
                  valorPorDefecto="todas"
                  opciones={[
                    { valor: 'todas', texto: 'Todos' },
                    ...opcionesTiposTarea.map((tar) => ({
                      valor: tar.id,
                      texto: tar.nombre,
                    })),
                  ]}
                  alCambiar={setFiltroTareaId}
                />
              )}

              {hayFiltrosContextuales && (
                <button
                  type="button"
                  className={estilos.botonLimpiarFiltros}
                  onClick={limpiarFiltros}
                  title="Restablecer filtros"
                >
                  <RotateCcw size={12} />
                  <span>Limpiar</span>
                </button>
              )}
            </div>
          )}
        </section>

        {esMovil && gruposFiltrosMovil.length > 0 && (
          <ModalFiltros
            estaAbierto={modalFiltrosMovilAbierto}
            titulo="Filtrar mi desempeño"
            grupos={gruposFiltrosMovil}
            valores={valoresFiltrosMovil}
            valoresIniciales={{ especialidad: [], tarea: [] }}
            alCerrar={() => setModalFiltrosMovilAbierto(false)}
            alAplicar={manejarAplicarFiltrosMovil}
          />
        )}

        {/* 3. Fila de 5 KPIs de Desempeño Personal */}
        <section className={estilos.gridKpis} aria-label="Indicadores clave de mi desempeño">
          {/* KPI 1: Promedio de horas por tarea */}
          <div className={estilos.tarjetaKpi}>
            <div className={estilos.kpiCabecera}>
              <span className={estilos.kpiEtiqueta}>
                Tiempo medio por{' '}
                <span className={estilos.kpiNoWrap}>
                  tarea
                  <span
                    className={estilos.kpiBotonInfo}
                    tabIndex={0}
                    role="button"
                    aria-label="Información sobre tiempo medio por tarea"
                  >
                    <Info size={12} />
                    <span className={estilos.kpiTooltipTexto} role="tooltip">
                      <span className={estilos.kpiTooltipTitulo}>Tiempo por tarea</span>
                      <span className={estilos.kpiTooltipCuerpo}>
                        Promedio de horas reales que te llevó ejecutar cada tarea finalizada con registro de inicio y fin en el período.
                      </span>
                    </span>
                  </span>
                </span>
              </span>
              <Timer size={16} className={estilos.kpiIcono} />
            </div>
            <div className={estilos.kpiCifraWrapper}>
              <span className={estilos.kpiNumero}>
                {resumen.conteoConTiempo > 0 ? formatearNumero(valTiempoMedio, 1) : '—'}
              </span>
              <span className={estilos.kpiUnidad}>
                {resumen.conteoConTiempo > 0 ? 'h / tarea' : 'sin tiempos'}
              </span>
            </div>
            <div className={estilos.kpiPieFila}>
              <BadgeVariacionDelta delta={resumen.deltas?.promedioHoras} mejorSiBaja={true} />
            </div>
          </div>

          {/* KPI 2: Promedio de demora al iniciar */}
          <div className={estilos.tarjetaKpi}>
            <div className={estilos.kpiCabecera}>
              <span className={estilos.kpiEtiqueta}>
                Demora media en{' '}
                <span className={estilos.kpiNoWrap}>
                  iniciar
                  <span
                    className={estilos.kpiBotonInfo}
                    tabIndex={0}
                    role="button"
                    aria-label="Información sobre demora media en iniciar tareas"
                  >
                    <Info size={12} />
                    <span className={estilos.kpiTooltipTexto} role="tooltip">
                      <span className={estilos.kpiTooltipTitulo}>Demora en inicio</span>
                      <span className={estilos.kpiTooltipCuerpo}>
                        Tiempo promedio transcurrido desde el alta o fecha programada de la orden de reparación hasta que iniciaste la tarea.
                      </span>
                    </span>
                  </span>
                </span>
              </span>
              <Hourglass size={16} className={estilos.kpiIcono} />
            </div>
            <div className={estilos.kpiCifraWrapper}>
              <span className={estilos.kpiNumero}>
                {resumen.conteoConDemoraInicio > 0 ? formatearNumero(valDemoraInicio, 1) : '—'}
              </span>
              <span className={estilos.kpiUnidad}>
                {resumen.conteoConDemoraInicio > 0 ? 'h prom.' : 'sin registros'}
              </span>
            </div>
            <div className={estilos.kpiPieFila}>
              <BadgeVariacionDelta delta={resumen.deltas?.demoraInicio} mejorSiBaja={true} />
            </div>
          </div>

          {/* KPI 3: Cantidad de tareas terminadas */}
          <div className={estilos.tarjetaKpi}>
            <div className={estilos.kpiCabecera}>
              <span className={estilos.kpiEtiqueta}>
                Tareas{' '}
                <span className={estilos.kpiNoWrap}>
                  terminadas
                  <span
                    className={estilos.kpiBotonInfo}
                    tabIndex={0}
                    role="button"
                    aria-label="Información sobre tareas terminadas"
                  >
                    <Info size={12} />
                    <span className={estilos.kpiTooltipTexto} role="tooltip">
                      <span className={estilos.kpiTooltipTitulo}>Tareas terminadas</span>
                      <span className={estilos.kpiTooltipCuerpo}>
                        Total de tareas que ejecutaste y finalizaste durante el período seleccionado ({resumen.totalCompletadas} de {resumen.totalAsignadas} asignadas).
                      </span>
                    </span>
                  </span>
                </span>
              </span>
              <CheckCircle2 size={16} className={estilos.kpiIcono} />
            </div>
            <div className={estilos.kpiCifraWrapper}>
              <span className={estilos.kpiNumero}>{formatearNumero(valCompletadas)}</span>
              <span className={estilos.kpiUnidad}>
                de {formatearNumero(resumen.totalAsignadas)} tareas
              </span>
            </div>
            <div className={estilos.kpiPieFila}>
              <BadgeVariacionDelta
                delta={resumen.deltas?.tareasCompletadas}
                mejorSiBaja={false}
              />
            </div>
          </div>

          {/* KPI 4: Cantidad de tareas suspendidas */}
          <div className={estilos.tarjetaKpi}>
            <div className={estilos.kpiCabecera}>
              <span className={estilos.kpiEtiqueta}>
                Tareas{' '}
                <span className={estilos.kpiNoWrap}>
                  suspendidas
                  <span
                    className={estilos.kpiBotonInfo}
                    tabIndex={0}
                    role="button"
                    aria-label="Información sobre tareas suspendidas"
                  >
                    <Info size={12} />
                    <span className={estilos.kpiTooltipTexto} role="tooltip">
                      <span className={estilos.kpiTooltipTitulo}>Tareas suspendidas</span>
                      <span className={estilos.kpiTooltipCuerpo}>
                        Cantidad de tareas asignadas a vos que fueron o permanecen suspendidas durante el período seleccionado.
                      </span>
                    </span>
                  </span>
                </span>
              </span>
              <PauseCircle size={16} className={estilos.kpiIcono} />
            </div>
            <div className={estilos.kpiCifraWrapper}>
              <span className={estilos.kpiNumero}>{formatearNumero(valSuspendidas)}</span>
              <span className={estilos.kpiUnidad}>
                {resumen.totalSuspendidas === 1 ? 'suspensión' : 'suspensiones'}
              </span>
            </div>
            <div className={estilos.kpiPieFila}>
              <BadgeVariacionDelta
                delta={resumen.deltas?.tareasSuspendidas}
                mejorSiBaja={true}
              />
            </div>
          </div>

          {/* KPI 5: Cantidad de tareas reabiertas */}
          <div className={estilos.tarjetaKpi}>
            <div className={estilos.kpiCabecera}>
              <span className={estilos.kpiEtiqueta}>
                Tareas{' '}
                <span className={estilos.kpiNoWrap}>
                  reabiertas
                  <span
                    className={estilos.kpiBotonInfo}
                    tabIndex={0}
                    role="button"
                    aria-label="Información sobre tareas reabiertas"
                  >
                    <Info size={12} />
                    <span className={estilos.kpiTooltipTexto} role="tooltip">
                      <span className={estilos.kpiTooltipTitulo}>Tareas reabiertas</span>
                      <span className={estilos.kpiTooltipCuerpo}>
                        Cantidad de tareas que habías marcado como terminadas y fueron reabiertas por un administrador durante la revisión.
                      </span>
                    </span>
                  </span>
                </span>
              </span>
              <RotateCcw size={16} className={estilos.kpiIcono} />
            </div>
            <div className={estilos.kpiCifraWrapper}>
              <span className={estilos.kpiNumero}>{formatearNumero(valReabiertas)}</span>
              <span className={estilos.kpiUnidad}>
                {resumen.totalReabiertas === 1 ? 'reapertura' : 'reaperturas'}
              </span>
            </div>
            <div className={estilos.kpiPieFila}>
              <BadgeVariacionDelta
                delta={resumen.deltas?.tareasReabiertas}
                mejorSiBaja={true}
              />
            </div>
          </div>
        </section>

        {/* 4. Grilla Principal (2 Gráficos + Tabla Historial abajo) */}
        <div className={estilos.gridGraficos}>
          {/* Gráfico 1: Evolución de mis tareas */}
          <section className={`${estilos.tarjetaGrafico} ${estilos.colSpan6}`}>
            <div className={estilos.graficoCabecera}>
              <div className={estilos.graficoTituloArea}>
                <div className={estilos.graficoIconoWrapper}>
                  <Activity size={16} />
                </div>
                <div className={estilos.graficoTitulosTexto}>
                  <h3 className={estilos.graficoTitulo}>Evolución de mis tareas</h3>
                  <span className={estilos.graficoSubtitulo}>
                    Comparativa mensual entre tareas asignadas y tareas que finalizaste
                  </span>
                </div>
              </div>

              <div className={estilos.leyendaContenedor}>
                <button
                  type="button"
                  className={
                    ocultosEvolucion.asignadas
                      ? estilos.chipLeyendaPrimarioInactivo
                      : estilos.chipLeyendaPrimarioActivo
                  }
                  onClick={() =>
                    setOcultosEvolucion((prev) => ({ ...prev, asignadas: !prev.asignadas }))
                  }
                >
                  <span className={estilos.puntoLeyendaPrimario} />
                  <span>Asignadas</span>
                </button>
                <button
                  type="button"
                  className={
                    ocultosEvolucion.completadas
                      ? estilos.chipLeyendaSecundarioInactivo
                      : estilos.chipLeyendaSecundarioActivo
                  }
                  onClick={() =>
                    setOcultosEvolucion((prev) => ({
                      ...prev,
                      completadas: !prev.completadas,
                    }))
                  }
                >
                  <span className={estilos.puntoLeyendaSecundario} />
                  <span>Completadas</span>
                </button>
              </div>
            </div>

            <div className={estilos.graficoContenidoFlexible}>
              <div className={estilos.envoltorioGraficoAbsoluto}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={seriesMensuales}
                    margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                    barGap={4}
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
                      cursor={{ fill: 'rgba(60, 194, 194, 0.08)' }}
                      content={({ active, payload, label }) => {
                        if (!active || !payload || !payload.length) return null;
                        const itemMes = payload[0]?.payload as SerieMensualTecnico | undefined;
                        return (
                          <div className={estilos.tooltipPersonalizado}>
                            <div className={estilos.tooltipTitulo}>Mes: {label}</div>
                            {payload.map((p, idx) => (
                              <div
                                key={String(p.dataKey ?? idx)}
                                className={estilos.tooltipItem}
                              >
                                <span
                                  className={
                                    p.dataKey === 'tareasAsignadas'
                                      ? estilos.tooltipMuestraPrimario
                                      : estilos.tooltipMuestraSecundario
                                  }
                                />
                                <span className={estilos.tooltipNombre}>{p.name}:</span>
                                <span className={estilos.tooltipValor}>
                                  {p.value} {Number(p.value) === 1 ? 'tarea' : 'tareas'}
                                </span>
                              </div>
                            ))}
                            {itemMes && itemMes.horasRegistradas > 0 && (
                              <div className={estilos.tooltipSubtitulo}>
                                Tiempo registrado en el mes: {formatearNumero(itemMes.horasRegistradas, 1)} h
                              </div>
                            )}
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey="tareasAsignadas"
                      name="Asignadas"
                      fill={COLOR_PRIMARIO_BRILLANTE}
                      radius={[4, 4, 0, 0]}
                      barSize={16}
                      hide={ocultosEvolucion.asignadas}
                      isAnimationActive={!reducirAnimaciones}
                    />
                    <Bar
                      dataKey="tareasCompletadas"
                      name="Completadas"
                      fill={COLOR_BARRA_SECUNDARIA}
                      radius={[4, 4, 0, 0]}
                      barSize={16}
                      hide={ocultosEvolucion.completadas}
                      isAnimationActive={!reducirAnimaciones}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* Gráfico 2: Tiempo promedio por tipo de tarea (barras separadas: tu tiempo arriba en verde/naranja, equipo abajo en gris) */}
          <section className={`${estilos.tarjetaGrafico} ${estilos.colSpan6}`}>
            <div className={estilos.graficoCabecera}>
              <div className={estilos.graficoTituloArea}>
                <div className={estilos.graficoIconoWrapper}>
                  <Hourglass size={16} />
                </div>
                <div className={estilos.graficoTitulosTexto}>
                  <h3 className={estilos.graficoTitulo}>
                    Tiempo promedio por tipo de tarea
                  </h3>
                  <span className={estilos.graficoSubtitulo}>
                    Tu tiempo promedio (arriba) comparado frente al promedio del equipo (abajo)
                  </span>
                </div>
              </div>
            </div>

            <div className={estilos.graficoContenidoFlexible}>
              {tareasConTiempos.length === 0 ? (
                <div className={estilos.estadoVacioGrafico}>
                  <Hourglass size={32} className={estilos.iconoVacioGrafico} />
                  <span>
                    Sin tareas con fecha de inicio y fin real para los filtros seleccionados.
                  </span>
                </div>
              ) : (
                <div className={estilos.envoltorioGraficoAbsoluto}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={tareasConTiempos}
                      layout="vertical"
                      margin={{ top: 8, right: esMovil ? 36 : 56, left: esMovil ? 0 : 4, bottom: 8 }}
                      barGap={3}
                      barCategoryGap="24%"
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
                              ? Math.ceil(dataMax * 1.2)
                              : 5,
                        ]}
                      />
                      <YAxis
                        type="category"
                        dataKey="nombreCorto"
                        width={esMovil ? 105 : 165}
                        tick={{ fill: '#d1e2e3', fontSize: esMovil ? 10.5 : 11.5 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(60, 194, 194, 0.08)' }}
                        content={({ active, payload }) => {
                          if (!active || !payload || !payload.length) return null;
                          const d = payload[0]?.payload as TiempoTipoTareaItem;
                          const diferencia =
                            d.horasPromedioEquipo > 0
                              ? Number((d.horasPromedio - d.horasPromedioEquipo).toFixed(1))
                              : null;
                          const esMasLento = diferencia !== null && diferencia > 0;

                          return (
                            <div className={estilos.tooltipPersonalizado}>
                              <div className={estilos.tooltipTitulo}>{d.nombre}</div>
                              <div className={estilos.tooltipItem}>
                                <span
                                  className={
                                    esMasLento
                                      ? estilos.tooltipMuestraAlerta
                                      : estilos.tooltipMuestraVerde
                                  }
                                />
                                <span className={estilos.tooltipNombre}>Tu promedio:</span>
                                <span className={estilos.tooltipValor}>
                                  {formatearNumero(d.horasPromedio, 1)} h
                                </span>
                              </div>
                              {d.horasPromedioEquipo > 0 && (
                                <div className={estilos.tooltipItem}>
                                  <span className={estilos.tooltipMuestraGris} />
                                  <span className={estilos.tooltipNombre}>Promedio equipo:</span>
                                  <span className={estilos.tooltipValor}>
                                    {formatearNumero(d.horasPromedioEquipo, 1)} h
                                  </span>
                                </div>
                              )}
                              {diferencia !== null && (
                                <div
                                  className={
                                    diferencia > 0
                                      ? estilos.tooltipDiferenciaNegativa
                                      : estilos.tooltipDiferenciaPositiva
                                  }
                                >
                                  {diferencia > 0
                                    ? `+${formatearNumero(diferencia, 1)} h más que el equipo`
                                    : diferencia < 0
                                    ? `${formatearNumero(Math.abs(diferencia), 1)} h menos que el equipo`
                                    : 'Igual al promedio del equipo'}
                                </div>
                              )}
                              <div className={estilos.tooltipSubtitulo}>
                                Especialidad: {d.especialidadNombre} ({d.conteoConTiempo}{' '}
                                {d.conteoConTiempo === 1 ? 'ejecución' : 'ejecuciones'})
                              </div>
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="horasPromedio"
                        name="Tu promedio"
                        barSize={12}
                        radius={[0, 4, 4, 0]}
                        isAnimationActive={false}
                      >
                        <LabelList
                          dataKey="horasPromedio"
                          position="right"
                          fill={COLOR_BLANCO}
                          fontSize={11}
                          fontFamily="'JetBrains Mono', monospace"
                          formatter={(val: unknown) => `${formatearNumero(Number(val), 1)} h`}
                        />
                        {tareasConTiempos.map((t) => {
                          const masQueEquipo =
                            t.horasPromedioEquipo > 0 && t.horasPromedio > t.horasPromedioEquipo;
                          return (
                            <Cell
                              key={String(t.id)}
                              fill={masQueEquipo ? COLOR_NARANJA_MAYOR : COLOR_VERDE_MEJOR}
                            />
                          );
                        })}
                      </Bar>
                      <Bar
                        dataKey="horasPromedioEquipo"
                        name="Promedio equipo"
                        barSize={6}
                        radius={[0, 3, 3, 0]}
                        fill={COLOR_GRIS_EQUIPO}
                        isAnimationActive={false}
                      >
                        <LabelList
                          dataKey="horasPromedioEquipo"
                          position="right"
                          fill={COLOR_GRIS_EQUIPO}
                          fontSize={10}
                          fontFamily="'JetBrains Mono', monospace"
                          formatter={(val: unknown) =>
                            Number(val) > 0 ? `${formatearNumero(Number(val), 1)} h` : ''
                          }
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </section>

          {/* Tabla 3: Historial de mis tareas completadas */}
          <section className={`${estilos.tarjetaGrafico} ${estilos.colSpan12}`}>
            <div className={estilos.graficoCabecera}>
              <div className={estilos.graficoTituloArea}>
                <div className={estilos.graficoIconoWrapper}>
                  <ClipboardList size={16} />
                </div>
                <div className={estilos.graficoTitulosTexto}>
                  <h3 className={estilos.graficoTitulo}>Historial de mis tareas completadas</h3>
                  <span className={estilos.graficoSubtitulo}>
                    Resumen de tus tareas finalizadas con fechas, tiempos, suspensiones y reaperturas
                  </span>
                </div>
              </div>

              <span className={estilos.chipConteoHistorial}>
                {historialOrdenado.length}{' '}
                {historialOrdenado.length === 1 ? 'tarea' : 'tareas'}
              </span>
            </div>

            {historialOrdenado.length === 0 ? (
              <div className={estilos.estadoVacioGrafico}>
                <Inbox size={32} className={estilos.iconoVacioGrafico} />
                <span>No tenés tareas completadas en el período para los filtros seleccionados.</span>
              </div>
            ) : (
              <>
                <div className={estilos.envoltorioTablaAnalitica}>
                  <table className={estilos.tablaAnalitica}>
                    <thead>
                      <tr>
                        {renderCabeceraHistorial('tarea', 'Tarea')}
                        {renderCabeceraHistorial('especialidad', 'Especialidad', true)}
                        {renderCabeceraHistorial('fechaFin', 'Fecha fin')}
                        {renderCabeceraHistorial('demoraInicio', 'Demora en inicio', true)}
                        {renderCabeceraHistorial('duracion', 'Duración')}
                        {renderCabeceraHistorial('tiempoSuspension', 'Tiempo en suspensiones', true)}
                        {renderCabeceraHistorial('reabierta', 'Reabierta', true)}
                      </tr>
                    </thead>
                    <tbody>
                      {historialOrdenado
                        .slice(0, LIMITE_HISTORIAL_VISIBLE)
                        .map((item) => renderFilaHistorial(item, false))}
                    </tbody>
                  </table>
                </div>

                {historialOrdenado.length > 0 && (
                  <div className={estilos.pieRanking}>
                    <span className={estilos.subtextoTablaPie}>
                      Mostrando {Math.min(LIMITE_HISTORIAL_VISIBLE, historialOrdenado.length)} de{' '}
                      {historialOrdenado.length}{' '}
                      {historialOrdenado.length === 1 ? 'tarea' : 'tareas'}
                    </span>
                    <button
                      type="button"
                      className={estilos.botonVerTodos}
                      onClick={() => {
                        setBusquedaHistorialModal('');
                        setModalHistorialAbierto(true);
                      }}
                    >
                      Ver todas las tareas ({historialOrdenado.length})
                      <ChevronRight size={14} />
                    </button>
                  </div>
                )}
              </>
            )}
          </section>
        </div>

        {/* Modal: Historial completo de tareas completadas */}
        <Modal
          estaAbierto={modalHistorialAbierto}
          alCerrar={() => setModalHistorialAbierto(false)}
          ariaLabelledby="titulo-modal-historial-tareas"
          anchoMaximo="min(1040px, calc(100vw - 32px))"
          claseOverlay={estilos.overlayHistorialModal}
          className={estilos.dialogoHistorialModal}
          cerrarAlClicFuera
        >
          <div className={estilos.modalCabecera}>
            <div>
              <h2 id="titulo-modal-historial-tareas" className={estilos.modalTitulo}>
                Historial completo de tareas completadas
              </h2>
              <p className={estilos.modalSubtitulo}>
                {historialOrdenado.length}{' '}
                {historialOrdenado.length === 1 ? 'tarea completada' : 'tareas completadas'} en el
                período · Hacé clic en una fila para ver el detalle
              </p>
            </div>
            <button
              type="button"
              className={estilos.botonCerrarModal}
              onClick={() => setModalHistorialAbierto(false)}
              aria-label="Cerrar modal de historial"
            >
              <X size={18} />
            </button>
          </div>

          <div className={estilos.modalBarraHerramientas}>
            <input
              type="search"
              className={estilos.inputBusquedaModal}
              placeholder="Buscar por tarea, N.º de OR o especialidad..."
              aria-label="Buscar tarea en historial"
              value={busquedaHistorialModal}
              onChange={(e) => setBusquedaHistorialModal(e.target.value)}
            />
          </div>

          <div className={estilos.modalCuerpoTabla}>
            {esMovil ? (
              <div className={estilos.modalListaMovil}>
                {historialFiltradoModal.map((item) => (
                  <button
                    key={item.clave}
                    type="button"
                    className={estilos.modalCardHistorialMovil}
                    onClick={() => setTareaDetalleSeleccionada(item.tareaDetalle)}
                  >
                    <div className={estilos.modalCardCabeceraMovil}>
                      <div className={estilos.celdaTareaHistorial}>
                        <span className={estilos.nombreTareaFila}>{item.nombreTarea}</span>
                        <span className={estilos.subtextoORHistorial}>
                          OR #{String(item.orId).padStart(3, '0')} · {formatearFechaHoraTabla(item.fechaFin)}
                        </span>
                      </div>
                      {item.fueReabierta && (
                        <span className={estilos.badgeReabiertaSi}>Reabierta</span>
                      )}
                    </div>

                    <div className={estilos.modalCardMetricasMovil}>
                      <div className={estilos.modalCardMetricaItem}>
                        <span className={estilos.modalCardMetricaLabel}>ESPECIALIDAD</span>
                        <span className={estilos.modalCardMetricaValor}>{item.especialidadNombre}</span>
                      </div>
                      <div className={estilos.modalCardMetricaItem}>
                        <span className={estilos.modalCardMetricaLabel}>DURACIÓN</span>
                        <span className={estilos.modalCardMetricaValor}>
                          {item.duracionHoras !== null
                            ? `${formatearNumero(item.duracionHoras, 1)} h`
                            : '—'}
                        </span>
                      </div>
                      <div className={estilos.modalCardMetricaItem}>
                        <span className={estilos.modalCardMetricaLabel}>SUSPENSIONES</span>
                        <span className={estilos.modalCardMetricaValor}>
                          {item.tiempoSuspensionHoras !== null
                            ? item.tiempoSuspensionHoras > 0
                              ? `${formatearNumero(item.tiempoSuspensionHoras, 1)} h`
                              : '0 h'
                            : '—'}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}

                {historialFiltradoModal.length === 0 && (
                  <div className={estilos.estadoVacioTablaModal}>
                    Ninguna tarea coincide con la búsqueda.
                  </div>
                )}
              </div>
            ) : (
              <table className={estilos.modalTabla}>
                <thead>
                  <tr>
                    {renderCabeceraHistorial('tarea', 'Tarea')}
                    {renderCabeceraHistorial('especialidad', 'Especialidad')}
                    {renderCabeceraHistorial('fechaFin', 'Fecha fin')}
                    {renderCabeceraHistorial('demoraInicio', 'Demora en inicio')}
                    {renderCabeceraHistorial('duracion', 'Duración')}
                    {renderCabeceraHistorial('tiempoSuspension', 'Tiempo en suspensiones')}
                    {renderCabeceraHistorial('reabierta', 'Reabierta')}
                  </tr>
                </thead>
                <tbody>
                  {historialFiltradoModal.map((item) => renderFilaHistorial(item, true))}

                  {historialFiltradoModal.length === 0 && (
                    <tr>
                      <td colSpan={7} className={estilos.estadoVacioTablaModal}>
                        Ninguna tarea coincide con la búsqueda.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>

          <div className={estilos.modalPie}>
            <span>
              {historialFiltradoModal.length} de {historialOrdenado.length} tareas
            </span>
          </div>
        </Modal>

        {/* Modal de detalle de tarea (idéntico al de Mis tareas) */}
        <ModalDetalleTareaTecnico
          tarea={tareaDetalleSeleccionada}
          estaAbierto={tareaDetalleSeleccionada !== null}
          alCerrar={() => setTareaDetalleSeleccionada(null)}
          alActualizarEstado={async () => {}}
          estaActualizando={false}
        />
      </div>
    </main>
  );
};
