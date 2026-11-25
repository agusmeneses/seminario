import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Calendar as CalendarIcon,
  List as ListIcon,
  Layers,
  Inbox,
  Repeat,
  ChevronDown,
} from 'lucide-react';
import { BarraFiltros, OpcionOrden } from '../../../components/BarraFiltros';
import { BotonAccion } from '../../../components/BotonAccion';
import { ModalConfirmacion } from '../../../components/ModalConfirmacion';
import { CuboAnimado } from '../../../components/CuboAnimado';

const OPCIONES_ORDEN_PLANES: OpcionOrden[] = [
  { id: 'fecha_prog_asc', etiqueta: 'Fecha programada (Ascendente)' },
  { id: 'fecha_prog_desc', etiqueta: 'Fecha programada (Descendente)' },
  { id: 'nombre_asc', etiqueta: 'Nombre (A - Z)' },
  { id: 'nombre_desc', etiqueta: 'Nombre (Z - A)' },
  { id: 'id_asc', etiqueta: 'ID (Menor a mayor)' },
  { id: 'id_desc', etiqueta: 'ID (Mayor a menor)' },
];
import { ModalFiltros } from '../../../components/ModalFiltros';
import {
  GrupoFiltro,
  ValoresFiltro,
  GRUPO_REGISTRO,
  opcionesRegistro,
  filtrosIniciales,
  coincideRegistro,
  coincideMultiseleccion,
  coincideRangoFecha,
  contarFiltros,
} from '../../../lib/utilsFiltros';
import { coincideBusqueda } from '../../../lib/utilsBusqueda';
import { supabaseCliente } from '../../../lib/supabaseCliente';
import { obtenerFechaLocalISO } from '../../../lib/utilsFechas';
import { useNotificacion } from '../../../context/ContextoNotificacion';
import { useFiltrosSesion } from '../../../lib/cacheFiltrosSesion';
import {
  PlanPreventivo,
  TareaPlan,
  EventoCalendarioPreventivo,
} from '../../../types/planPreventivo';
import {
  FormularioPlan,
  TipoEquipoOpcion,
  TareaGenericaOpcion,
  TecnicoOpcion,
  EmpresaExternaOpcion,
} from './FormularioPlan';
import { TarjetaPlan } from './TarjetaPlan';
import { DetallePlan } from './DetallePlan';
import { CalendarioPlanes } from './CalendarioPlanes';
import { calcularProximoEquipoPlan, calcularProximaFechaFlotante } from './utilsPlanes';
import { ModalTareasOR } from '../OR/ModalTareasOR';
import type {
  TecnicoOpcion as TecnicoOpcionOR,
  TareaGenericaOpcion as TareaGenericaOpcionOR,
} from '../OR/FormularioOR';
import type { OR, EstadoOR, PrioridadOR } from '../../../types/or';
import { MAPA_ICONOS } from '../../Inventario/TabTipos';
import estilos from './VistaPlanesPreventivos.module.css';

interface RegistroORConsultaDetalle {
  OR_ID: number;
  PLMNTPR_ID: number | null;
  EQUIPO_ID: number;
  OR_descripcion: string | null;
  OR_estado: number | null;
  OR_prioridad: number | null;
  OR_fecha_alta: string | null;
  OR_fecha_programada: string | null;
  OR_fecha_fin: string | null;
  ADM_LEG: number | null;
  EMP_CUIT: number | null;
  Admin?: { ADM_LEG: number; ADM_nya: string } | { ADM_LEG: number; ADM_nya: string }[] | null;
  Equipo?:
    | {
        EQP_nombre: string;
        Tipo_Equipo?: { TEQ_nombre: string } | { TEQ_nombre: string }[] | null;
      }
    | {
        EQP_nombre: string;
        Tipo_Equipo?: { TEQ_nombre: string } | { TEQ_nombre: string }[] | null;
      }[]
    | null;
}

function obtenerElementoUnico<T>(valor: T | T[] | null | undefined): T | null {
  if (!valor) return null;
  return Array.isArray(valor) ? (valor[0] ?? null) : valor;
}

interface FilaPlanMantPrevSupabase {
  PLMNTPR_ID: number;
  TEQ_ID: number;
  PLMNTPR_titulo?: string | null;
  PLMNTPR_descripcion: string;
  PLMNTPR_periodo: number;
  PLMNTPR_activo: boolean;
  PLMNTPR_fecha_inicio?: string;
  ADM_LEG?: number | null;
  PLMNTPR_creado_el?: string;
  Tipo_Equipo?: {
    TEQ_ID: number;
    TEQ_nombre: string;
    TEQ_icono?: string | null;
  } | {
    TEQ_ID: number;
    TEQ_nombre: string;
    TEQ_icono?: string | null;
  }[] | null;
}

function extraerTituloYDescripcion(
  descripcionRaw?: string | null,
  tituloRaw?: string | null
): { titulo: string; descripcion: string } {
  if (tituloRaw && tituloRaw.trim()) {
    return {
      titulo: tituloRaw.trim(),
      descripcion: (descripcionRaw || '').trim(),
    };
  }

  const texto = (descripcionRaw || '').trim();
  if (!texto) {
    return { titulo: 'Plan preventivo', descripcion: '' };
  }

  const partesSalto = texto.split('\n\n');
  if (partesSalto.length >= 2) {
    return {
      titulo: partesSalto[0].trim(),
      descripcion: partesSalto.slice(1).join('\n\n').trim(),
    };
  }

  const partesGuion = texto.split(' — ');
  if (partesGuion.length >= 2) {
    return {
      titulo: partesGuion[0].trim(),
      descripcion: partesGuion.slice(1).join(' — ').trim(),
    };
  }

  return {
    titulo: texto,
    descripcion: texto,
  };
}

interface FilaTareaGenericaPlanSupabase {
  TARGENPLAN_ID: number;
  PLNMNTPR_ID: number;
  TAR_ID: number;
  TARGENPLAN_nombre: string;
  TARGENPLAN_activo: boolean;
  TEC_LEG?: number | null;
  EMPEX_CUIT?: number | null;
  Tarea_Generica?: {
    TAR_ID: number;
    ESP_ID: number;
    TAR_nombre: string;
    Especialidad?: {
      ESP_ID: number;
      ESP_nombre: string;
    } | {
      ESP_ID: number;
      ESP_nombre: string;
    }[] | null;
  } | {
    TAR_ID: number;
    ESP_ID: number;
    TAR_nombre: string;
    Especialidad?: {
      ESP_ID: number;
      ESP_nombre: string;
    } | {
      ESP_ID: number;
      ESP_nombre: string;
    }[] | null;
  }[] | null;
}

interface FilaTareaGenericaConsulta {
  TAR_ID: number;
  TAR_nombre: string;
  ESP_ID: number;
  Especialidad?: { ESP_nombre: string } | { ESP_nombre: string }[] | null;
}

