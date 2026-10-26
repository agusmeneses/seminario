import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ClipboardList,
  BookOpenText,
  Layers,
} from 'lucide-react';
import { SeccionCabecera } from '../../components/SeccionCabecera';
import { BarraFiltros } from '../../components/BarraFiltros';
import { ModalFiltros } from '../../components/ModalFiltros';
import { ListaGenerica, TablaDatos, ColumnaTabla } from '../../components/Listado';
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
import {
  EstadoLineaTarea,
  MAPA_ESTADO_LINEA_TAREA,
  MAPA_PRIORIDAD_OR,
} from '../../types/or';
import { coincideBusqueda } from '../../lib/utilsBusqueda';
import { MAPA_ICONOS_ESPECIALIDADES } from '../../utils/iconosEspecialidades';
import {
  GrupoFiltro,
  ValoresFiltro,
  coincideMultiseleccion,
  contarFiltros,
} from '../../lib/utilsFiltros';
import estilos from './VistaTareasTecnico.module.css';

const GRUPO_ESTADO = 'estado';
const GRUPO_PRIORIDAD = 'prioridad';

const filtrosInicialesTareas: ValoresFiltro = {
  [GRUPO_ESTADO]: ['0', '1', '2', '3'],
};

const gruposFiltrosTareas: GrupoFiltro[] = [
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
];

