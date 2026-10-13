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
import { BarraFiltros } from '../../../components/BarraFiltros';
import { BotonAccion } from '../../../components/BotonAccion';
import { ModalConfirmacion } from '../../../components/ModalConfirmacion';
import { CuboAnimado } from '../../../components/CuboAnimado';
import { coincideBusqueda } from '../../../lib/utilsBusqueda';
import { supabaseCliente } from '../../../lib/supabaseCliente';
import { useNotificacion } from '../../../context/ContextoNotificacion';
import { useFiltrosSesion } from '../../../lib/cacheFiltrosSesion';
import {
  PlanPreventivo,
  TareaPlan,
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
import { MAPA_ICONOS } from '../../Inventario/TabTipos';
import estilos from './VistaPlanesPreventivos.module.css';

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

type EstadoFiltro = 'Activos' | 'Inhabilitados' | 'Todos';

export const VistaPlanesPreventivos: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();

  const [planes, setPlanes] = useState<PlanPreventivo[]>([]);
  const [tiposEquipo, setTiposEquipo] = useState<TipoEquipoOpcion[]>([]);
  const [tareasGenericas, setTareasGenericas] = useState<TareaGenericaOpcion[]>([]);
  const [tecnicos, setTecnicos] = useState<TecnicoOpcion[]>([]);
  const [empresasExternas, setEmpresasExternas] = useState<EmpresaExternaOpcion[]>([]);

  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [terminoBusqueda, setTerminoBusqueda] = useFiltrosSesion<string>('filtro_planes_busqueda', '');
  const [vistaModo, setVistaModo] = useState<'lista' | 'calendario'>('lista');

  // Filtros interactivos del mockup
  const [tipoFiltro, setTipoFiltro] = useFiltrosSesion<string>('filtro_planes_tipo', 'Todos');
  const [estadoFiltro, setEstadoFiltro] = useFiltrosSesion<EstadoFiltro>('filtro_planes_estado', 'Activos');
  const [panelFiltrosAbierto, setPanelFiltrosAbierto] = useState<boolean>(false);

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
  const cargarDatos = useCallback(async () => {
    setEstaCargando(true);
    try {
      const [
        respPlanes,
        respTareasPlan,
        respTiposEquipo,
        respEquipos,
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
          .select('TEQ_ID')
          .eq('EQP_activo', true),

        supabaseCliente
          .from('Tarea_Generica')
          .select('TAR_ID, TAR_nombre, ESP_ID, Especialidad(ESP_nombre)')
          .eq('TAR_activo', true)
          .order('TAR_nombre'),

        supabaseCliente
          .from('Tecnico')
          .select('TEC_LEG, TEC_nya, TEC_estaDisponible, Especialidades_Tecnicos(ESP_ID)')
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
      if (respTecnicos.data) {
        (respTecnicos.data as { TEC_LEG: number; TEC_nya: string }[]).forEach((t) => {
          mapaTecnicos.set(t.TEC_LEG, t.TEC_nya);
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

          const esTecnico = Boolean(tp.TEC_LEG);
          const asignadoNombre = esTecnico
            ? (tp.TEC_LEG ? mapaTecnicos.get(tp.TEC_LEG) : null) || `Técnico #${tp.TEC_LEG}`
            : (tp.EMPEX_CUIT ? mapaEmpresas.get(tp.EMPEX_CUIT) : null) || `Empresa #${tp.EMPEX_CUIT}`;

          tareasPorPlan[planId].push({
            targenplanId: tp.TARGENPLAN_ID,
            tarId: tp.TAR_ID,
            nombreTarea: tgObj?.TAR_nombre || tp.TARGENPLAN_nombre,
            espId: tgObj?.ESP_ID || 0,
            espNombre: espObj?.ESP_nombre,
            tipo: esTecnico ? 'Técnico' : 'Empresa externa',
            tecLeg: tp.TEC_LEG,
            empexCuit: tp.EMPEX_CUIT,
            asignadoNombre,
            activo: tp.TARGENPLAN_activo,
          });
        });
      }

      // Mapear planes
      const planesData = respPlanes.data as unknown as FilaPlanMantPrevSupabase[];
      const planesMapeados: PlanPreventivo[] = (planesData || []).map((p) => {
        const teq = obtenerElementoUnico(p.Tipo_Equipo);
        const nombreAdmin = p.ADM_LEG ? mapaAdmins.get(p.ADM_LEG) : null;
        const { titulo, descripcion } = extraerTituloYDescripcion(
          p.PLMNTPR_descripcion,
          p.PLMNTPR_titulo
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
            p.PLMNTPR_fecha_inicio || new Date().toISOString().split('T')[0],
          activo: p.PLMNTPR_activo,
          admLeg: p.ADM_LEG,
          creadoPor: nombreAdmin || 'admin',
          creadoEl: p.PLMNTPR_creado_el || new Date().toISOString(),
          tareas: tareasPorPlan[p.PLMNTPR_ID] || [],
          equiposAfectadosCount: equiposPorTipo[p.TEQ_ID] ?? 0,
        };
      });

      setPlanes(planesMapeados);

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
            Especialidades_Tecnicos?: { ESP_ID: number }[];
          }[]) || []
        ).map((tec) => ({
          legajo: tec.TEC_LEG,
          nombre: tec.TEC_nya,
          estaDisponible: tec.TEC_estaDisponible ?? true,
          especialidadesIds: (tec.Especialidades_Tecnicos || []).map((x) => x.ESP_ID),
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
      mostrarNotificacion(msg, 'error');
    } finally {
      setEstaCargando(false);
    }
  }, [mostrarNotificacion]);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  // Cantidad de filtros aplicados
  const cantidadFiltrosAplicados =
    (tipoFiltro !== 'Todos' ? 1 : 0) + (estadoFiltro !== 'Activos' ? 1 : 0);

  // Filtrado de planes según búsqueda y panel de filtros
  const planesFiltrados = useMemo(() => {
    return planes.filter((plan) => {
      // 1. Estado
      if (estadoFiltro === 'Activos' && !plan.activo) return false;
      if (estadoFiltro === 'Inhabilitados' && plan.activo) return false;

      // 2. Tipo de equipo
      if (tipoFiltro !== 'Todos' && plan.tipoEquipoNombre !== tipoFiltro) {
        return false;
      }

      // 3. Búsqueda por texto (título, descripción, nombre de tipo o ID de plan)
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
  }, [planes, terminoBusqueda, tipoFiltro, estadoFiltro]);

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

    return Array.from(mapaGrupos.values());
  }, [planesFiltrados]);

  // Solicitar edición de plan: verificar si tiene ORs abiertas
  const solicitarEditarPlan = async (plan: PlanPreventivo) => {
    try {
      const { data: orsAbiertas, error } = await supabaseCliente
        .from('OR')
        .select('OR_ID')
        .eq('PLMNTPR_ID', plan.id)
        .eq('OR_activo', true)
        .in('OR_estado', [0, 2]);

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
        .eq('OR_activo', true)
        .in('OR_estado', [0, 2]);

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

  // Inhabilitar plan preventivo y cancelar sus ORs abiertas
  const confirmarInhabilitacion = async () => {
    if (!inhabilitacionPlan) return;

    const { plan, cantidadOrsAbiertas } = inhabilitacionPlan;
    setEstaInhabilitando(true);
    try {
      // 1. Si tiene ORs abiertas, cancelarlas (OR_estado = 3)
      if (cantidadOrsAbiertas > 0) {
        const fechaFin = new Date().toISOString();
        const { error: errorORs } = await supabaseCliente
          .from('OR')
          .update({
            OR_estado: 3,
            OR_fecha_fin: fechaFin,
          })
          .eq('PLMNTPR_ID', plan.id)
          .eq('OR_activo', true)
          .in('OR_estado', [0, 2]);

        if (errorORs) throw new Error(errorORs.message);
      }

      // 2. Inhabilitar el plan en PlanMantPrev
      const { error: errorPlan } = await supabaseCliente
        .from('PlanMantPrev')
        .update({ PLMNTPR_activo: false })
        .eq('PLMNTPR_ID', plan.id);

      if (errorPlan) throw new Error(errorPlan.message);

      // 3. Actualizar estado local
      setPlanes((prev) =>
        prev.map((p) =>
          p.id === plan.id ? { ...p, activo: false } : p
        )
      );

      mostrarNotificacion(
        cantidadOrsAbiertas > 0
          ? `Se inhabilitó el plan #${plan.id} y se cancelaron ${cantidadOrsAbiertas} orden${cantidadOrsAbiertas > 1 ? 'es' : ''} de reparación abierta${cantidadOrsAbiertas > 1 ? 's' : ''}.`
          : `Se inhabilitó el plan #${plan.id} correctamente.`,
        'exito'
      );
      setInhabilitacionPlan(null);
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

  return (
    <div className={estilos.contenedorVista}>
      {/* Barra de Filtros y Acciones */}
      <BarraFiltros
        terminoBusqueda={terminoBusqueda}
        alCambiarBusqueda={setTerminoBusqueda}
        placeholderBusqueda="Buscar por descripción, tipo o ID..."
        alHacerClicFiltrar={() => setPanelFiltrosAbierto((prev) => !prev)}
        estaFiltrosAbierto={panelFiltrosAbierto}
        cantidadFiltrosAplicados={cantidadFiltrosAplicados}
        tooltipFiltrar="Filtrar planes"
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

      {/* Panel desplegable de filtros interactivos integrado bajo la barra */}
      <div
        className={`${estilos.panelFiltros} ${
          panelFiltrosAbierto ? estilos.panelFiltrosAbierto : ''
        }`}
      >
        <div className={estilos.contenidoFiltros}>
          <div className={estilos.bloqueFiltro}>
            <span className={estilos.etiquetaFiltro}>TIPO DE EQUIPO</span>
            <div className={estilos.chipsContenedor}>
              {['Todos', ...tiposEquipo.map((t) => t.nombre)].map((tipoNom) => {
                const activo = tipoFiltro === tipoNom;
                return (
                  <button
                    key={tipoNom}
                    type="button"
                    className={`${estilos.chip} ${
                      activo ? estilos.chipActivo : ''
                    }`}
                    onClick={() => setTipoFiltro(tipoNom)}
                  >
                    {tipoNom}
                  </button>
                );
              })}
            </div>
          </div>

          <div className={estilos.bloqueFiltro}>
            <span className={estilos.etiquetaFiltro}>ESTADO</span>
            <div className={estilos.grupoSegmentado}>
              {(['Activos', 'Inhabilitados', 'Todos'] as const).map(
                (estado) => {
                  const activo = estadoFiltro === estado;
                  return (
                    <button
                      key={estado}
                      type="button"
                      className={`${estilos.botonSegmentado} ${
                        activo ? estilos.botonSegmentadoActivo : ''
                      }`}
                      onClick={() => setEstadoFiltro(estado)}
                    >
                      {estado}
                    </button>
                  );
                }
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Contenido principal: Cargando / Lista agrupada con tickets / Calendario / Vacío */}
      {estaCargando ? (
        <div className={estilos.contenedorCargando}>
          <CuboAnimado size={40} modo="cargando" />
          <span>Cargando planes preventivos...</span>
        </div>
      ) : vistaModo === 'calendario' ? (
        <CalendarioPlanes
          planes={planesFiltrados}
          alSeleccionarPlan={(plan) => setPlanDetalle(plan)}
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
        alGuardarExitoso={cargarDatos}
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
    </div>
  );
};