interface FilaEquipoConsulta {
  EQP_ID: number;
  TEQ_ID: number;
  EQP_nombre: string;
  EQP_modelo?: string | null;
  EQP_fecha_compra?: string | null;
  EQP_activo: boolean;
  EQP_estado?: number | null;
}

interface FilaHistorialMantenimientoPreventivoSupabase {
  PLMNTPR_ID: number;
  EQP_ID: number;
  HMP_fecha_hora?: string | null;
  HMP_proxima_fecha?: string | null;
  HMP_activo: boolean;
}

interface FilaORSupabase {
  OR_ID: number;
  EQUIPO_ID: number;
  PLMNTPR_ID: number;
  OR_estado: number;
  OR_fecha_programada?: string | null;
  OR_fecha_alta?: string;
  OR_fecha_fin?: string | null;
}

function construirEventosCalendario(
  planes: PlanPreventivo[],
  equipos: FilaEquipoConsulta[],
  filasEqPlan: FilaHistorialMantenimientoPreventivoSupabase[],
  filasOR: FilaORSupabase[]
): EventoCalendarioPreventivo[] {
  const eventos: EventoCalendarioPreventivo[] = [];

  const mapaEquipos = new Map<number, FilaEquipoConsulta>();
  equipos.forEach((eq) => {
    mapaEquipos.set(eq.EQP_ID, eq);
  });

  const mapaPlanes = new Map<number, PlanPreventivo>();
  planes.forEach((pl) => {
    mapaPlanes.set(pl.id, pl);
  });

  const planesConORAbierta = new Set<string>();
  const mapaUltimoCierreOR = new Map<string, string>();
  const equiposConHitoProgramado = new Set<string>();

  // 1. Procesar ORs preventivas reales no canceladas (OR_estado !== 3)
  filasOR.forEach((ord) => {
    if (ord.OR_estado === 3) return;

    const clave = `${ord.PLMNTPR_ID}-${ord.EQUIPO_ID}`;
    const plan = mapaPlanes.get(ord.PLMNTPR_ID);
    const equipo = mapaEquipos.get(ord.EQUIPO_ID);

    if (
      ord.OR_estado === 0 ||
      ord.OR_estado === 2 ||
      ord.OR_estado === 4 ||
      ord.OR_estado === 5
    ) {
      planesConORAbierta.add(clave);
    } else if (ord.OR_estado === 1 && ord.OR_fecha_fin) {
      const fechaFin = ord.OR_fecha_fin.split('T')[0];
      const actual = mapaUltimoCierreOR.get(clave);
      if (!actual || fechaFin > actual) {
        mapaUltimoCierreOR.set(clave, fechaFin);
      }
    }

    if (!equipo) return;

    const fechaOR = (ord.OR_fecha_programada || ord.OR_fecha_alta || '').split('T')[0];
    if (!fechaOR) return;

    eventos.push({
      id: `or-${ord.OR_ID}`,
      tipo: 'or_generada',
      fecha: fechaOR,
      equipoId: equipo.EQP_ID,
      equipoNombre: equipo.EQP_nombre,
      equipoModelo: equipo.EQP_modelo,
      tipoEquipoId: plan ? plan.teqId : equipo.TEQ_ID,
      tipoEquipoNombre: plan ? plan.tipoEquipoNombre : '',
      tipoEquipoIcono: plan ? plan.tipoEquipoIcono : null,
      planId: ord.PLMNTPR_ID,
      planTitulo: plan ? plan.titulo : `Plan #${ord.PLMNTPR_ID}`,
      planPeriodoMeses: plan ? plan.periodoMeses : 1,
      orId: ord.OR_ID,
      orEstado: ord.OR_estado,
      tareas: plan ? plan.tareas : [],
    });
  });

  // 2. Procesar Historial_Mantenimiento_Preventivo (fechas agendadas por trigger)
  filasEqPlan.forEach((eqp) => {
    if (!eqp.HMP_proxima_fecha) return;

    const clave = `${eqp.PLMNTPR_ID}-${eqp.EQP_ID}`;
    equiposConHitoProgramado.add(clave);

    const plan = mapaPlanes.get(eqp.PLMNTPR_ID);
    const equipo = mapaEquipos.get(eqp.EQP_ID);

    if (!plan || !plan.activo || !equipo || !equipo.EQP_activo) return;

    eventos.push({
      id: `prog-${eqp.PLMNTPR_ID}-${eqp.EQP_ID}`,
      tipo: 'programado',
      fecha: eqp.HMP_proxima_fecha.split('T')[0],
      equipoId: equipo.EQP_ID,
      equipoNombre: equipo.EQP_nombre,
      equipoModelo: equipo.EQP_modelo,
      tipoEquipoId: plan.teqId,
      tipoEquipoNombre: plan.tipoEquipoNombre,
      tipoEquipoIcono: plan.tipoEquipoIcono,
      planId: plan.id,
      planTitulo: plan.titulo,
      planPeriodoMeses: plan.periodoMeses,
      orId: null,
      orEstado: null,
      tareas: plan.tareas,
    });
  });

  // 3. Proyección dinámica preventiva para equipos activos de planes activos
  // (Garantiza que equipos recién creados o con ORs cerradas se vean en su hito futuro)
  planes.forEach((plan) => {
    if (!plan.activo) return;

    equipos.forEach((equipo) => {
      if (!equipo.EQP_activo || equipo.TEQ_ID !== plan.teqId) return;

      const clave = `${plan.id}-${equipo.EQP_ID}`;

      // Si el equipo está fuera de servicio (2) o retirado (3),
      // o ya tiene órdenes abiertas de este plan o hitos registrados, no proyectar preventivo inmediato
      if (
        equipo.EQP_estado === 2 ||
        equipo.EQP_estado === 3 ||
        planesConORAbierta.has(clave) ||
        equiposConHitoProgramado.has(clave)
      ) {
        return;
      }

      const fechaUltimoCierre = mapaUltimoCierreOR.get(clave);
      const hoyStr = obtenerFechaLocalISO();
      const fechaBase = fechaUltimoCierre || equipo.EQP_fecha_compra || hoyStr;

      const proximaFecha = calcularProximaFechaFlotante(fechaBase, plan.periodoMeses);

      eventos.push({
        id: `proy-${plan.id}-${equipo.EQP_ID}`,
        tipo: 'programado',
        fecha: proximaFecha,
        equipoId: equipo.EQP_ID,
        equipoNombre: equipo.EQP_nombre,
        equipoModelo: equipo.EQP_modelo,
        tipoEquipoId: plan.teqId,
        tipoEquipoNombre: plan.tipoEquipoNombre,
        tipoEquipoIcono: plan.tipoEquipoIcono,
        planId: plan.id,
        planTitulo: plan.titulo,
        planPeriodoMeses: plan.periodoMeses,
        orId: null,
        orEstado: null,
        tareas: plan.tareas,
      });

      equiposConHitoProgramado.add(clave);
    });
  });

  return eventos;
}

