import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Plus,
  Calendar as CalendarIcon,
  List as ListIcon,
  Layers,
  Inbox,
  Repeat,
} from 'lucide-react';
import { BarraFiltros } from '../../../components/BarraFiltros';
import { BotonAccion } from '../../../components/BotonAccion';
import { ModalConfirmacion } from '../../../components/ModalConfirmacion';
import { ModalFiltros } from '../../../components/ModalFiltros';
import { CuboAnimado } from '../../../components/CuboAnimado';
import {
  GrupoFiltro,
  ValoresFiltro,
  filtrosIniciales,
  opcionesRegistro,
  coincideRegistro,
  coincideMultiseleccion,
  contarFiltros,
} from '../../../lib/utilsFiltros';
import { normalizarTexto } from '../../../lib/utilsBusqueda';
import { supabaseCliente } from '../../../lib/supabaseCliente';
import { useNotificacion } from '../../../context/ContextoNotificacion';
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

export const VistaPlanesPreventivos: React.FC = () => {
  const { mostrarNotificacion } = useNotificacion();

  const [planes, setPlanes] = useState<PlanPreventivo[]>([]);
  const [tiposEquipo, setTiposEquipo] = useState<TipoEquipoOpcion[]>([]);
  const [tareasGenericas, setTareasGenericas] = useState<TareaGenericaOpcion[]>([]);
  const [tecnicos, setTecnicos] = useState<TecnicoOpcion[]>([]);
  const [empresasExternas, setEmpresasExternas] = useState<EmpresaExternaOpcion[]>([]);

  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [terminoBusqueda, setTerminoBusqueda] = useState<string>('');
  const [vistaModo, setVistaModo] = useState<'lista' | 'calendario'>('lista');

  // Filtros
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);
  const [valoresFiltro, setValoresFiltro] = useState<ValoresFiltro>(filtrosIniciales);

  // Modales de interacción
  const [modalFormularioAbierto, setModalFormularioAbierto] = useState<boolean>(false);
  const [planAEditar, setPlanAEditar] = useState<PlanPreventivo | null>(null);
  const [planDetalle, setPlanDetalle] = useState<PlanPreventivo | null>(null);
  const [planAInhabilitar, setPlanAInhabilitar] = useState<PlanPreventivo | null>(null);
  const [estaInhabilitando, setEstaInhabilitando] = useState<boolean>(false);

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
          .select('TEC_LEG, TEC_nya, Especialidades_Tecnicos(ESP_ID)')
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

      // Mapas de lookup para nombres sin requerir joins en PostgREST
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
        return {
          id: p.PLMNTPR_ID,
          teqId: p.TEQ_ID,
          tipoEquipoNombre: teq?.TEQ_nombre || `Tipo #${p.TEQ_ID}`,
          tipoEquipoIcono: teq?.TEQ_icono,
          descripcion: p.PLMNTPR_descripcion,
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
            Especialidades_Tecnicos?: { ESP_ID: number }[];
          }[]) || []
        ).map((tec) => ({
          legajo: tec.TEC_LEG,
          nombre: tec.TEC_nya,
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

  // Configuración de grupos para ModalFiltros
  const gruposFiltro: GrupoFiltro[] = useMemo(
    () => [
      {
        id: 'registro',
        etiqueta: 'Estado de registro',
        tipo: 'chips',
        opciones: opcionesRegistro,
      },
      {
        id: 'tipo_equipo',
        etiqueta: 'Tipo de equipo',
        tipo: 'select',
        placeholder: 'Todos los tipos',
        opciones: tiposEquipo.map((t) => ({
          valor: String(t.id),
          etiqueta: t.nombre,
        })),
      },
    ],
    [tiposEquipo]
  );

  const cantidadFiltrosAplicados = contarFiltros(gruposFiltro, valoresFiltro);

  // Filtrado de planes
  const planesFiltrados = useMemo(() => {
    const textoNorm = normalizarTexto(terminoBusqueda);

    return planes.filter((plan) => {
      // 1. Estado (Habilitados / Inhabilitados)
      if (!coincideRegistro(plan.activo, valoresFiltro)) return false;

      // 2. Tipo de equipo
      if (
        !coincideMultiseleccion(
          valoresFiltro['tipo_equipo'],
          String(plan.teqId)
        )
      ) {
        return false;
      }

      // 3. Búsqueda de texto (solo por ID de plan o Tipo de equipo)
      if (!textoNorm) return true;

      const idTexto = String(plan.id);
      const busquedaLimpia = textoNorm.replace('#', '').trim();
      const coincideId = busquedaLimpia.length > 0 && idTexto.includes(busquedaLimpia);
      const coincideTipo = normalizarTexto(plan.tipoEquipoNombre).includes(textoNorm);

      return coincideId || coincideTipo;
    });
  }, [planes, valoresFiltro, terminoBusqueda]);

  // Agrupamiento por Tipo de Equipo para vista de Lista (HU-54)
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

  // HU-57: Inhabilitar plan preventivo
  const confirmarInhabilitacion = async () => {
    if (!planAInhabilitar) return;

    setEstaInhabilitando(true);
    try {
      const { error } = await supabaseCliente
        .from('PlanMantPrev')
        .update({ PLMNTPR_activo: false })
        .eq('PLMNTPR_ID', planAInhabilitar.id);

      if (error) throw new Error(error.message);

      setPlanes((prev) =>
        prev.map((p) =>
          p.id === planAInhabilitar.id ? { ...p, activo: false } : p
        )
      );

      mostrarNotificacion(
        `Se inhabilitó el plan #${planAInhabilitar.id} correctamente.`,
        'exito'
      );
      setPlanAInhabilitar(null);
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
        placeholderBusqueda="Buscar por ID de plan o tipo de equipo..."
        alHacerClicFiltrar={() => setModalFiltrosAbierto((prev) => !prev)}
        estaFiltrosAbierto={modalFiltrosAbierto}
        cantidadFiltrosAplicados={cantidadFiltrosAplicados}
        tooltipFiltrar="Filtrar planes"
        accionesIzquierda={
          <BotonAccion
            onClick={() => setVistaModo((prev) => (prev === 'lista' ? 'calendario' : 'lista'))}
            aria-label={vistaModo === 'lista' ? 'Ver calendario' : 'Ver lista'}
            title={vistaModo === 'lista' ? 'Ver calendario' : 'Ver lista'}
            variante="cancelar"
            icono={
              vistaModo === 'lista' ? (
                <CalendarIcon size={17} strokeWidth={1.5} />
              ) : (
                <ListIcon size={17} strokeWidth={1.5} />
              )
            }
          />
        }
        accionesDerecha={
          <BotonAccion
            variante="confirmar"
            texto="Nuevo plan"
            icono={<Plus size={16} />}
            onClick={() => {
              setPlanAEditar(null);
              setModalFormularioAbierto(true);
            }}
          />
        }
      />

      {/* Modal / Panel de Filtros desplegable arriba de la lista */}
      <ModalFiltros
        estaAbierto={modalFiltrosAbierto}
        grupos={gruposFiltro}
        valores={valoresFiltro}
        valoresIniciales={filtrosIniciales}
        alCerrar={() => setModalFiltrosAbierto(false)}
        alAplicar={(nuevosValores) => {
          setValoresFiltro(nuevosValores);
          setModalFiltrosAbierto(false);
        }}
      />

      {/* Contenido principal: Cargando / Lista agrupada / Calendario / Vacío */}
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
            No se encontraron planes preventivos.
          </p>
          <p className={estilos.subtextoEstadoVacio}>
            {terminoBusqueda || cantidadFiltrosAplicados > 0
              ? 'Intentá modificando los criterios de búsqueda o filtros.'
              : 'Podés comenzar creando el primer plan preventivo con el botón "Nuevo plan".'}
          </p>
        </div>
      ) : (
        <div className={estilos.listaGrupos}>
          {gruposPorTipo.map((grupo) => {
            const IconoTipo =
              grupo.teqIcono && MAPA_ICONOS[grupo.teqIcono]
                ? MAPA_ICONOS[grupo.teqIcono]
                : Layers;

            return (
              <div key={grupo.teqId} className={estilos.tarjetaGrupo}>
                <div className={estilos.cabeceraGrupo}>
                  <IconoTipo size={16} className={estilos.iconoTipoGrupo} />
                  <span className={estilos.tituloGrupo}>{grupo.teqNombre}</span>
                  <span className={estilos.conteoGrupo}>
                    {grupo.planes.length} plan
                    {grupo.planes.length !== 1 ? 'es' : ''}
                  </span>
                </div>

                <div className={estilos.filasGrupo}>
                  {grupo.planes.map((plan) => (
                    <TarjetaPlan
                      key={plan.id}
                      plan={plan}
                      alVerDetalle={(p) => setPlanDetalle(p)}
                      alEditar={(p) => {
                        setPlanAEditar(p);
                        setModalFormularioAbierto(true);
                      }}
                      alInhabilitar={(p) => setPlanAInhabilitar(p)}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal Formulario (Creación y Edición — HU-52, HU-56) */}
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

      {/* Modal Detalle (Solo lectura — HU-54) */}
      <DetallePlan
        plan={planDetalle}
        alCerrar={() => setPlanDetalle(null)}
        alEditar={(p) => {
          setPlanDetalle(null);
          setPlanAEditar(p);
          setModalFormularioAbierto(true);
        }}
      />



      {/* Modal Confirmación de Inhabilitación (HU-57) */}
      <ModalConfirmacion
        estaAbierto={Boolean(planAInhabilitar)}
        titulo="¿Inhabilitar plan preventivo?"
        mensaje={`¿Estás seguro de que deseás inhabilitar el plan #${planAInhabilitar?.id} (${planAInhabilitar?.descripcion})? Los planes inhabilitados dejan de agendar tareas automáticas.`}
        textoConfirmar="Inhabilitar"
        variante="peligro"
        iconoConfirmar={<Repeat size={14} />}
        estaCargando={estaInhabilitando}
        alConfirmar={confirmarInhabilitacion}
        alCancelar={() => setPlanAInhabilitar(null)}
      />
    </div>
  );
};
