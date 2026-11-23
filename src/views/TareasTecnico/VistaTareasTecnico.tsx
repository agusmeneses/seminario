import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { ClipboardList } from 'lucide-react';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { BarraFiltros, OpcionOrden } from '../../components/BarraFiltros';
import { ModalFiltros } from '../../components/ModalFiltros';
import { ListaGenerica } from '../../components/Listado';
import { TarjetaTareaTecnico } from './TarjetaTareaTecnico';
import { ModalDetalleTareaTecnico } from './ModalDetalleTareaTecnico';
import { useAutenticacion } from '../../context/ContextoAutenticacion';
import { useNotificacion } from '../../context/ContextoNotificacion';
import { supabaseCliente } from '../../lib/supabaseCliente';
import {
  TareaTecnico,
  LineaTareaConRelaciones,
  ORItemLineaTarea,
  EquipoItemOR,
  UbicacionEquipoItem,
  TareaGenericaItemLineaTarea,
} from '../../types/tareaTecnico';
import { EstadoLineaTarea, EstadoOR, MAPA_ESTADO_LINEA_TAREA } from '../../types/or';
import { coincideBusqueda } from '../../lib/utilsBusqueda';
import { useFiltrosSesion } from '../../lib/cacheFiltrosSesion';
import {
  GrupoFiltro,
  ValoresFiltro,
  OpcionFiltro,
  coincideMultiseleccion,
  coincideIntervaloFechas,
  contarFiltros,
} from '../../lib/utilsFiltros';
import estilos from './VistaTareasTecnico.module.css';

const GRUPO_ESTADO = 'estado';
const GRUPO_PRIORIDAD = 'prioridad';
const GRUPO_ESPECIALIDAD = 'especialidad';
const GRUPO_TIPO_EQUIPO = 'tipoEquipo';
const GRUPO_PERIODO = 'periodo';

export const OPCIONES_ORDEN_TAREAS: OpcionOrden[] = [
  { id: 'id_desc', etiqueta: 'Fecha / N.º OR (Más recientes)' },
  { id: 'id_asc', etiqueta: 'Fecha / N.º OR (Más antiguas)' },
  { id: 'prioridad_desc', etiqueta: 'Prioridad de la OR (Mayor a menor)' },
  { id: 'prioridad_asc', etiqueta: 'Prioridad de la OR (Menor a mayor)' },
  { id: 'nombre_asc', etiqueta: 'Nombre (A - Z)' },
  { id: 'nombre_desc', etiqueta: 'Nombre (Z - A)' },
  { id: 'fecha_desc', etiqueta: 'Fecha de inicio (Más recientes)' },
  { id: 'fecha_asc', etiqueta: 'Fecha de inicio (Más antiguas)' },
  { id: 'estado_asc', etiqueta: 'Estado (Ascendente)' },
  { id: 'estado_desc', etiqueta: 'Estado (Descendente)' },
];

const filtrosInicialesTareas: ValoresFiltro = {
  [GRUPO_ESTADO]: ['0', '1'], // Pendiente ('0') y En curso / Abierta ('1')
};