export const VistaPlanesPreventivos: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();

  const [planes, setPlanes] = useState<PlanPreventivo[]>([]);
  const [tiposEquipo, setTiposEquipo] = useState<TipoEquipoOpcion[]>([]);
  const [tareasGenericas, setTareasGenericas] = useState<TareaGenericaOpcion[]>([]);
  const [tecnicos, setTecnicos] = useState<TecnicoOpcion[]>([]);
  const [empresasExternas, setEmpresasExternas] = useState<EmpresaExternaOpcion[]>([]);

  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [eventosCalendario, setEventosCalendario] = useState<EventoCalendarioPreventivo[]>([]);
  const [terminoBusqueda, setTerminoBusqueda] = useFiltrosSesion<string>('filtro_planes_busqueda', '');
  const [vistaModo, setVistaModo] = useState<'lista' | 'calendario'>('lista');

  // Filtros interactivos estándar
  const [valoresFiltros, setValoresFiltros] = useFiltrosSesion<ValoresFiltro>(
    'filtro_planes_valores',
    { ...filtrosIniciales }
  );
  const [criterioOrden, setCriterioOrden] = useFiltrosSesion<string>('filtro_planes_orden', 'nombre_asc');
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);

interface InhabilitacionPlanEstado {
  plan: PlanPreventivo;
  cantidadOrsAbiertas: number;
}