const formatearFechaCorta = (fechaISO?: string | null): string => {
  if (!fechaISO) return '-';
  try {
    const fecha = new Date(fechaISO);
    return isNaN(fecha.getTime())
      ? '-'
      : fecha.toLocaleDateString('es-AR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
  } catch {
    return '-';
  }
};

export const VistaTareasTecnico: React.FC = () => {
  const { usuario } = useAutenticacion();
  const { mostrarNotificacion } = useNotificacion();

  const [listaTareas, setListaTareas] = useState<TareaTecnico[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  const [terminoBusqueda, setTerminoBusqueda] = useState<string>('');
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);
  const [valoresFiltros, setValoresFiltros] = useState<ValoresFiltro>(filtrosInicialesTareas);

  const [tareaSeleccionada, setTareaSeleccionada] = useState<TareaTecnico | null>(null);
  const [estaActualizandoEstado, setEstaActualizandoEstado] = useState<boolean>(false);
  const listaTareasRef = useRef<TareaTecnico[]>([]);
  listaTareasRef.current = listaTareas;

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
            Equipo:EQUIPO_ID (
              EQP_ID,
              EQP_nombre,
              EQP_codigo,
              EQP_modelo,
              EQP_marca,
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
          equipoCodigo: eqData.EQP_codigo || null,
          equipoModelo: eqData.EQP_modelo || null,
          equipoMarca: eqData.EQP_marca || null,
          ubicacionTexto,
          orDescripcion: orData.OR_descripcion || '',
          orPrioridad: orData.OR_prioridad ?? 1,
          orEstado: orData.OR_estado ?? 0,
          lintarEstado: fila.LINTAR_estado,
          fechaInicioReal: fila.LINTAR_fecha_hr_ini_real,
          fechaFinReal: fila.LINTAR_fecha_hr_fin_real,
          motivoReapertura: fila.LINTAR_motivo_reapertura ?? null,
          motivoSuspension: fila.LINTAR_motivo_suspension ?? null,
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
        if (encontrada.lintarEstado === 4) {
          setValoresFiltros((prev) => {
            const est = prev[GRUPO_ESTADO] || [];
            return est.includes('4') ? prev : { ...prev, [GRUPO_ESTADO]: [...est, '4'] };
          });
        }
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
      } else if (nuevoEstado === 2 && motivoSuspensionInput) {
        const ahora = new Date();
        const fechaHoraStr = `${ahora.toLocaleDateString('es-AR', {
          day: '2-digit',
          month: '2-digit',
        })} ${ahora.toLocaleTimeString('es-AR', {
          hour: '2-digit',
          minute: '2-digit',
        })}`;
        const nuevaEntrada = `[${fechaHoraStr}] ${motivoSuspensionInput.trim()}`;
        nuevoMotivoSuspension = tarea.motivoSuspension
          ? `${tarea.motivoSuspension}\n${nuevaEntrada}`
          : nuevaEntrada;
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
    }
  };

  // Filtrado de tareas según búsqueda y facetas
  const tareasFiltradas = useMemo(() => {
    return listaTareas.filter((tarea) => {
      // 1. Filtro de Estado de la Tarea
      if (
        !coincideMultiseleccion(
          valoresFiltros[GRUPO_ESTADO] || [],
          tarea.lintarEstado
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

      // 3. Búsqueda por término (Tarea, Equipo, Código, OR)
      const camposBusqueda = [
        tarea.tarNombre,
        tarea.tarDescripcion,
        tarea.equipoNombre,
        tarea.equipoCodigo,
        tarea.equipoModelo,
        tarea.ubicacionTexto,
        String(tarea.orId),
        `#${tarea.orId}`,
        tarea.especialidadNombre,
      ];

      return coincideBusqueda(camposBusqueda, terminoBusqueda);
    });
  }, [listaTareas, valoresFiltros, terminoBusqueda]);

  // Columnas para la TablaDatos
  const columnas: ColumnaTabla<TareaTecnico>[] = useMemo(() => {
    return [
      {
        id: 'orden',
        cabecera: 'OR N.º',
        ancho: '100px',
        ordenable: true,
        direccionInicial: 'desc',
        obtenerValorOrden: (t) => t.orId,
        renderCelda: (t) => (
          <span className={estilos.badgeOrden}>
            #{String(t.orId).padStart(3, '0')}
          </span>
        ),
      },
      {
        id: 'tarea',
        cabecera: 'Tarea / Especialidad',
        ordenable: true,
        obtenerValorOrden: (t) => t.tarNombre,
        renderCelda: (t) => {
          const IconoEsp =
            t.especialidadIcono &&
              MAPA_ICONOS_ESPECIALIDADES[t.especialidadIcono]
              ? MAPA_ICONOS_ESPECIALIDADES[t.especialidadIcono]
              : Layers;

          return (
            <div className={estilos.celdaTarea}>
              <span className={estilos.nombreTarea}>{t.tarNombre}</span>
              {t.especialidadNombre && (
                <span className={estilos.badgeEspecialidad}>
                  <IconoEsp size={12} />
                  {t.especialidadNombre}
                </span>
              )}
            </div>
          );
        },
      },
      {
        id: 'equipo',
        cabecera: 'Equipo y Ubicación',
        ordenable: true,
        obtenerValorOrden: (t) => t.equipoNombre,
        renderCelda: (t) => (
          <div className={estilos.celdaEquipo}>
            <span className={estilos.nombreEquipo}>{t.equipoNombre}</span>
            <span className={estilos.subtextoEquipo}>
              {t.equipoModelo ? `[${t.equipoModelo}] ` : ''}
              {t.ubicacionTexto}
            </span>
          </div>
        ),
      },
      {
        id: 'prioridad',
        cabecera: 'Prioridad OR',
        ancho: '120px',
        ordenable: true,
        obtenerValorOrden: (t) => t.orPrioridad,
        renderCelda: (t) => {
          const clasePrioridad =
            t.orPrioridad === 2
              ? estilos.prioridadAlta
              : t.orPrioridad === 1
                ? estilos.prioridadMedia
                : estilos.prioridadBaja;

          return (
            <span className={`${estilos.badgePrioridad} ${clasePrioridad}`}>
              {MAPA_PRIORIDAD_OR[t.orPrioridad]}
            </span>
          );
        },
      },
      {
        id: 'fechaReal',
        cabecera: 'Fecha de Inicio',
        ancho: '140px',
        ordenable: true,
        obtenerValorOrden: (t) => t.fechaInicioReal || '',
        renderCelda: (t) => (
          <div className={estilos.celdaFechas}>
            {t.fechaInicioReal ? (
              <span className={estilos.fechaReal} title="Fecha de inicio">
                {formatearFechaCorta(t.fechaInicioReal)}
              </span>
            ) : (
              <span className={estilos.fechaSinRegistro}>Sin inicio real</span>
            )}
          </div>
        ),
      },
      {
        id: 'estado',
        cabecera: 'Estado',
        ancho: '130px',
        ordenable: true,
        obtenerValorOrden: (t) => t.lintarEstado,
        renderCelda: (t) => {
          const claseEstado =
            t.lintarEstado === 3
              ? estilos.estadoCompletada
              : t.lintarEstado === 2
                ? estilos.estadoSuspendida
                : t.lintarEstado === 4
                  ? estilos.estadoCancelada
                : t.lintarEstado === 1
                  ? estilos.estadoEnCurso
                  : estilos.estadoPendiente;

          return (
            <div className={`${estilos.badgeEstado} ${claseEstado}`}>
              {t.lintarEstado === 1 && <span className={estilos.puntoPulsante} />}
              <span>{MAPA_ESTADO_LINEA_TAREA[t.lintarEstado]}</span>
            </div>
          );
        },
      },
      {
        id: 'acciones',
        cabecera: 'Acción',
        ancho: '120px',
        ordenable: false,
        esColumnaAcciones: true,
        renderCelda: (t) => (
          <button
            type="button"
            className={estilos.botonVerDetalle}
            onClick={() => setTareaSeleccionada(t)}
            title="Ver detalles de la tarea"
          >
            <BookOpenText size={14} />
            <span>Detalle</span>
          </button>
        ),
      },
    ];
  }, []);

  return (
    <main className={estilos.areaContenido}>
      <div className={estilos.envoltorioContenido}>
        <SeccionCabecera titulo="Tareas" />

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
          />

          <ModalFiltros
            estaAbierto={modalFiltrosAbierto}
            grupos={gruposFiltrosTareas}
            valores={valoresFiltros}
            valoresIniciales={filtrosInicialesTareas}
            alCerrar={() => setModalFiltrosAbierto(false)}
            alAplicar={setValoresFiltros}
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
          >
            <TablaDatos
              columnas={columnas}
              datos={tareasFiltradas}
              claveFila={(t) => `${t.orId}-${t.lintarNro}`}
            />
          </ListaGenerica>
        </div>
      </div>

      <ModalDetalleTareaTecnico
        tarea={tareaSeleccionada}
        estaAbierto={!!tareaSeleccionada}
        alCerrar={() => setTareaSeleccionada(null)}
        alActualizarEstado={manejarActualizarEstado}
        estaActualizando={estaActualizandoEstado}
      />
    </main>
  );
};

export default VistaTareasTecnico;