export const VistaTareasTecnico: React.FC = () => {
  const { usuario } = useAutenticacion();
  const { mostrarNotificacion } = useNotificacion();

  const [listaTareas, setListaTareas] = useState<TareaTecnico[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useFiltrosSesion<string>(
    'filtro_tareas_tecnico_busqueda',
    ''
  );
  const [criterioOrden, setCriterioOrden] = useState<string>('id_desc');
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);
  const [valoresFiltros, setValoresFiltros] = useFiltrosSesion<ValoresFiltro>(
    'filtro_tareas_tecnico_valores',
    filtrosInicialesTareas
  );

  const [listaEspecialidades, setListaEspecialidades] = useState<{ id: string; nombre: string }[]>([]);
  const [listaTiposEquipo, setListaTiposEquipo] = useState<{ id: string; nombre: string }[]>([]);

  const [tareaSeleccionada, setTareaSeleccionada] = useState<TareaTecnico | null>(null);
  const [estaActualizandoEstado, setEstaActualizandoEstado] = useState<boolean>(false);
  const [iniciarEnModoSuspension, setIniciarEnModoSuspension] = useState<boolean>(false);
  const [idTareaActualizando, setIdTareaActualizando] = useState<string | null>(null);
  const listaTareasRef = useRef<TareaTecnico[]>([]);
  listaTareasRef.current = listaTareas;

  // Cargar catálogos completos para filtros (Especialidades y Tipos de equipo)
  useEffect(() => {
    const cargarCatalogosFiltros = async () => {
      try {
        const [resEsp, resTipos] = await Promise.all([
          supabaseCliente
            .from('Especialidad')
            .select('ESP_ID, ESP_nombre')
            .eq('ESP_activo', true)
            .order('ESP_nombre', { ascending: true }),
          supabaseCliente
            .from('Tipo_Equipo')
            .select('TEQ_ID, TEQ_nombre')
            .eq('TEQ_activo', true)
            .order('TEQ_nombre', { ascending: true }),
        ]);

        if (resEsp.data) {
          setListaEspecialidades(
            resEsp.data.map((e) => ({
              id: String(e.ESP_ID),
              nombre: e.ESP_nombre,
            }))
          );
        }

        if (resTipos.data) {
          setListaTiposEquipo(
            resTipos.data.map((t) => ({
              id: String(t.TEQ_ID),
              nombre: t.TEQ_nombre,
            }))
          );
        }
      } catch (err) {
        console.error('Error cargando catálogos para filtros:', err);
      }
    };

    cargarCatalogosFiltros();
  }, []);

  // Opciones combinadas de Especialidades y Tipos de equipo
  const opcionesEspecialidades: OpcionFiltro[] = useMemo(() => {
    const mapa = new Map<string, string>();
    listaEspecialidades.forEach((e) => mapa.set(e.id, e.nombre));
    listaTareas.forEach((t) => {
      if (t.especialidadId && t.especialidadNombre) {
        mapa.set(String(t.especialidadId), t.especialidadNombre);
      }
    });
    return Array.from(mapa.entries())
      .map(([valor, etiqueta]) => ({ valor, etiqueta }))
      .sort((a, b) => a.etiqueta.localeCompare(b.etiqueta));
  }, [listaEspecialidades, listaTareas]);

  const opcionesTiposEquipo: OpcionFiltro[] = useMemo(() => {
    const mapa = new Map<string, string>();
    listaTiposEquipo.forEach((t) => mapa.set(t.id, t.nombre));
    listaTareas.forEach((t) => {
      if (t.tipoEquipoId && t.tipoEquipoNombre) {
        mapa.set(String(t.tipoEquipoId), t.tipoEquipoNombre);
      }
    });
    return Array.from(mapa.entries())
      .map(([valor, etiqueta]) => ({ valor, etiqueta }))
      .sort((a, b) => a.etiqueta.localeCompare(b.etiqueta));
  }, [listaTiposEquipo, listaTareas]);

  // Grupos de filtros configurados para ModalFiltros
  const gruposFiltrosTareas: GrupoFiltro[] = useMemo(
    () => [
      {
        id: GRUPO_ESTADO,
        etiqueta: 'Estado de la tarea',
        tipo: 'chips',
        opciones: [
          { valor: '0', etiqueta: 'Pendiente' },
          { valor: '1', etiqueta: 'En curso' },
          { valor: '2', etiqueta: 'Suspendida' },
          { valor: '3', etiqueta: 'Completada' },
          { valor: '4', etiqueta: 'Cancelada' },
        ],
      },
      {
        id: GRUPO_PRIORIDAD,
        etiqueta: 'Prioridad de la OR',
        tipo: 'chips',
        opciones: [
          { valor: '0', etiqueta: 'Baja' },
          { valor: '1', etiqueta: 'Media' },
          { valor: '2', etiqueta: 'Alta' },
        ],
      },
      {
        id: GRUPO_ESPECIALIDAD,
        etiqueta: 'Especialidad',
        tipo: 'select',
        placeholder: 'Todas',
        opciones: opcionesEspecialidades,
      },
      {
        id: GRUPO_TIPO_EQUIPO,
        etiqueta: 'Tipo de equipo',
        tipo: 'select',
        placeholder: 'Todos',
        opciones: opcionesTiposEquipo,
      },
      {
        id: GRUPO_PERIODO,
        etiqueta: 'Período',
        tipo: 'rangoFecha',
        placeholder: 'Período',
      },
    ],
    [opcionesEspecialidades, opcionesTiposEquipo]
  );

  // Consulta reactiva de tareas asignadas al legajo del técnico
  const cargarTareasDeTecnico = useCallback(async (silencioso = false) => {
    if (!usuario?.legajo) {
      setEstaCargando(false);
      return;
    }

    if (!silencioso) {
      setEstaCargando(true);
    }
    setMensajeError(null);

    try {
      const legajoNumero = Number(usuario.legajo);
      const { data, error } = await supabaseCliente
        .from('Linea_Tarea')
        .select(`
          *,
          OR:OR_ID (
            OR_ID,
            OR_descripcion,
            OR_estado,
            OR_prioridad,
            OR_fecha_alta,
            OR_fecha_fin,
            EQUIPO_ID,
            Ticket (
              TCK_ID,
              TCK_motivo_desestimacion
            ),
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
        .eq('TEC_LEG', legajoNumero)
        .order('OR_ID', { ascending: false });

      if (error) {
        throw new Error(error.message);
      }

      const filasCrudas = (data as unknown as LineaTareaConRelaciones[]) || [];

      const tareasProcesadas: TareaTecnico[] = filasCrudas.map((fila) => {
        // Extraer OR
        const orObj = Array.isArray(fila.OR) ? fila.OR[0] : fila.OR;
        const orData: Partial<ORItemLineaTarea> = orObj || {};

        // Extraer Equipo
        const eqObj = orData.Equipo
          ? Array.isArray(orData.Equipo)
            ? orData.Equipo[0]
            : orData.Equipo
          : null;
        const eqData: Partial<EquipoItemOR> = eqObj || {};

        // Extraer Ubicacion y Edificio
        const ubiObj = eqData.Ubicacion
          ? Array.isArray(eqData.Ubicacion)
            ? eqData.Ubicacion[0]
            : eqData.Ubicacion
          : null;
        const ubiData: Partial<UbicacionEquipoItem> = ubiObj || {};

        const edObj = ubiData.Edificio
          ? Array.isArray(ubiData.Edificio)
            ? ubiData.Edificio[0]
            : ubiData.Edificio
          : null;
        const nombreEdificio = edObj?.ED_nombre || '';

        const ubicacionTexto = [
          nombreEdificio,
          ubiData.UBI_piso !== undefined ? `Piso ${ubiData.UBI_piso}` : '',
          ubiData.UBI_oficina ? `Of. ${ubiData.UBI_oficina}` : '',
        ]
          .filter(Boolean)
          .join(' - ') || 'Sin ubicación registrada';

        // Extraer Tarea Genérica y Especialidad
        const tarObj = Array.isArray(fila.Tarea_Generica)
          ? fila.Tarea_Generica[0]
          : fila.Tarea_Generica;
        const tarData: Partial<TareaGenericaItemLineaTarea> = tarObj || {};

        const espObj = tarData.Especialidad
          ? Array.isArray(tarData.Especialidad)
            ? tarData.Especialidad[0]
            : tarData.Especialidad
          : null;

        // Extraer Tipo de Equipo
        const tipoEqObj = eqData.Tipo_Equipo
          ? Array.isArray(eqData.Tipo_Equipo)
            ? eqData.Tipo_Equipo[0]
            : eqData.Tipo_Equipo
          : null;

        // Extraer motivo de cancelación si la OR o la tarea está cancelada
        const ticketsOR = Array.isArray(orData.Ticket)
          ? orData.Ticket
          : orData.Ticket
          ? [orData.Ticket]
          : [];
        const ticketConMotivo = ticketsOR.find(
          (t) => t.TCK_motivo_desestimacion && t.TCK_motivo_desestimacion.trim().length > 0
        );
        let motivoCancelacion: string | null = null;
        if (ticketConMotivo?.TCK_motivo_desestimacion) {
          motivoCancelacion = ticketConMotivo.TCK_motivo_desestimacion.trim();
        } else if (fila.LINTAR_motivo_suspension) {
          const lineas = fila.LINTAR_motivo_suspension.split('\n');
          const lineaCanc = lineas.find((l) => l.trim().startsWith('Cancelación'));
          if (lineaCanc) {
            motivoCancelacion = lineaCanc.trim().replace(/^Cancelación(?: de OR)?:\s*/i, '');
          }
        }

        let motivoSuspensionLimpio: string | null = null;
        if (fila.LINTAR_motivo_suspension) {
          const lineasSinCancelacion = fila.LINTAR_motivo_suspension
            .split('\n')
            .filter((l) => !l.trim().startsWith('Cancelación'));
          motivoSuspensionLimpio = lineasSinCancelacion.length > 0 ? lineasSinCancelacion.join('\n') : null;
        }

        return {
          orId: fila.OR_ID,
          lintarNro: fila.LINTAR_NRO,
          tarId: fila.TAR_ID,
          tarNombre: tarData.TAR_nombre || `Tarea #${fila.TAR_ID || fila.LINTAR_NRO}`,
          tarDescripcion: tarData.TAR_descripcion || null,
          especialidadId: espObj?.ESP_ID ?? null,
          especialidadNombre: espObj?.ESP_nombre ?? null,
          especialidadIcono: espObj?.ESP_icono ?? null,
          equipoId: orData.EQUIPO_ID || eqData.EQP_ID || 0,
          equipoNombre: eqData.EQP_nombre || `Equipo #${orData.EQUIPO_ID || 'S/N'}`,
          equipoModelo: eqData.EQP_modelo || null,
          equipoMarca: eqData.EQP_marca || null,
          tipoEquipoId: tipoEqObj?.TEQ_ID ?? eqData.TEQ_ID ?? null,
          tipoEquipoNombre: tipoEqObj?.TEQ_nombre ?? null,
          ubicacionTexto,
          orDescripcion: orData.OR_descripcion || '',
          orPrioridad: orData.OR_prioridad ?? 1,
          orEstado: Number(orData.OR_estado ?? 0) as EstadoOR,
          lintarEstado: Number(fila.LINTAR_estado ?? 0) as EstadoLineaTarea,
          orFechaAlta: orData.OR_fecha_alta ?? null,
          fechaInicioReal: fila.LINTAR_fecha_hr_ini_real,
          fechaFinReal: fila.LINTAR_fecha_hr_fin_real,
          motivoReapertura: fila.LINTAR_motivo_reapertura ?? null,
          motivoSuspension: motivoSuspensionLimpio,
          motivoCancelacion,
          activo: fila.LINTAR_activo,
        };
      });

      setListaTareas(tareasProcesadas);

      // Mantener sincronizada la tarea seleccionada si el modal de detalle está abierto
      setTareaSeleccionada((prev) => {
        if (!prev) return null;
        const actualizada = tareasProcesadas.find(
          (t) => t.orId === prev.orId && String(t.lintarNro) === String(prev.lintarNro)
        );
        return actualizada || prev;
      });
    } catch (err: unknown) {
      const errMensaje =
        err instanceof Error ? err.message : 'Error desconocido al cargar tareas.';
      console.error('Error al cargar tareas del técnico:', errMensaje);
      if (!silencioso) {
        setMensajeError(errMensaje);
      }
    } finally {
      if (!silencioso) {
        setEstaCargando(false);
      }
    }
  }, [usuario]);

  useEffect(() => {
    // 1. Carga inicial: muestra el cubo de carga
    cargarTareasDeTecnico(false);

    // 2. Suscripción a WebSockets en tiempo real con debounce para evitar ráfagas
    let timerDebounce: NodeJS.Timeout | null = null;
    const recargarDebounced = () => {
      if (timerDebounce) clearTimeout(timerDebounce);
      timerDebounce = setTimeout(() => {
        cargarTareasDeTecnico(true);
      }, 300);
    };

    const legajoTec = usuario?.legajo || 'gen';
    const canalTareas = supabaseCliente
      .channel(`prisma_tareas_tecnico_canal_${legajoTec}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'Linea_Tarea',
        },
        () => {
          recargarDebounced();
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'OR',
        },
        () => {
          recargarDebounced();
        }
      )
      .subscribe();

    const manejarRecargaSilenciosa = () => {
      recargarDebounced();
    };

    const manejarAbrirTarea = (e: Event) => {
      const eventoCustom = e as CustomEvent<{ orId?: string; lintarNro?: string }>;
      const lintarNro = eventoCustom.detail?.lintarNro || sessionStorage.getItem('prisma_tarea_abrir');
      if (lintarNro) {
        sessionStorage.removeItem('prisma_tarea_abrir');
        const enc = listaTareasRef.current.find((t) => String(t.lintarNro) === String(lintarNro));
        if (enc) {
          setTareaSeleccionada(enc);
          if (enc.lintarEstado === 4) {
            setValoresFiltros((prev) => {
              const est = prev[GRUPO_ESTADO] || [];
              return est.includes('4') ? prev : { ...prev, [GRUPO_ESTADO]: [...est, '4'] };
            });
          }
        }
        recargarDebounced();
      }
    };

    window.addEventListener('prisma:recargar-tareas', manejarRecargaSilenciosa);
    window.addEventListener('prisma:abrir-tarea', manejarAbrirTarea);
    window.addEventListener('focus', manejarRecargaSilenciosa);

    return () => {
      if (timerDebounce) clearTimeout(timerDebounce);
      supabaseCliente.removeChannel(canalTareas);
      window.removeEventListener('prisma:recargar-tareas', manejarRecargaSilenciosa);
      window.removeEventListener('prisma:abrir-tarea', manejarAbrirTarea);
      window.removeEventListener('focus', manejarRecargaSilenciosa);
    };
  }, [cargarTareasDeTecnico, usuario?.legajo]);

  // Abrir automáticamente la tarea si proviene de una notificación
  useEffect(() => {
    const idTareaPendiente = sessionStorage.getItem('prisma_tarea_abrir');
    if (idTareaPendiente && listaTareas.length > 0) {
      const encontrada = listaTareas.find(
        (t) => String(t.lintarNro) === idTareaPendiente
      );
      if (encontrada) {
        setTareaSeleccionada(encontrada);
        const estadoStr = String(encontrada.lintarEstado);
        setValoresFiltros((prev) => {
          const est = prev[GRUPO_ESTADO] || [];
          return est.includes(estadoStr) ? prev : { ...prev, [GRUPO_ESTADO]: [...est, estadoStr] };
        });
        sessionStorage.removeItem('prisma_tarea_abrir');
      }
    }
  }, [listaTareas]);

  // Manejar avance de estado operativo de la tarea (Opción A)
  const manejarActualizarEstado = async (
    tarea: TareaTecnico,
    nuevoEstado: EstadoLineaTarea,
    motivoSuspensionInput?: string
  ) => {
    const idClaveTarea = `${tarea.orId}-${tarea.lintarNro}`;
    setIdTareaActualizando(idClaveTarea);
    setEstaActualizandoEstado(true);

    try {
      const timestampActual = new Date().toISOString();
      const camposActualizar: Record<string, unknown> = {
        LINTAR_estado: nuevoEstado,
      };

      let nuevoMotivoSuspension = tarea.motivoSuspension ?? null;

      if (nuevoEstado === 1 && !tarea.fechaInicioReal) {
        camposActualizar.LINTAR_fecha_hr_ini_real = timestampActual;
      } else if (nuevoEstado === 3) {
        camposActualizar.LINTAR_fecha_hr_fin_real = timestampActual;
        if (!tarea.fechaInicioReal) {
          camposActualizar.LINTAR_fecha_hr_ini_real = timestampActual;
        }
      } else if (nuevoEstado === 2 && motivoSuspensionInput) {
        const ahora = new Date();
        const fechaHoraStr = `${ahora.toLocaleDateString('es-AR', {
          day: '2-digit',
          month: '2-digit',
        })} ${ahora.toLocaleTimeString('es-AR', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })}`;
        const nuevaEntrada = `[${fechaHoraStr}] ${motivoSuspensionInput.trim()}`;
        nuevoMotivoSuspension = tarea.motivoSuspension
          ? `${tarea.motivoSuspension}\n${nuevaEntrada}`
          : nuevaEntrada;
        camposActualizar.LINTAR_motivo_suspension = nuevoMotivoSuspension;
      }

      // Al reanudar o finalizar una tarea que estaba suspendida, registrar la marca de reanudación
      // para poder calcular el tiempo perdido en suspensiones sin modificar el esquema de BD
      if (tarea.lintarEstado === 2 && (nuevoEstado === 1 || nuevoEstado === 3)) {
        const ahora = new Date();
        const fechaHoraStr = `${ahora.toLocaleDateString('es-AR', {
          day: '2-digit',
          month: '2-digit',
        })} ${ahora.toLocaleTimeString('es-AR', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: false,
        })}`;
        const entradaReanudacion = `[${fechaHoraStr}] Reanudada`;
        nuevoMotivoSuspension = nuevoMotivoSuspension
          ? `${nuevoMotivoSuspension}\n${entradaReanudacion}`
          : entradaReanudacion;
        camposActualizar.LINTAR_motivo_suspension = nuevoMotivoSuspension;
      }

      const { error } = await supabaseCliente
        .from('Linea_Tarea')
        .update(camposActualizar)
        .eq('OR_ID', tarea.orId)
        .eq('LINTAR_NRO', tarea.lintarNro);

      if (error) {
        throw new Error(error.message);
      }

      let nuevoEstadoOR = tarea.orEstado;
      const { data: tareasDeOR } = await supabaseCliente
        .from('Linea_Tarea')
        .select('LINTAR_estado')
        .eq('OR_ID', tarea.orId)
        .eq('LINTAR_activo', true);

      const listaORActivas = (tareasDeOR as { LINTAR_estado: number }[]) || [];
      if (listaORActivas.length > 0) {
        if (listaORActivas.every((t) => t.LINTAR_estado === 3)) {
          await supabaseCliente
            .from('OR')
            .update({ OR_estado: 5 })
            .eq('OR_ID', tarea.orId)
            .in('OR_estado', [0, 2]);
          nuevoEstadoOR = 5;
        } else if (
          listaORActivas.some((t) => t.LINTAR_estado === 2) &&
          listaORActivas.every((t) => t.LINTAR_estado === 2 || t.LINTAR_estado === 3) &&
          tarea.orEstado !== 2
        ) {
          await supabaseCliente
            .from('OR')
            .update({ OR_estado: 2 })
            .eq('OR_ID', tarea.orId)
            .in('OR_estado', [0]);
          nuevoEstadoOR = 2;
        } else if (
          listaORActivas.some((t) => t.LINTAR_estado === 0 || t.LINTAR_estado === 1) &&
          tarea.orEstado === 2
        ) {
          await supabaseCliente
            .from('OR')
            .update({ OR_estado: 0 })
            .eq('OR_ID', tarea.orId)
            .eq('OR_estado', 2);
          nuevoEstadoOR = 0;
        }
      }

      const tareaActualizada: TareaTecnico = {
        ...tarea,
        orEstado: nuevoEstadoOR,
        lintarEstado: nuevoEstado,
        motivoSuspension: nuevoMotivoSuspension,
        fechaInicioReal:
          (camposActualizar.LINTAR_fecha_hr_ini_real as string) ||
          tarea.fechaInicioReal,
        fechaFinReal:
          (camposActualizar.LINTAR_fecha_hr_fin_real as string) ||
          tarea.fechaFinReal,
      };

      setListaTareas((prev) =>
        prev.map((t) => {
          if (t.orId === tarea.orId && t.lintarNro === tarea.lintarNro) {
            return tareaActualizada;
          }
          if (t.orId === tarea.orId && nuevoEstadoOR !== tarea.orEstado) {
            return { ...t, orEstado: nuevoEstadoOR };
          }
          return t;
        })
      );

      if (
        tareaSeleccionada &&
        tareaSeleccionada.orId === tarea.orId &&
        tareaSeleccionada.lintarNro === tarea.lintarNro
      ) {
        setTareaSeleccionada(tareaActualizada);
      }

      window.dispatchEvent(new CustomEvent('prisma:recargar-alertas'));

      mostrarNotificacion(
        `Tarea actualizada a "${MAPA_ESTADO_LINEA_TAREA[nuevoEstado]}".`,
        'exito'
      );
    } catch (err: unknown) {
      const mensaje =
        err instanceof Error ? err.message : 'Error al actualizar el estado.';
      console.error('Error al actualizar estado de tarea:', mensaje);
      mostrarNotificacion(`No se pudo actualizar la tarea: ${mensaje}`, 'error');
    } finally {
      setEstaActualizandoEstado(false);
      setIdTareaActualizando(null);
    }
  };

  // Filtrado y ordenamiento de tareas según búsqueda, facetas y criterio de orden
  const tareasFiltradas = useMemo(() => {
    const filtradas = listaTareas.filter((tarea) => {
      // 1. Filtro de Estado de la Tarea
      const estadoEfectivoTarea =
        tarea.lintarEstado === 4 || tarea.orEstado === 3 ? 4 : tarea.lintarEstado;
      if (
        !coincideMultiseleccion(
          valoresFiltros[GRUPO_ESTADO] || [],
          estadoEfectivoTarea
        )
      ) {
        return false;
      }

      // 2. Filtro de Prioridad de la OR
      if (
        !coincideMultiseleccion(
          valoresFiltros[GRUPO_PRIORIDAD] || [],
          tarea.orPrioridad
        )
      ) {
        return false;
      }

      // 3. Filtro de Especialidad
      if (
        !coincideMultiseleccion(
          valoresFiltros[GRUPO_ESPECIALIDAD] || [],
          tarea.especialidadId
        )
      ) {
        return false;
      }

      // 4. Filtro de Tipo de Equipo
      if (
        !coincideMultiseleccion(
          valoresFiltros[GRUPO_TIPO_EQUIPO] || [],
          tarea.tipoEquipoId
        )
      ) {
        return false;
      }

      // 5. Filtro de Período (tareas que estuvieron en curso durante el período hasta que se cerraron)
      const fechaInicio = tarea.fechaInicioReal || tarea.orFechaAlta;
      if (
        !coincideIntervaloFechas(
          fechaInicio,
          tarea.fechaFinReal,
          valoresFiltros[GRUPO_PERIODO]
        )
      ) {
        return false;
      }

      // 6. Búsqueda por término (Tarea, Equipo, OR, Especialidad, Tipo)
      const camposBusqueda = [
        tarea.tarNombre,
        tarea.tarDescripcion,
        tarea.equipoNombre,
        tarea.equipoModelo,
        tarea.tipoEquipoNombre,
        tarea.ubicacionTexto,
        String(tarea.orId),
        `#${tarea.orId}`,
        tarea.especialidadNombre,
      ];

      return coincideBusqueda(camposBusqueda, terminoBusqueda);
    });

    const ordenadas = [...filtradas];
    switch (criterioOrden) {
      case 'prioridad_desc':
        ordenadas.sort((a, b) => ((b.orPrioridad ?? 0) - (a.orPrioridad ?? 0)) || (b.orId - a.orId));
        break;
      case 'prioridad_asc':
        ordenadas.sort((a, b) => ((a.orPrioridad ?? 0) - (b.orPrioridad ?? 0)) || (a.orId - b.orId));
        break;
      case 'nombre_asc':
        ordenadas.sort((a, b) => a.tarNombre.localeCompare(b.tarNombre, 'es', { sensitivity: 'base' }) || (b.orId - a.orId));
        break;
      case 'nombre_desc':
        ordenadas.sort((a, b) => b.tarNombre.localeCompare(a.tarNombre, 'es', { sensitivity: 'base' }) || (b.orId - a.orId));
        break;
      case 'id_desc':
        ordenadas.sort((a, b) => (b.orId - a.orId) || (Number(b.lintarNro) - Number(a.lintarNro)));
        break;
      case 'id_asc':
        ordenadas.sort((a, b) => (a.orId - b.orId) || (Number(a.lintarNro) - Number(b.lintarNro)));
        break;
      case 'fecha_desc':
        ordenadas.sort((a, b) => {
          const fA = a.fechaInicioReal || a.orFechaAlta || '';
          const fB = b.fechaInicioReal || b.orFechaAlta || '';
          if (!fA && !fB) return b.orId - a.orId;
          if (!fA) return 1;
          if (!fB) return -1;
          return fB.localeCompare(fA) || (b.orId - a.orId);
        });
        break;
      case 'fecha_asc':
        ordenadas.sort((a, b) => {
          const fA = a.fechaInicioReal || a.orFechaAlta || '';
          const fB = b.fechaInicioReal || b.orFechaAlta || '';
          if (!fA && !fB) return a.orId - b.orId;
          if (!fA) return 1;
          if (!fB) return -1;
          return fA.localeCompare(fB) || (a.orId - b.orId);
        });
        break;
      case 'estado_asc':
        ordenadas.sort((a, b) => (a.lintarEstado - b.lintarEstado) || (b.orId - a.orId));
        break;
      case 'estado_desc':
        ordenadas.sort((a, b) => (b.lintarEstado - a.lintarEstado) || (b.orId - a.orId));
        break;
      default:
        break;
    }

    return ordenadas;
  }, [listaTareas, valoresFiltros, terminoBusqueda, criterioOrden]);

  return (
    <main className={estilos.areaContenido}>
      <div className={estilos.envoltorioContenido}>
        <SeccionCabecera titulo="Mis tareas" />

        <div className={estilos.contenidoLista}>
          <BarraFiltros
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por tarea, equipo o N.º de OR..."
            alHacerClicFiltrar={() => setModalFiltrosAbierto((prev) => !prev)}
            tooltipFiltrar="Filtrar tareas"
            cantidadFiltrosAplicados={contarFiltros(
              gruposFiltrosTareas,
              valoresFiltros,
              filtrosInicialesTareas
            )}
            estaFiltrosAbierto={modalFiltrosAbierto}
            opcionesOrden={OPCIONES_ORDEN_TAREAS}
            ordenActivo={criterioOrden}
            alCambiarOrden={setCriterioOrden}
            tooltipOrdenar="Ordenar tareas"
          />

          <ModalFiltros
            estaAbierto={modalFiltrosAbierto}
            grupos={gruposFiltrosTareas}
            valores={valoresFiltros}
            valoresIniciales={filtrosInicialesTareas}
            alCerrar={() => setModalFiltrosAbierto(false)}
            alAplicar={setValoresFiltros}
            opcionesOrden={OPCIONES_ORDEN_TAREAS}
            ordenActivo={criterioOrden}
            ordenInicial={OPCIONES_ORDEN_TAREAS[0]?.id}
            alCambiarOrden={setCriterioOrden}
          />

          <ListaGenerica
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={() => cargarTareasDeTecnico(false)}
            estaVacio={tareasFiltradas.length === 0}
            mensajeVacio={
              terminoBusqueda
                ? 'Ninguna tarea coincide con los filtros aplicados'
                : 'No tienes tareas asignadas a tu legajo'
            }
            subtextoVacio={
              terminoBusqueda
                ? 'Intenta ajustar el término de búsqueda o limpiar los filtros.'
                : 'Las nuevas tareas de órdenes de reparación asignadas a tu número de legajo aparecerán aquí.'
            }
            iconoVacio={<ClipboardList size={36} />}
            variante="transparente"
          >
            <div className={estilos.listaTareas}>
              {tareasFiltradas.map((tarea) => {
                const idClaveTarea = `${tarea.orId}-${tarea.lintarNro}`;
                return (
                  <TarjetaTareaTecnico
                    key={idClaveTarea}
                    tarea={tarea}
                    alSeleccionar={(t) => {
                      setIniciarEnModoSuspension(false);
                      setTareaSeleccionada(t);
                    }}
                    alSuspender={(t) => {
                      setIniciarEnModoSuspension(true);
                      setTareaSeleccionada(t);
                    }}
                    alCompletar={(t) => manejarActualizarEstado(t, 3)}
                    alComenzar={(t) => manejarActualizarEstado(t, 1)}
                    estaActualizando={idTareaActualizando === idClaveTarea}
                  />
                );
              })}
            </div>
          </ListaGenerica>
        </div>
      </div>

      <ModalDetalleTareaTecnico
        tarea={tareaSeleccionada}
        estaAbierto={!!tareaSeleccionada}
        alCerrar={() => {
          setTareaSeleccionada(null);
          setIniciarEnModoSuspension(false);
        }}
        alActualizarEstado={manejarActualizarEstado}
        estaActualizando={estaActualizandoEstado}
        iniciarEnModoSuspension={iniciarEnModoSuspension}
      />
    </main>
  );
};

export default VistaTareasTecnico;