interface BloqueoEdicionPlanEstado {
  plan: PlanPreventivo;
  cantidadOrsAbiertas: number;
}

  // Modales de interacción
  const [modalFormularioAbierto, setModalFormularioAbierto] = useState<boolean>(false);
  const [planAEditar, setPlanAEditar] = useState<PlanPreventivo | null>(null);
  const [planDetalle, setPlanDetalle] = useState<PlanPreventivo | null>(null);
  const [inhabilitacionPlan, setInhabilitacionPlan] = useState<InhabilitacionPlanEstado | null>(null);
  const [bloqueoEdicionPlan, setBloqueoEdicionPlan] = useState<BloqueoEdicionPlanEstado | null>(null);
  const [estaInhabilitando, setEstaInhabilitando] = useState<boolean>(false);
  const [ordenDetalleSeleccionada, setOrdenDetalleSeleccionada] = useState<OR | null>(null);

  // Control de grupos colapsados por Tipo de Equipo
  const [gruposColapsados, setGruposColapsados] = useState<Set<number>>(new Set());

  const alternarColapsoGrupo = (teqId: number) => {
    setGruposColapsados((prev) => {
      const nuevo = new Set(prev);
      if (nuevo.has(teqId)) {
        nuevo.delete(teqId);
      } else {
        nuevo.add(teqId);
      }
      return nuevo;
    });
  };

  // Carga de datos desde Supabase
  const cargarDatos = useCallback(async (silencioso = false) => {
    if (!silencioso) {
      setEstaCargando(true);
    }
    try {
      const [
        respPlanes,
        respTareasPlan,
        respTiposEquipo,
        respEquipos,
        respEquipoPlanPrev,
        respORPreventivas,
        respTareasGenericas,
        respTecnicos,
        respEmpresas,
        respAdmins,
      ] = await Promise.all([
        supabaseCliente
          .from('PlanMantPrev')
          .select('*, Tipo_Equipo(TEQ_ID, TEQ_nombre, TEQ_icono)')
          .order('PLMNTPR_ID', { ascending: false }),

        supabaseCliente
          .from('Tareas_Generica_Plan')
          .select(
            'TARGENPLAN_ID, PLNMNTPR_ID, TAR_ID, TARGENPLAN_nombre, TARGENPLAN_activo, TEC_LEG, EMPEX_CUIT, Tarea_Generica(TAR_ID, ESP_ID, TAR_nombre, Especialidad(ESP_ID, ESP_nombre))'
          )
          .eq('TARGENPLAN_activo', true),

        supabaseCliente
          .from('Tipo_Equipo')
          .select('TEQ_ID, TEQ_nombre, TEQ_icono')
          .eq('TEQ_activo', true)
          .order('TEQ_nombre'),

        supabaseCliente
          .from('Equipo')
          .select('EQP_ID, TEQ_ID, EQP_nombre, EQP_modelo, EQP_fecha_compra, EQP_activo, EQP_estado')
          .eq('EQP_activo', true),

        supabaseCliente
          .from('Historial_Mantenimiento_Preventivo')
          .select('PLMNTPR_ID, EQP_ID, HMP_fecha_hora, HMP_proxima_fecha, HMP_activo')
          .eq('HMP_activo', true),

        supabaseCliente
          .from('OR')
          .select('OR_ID, EQUIPO_ID, PLMNTPR_ID, OR_estado, OR_fecha_programada, OR_fecha_alta, OR_fecha_fin')
          .not('PLMNTPR_ID', 'is', null),

        supabaseCliente
          .from('Tarea_Generica')
          .select('TAR_ID, TAR_nombre, ESP_ID, Especialidad(ESP_nombre)')
          .eq('TAR_activo', true)
          .order('TAR_nombre'),

        supabaseCliente
          .from('Tecnico')
          .select('TEC_LEG, TEC_nya, TEC_estaDisponible, Especialidades_Tecnicos(ESP_ID), url_foto')
          .eq('TEC_activo', true)
          .order('TEC_nya'),

        supabaseCliente
          .from('Empresa_Externa')
          .select('EMPEX_CUIT, EMPEX_nombre')
          .eq('EMPEX_activo', true)
          .order('EMPEX_nombre'),

        supabaseCliente
          .from('Admin')
          .select('ADM_LEG, ADM_nya'),
      ]);

      if (respPlanes.error) throw new Error(respPlanes.error.message);

      // Conteo de equipos por Tipo_Equipo
      const equiposPorTipo: Record<number, number> = {};
      if (respEquipos.data) {
        (respEquipos.data as { TEQ_ID: number }[]).forEach((eq) => {
          equiposPorTipo[eq.TEQ_ID] = (equiposPorTipo[eq.TEQ_ID] || 0) + 1;
        });
      }

      // Mapas de lookup
      const mapaAdmins = new Map<number, string>();
      if (respAdmins.data) {
        (respAdmins.data as { ADM_LEG: number; ADM_nya: string }[]).forEach((a) => {
          mapaAdmins.set(a.ADM_LEG, a.ADM_nya);
        });
      }

      const mapaTecnicos = new Map<number, string>();
      const mapaFotosTecnicos = new Map<number, string | null>();
      if (respTecnicos.data) {
        (respTecnicos.data as { TEC_LEG: number; TEC_nya: string; url_foto?: string | null }[]).forEach((t) => {
          mapaTecnicos.set(t.TEC_LEG, t.TEC_nya);
          mapaFotosTecnicos.set(t.TEC_LEG, t.url_foto ?? null);
        });
      }

      const mapaEmpresas = new Map<number, string>();
      if (respEmpresas.data) {
        (respEmpresas.data as { EMPEX_CUIT: number; EMPEX_nombre: string }[]).forEach((e) => {
          mapaEmpresas.set(e.EMPEX_CUIT, e.EMPEX_nombre);
        });
      }

      // Agrupar tareas por Plan
      const tareasPorPlan: Record<number, TareaPlan[]> = {};
      if (respTareasPlan.data) {
        const tareasPlanData = respTareasPlan.data as unknown as FilaTareaGenericaPlanSupabase[];
        tareasPlanData.forEach((tp) => {
          const planId = tp.PLNMNTPR_ID;
          if (!tareasPorPlan[planId]) {
            tareasPorPlan[planId] = [];
          }

          const tgObj = obtenerElementoUnico(tp.Tarea_Generica);
          const espObj = tgObj ? obtenerElementoUnico(tgObj.Especialidad) : null;

          const tieneTecnico = Boolean(tp.TEC_LEG);
          const tieneEmpresa = Boolean(tp.EMPEX_CUIT);
          const tipoAsignacion: 'Técnico' | 'Empresa externa' | 'Sin asignar' = tieneTecnico
            ? 'Técnico'
            : tieneEmpresa
            ? 'Empresa externa'
            : 'Sin asignar';

          const asignadoNombre = tieneTecnico
            ? (tp.TEC_LEG ? mapaTecnicos.get(tp.TEC_LEG) : null) || `Técnico #${tp.TEC_LEG}`
            : tieneEmpresa
            ? (tp.EMPEX_CUIT ? mapaEmpresas.get(tp.EMPEX_CUIT) : null) || `Empresa #${tp.EMPEX_CUIT}`
            : 'Sin asignar';

          const asignadoFoto = tieneTecnico && tp.TEC_LEG
            ? mapaFotosTecnicos.get(tp.TEC_LEG) ?? null
            : null;

          tareasPorPlan[planId].push({
            targenplanId: tp.TARGENPLAN_ID,
            tarId: tp.TAR_ID,
            nombreTarea: tgObj?.TAR_nombre || tp.TARGENPLAN_nombre,
            espId: tgObj?.ESP_ID || 0,
            espNombre: espObj?.ESP_nombre,
            tipo: tipoAsignacion,
            tecLeg: tp.TEC_LEG,
            empexCuit: tp.EMPEX_CUIT,
            asignadoNombre,
            asignadoFoto,
            activo: tp.TARGENPLAN_activo,
          });
        });
      }

      // Mapear planes
      const planesData = respPlanes.data as unknown as FilaPlanMantPrevSupabase[];
      const equiposData = (respEquipos.data as unknown as FilaEquipoConsulta[]) || [];
      const hmpData =
        (respEquipoPlanPrev.data as unknown as FilaHistorialMantenimientoPreventivoSupabase[]) || [];
      const orsData = (respORPreventivas.data as unknown as FilaORSupabase[]) || [];

      const planesMapeados: PlanPreventivo[] = (planesData || []).map((p) => {
        const teq = obtenerElementoUnico(p.Tipo_Equipo);
        const nombreAdmin = p.ADM_LEG ? mapaAdmins.get(p.ADM_LEG) : null;
        const { titulo, descripcion } = extraerTituloYDescripcion(
          p.PLMNTPR_descripcion,
          p.PLMNTPR_titulo
        );
        const proximoEquipoAfectado = calcularProximoEquipoPlan(
          p.PLMNTPR_ID,
          p.TEQ_ID,
          p.PLMNTPR_periodo || 1,
          equiposData,
          hmpData,
          orsData
        );
        return {
          id: p.PLMNTPR_ID,
          teqId: p.TEQ_ID,
          tipoEquipoNombre: teq?.TEQ_nombre || `Tipo #${p.TEQ_ID}`,
          tipoEquipoIcono: teq?.TEQ_icono,
          titulo,
          descripcion,
          periodoMeses: p.PLMNTPR_periodo,
          fechaInicio:
            p.PLMNTPR_fecha_inicio || obtenerFechaLocalISO(),
          activo: p.PLMNTPR_activo,
          admLeg: p.ADM_LEG,
          creadoPor: nombreAdmin || 'admin',
          creadoEl: p.PLMNTPR_creado_el || new Date().toISOString(),
          tareas: tareasPorPlan[p.PLMNTPR_ID] || [],
          equiposAfectadosCount: equiposPorTipo[p.TEQ_ID] ?? 0,
          proximoEquipoAfectado,
        };
      });

      setPlanes(planesMapeados);
      setPlanDetalle((prev) => {
        if (!prev) return null;
        return planesMapeados.find((p) => p.id === prev.id) || prev;
      });
      setOrdenDetalleSeleccionada((prev) => {
        if (!prev) return null;
        const orActual = orsData.find((o) => String(o.OR_ID) === String(prev.or_id));
        if (!orActual) return prev;
        return {
          ...prev,
          estado: (orActual.OR_estado ?? prev.estado) as EstadoOR,
          fecha_fin: orActual.OR_fecha_fin ?? prev.fecha_fin,
        };
      });

      // Construir eventos de calendario (Agenda por Equipo)
      const eventosConstruidos = construirEventosCalendario(
        planesMapeados,
        (respEquipos.data as unknown as FilaEquipoConsulta[]) || [],
        (respEquipoPlanPrev.data as unknown as FilaHistorialMantenimientoPreventivoSupabase[]) || [],
        (respORPreventivas.data as unknown as FilaORSupabase[]) || []
      );
      setEventosCalendario(eventosConstruidos);

      // Auxiliares
      setTiposEquipo(
        (
          (respTiposEquipo.data as {
            TEQ_ID: number;
            TEQ_nombre: string;
            TEQ_icono?: string | null;
          }[]) || []
        ).map((t) => ({ id: t.TEQ_ID, nombre: t.TEQ_nombre, icono: t.TEQ_icono }))
      );

      setTareasGenericas(
        (
          ((respTareasGenericas.data as unknown as FilaTareaGenericaConsulta[]) || [])
        ).map((tg) => {
          const esp = obtenerElementoUnico(tg.Especialidad);
          return {
            id: tg.TAR_ID,
            nombre: tg.TAR_nombre,
            espId: tg.ESP_ID,
            espNombre: esp?.ESP_nombre,
          };
        })
      );

      setTecnicos(
        (
          (respTecnicos.data as {
            TEC_LEG: number;
            TEC_nya: string;
            TEC_estaDisponible?: boolean | null;
            url_foto?: string | null;
            Especialidades_Tecnicos?: { ESP_ID: number }[];
          }[]) || []
        ).map((tec) => ({
          legajo: tec.TEC_LEG,
          nombre: tec.TEC_nya,
          estaDisponible: tec.TEC_estaDisponible ?? true,
          especialidadesIds: (tec.Especialidades_Tecnicos || []).map((x) => x.ESP_ID),
          urlFoto: tec.url_foto ?? null,
        }))
      );

      setEmpresasExternas(
        (
          (respEmpresas.data as { EMPEX_CUIT: number; EMPEX_nombre: string }[]) || []
        ).map((e) => ({
          cuit: e.EMPEX_CUIT,
          nombre: e.EMPEX_nombre,
        }))
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al cargar los planes preventivos.';
      if (!silencioso) {
        mostrarNotificacion(msg, 'error');
      } else {
        console.error('Error al recargar planes preventivos en segundo plano:', msg);
      }
    } finally {
      if (!silencioso) {
        setEstaCargando(false);
      }
    }
  }, [mostrarNotificacion]);

  useEffect(() => {
    // 1. Carga inicial con indicador de carga
    cargarDatos(false);

    // 2. Suscripción en tiempo real (Supabase Realtime) con debounce para actualizar planes y calendario
    let timerDebounce: ReturnType<typeof setTimeout> | null = null;
    const recargarDebounced = () => {
      if (timerDebounce) clearTimeout(timerDebounce);
      timerDebounce = setTimeout(() => {
        cargarDatos(true);
      }, 300);
    };

    // Canal dedicado para tablas ya publicadas en supabase_realtime (OR y Linea_Tarea)
    const canalPlanesOR = supabaseCliente
      .channel('prisma_planes_or_canal')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'OR' }, recargarDebounced)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Linea_Tarea' }, recargarDebounced)
      .subscribe();

    // Canal separado para tablas de planes/equipos/cronograma
    const canalPlanes = supabaseCliente
      .channel('prisma_planes_preventivos_canal')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'PlanMantPrev' }, recargarDebounced)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Tareas_Generica_Plan' }, recargarDebounced)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Historial_Mantenimiento_Preventivo' }, recargarDebounced)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Equipo' }, recargarDebounced)
      .subscribe();

    const manejarRecargaSilenciosa = () => {
      recargarDebounced();
    };

    const manejarCambioVisibilidad = () => {
      if (document.visibilityState === 'visible') {
        recargarDebounced();
      }
    };

    // Respaldo periódico mientras la pestaña sea visible (útil en doble monitor sin foco activo)
    const intervaloPolling = setInterval(() => {
      if (document.visibilityState === 'visible') {
        cargarDatos(true);
      }
    }, 8000);

    window.addEventListener('prisma:recargar-planes', manejarRecargaSilenciosa);
    window.addEventListener('prisma:recargar-or', manejarRecargaSilenciosa);
    window.addEventListener('focus', manejarRecargaSilenciosa);
    document.addEventListener('visibilitychange', manejarCambioVisibilidad);

    return () => {
      if (timerDebounce) clearTimeout(timerDebounce);
      clearInterval(intervaloPolling);
      supabaseCliente.removeChannel(canalPlanesOR);
      supabaseCliente.removeChannel(canalPlanes);
      window.removeEventListener('prisma:recargar-planes', manejarRecargaSilenciosa);
      window.removeEventListener('prisma:recargar-or', manejarRecargaSilenciosa);
      window.removeEventListener('focus', manejarRecargaSilenciosa);
      document.removeEventListener('visibilitychange', manejarCambioVisibilidad);
    };
  }, [cargarDatos]);

  // Grupos de filtros para el modal estándar (idéntico a la vista de ORs)
  const gruposFiltros = useMemo<GrupoFiltro[]>(
    () => [
      {
        id: GRUPO_REGISTRO,
        etiqueta: 'Registro',
        tipo: 'select',
        opciones: opcionesRegistro,
      },
      {
        id: 'tipo',
        etiqueta: 'Tipo de equipo',
        tipo: 'select',
        opciones: tiposEquipo.map((t) => ({
          valor: String(t.id),
          etiqueta: t.nombre,
        })),
      },
      {
        id: 'periodo',
        etiqueta: 'Próxima aplicación',
        tipo: 'rangoFecha',
        placeholder: 'Período de próxima aplicación',
        permitirFechasFuturas: true,
      },
    ],
    [tiposEquipo]
  );

  const cantidadFiltrosAplicados = useMemo(
    () => contarFiltros(gruposFiltros, valoresFiltros),
    [gruposFiltros, valoresFiltros]
  );

  // Filtrado de planes según búsqueda y modal de filtros
  const planesFiltrados = useMemo(() => {
    return planes.filter((plan) => {
      // 1. Registro (Habilitados / Inhabilitados)
      if (!coincideRegistro(plan.activo, valoresFiltros)) return false;

      // 2. Tipo de equipo
      if (!coincideMultiseleccion(valoresFiltros['tipo'], plan.teqId)) {
        return false;
      }

      // 3. Período de próxima aplicación (debe afectar a la fecha de próximo equipo afectado)
      if (valoresFiltros['periodo'] && valoresFiltros['periodo'].length > 0) {
        const fechaProxima = plan.proximoEquipoAfectado?.fecha;
        if (!fechaProxima || !coincideRangoFecha(fechaProxima, valoresFiltros['periodo'])) {
          return false;
        }
      }

      // 4. Búsqueda por texto (título, descripción, nombre de tipo o ID de plan)
      if (!terminoBusqueda.trim()) return true;

      return coincideBusqueda(
        [
          plan.id,
          String(plan.id).padStart(3, '0'),
          plan.titulo,
          plan.descripcion,
          plan.tipoEquipoNombre,
        ],
        terminoBusqueda
      );
    });
  }, [planes, terminoBusqueda, valoresFiltros]);

  // Filtrado de eventos del calendario según estado, tipo, período y búsqueda
  const eventosFiltrados = useMemo(() => {
    return eventosCalendario.filter((ev) => {
      // 1. Registro según el plan al que pertenece el evento
      const plan = planes.find((p) => p.id === ev.planId);
      if (plan && !coincideRegistro(plan.activo, valoresFiltros)) return false;

      // 2. Tipo de equipo
      if (!coincideMultiseleccion(valoresFiltros['tipo'], ev.tipoEquipoId)) {
        return false;
      }

      // 3. Período
      if (!coincideRangoFecha(ev.fecha, valoresFiltros['periodo'])) {
        return false;
      }

      // 3. Búsqueda por texto
      if (!terminoBusqueda.trim()) return true;

      return coincideBusqueda(
        [
          ev.equipoNombre,
          ev.equipoModelo,
          ev.planTitulo,
          ev.tipoEquipoNombre,
          ev.orId ? String(ev.orId) : null,
          ev.orId ? `OR #${ev.orId}` : null,
        ],
        terminoBusqueda
      );
    });
  }, [eventosCalendario, planes, valoresFiltros, terminoBusqueda]);

  // Agrupamiento por Tipo de Equipo para vista de Lista (según mockup)
  const gruposPorTipo = useMemo(() => {
    const mapaGrupos = new Map<
      number,
      {
        teqId: number;
        teqNombre: string;
        teqIcono?: string | null;
        planes: PlanPreventivo[];
      }
    >();

    planesFiltrados.forEach((plan) => {
      if (!mapaGrupos.has(plan.teqId)) {
        mapaGrupos.set(plan.teqId, {
          teqId: plan.teqId,
          teqNombre: plan.tipoEquipoNombre,
          teqIcono: plan.tipoEquipoIcono,
          planes: [],
        });
      }
      mapaGrupos.get(plan.teqId)?.planes.push(plan);
    });

    const resultado = Array.from(mapaGrupos.values());
    resultado.forEach((grupo) => {
      switch (criterioOrden) {
        case 'fecha_prog_asc':
        case 'proximo_asc':
          grupo.planes.sort((a, b) => {
            const fechaA = a.proximoEquipoAfectado?.fecha;
            const fechaB = b.proximoEquipoAfectado?.fecha;
            if (!fechaA && !fechaB) return 0;
            if (!fechaA) return 1;
            if (!fechaB) return -1;
            return new Date(fechaA).getTime() - new Date(fechaB).getTime();
          });
          break;
        case 'fecha_prog_desc':
          grupo.planes.sort((a, b) => {
            const fechaA = a.proximoEquipoAfectado?.fecha;
            const fechaB = b.proximoEquipoAfectado?.fecha;
            if (!fechaA && !fechaB) return 0;
            if (!fechaA) return 1;
            if (!fechaB) return -1;
            return new Date(fechaB).getTime() - new Date(fechaA).getTime();
          });
          break;
        case 'nombre_asc':
          grupo.planes.sort((a, b) => a.titulo.localeCompare(b.titulo));
          break;
        case 'nombre_desc':
          grupo.planes.sort((a, b) => b.titulo.localeCompare(a.titulo));
          break;
        case 'id_asc':
          grupo.planes.sort((a, b) => a.id - b.id);
          break;
        case 'id_desc':
          grupo.planes.sort((a, b) => b.id - a.id);
          break;
        default:
          break;
      }
    });

    return resultado;
  }, [planesFiltrados, criterioOrden]);

  // Solicitar edición de plan: verificar si tiene ORs abiertas
  const solicitarEditarPlan = async (plan: PlanPreventivo) => {
    try {
      const { data: orsAbiertas, error } = await supabaseCliente
        .from('OR')
        .select('OR_ID')
        .eq('PLMNTPR_ID', plan.id)
        .in('OR_estado', [0, 2, 4, 5]);

      if (error) throw new Error(error.message);

      const cantidad = orsAbiertas?.length || 0;
      if (cantidad > 0) {
        setBloqueoEdicionPlan({ plan, cantidadOrsAbiertas: cantidad });
      } else {
        setPlanAEditar(plan);
        setModalFormularioAbierto(true);
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Error al verificar las órdenes de reparación del plan.';
      mostrarNotificacion(msg, 'error');
    }
  };

  // Solicitar inhabilitación de plan: consultar ORs abiertas para advertir al usuario
  const solicitarInhabilitarPlan = async (plan: PlanPreventivo) => {
    try {
      const { data: orsAbiertas, error } = await supabaseCliente
        .from('OR')
        .select('OR_ID')
        .eq('PLMNTPR_ID', plan.id)
        .in('OR_estado', [0, 2, 4, 5]);

      if (error) throw new Error(error.message);

      const cantidad = orsAbiertas?.length || 0;
      setInhabilitacionPlan({ plan, cantidadOrsAbiertas: cantidad });
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Error al verificar las órdenes de reparación del plan.';
      mostrarNotificacion(msg, 'error');
    }
  };

  // Inhabilitar plan preventivo y cancelar sus ORs no iniciadas
  const confirmarInhabilitacion = async () => {
    if (!inhabilitacionPlan) return;

    const { plan, cantidadOrsAbiertas } = inhabilitacionPlan;
    setEstaInhabilitando(true);
    try {
      // 1. Inhabilitar plan
      const { error } = await supabaseCliente
        .from('PlanMantPrev')
        .update({ PLMNTPR_activo: false })
        .eq('PLMNTPR_ID', plan.id);

      if (error) throw new Error(error.message);

      // 2. Cancelar ORs preventivas abiertas o pendientes que no hayan iniciado
      let ordenesCanceladasCount = 0;
      if (cantidadOrsAbiertas > 0) {
        const { data: ordenesPlan } = await supabaseCliente
          .from('OR')
          .select('OR_ID, OR_estado, Linea_Tarea(LINTAR_estado, LINTAR_activo)')
          .eq('PLMNTPR_ID', plan.id)
          .in('OR_estado', [0, 2, 4, 5]);

        interface FilaORPlan {
          OR_ID: number;
          Linea_Tarea?: { LINTAR_estado: number; LINTAR_activo: boolean }[];
        }

        const ordenesACancelar: number[] = [];
        ((ordenesPlan as unknown as FilaORPlan[]) || []).forEach((ord) => {
          const tareasActivas = (ord.Linea_Tarea || []).filter((t) => t.LINTAR_activo);
          const tieneTareasIniciadas = tareasActivas.some(
            (t) => t.LINTAR_estado === 1 || t.LINTAR_estado === 3
          );
          if (!tieneTareasIniciadas) {
            ordenesACancelar.push(ord.OR_ID);
          }
        });

        if (ordenesACancelar.length > 0) {
          const ahora = new Date().toISOString();
          await supabaseCliente
            .from('OR')
            .update({ OR_estado: 3, OR_fecha_fin: ahora })
            .in('OR_ID', ordenesACancelar);

          await supabaseCliente
            .from('Linea_Tarea')
            .update({ LINTAR_estado: 4 })
            .in('OR_ID', ordenesACancelar)
            .eq('LINTAR_activo', true)
            .eq('LINTAR_estado', 0);

          ordenesCanceladasCount = ordenesACancelar.length;
        }
      }

      // 3. Limpiar cronograma futuro del plan
      await supabaseCliente
        .from('Historial_Mantenimiento_Preventivo')
        .update({
          HMP_proxima_fecha: null,
          HMP_activo: false,
        })
        .eq('PLMNTPR_ID', plan.id);

      // 4. Actualizar estado local
      setPlanes((prev) =>
        prev.map((p) =>
          p.id === plan.id ? { ...p, activo: false } : p
        )
      );

      const detalleCanceladas =
        ordenesCanceladasCount > 0
          ? ` y se cancelaron ${ordenesCanceladasCount} orden${ordenesCanceladasCount !== 1 ? 'es' : ''} de reparación.`
          : '.';
      mostrarNotificacion(
        `Se inhabilitó el plan #${plan.id}${detalleCanceladas}`,
        'exito'
      );
      setInhabilitacionPlan(null);
      await cargarDatos(true);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Error al inhabilitar el plan preventivo.';
      mostrarNotificacion(msg, 'error');
    } finally {
      setEstaInhabilitando(false);
    }
  };

  // Opciones adaptadas para el modal de detalle de OR (ModalTareasOR)
  const tecnicosParaModalOR: TecnicoOpcionOR[] = useMemo(() => {
    return tecnicos.map((t) => ({
      legajo: t.legajo,
      nombre: t.nombre,
      especialidades: t.especialidadesIds,
      estaDisponible: t.estaDisponible,
    }));
  }, [tecnicos]);

  const tareasGenericasParaModalOR: TareaGenericaOpcionOR[] = useMemo(() => {
    return tareasGenericas.map((tg) => ({
      id: tg.id,
      nombre: tg.nombre,
      especialidadId: tg.espId,
      especialidadNombre: tg.espNombre,
    }));
  }, [tareasGenericas]);

  // HU-53: Abrir modal real de la orden de reparación al hacer clic en un badge del calendario
  const manejarSeleccionarOR = useCallback(
    async (orId: number) => {
      try {
        const { data, error } = await supabaseCliente
          .from('OR')
          .select(`
            OR_ID,
            PLMNTPR_ID,
            EQUIPO_ID,
            OR_descripcion,
            OR_estado,
            OR_prioridad,
            OR_fecha_alta,
            OR_fecha_programada,
            OR_fecha_fin,
            ADM_LEG,
            EMP_CUIT,
            Admin (
              ADM_LEG,
              ADM_nya
            ),
            Equipo (
              EQP_nombre,
              Tipo_Equipo (
                TEQ_nombre
              )
            )
          `)
          .eq('OR_ID', orId)
          .single();

        if (error) throw new Error(error.message);
        if (!data) return;

        const reg = data as unknown as RegistroORConsultaDetalle;
        const evento = eventosCalendario.find((e) => e.orId === orId);
        const plan = planes.find((p) => p.id === reg.PLMNTPR_ID);
        const adminObj = obtenerElementoUnico(reg.Admin);
        const eqpObj = obtenerElementoUnico(reg.Equipo);
        const teqObj = eqpObj ? obtenerElementoUnico(eqpObj.Tipo_Equipo) : null;

        const ordenMapeada: OR = {
          or_id: String(reg.OR_ID),
          plmn_id: reg.PLMNTPR_ID
            ? String(reg.PLMNTPR_ID)
            : evento?.planId
            ? String(evento.planId)
            : '',
          eqp_id: String(reg.EQUIPO_ID),
          eqp_nombre:
            eqpObj?.EQP_nombre || evento?.equipoNombre || `Equipo #${reg.EQUIPO_ID}`,
          eqp_tipo_nombre:
            teqObj?.TEQ_nombre ||
            evento?.tipoEquipoNombre ||
            plan?.tipoEquipoNombre ||
            'Equipo',
          descripcion: reg.OR_descripcion || '',
          estado: (reg.OR_estado ?? 0) as EstadoOR,
          prioridad: (reg.OR_prioridad ?? 1) as PrioridadOR,
          fecha_alta: reg.OR_fecha_alta || '',
          fecha_programada: reg.OR_fecha_programada || null,
          fecha_fin: reg.OR_fecha_fin || null,
          activo: true,
          adm_leg: reg.ADM_LEG ? Number(reg.ADM_LEG) : null,
          admin_nya: adminObj?.ADM_nya || null,
          emp_cuit: reg.EMP_CUIT ? Number(reg.EMP_CUIT) : null,
          Admin: adminObj || null,
        };

        setOrdenDetalleSeleccionada(ordenMapeada);
      } catch (err: unknown) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Error al cargar los detalles de la orden de reparación.';
        mostrarNotificacion(msg, 'error');
      }
    },
    [eventosCalendario, planes, mostrarNotificacion]
  );

  return (
    <div className={estilos.contenedorVista}>
      {/* Barra de Filtros y Acciones */}
      <BarraFiltros
        terminoBusqueda={terminoBusqueda}
        alCambiarBusqueda={setTerminoBusqueda}
        placeholderBusqueda="Buscar por descripción, tipo o ID..."
        alHacerClicFiltrar={() => setModalFiltrosAbierto((prev) => !prev)}
        estaFiltrosAbierto={modalFiltrosAbierto}
        cantidadFiltrosAplicados={cantidadFiltrosAplicados}
        tooltipFiltrar="Filtrar planes preventivos"
        opcionesOrden={OPCIONES_ORDEN_PLANES}
        ordenActivo={criterioOrden}
        alCambiarOrden={setCriterioOrden}
        tooltipOrdenar="Ordenar planes"
        accionesIzquierda={
          <button
            type="button"
            className={`${estilos.botonVistaToggle} ${
              vistaModo === 'calendario' ? estilos.botonVistaToggleActivo : ''
            }`}
            onClick={() =>
              setVistaModo((prev) => (prev === 'lista' ? 'calendario' : 'lista'))
            }
            title={
              vistaModo === 'lista'
                ? 'Ver vista calendario'
                : 'Ver vista lista'
            }
            aria-label={
              vistaModo === 'lista'
                ? 'Ver vista calendario'
                : 'Ver vista lista'
            }
          >
            {vistaModo === 'lista' ? (
              <CalendarIcon size={16} strokeWidth={1.8} />
            ) : (
              <ListIcon size={16} strokeWidth={1.8} />
            )}
          </button>
        }
        accionesDerecha={
          <BotonAccion
            variante="confirmar"
            texto="Nuevo Plan de Mantenimiento"
            icono={<Plus size={16} />}
            posicionIcono="derecha"
            onClick={() => {
              setPlanAEditar(null);
              setModalFormularioAbierto(true);
            }}
          />
        }
      />

      <ModalFiltros
        estaAbierto={modalFiltrosAbierto}
        grupos={gruposFiltros}
        valores={valoresFiltros}
        valoresIniciales={filtrosIniciales}
        alCerrar={() => setModalFiltrosAbierto(false)}
        alAplicar={setValoresFiltros}
        opcionesOrden={OPCIONES_ORDEN_PLANES}
        ordenActivo={criterioOrden}
        ordenInicial={OPCIONES_ORDEN_PLANES[0]?.id}
        alCambiarOrden={setCriterioOrden}
      />

      {/* Contenido principal: Cargando / Lista agrupada con tickets / Calendario / Vacío */}
      {estaCargando ? (
        <div className={estilos.contenedorCargando}>
          <CuboAnimado size={40} modo="cargando" />
          <span>Cargando planes preventivos...</span>
        </div>
      ) : vistaModo === 'calendario' ? (
        <CalendarioPlanes
          eventos={eventosFiltrados}
          planes={planes}
          alSeleccionarPlan={(plan) => setPlanDetalle(plan)}
          alSeleccionarOR={manejarSeleccionarOR}
        />
      ) : gruposPorTipo.length === 0 ? (
        <div className={estilos.estadoVacio}>
          <Inbox size={42} className={estilos.iconoEstadoVacio} />
          <p className={estilos.textoEstadoVacio}>
            Ningún plan coincide con tu búsqueda.
          </p>
          <p className={estilos.subtextoEstadoVacio}>
            {terminoBusqueda || cantidadFiltrosAplicados > 0
              ? 'Intentá modificando los criterios de búsqueda o filtros.'
              : 'Podés comenzar creando el primer plan preventivo con el botón "Nuevo Plan de Mantenimiento".'}
          </p>
        </div>
      ) : (
        <div className={estilos.listaGrupos}>
          {gruposPorTipo.map((grupo) => {
            const estaColapsado = gruposColapsados.has(grupo.teqId);
            const IconoTipo =
              grupo.teqIcono && MAPA_ICONOS[grupo.teqIcono]
                ? MAPA_ICONOS[grupo.teqIcono]
                : Layers;

            return (
              <div key={grupo.teqId} className={estilos.seccionGrupo}>
                <button
                  type="button"
                  className={estilos.cabeceraGrupo}
                  onClick={() => alternarColapsoGrupo(grupo.teqId)}
                  aria-expanded={!estaColapsado}
                  title={estaColapsado ? `Expandir ${grupo.teqNombre}` : `Colapsar ${grupo.teqNombre}`}
                >
                  <div className={estilos.iconoGrupoWrapper}>
                    <IconoTipo size={13} strokeWidth={2} />
                  </div>
                  <span className={estilos.tituloGrupo}>{grupo.teqNombre}</span>
                  <span className={estilos.conteoGrupo}>
                    {grupo.planes.length} plan
                    {grupo.planes.length !== 1 ? 'es' : ''}
                  </span>
                  <div className={estilos.lineaSeparadoraGrupo} />
                  <ChevronDown
                    size={16}
                    className={`${estilos.chevronIcono} ${
                      estaColapsado ? estilos.chevronColapsado : ''
                    }`}
                  />
                </button>

                {!estaColapsado && (
                  <div className={estilos.filasGrupo}>
                    {grupo.planes.map((plan) => (
                      <TarjetaPlan
                        key={plan.id}
                        plan={plan}
                        alVerDetalle={(p) => setPlanDetalle(p)}
                        alEditar={solicitarEditarPlan}
                        alInhabilitar={solicitarInhabilitarPlan}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Formulario (Creación y Edición) */}
      <FormularioPlan
        estaAbierto={modalFormularioAbierto}
        alCerrar={() => {
          setModalFormularioAbierto(false);
          setPlanAEditar(null);
        }}
        planAEditar={planAEditar}
        tiposEquipo={tiposEquipo}
        tareasGenericas={tareasGenericas}
        tecnicos={tecnicos}
        empresasExternas={empresasExternas}
        alGuardarExitoso={() => cargarDatos(true)}
      />

      {/* Modal Detalle (Solo lectura) */}
      <DetallePlan
        plan={planDetalle}
        alCerrar={() => setPlanDetalle(null)}
        alEditar={(p) => {
          setPlanDetalle(null);
          solicitarEditarPlan(p);
        }}
        alInhabilitar={(p) => {
          setPlanDetalle(null);
          solicitarInhabilitarPlan(p);
        }}
      />

      {/* Modal Popup de Bloqueo de Edición si tiene ORs abiertas */}
      <ModalConfirmacion
        estaAbierto={Boolean(bloqueoEdicionPlan)}
        titulo="No se puede editar el plan"
        mensaje={`No es posible editar el plan #${bloqueoEdicionPlan?.plan.id} (${bloqueoEdicionPlan?.plan.titulo || bloqueoEdicionPlan?.plan.descripcion}) porque tiene ${bloqueoEdicionPlan?.cantidadOrsAbiertas} orden${(bloqueoEdicionPlan?.cantidadOrsAbiertas ?? 0) > 1 ? 'es' : ''} de reparación abierta${(bloqueoEdicionPlan?.cantidadOrsAbiertas ?? 0) > 1 ? 's' : ''} asociada${(bloqueoEdicionPlan?.cantidadOrsAbiertas ?? 0) > 1 ? 's' : ''}. Para editar este plan, primero debés cerrar o cancelar sus órdenes de reparación abiertas.`}
        textoConfirmar="Entendido"
        ocultarCancelar={true}
        variante="advertencia"
        alConfirmar={() => setBloqueoEdicionPlan(null)}
        alCancelar={() => setBloqueoEdicionPlan(null)}
      />

      {/* Modal Confirmación de Inhabilitación */}
      <ModalConfirmacion
        estaAbierto={Boolean(inhabilitacionPlan)}
        titulo="¿Inhabilitar plan preventivo?"
        mensaje={
          inhabilitacionPlan && inhabilitacionPlan.cantidadOrsAbiertas > 0
            ? `¿Está seguro de inhabilitar el plan #${inhabilitacionPlan.plan.id} (${inhabilitacionPlan.plan.titulo || inhabilitacionPlan.plan.descripcion})? El plan tiene ${inhabilitacionPlan.cantidadOrsAbiertas} orden${inhabilitacionPlan.cantidadOrsAbiertas > 1 ? 'es' : ''} de reparación abierta${inhabilitacionPlan.cantidadOrsAbiertas > 1 ? 's' : ''} asociada${inhabilitacionPlan.cantidadOrsAbiertas > 1 ? 's' : ''} que pasarán automáticamente al estado "Cancelada".`
            : `¿Está seguro de inhabilitar el plan #${inhabilitacionPlan?.plan.id} (${inhabilitacionPlan?.plan.titulo || inhabilitacionPlan?.plan.descripcion})? Los planes inhabilitados dejan de agendar tareas automáticas en el calendario.`
        }
        textoConfirmar={
          inhabilitacionPlan && inhabilitacionPlan.cantidadOrsAbiertas > 0
            ? 'Inhabilitar y cancelar ORs'
            : 'Inhabilitar'
        }
        textoCancelar="Cancelar"
        variante="peligro"
        iconoConfirmar={<Repeat size={14} />}
        estaCargando={estaInhabilitando}
        alConfirmar={confirmarInhabilitacion}
        alCancelar={() => setInhabilitacionPlan(null)}
      />

      {/* Modal Detalle de OR (modal real de la orden de reparación) */}
      <ModalTareasOR
        estaAbierto={ordenDetalleSeleccionada !== null}
        alCerrar={() => setOrdenDetalleSeleccionada(null)}
        orden={ordenDetalleSeleccionada}
        tecnicos={tecnicosParaModalOR}
        tareasGenericas={tareasGenericasParaModalOR}
        alActualizarOrden={(ordActualizada) => {
          if (ordActualizada) {
            setOrdenDetalleSeleccionada(ordActualizada);
          }
          cargarDatos(true);
        }}
        alActualizarTareas={() => cargarDatos(true)}
      />
    </div>
  );
};
