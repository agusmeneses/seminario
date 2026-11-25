import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  FileText,
  ListChecks,
  Monitor,
  Check,
  Pause,
  Pencil,
  X,
  Trash2,
  AlertTriangle,
  RotateCcw,
} from "lucide-react";
import { Modal } from "../../../components/Modal";
import { BotonAccion } from "../../../components/BotonAccion";
import {
  OR,
  EstadoOR,
  MAPA_PRIORIDAD_OR,
  MAPA_ESTADO_OR,
} from "../../../types/or";
import { LineaTareaTabla } from "../../../types/database";
import { TecnicoOpcion, TareaGenericaOpcion } from "./FormularioOR";
import { supabaseCliente } from "../../../lib/supabaseCliente";
import { propagarEstadoTicketsDeOR } from "../../../lib/propagacionTickets";
import { useAutenticacion } from "../../../context/ContextoAutenticacion";
import { useNotificacion } from "../../../context/ContextoNotificacion";
import { Avatar } from "../../../components/Avatar";
import { ordenarMotivosDescendente } from "../../../lib/formatoMotivos";
import estilos from "./ModalTareasOR.module.css";

interface LineaTareaConEmpresa extends LineaTareaTabla {
  Empresa_Externa?: { EMPEX_nombre: string } | { EMPEX_nombre: string }[] | null;
  Tecnico?: { TEC_nya: string; url_foto?: string | null } | { TEC_nya: string; url_foto?: string | null }[] | null;
}

interface FallaORConDetalle {
  FA_ID: number;
  detalle_falla: string;
  FAOR_activo: boolean;
  Falla?: {
    FA_ID: number;
    FA_nombre: string;
    FA_descripcion: string;
  } | {
    FA_ID: number;
    FA_nombre: string;
    FA_descripcion: string;
  }[] | null;
}

export interface PropiedadesModalTareasOR {
  estaAbierto: boolean;
  alCerrar: () => void;
  orden: OR | null;
  tecnicos: TecnicoOpcion[];
  tareasGenericas: TareaGenericaOpcion[];
  alCancelarOrden?: (orden: OR) => void;
  alEditarOrden?: (orden: OR) => void;
  alActualizarOrden?: (ordenActualizada: OR) => void;
  alActualizarTareas?: () => void;
}

const CLASE_HEADER_PRIORIDAD: Record<number, string> = {
  0: estilos.ticketHeaderBaja,
  1: estilos.ticketHeaderMedia,
  2: estilos.ticketHeaderAlta,
};

const CLASE_BADGE_PRIORIDAD: Record<number, string> = {
  0: estilos.prioridadBadgeBaja,
  1: estilos.prioridadBadgeMedia,
  2: estilos.prioridadBadgeAlta,
};

const CLASE_BADGE_ESTADO: Record<number, string> = {
  0: estilos.estadoBadgeAbierta,
  1: estilos.estadoBadgeCerrada,
  2: estilos.estadoBadgeSuspendida,
  3: estilos.estadoBadgeCancelada,
  4: estilos.estadoBadgePendiente,
  5: estilos.estadoBadgeRevision,
};

export const ModalTareasOR: React.FC<PropiedadesModalTareasOR> = ({
  estaAbierto,
  alCerrar,
  orden,
  tecnicos,
  tareasGenericas,
  alCancelarOrden,
  alEditarOrden,
  alActualizarOrden,
  alActualizarTareas,
}) => {
  const { usuario } = useAutenticacion();
  const { mostrarNotificacion } = useNotificacion();
  const esAdmin = usuario?.rol === "Administrador";
  const [listaTareas, setListaTareas] = useState<LineaTareaConEmpresa[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(false);
  const [guardandoTareaNro, setGuardandoTareaNro] = useState<string | number | null>(null);
  const [listaFallas, setListaFallas] = useState<FallaORConDetalle[]>([]);
  const [estaCargandoFallas, setEstaCargandoFallas] = useState<boolean>(false);
  const [nombreAdmin, setNombreAdmin] = useState<string>("");
  const [ticketAsociadoTexto, setTicketAsociadoTexto] = useState<string>("Ninguno");

  const [modoReapertura, setModoReapertura] = useState<boolean>(false);
  const [tareasDestildadas, setTareasDestildadas] = useState<Set<string>>(new Set());
  const [motivoReapertura, setMotivoReapertura] = useState<string>("");
  const [errorReapertura, setErrorReapertura] = useState<string>("");
  const [estaProcesandoRevision, setEstaProcesandoRevision] = useState<boolean>(false);
  const [estadoOR, setEstadoOR] = useState<EstadoOR>(orden?.estado ?? 0);
  const [tareaMotivoSuspension, setTareaMotivoSuspension] = useState<{
    nombre: string;
    motivo: string;
  } | null>(null);

  const idORAbiertaRef = useRef<string | null>(null);
  const alActualizarOrdenRef = useRef(alActualizarOrden);
  alActualizarOrdenRef.current = alActualizarOrden;
  const alActualizarTareasRef = useRef(alActualizarTareas);
  alActualizarTareasRef.current = alActualizarTareas;
  const ordenRef = useRef(orden);
  ordenRef.current = orden;
  const idORActual = orden?.or_id;
  const plmnIdActual = orden?.plmn_id;

  // Sincronizar estado local de la OR si la prop cambia
  useEffect(() => {
    if (orden?.estado !== undefined) {
      setEstadoOR(orden.estado);
    }
  }, [orden?.estado]);

  // Función para que el administrador pueda marcar o desmarcar tareas de empresas externas
  const alternarTareaEmpresaExterna = async (tarea: LineaTareaConEmpresa) => {
    if (!esAdmin || !tarea.EMPEX_CUIT) return;
    const estaTerminada = tarea.LINTAR_estado === 3;
    const nuevoEstado = estaTerminada ? 0 : 3;
    const nuevaFechaFin = nuevoEstado === 3 ? new Date().toISOString() : null;

    setGuardandoTareaNro(tarea.LINTAR_NRO);
    try {
      const { error } = await supabaseCliente
        .from("Linea_Tarea")
        .update({
          LINTAR_estado: nuevoEstado,
          LINTAR_fecha_hr_fin_real: nuevaFechaFin,
        })
        .eq("OR_ID", Number(tarea.OR_ID))
        .eq("LINTAR_NRO", tarea.LINTAR_NRO);

      if (error) throw new Error(error.message);

      setListaTareas((prev) =>
        prev.map((t) =>
          t.LINTAR_NRO === tarea.LINTAR_NRO && t.OR_ID === tarea.OR_ID
            ? { ...t, LINTAR_estado: nuevoEstado, LINTAR_fecha_hr_fin_real: nuevaFechaFin }
            : t
        )
      );

      mostrarNotificacion(
        nuevoEstado === 3
          ? "Tarea de empresa externa marcada como terminada."
          : "Tarea de empresa externa desmarcada (pendiente).",
        "exito"
      );

      alActualizarTareas?.();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al actualizar tarea.";
      console.error(msg);
      mostrarNotificacion("No se pudo actualizar la tarea de empresa externa.", "error");
    } finally {
      setGuardandoTareaNro(null);
    }
  };


  // Cargar información de autores (administrador que levantó la OR y tickets asociados)
  useEffect(() => {
    if (!estaAbierto || !orden) return;

    let cancelado = false;

    // 1. Administrador que levantó la OR
    if (orden.admin_nya) {
      setNombreAdmin(orden.admin_nya);
    } else if (orden.Admin?.ADM_nya) {
      setNombreAdmin(orden.Admin.ADM_nya);
    } else if (orden.adm_leg) {
      supabaseCliente
        .from("Admin")
        .select("ADM_nya")
        .eq("ADM_LEG", Number(orden.adm_leg))
        .maybeSingle()
        .then(({ data }) => {
          if (!cancelado) {
            setNombreAdmin(data?.ADM_nya || "Administrador");
          }
        });
    } else {
      setNombreAdmin("Administrador");
    }

    // 2. Ticket asociado vinculado a esta OR
    const cargarTicketAsociado = async () => {
      try {
        const { data: ticketsPorOR } = await supabaseCliente
          .from("Ticket")
          .select("TCK_ID")
          .eq("OR_ID", Number(orden.or_id))
          .order("TCK_ID", { ascending: true });

        if (ticketsPorOR && ticketsPorOR.length > 0) {
          const ids = ticketsPorOR.map((t: { TCK_ID: number }) => `#${t.TCK_ID}`).join(", ");
          if (!cancelado) setTicketAsociadoTexto(ids);
        } else {
          if (!cancelado) setTicketAsociadoTexto("Ninguno");
        }
      } catch {
        if (!cancelado) setTicketAsociadoTexto("Ninguno");
      }
    };

    cargarTicketAsociado();

    return () => {
      cancelado = true;
    };
  }, [estaAbierto, orden]);

  // Cargar tareas asociadas a la orden desde Supabase y sincronizar estado actual de la OR
  const cargarTareasDeOrden = useCallback(async (silencioso = false) => {
    if (!idORActual) return;
    if (!silencioso) setEstaCargando(true);
    try {
      const [resTareas, resOR] = await Promise.all([
        supabaseCliente
          .from("Linea_Tarea")
          .select("*, Empresa_Externa(EMPEX_nombre), Tecnico(TEC_nya, url_foto)")
          .eq("OR_ID", Number(idORActual))
          .eq("LINTAR_activo", true),
        supabaseCliente
          .from("OR")
          .select("OR_estado")
          .eq("OR_ID", Number(idORActual))
          .maybeSingle(),
      ]);

      if (resTareas.error) throw new Error(resTareas.error.message);

      setListaTareas((resTareas.data as LineaTareaConEmpresa[]) || []);

      if (resOR.data && resOR.data.OR_estado !== undefined && resOR.data.OR_estado !== null) {
        setEstadoOR(resOR.data.OR_estado as EstadoOR);
      }
    } catch (err: unknown) {
      console.error(err instanceof Error ? err.message : "Error al cargar tareas.");
    } finally {
      if (!silencioso) setEstaCargando(false);
    }
  }, [idORActual]);

  // Cargar fallas asociadas a la orden desde Supabase (solo correctivo)
  const cargarFallasDeOrden = useCallback(async () => {
    if (!idORActual || plmnIdActual) {
      setListaFallas([]);
      return;
    }
    setEstaCargandoFallas(true);
    try {
      const { data, error } = await supabaseCliente
        .from("FallaOR")
        .select("FA_ID, detalle_falla, FAOR_activo, Falla(FA_ID, FA_nombre, FA_descripcion)")
        .eq("OR_ID", Number(idORActual))
        .eq("FAOR_activo", true);

      if (error) throw new Error(error.message);

      setListaFallas((data as unknown as FallaORConDetalle[]) || []);
    } catch (err: unknown) {
      console.error(err instanceof Error ? err.message : "Error al cargar fallas de la orden.");
    } finally {
      setEstaCargandoFallas(false);
    }
  }, [idORActual, plmnIdActual]);

  useEffect(() => {
    if (estaAbierto && orden) {
      const esNuevaOR = idORAbiertaRef.current !== orden.or_id;
      if (esNuevaOR) {
        idORAbiertaRef.current = orden.or_id;
        setModoReapertura(false);
        setTareasDestildadas(new Set());
        setMotivoReapertura("");
        setErrorReapertura("");
        setEstaProcesandoRevision(false);
        setTareaMotivoSuspension(null);
        cargarTareasDeOrden();
        cargarFallasDeOrden();
      }
    } else if (!estaAbierto) {
      idORAbiertaRef.current = null;
    }
  }, [estaAbierto, orden?.or_id, cargarTareasDeOrden, cargarFallasDeOrden]);

  // Suscripción en tiempo real a cambios de tareas y estado de esta OR mientras el modal está abierto
  useEffect(() => {
    if (!estaAbierto || !orden?.or_id) return;

    const idOR = Number(orden.or_id);
    const canalModalOR = supabaseCliente
      .channel(`prisma_modal_or_${idOR}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'OR',
          filter: `OR_ID=eq.${idOR}`,
        },
        (payload) => {
          const nuevo = payload.new as { OR_estado?: number };
          if (nuevo && nuevo.OR_estado !== undefined && nuevo.OR_estado !== null) {
            setEstadoOR(nuevo.OR_estado as EstadoOR);
            const ordenVigente = ordenRef.current;
            if (ordenVigente) {
              alActualizarOrdenRef.current?.({ ...ordenVigente, estado: nuevo.OR_estado as EstadoOR });
            }
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'Linea_Tarea',
          filter: `OR_ID=eq.${idOR}`,
        },
        () => {
          cargarTareasDeOrden(true);
          alActualizarTareasRef.current?.();
        }
      )
      .subscribe();

    return () => {
      supabaseCliente.removeChannel(canalModalOR);
    };
  }, [estaAbierto, orden?.or_id, cargarTareasDeOrden]);

  if (!orden) return null;

  const alternarTareaReapertura = (lintarNro: string) => {
    if (estaProcesandoRevision) return;
    setTareasDestildadas((prev) => {
      const copia = new Set(prev);
      if (copia.has(lintarNro)) {
        copia.delete(lintarNro);
      } else {
        copia.add(lintarNro);
      }
      return copia;
    });
    if (errorReapertura) setErrorReapertura("");
  };

  const manejarFinalizarOrden = async () => {
    if (!orden || estaProcesandoRevision) return;
    setEstaProcesandoRevision(true);
    try {
      const fechaFin = new Date().toISOString();
      const idOR = Number(orden.or_id);
      const { error } = await supabaseCliente
        .from("OR")
        .update({ OR_estado: 1, OR_fecha_fin: fechaFin })
        .eq("OR_ID", idOR);

      if (error) throw new Error(error.message);

      try {
        await propagarEstadoTicketsDeOR(idOR, Number(orden.eqp_id), 1 as EstadoOR);
      } catch (errProp: unknown) {
        console.error(errProp instanceof Error ? errProp.message : "No se pudo propagar a tickets.");
      }

      const ordenActualizada: OR = {
        ...orden,
        estado: 1 as EstadoOR,
        fecha_fin: fechaFin,
      };
      alActualizarOrden?.(ordenActualizada);
      window.dispatchEvent(new CustomEvent('prisma:recargar-alertas'));
      mostrarNotificacion(`Se finalizó y cerró la OR #${orden.or_id} con éxito.`, "exito");
      alCerrar();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al finalizar la orden.";
      mostrarNotificacion(msg, "error");
    } finally {
      setEstaProcesandoRevision(false);
    }
  };

  const manejarConfirmarReapertura = async () => {
    if (!orden || estaProcesandoRevision) return;

    if (tareasDestildadas.size === 0) {
      setErrorReapertura("Debés destildar al menos una tarea para que vuelva a estado En curso.");
      return;
    }

    const motivoLimpio = motivoReapertura.trim();
    if (!motivoLimpio) {
      setErrorReapertura("Debés ingresar el motivo por el cual se reabren las tareas.");
      return;
    }

    setEstaProcesandoRevision(true);
    try {
      const idOR = Number(orden.or_id);
      const nrosAReabrir = Array.from(tareasDestildadas);
      const ahora = new Date();
      const fechaHoraStr = `${ahora.toLocaleDateString("es-AR", {
        day: "2-digit",
        month: "2-digit",
      })} ${ahora.toLocaleTimeString("es-AR", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      })}`;
      const nuevaEntrada = `[${fechaHoraStr}] ${motivoLimpio}`;

      for (const nro of nrosAReabrir) {
        const tareaActual = listaTareas.find((t) => String(t.LINTAR_NRO) === nro);
        const motivoPrevio = tareaActual?.LINTAR_motivo_reapertura;
        const motivoFinal = motivoPrevio ? `${motivoPrevio}\n${nuevaEntrada}` : nuevaEntrada;

        const { error: errTarea } = await supabaseCliente
          .from("Linea_Tarea")
          .update({
            LINTAR_estado: 1,
            LINTAR_fecha_hr_fin_real: null,
            LINTAR_motivo_reapertura: motivoFinal,
          })
          .eq("OR_ID", idOR)
          .eq("LINTAR_NRO", nro);

        if (errTarea) throw new Error(errTarea.message);
      }

      const { error: errOR } = await supabaseCliente
        .from("OR")
        .update({ OR_estado: 0, OR_fecha_fin: null })
        .eq("OR_ID", idOR);

      if (errOR) throw new Error(errOR.message);

      const ordenActualizada: OR = {
        ...orden,
        estado: 0 as EstadoOR,
        fecha_fin: null,
        Linea_Tarea: orden.Linea_Tarea?.map((lt) => {
          return lt;
        }),
      };
      alActualizarOrden?.(ordenActualizada);
      window.dispatchEvent(new CustomEvent('prisma:recargar-alertas'));
      mostrarNotificacion(
        `Se reabrieron ${nrosAReabrir.length} tarea(s) y la OR #${orden.or_id} volvió a estado Abierta.`,
        "exito"
      );
      alCerrar();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Error al reabrir las tareas.";
      mostrarNotificacion(msg, "error");
    } finally {
      setEstaProcesandoRevision(false);
    }
  };

  const prioridadLabel = MAPA_PRIORIDAD_OR[orden.prioridad] || "Media";
  const referenciaVinculada = orden.plmn_id
    ? `Plan N.º ${orden.plmn_id}`
    : `OR #${String(orden.or_id).padStart(3, "0")}`;
  const tituloReferenciaVinculada = orden.plmn_id
    ? `Plan preventivo asociado: #${orden.plmn_id}`
    : `Orden de reparación asociada: #${orden.or_id}${ticketAsociadoTexto !== "Ninguno" ? ` (Ticket de origen: ${ticketAsociadoTexto})` : ""}`;

  const tareasTotal = listaTareas.length;
  const tareasHechas = listaTareas.filter(
    (t) => t.LINTAR_estado === 3 && !(modoReapertura && tareasDestildadas.has(String(t.LINTAR_NRO)))
  ).length;
  const progressPct = tareasTotal ? Math.round((tareasHechas / tareasTotal) * 100) : 0;

  const mostrarAccionesRevision = esAdmin && estadoOR === 5;
  const mostrarBotonCancelar = esAdmin && !!alCancelarOrden && !orden.plmn_id;
  const mostrarBotonEditar = esAdmin && !!alEditarOrden;
  const tieneAccionesFooter = mostrarAccionesRevision || mostrarBotonCancelar || mostrarBotonEditar;

  return (
    <>
      <Modal
        estaAbierto={estaAbierto}
        alCerrar={alCerrar}
        anchoMaximo="720px"
        ariaLabelledby="tituloModalDetalle"
        className={estilos.contenedorModal}
      >
      <>
        {/* Header estilo talón */}
        <div
          className={`${estilos.ticketHeader} ${
            orden.plmn_id
              ? estilos.ticketHeaderPreventivo
              : (CLASE_HEADER_PRIORIDAD[orden.prioridad] || estilos.ticketHeaderMedia)
          }`}
        >
          <div className={estilos.ticketNumberBlock}>
            <div className={estilos.ticketNumberLabel}>ORDEN N.º</div>
            <div className={estilos.ticketNumberValue}>{String(orden.or_id).padStart(3, "0")}</div>
          </div>
          <div className={estilos.ticketDivider} />
          <div className={estilos.ticketInfo}>
            <div className={estilos.ticketType}>
              <Monitor size={12} strokeWidth={2} />
              {orden.eqp_tipo_nombre.toUpperCase()}
            </div>
            <h2 className={estilos.ticketTitle} id="tituloModalDetalle" title={orden.eqp_nombre}>
              {orden.eqp_nombre}
            </h2>
            <div className={estilos.filaAutorHeader}>
              <span className={estilos.etiquetaAutorInline}>LEVANTADA POR:</span>
              <span className={estilos.valorAutorInline} title={nombreAdmin || "Administrador"}>
                {nombreAdmin || "Administrador"}
              </span>
            </div>
          </div>

          <div className={estilos.columnaDerechaHeader}>
            <div className={estilos.ticketStatusGroup}>
              {!orden.plmn_id && (
                <div
                  className={`${estilos.badgePriority} ${
                    CLASE_BADGE_PRIORIDAD[orden.prioridad] || estilos.prioridadBadgeMedia
                  }`}
                >
                  PRIORIDAD {prioridadLabel.toUpperCase()}
                </div>
              )}

              <div
                className={`${estilos.badgeStatus} ${
                  CLASE_BADGE_ESTADO[estadoOR] || estilos.estadoBadgeAbierta
                }`}
              >
                {MAPA_ESTADO_OR[estadoOR] || "Abierta"}
              </div>
            </div>
            <button
              type="button"
              className={estilos.botonCerrarHeader}
              onClick={alCerrar}
              title="Cerrar"
              aria-label="Cerrar modal"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        <div className={estilos.modalBody}>
          {/* Estado y Prioridad de la orden */}
          <div className={`${estilos.filaBadgesCuerpo} ${orden.plmn_id ? estilos.filaBadgesOcultaMovil : ""}`}>
            <div
              className={`${estilos.badgeStatus} ${estilos.badgeStatusDesktop} ${
                CLASE_BADGE_ESTADO[estadoOR] || estilos.estadoBadgeAbierta
              }`}
            >
              {MAPA_ESTADO_OR[estadoOR] || "Abierta"}
            </div>

            {!orden.plmn_id && (
              <div
                className={`${estilos.badgePriority} ${
                  CLASE_BADGE_PRIORIDAD[orden.prioridad] || estilos.prioridadBadgeMedia
                }`}
              >
                PRIORIDAD {prioridadLabel.toUpperCase()}
              </div>
            )}
          </div>

          {/* Descripción */}
          <div className={estilos.seccionDescripcionFila}>
            <div className={estilos.columnaDescripcion}>
              <div className={estilos.sectionHeader}>
                <FileText size={12} /> DESCRIPCIÓN DEL PROBLEMA
              </div>
              <p className={estilos.descriptionText}>
                {orden.descripcion || "Sin descripción proporcionada."}
              </p>
            </div>
          </div>

          {/* Meta grid */}
          <div className={estilos.metaGrid}>
            <div className={estilos.metaCeldaVinculo}>
              <div className={estilos.metaLabel}>
                {orden.plmn_id ? "PLAN VINCULADO" : "ORDEN ASOCIADA"}
              </div>
              <div
                className={`${estilos.metaValue} ${estilos.metaValueMono}`}
                title={tituloReferenciaVinculada}
              >
                {referenciaVinculada}
              </div>
            </div>
            <div className={estilos.metaCeldaEstadoMovil}>
              <div className={estilos.metaLabel}>ESTADO</div>
              <div className={estilos.metaValorBadge}>
                <div
                  className={`${estilos.badgeStatus} ${
                    CLASE_BADGE_ESTADO[estadoOR] || estilos.estadoBadgeAbierta
                  }`}
                >
                  {MAPA_ESTADO_OR[estadoOR] || "Abierta"}
                </div>
              </div>
            </div>
            <div className={estilos.metaCeldaTipo}>
              <div className={estilos.metaLabel}>TIPO DE MANTENIMIENTO</div>
              <div className={estilos.metaValue}>
                {orden.plmn_id ? "Preventivo" : "Correctivo"}
              </div>
            </div>
            <div className={estilos.metaCeldaFechaAlta}>
              <div className={estilos.metaLabel}>FECHA ALTA</div>
              <div className={`${estilos.metaValue} ${estilos.metaValueMono}`}>
                {orden.fecha_alta ? new Date(orden.fecha_alta).toLocaleDateString("es-AR") : "-"}
              </div>
            </div>
            {orden.fecha_programada && (
              <div className={estilos.metaCeldaFechaProgramada}>
                <div className={estilos.metaLabel}>FECHA PROGRAMADA</div>
                <div className={`${estilos.metaValue} ${estilos.metaValueMono}`}>
                  {new Date(`${orden.fecha_programada}T12:00:00`).toLocaleDateString("es-AR")}
                </div>
              </div>
            )}
            <div className={estilos.metaCeldaFechaFin}>
              <div className={estilos.metaLabel}>FECHA FIN</div>
              <div className={`${estilos.metaValue} ${orden.fecha_fin ? estilos.metaValueMono : estilos.metaValueFaint}`}>
                {orden.fecha_fin
                  ? new Date(orden.fecha_fin).toLocaleDateString("es-AR")
                  : (estadoOR === 3 ? "Cancelada" : estadoOR === 1 ? "Cerrada" : "En curso")}
              </div>
            </div>
          </div>

          {/* Líneas de tarea */}
          <div>
            <div className={estilos.tasksHeader}>
              <ListChecks size={12} color="rgba(255,255,255,0.24)" />
              <span className={estilos.tasksLabel}>PROGRESO DE TAREAS COMPLETADAS</span>
              <span className={estilos.tasksCount}>
                {tareasHechas}/{tareasTotal}
              </span>
            </div>

            <progress
              className={estilos.progressBarPlan}
              value={progressPct}
              max={100}
              aria-label="Progreso de tareas completadas"
            />

            {modoReapertura && (
              <p className={estilos.ayudaReapertura}>
                <AlertTriangle size={14} className={estilos.iconoAyudaReapertura} />
                <span>Destildá las tareas que querés reabrir para que vuelvan a estado En curso:</span>
              </p>
            )}

            <div className={estilos.tasksList}>
              {estaCargando && <div className={estilos.emptyTasks}>Cargando...</div>}
              {!estaCargando && listaTareas.length === 0 && (
                <div className={estilos.emptyTasks}>No hay tareas asignadas a esta orden.</div>
              )}

              {!estaCargando && listaTareas.map((l, i) => {
                const tg = tareasGenericas.find((t) => t.id === l.TAR_ID);
                const nombreTarea = tg?.nombre || `Tarea #${l.TAR_ID}`;
                const especialidadNombre = tg?.especialidadNombre;
                const nroStr = String(l.LINTAR_NRO);
                const estaDestildada = modoReapertura && tareasDestildadas.has(nroStr);
                const esCompletada = l.LINTAR_estado === 3 && !estaDestildada;
                const esSuspendida = l.LINTAR_estado === 2;
                const esCancelada = l.LINTAR_estado === 4;
                const esEnCurso = l.LINTAR_estado === 1;
                
                const sinAsignar = !l.TEC_LEG && !l.EMPEX_CUIT;
                let nombreAsignado = "Sin asignar";
                let tipoAsig: "tecnico" | "empresa" = "tecnico";
                let urlFotoAsig: string | null = null;
                if (l.TEC_LEG) {
                  const tec = tecnicos.find((t) => t.legajo === l.TEC_LEG);
                  const tecObj = Array.isArray(l.Tecnico) ? l.Tecnico[0] : l.Tecnico;
                  nombreAsignado = tec?.nombre || tecObj?.TEC_nya || `Técnico #${l.TEC_LEG}`;
                  urlFotoAsig = tec?.urlFoto ?? tecObj?.url_foto ?? null;
                  tipoAsig = "tecnico";
                } else if (l.EMPEX_CUIT) {
                  const empexObj = l.Empresa_Externa;
                  nombreAsignado = `Empresa #${l.EMPEX_CUIT}`;
                  if (empexObj) {
                    const extraido = Array.isArray(empexObj) ? empexObj[0]?.EMPEX_nombre : empexObj.EMPEX_nombre;
                    if (extraido) nombreAsignado = extraido;
                  }
                  tipoAsig = "empresa";
                }
                const inicialesAsig = nombreAsignado.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();

                const esTareaEmpresa = Boolean(l.EMPEX_CUIT);
                const puedeMarcarODesmarcar = !modoReapertura && esAdmin && esTareaEmpresa && orden?.estado !== 3 && !esCancelada;
                const claseCheckbox = esCompletada
                  ? estilos.taskCheckboxDone
                  : esSuspendida
                    ? estilos.taskCheckboxSuspended
                    : esCancelada
                      ? estilos.taskCheckboxCancelled
                      : esEnCurso
                        ? estilos.taskCheckboxInProgress
                        : estilos.taskCheckboxPending;

                return (
                  <div
                    key={i}
                    className={`${estilos.taskItem} ${modoReapertura ? estilos.taskItemSeleccionable : ""} ${
                      puedeMarcarODesmarcar ? estilos.taskItemEmpresaExterna : ""
                    }`}
                    onClick={modoReapertura ? () => alternarTareaReapertura(nroStr) : undefined}
                  >
                    <div className={estilos.taskColumnaPrincipal}>
                      {puedeMarcarODesmarcar ? (
                        <button
                          type="button"
                          className={`${estilos.taskCheckbox} ${claseCheckbox} ${estilos.taskCheckboxClickeable} ${estilos.taskCheckboxEmpresaExterna}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            alternarTareaEmpresaExterna(l);
                          }}
                          disabled={guardandoTareaNro === l.LINTAR_NRO}
                          title={
                            esCompletada
                              ? "Haga clic para desmarcar esta tarea de empresa externa"
                              : "Haga clic para marcar como terminada esta tarea de empresa externa"
                          }
                          aria-label={
                            esCompletada
                              ? "Desmarcar tarea de empresa externa"
                              : "Marcar tarea de empresa externa como terminada"
                          }
                        >
                          {esCompletada && <Check size={11} color="#ffffff" />}
                          {esSuspendida && <Pause size={10} color="#ffffff" />}
                          {esCancelada && <X size={11} color="#ffffff" />}
                        </button>
                      ) : (
                        <div className={`${estilos.taskCheckbox} ${claseCheckbox}`}>
                          {esCompletada && <Check size={11} color="#ffffff" />}
                          {esSuspendida && <Pause size={10} color="#ffffff" />}
                          {esCancelada && <X size={11} color="#ffffff" />}
                        </div>
                      )}

                      <div className={estilos.taskInfo}>
                        <div className={estilos.filaNombreTarea}>
                          <div className={esCompletada ? estilos.taskNameDone : esCancelada ? estilos.taskNameCancelled : estilos.taskNamePending}>
                            {nombreTarea}
                          </div>
                          {(esSuspendida || Boolean(l.LINTAR_motivo_suspension)) && (
                            <button
                              type="button"
                              className={estilos.botonVerMotivo}
                              onClick={(e) => {
                                e.stopPropagation();
                                setTareaMotivoSuspension({
                                  nombre: nombreTarea,
                                  motivo:
                                    l.LINTAR_motivo_suspension ||
                                    "No se registró historial de cambios de estado.",
                                });
                              }}
                            >
                              Ver historial
                            </button>
                          )}
                        </div>
                        {especialidadNombre && (
                          <div className={estilos.especialidadTextoGris}>
                            {especialidadNombre}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className={estilos.taskColumnaAsignado}>
                      {sinAsignar ? (
                        <span className={estilos.sinAsignarBadge}>Sin asignar</span>
                      ) : (
                        <>
                          <Avatar initials={inicialesAsig} size={20} tipo={tipoAsig} title={nombreAsignado} urlImagen={urlFotoAsig} />
                          <span className={estilos.asignadoTexto} title={nombreAsignado}>
                            {nombreAsignado}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {modoReapertura && (
            <div className={estilos.seccionReapertura}>
              <div className={estilos.sectionHeader}>
                <FileText size={12} /> MOTIVO DE REAPERTURA
                <span className={estilos.asteriscoObligatorio}>*</span>
              </div>
              <textarea
                rows={3}
                maxLength={500}
                className={`${estilos.textareaReapertura} ${errorReapertura ? estilos.textareaReaperturaError : ""}`}
                placeholder="Explicá por qué se reabren las tareas seleccionadas..."
                value={motivoReapertura}
                onChange={(e) => {
                  setMotivoReapertura(e.target.value);
                  if (errorReapertura) setErrorReapertura("");
                }}
                disabled={estaProcesandoRevision}
              />
              {errorReapertura && (
                <span className={estilos.mensajeErrorReapertura}>{errorReapertura}</span>
              )}
            </div>
          )}

          {/* Fallas asociadas a la OR (solo para mantenimientos correctivos) */}
          {!orden.plmn_id && (
            <div className={estilos.seccionFallasDetalle}>
              <div className={estilos.tasksHeader}>
                <AlertTriangle size={12} color="rgba(255,255,255,0.24)" />
                <span className={estilos.tasksLabel}>FALLAS ASOCIADAS</span>
                <span className={estilos.tasksCount}>
                  {listaFallas.length}
                </span>
              </div>

              <div className={estilos.tasksList}>
                {estaCargandoFallas && <div className={estilos.emptyTasks}>Cargando fallas...</div>}
                {!estaCargandoFallas && listaFallas.length === 0 && (
                  <div className={estilos.emptyTasks}>No hay fallas asociadas a esta orden.</div>
                )}

                {!estaCargandoFallas && listaFallas.map((f, i) => {
                  const fallaObj = Array.isArray(f.Falla) ? f.Falla[0] : f.Falla;
                  const nombreFalla = fallaObj?.FA_nombre || `Falla #${f.FA_ID}`;
                  const descFalla = f.detalle_falla || fallaObj?.FA_descripcion;

                  return (
                    <div key={i} className={estilos.taskItem}>
                      <div className={estilos.taskColumnaPrincipal}>
                        <div className={estilos.fallaBulletIcon}>
                          <AlertTriangle size={12} />
                        </div>

                        <div className={estilos.taskInfo}>
                          <div className={estilos.fallaNombre}>
                            {nombreFalla}
                          </div>
                          {descFalla && descFalla !== nombreFalla && (
                            <div className={estilos.fallaDescripcion}>
                              {descFalla}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {tieneAccionesFooter && (
          <div className={estilos.modalFooter}>
            {mostrarAccionesRevision ? (
              modoReapertura ? (
                <>
                  <BotonAccion
                    variante="cancelar"
                    texto="Volver"
                    disabled={estaProcesandoRevision}
                    onClick={() => {
                      setModoReapertura(false);
                      setTareasDestildadas(new Set());
                      setMotivoReapertura("");
                      setErrorReapertura("");
                    }}
                  />
                  <BotonAccion
                    variante="confirmar"
                    texto={estaProcesandoRevision ? "Reabriendo..." : "Reabrir tareas"}
                    icono={<RotateCcw size={14} />}
                    posicionIcono="derecha"
                    disabled={estaProcesandoRevision}
                    onClick={manejarConfirmarReapertura}
                  />
                </>
              ) : (
                <>
                  <BotonAccion
                    variante="peligro"
                    texto="Reabrir Orden"
                    icono={<RotateCcw size={14} />}
                    posicionIcono="derecha"
                    disabled={estaProcesandoRevision}
                    onClick={() => setModoReapertura(true)}
                    title="Reabrir la orden para continuar tareas"
                  />
                  <BotonAccion
                    variante="confirmar"
                    texto={estaProcesandoRevision ? "Finalizando..." : "Finalizar Orden"}
                    icono={<Check size={14} />}
                    posicionIcono="derecha"
                    disabled={estaProcesandoRevision}
                    onClick={manejarFinalizarOrden}
                    title="Aceptar finalización y cerrar la orden"
                  />
                </>
              )
            ) : (
              <>
                {mostrarBotonCancelar && (
                  <BotonAccion
                    variante="peligro"
                    texto="Cancelar Orden"
                    icono={<Trash2 size={14} />}
                    posicionIcono="derecha"
                    disabled={estadoOR === 3 || estadoOR === 1}
                    onClick={() => {
                      if (orden && alCancelarOrden) alCancelarOrden(orden);
                    }}
                    title={
                      estadoOR === 3
                        ? "La orden ya está cancelada"
                        : estadoOR === 1
                          ? "No se puede cancelar una orden cerrada"
                          : "Cancelar orden de reparación"
                    }
                  />
                )}
                {mostrarBotonEditar && (
                  <BotonAccion
                    variante="confirmar"
                    texto="Editar Orden"
                    icono={<Pencil size={14} />}
                    posicionIcono="derecha"
                    disabled={estadoOR === 1 || estadoOR === 3}
                    onClick={() => {
                      if (orden && alEditarOrden) alEditarOrden(orden);
                    }}
                    title={
                      estadoOR === 1
                        ? "No se puede editar una orden cerrada"
                        : estadoOR === 3
                          ? "No se puede editar una orden cancelada"
                          : orden.plmn_id
                            ? "Editar orden preventiva (asignar tareas)"
                            : "Editar orden de reparación"
                    }
                  />
                )}
              </>
            )}
          </div>
        )}
        </>
      </Modal>

      <Modal
        estaAbierto={tareaMotivoSuspension !== null}
        alCerrar={() => setTareaMotivoSuspension(null)}
        anchoMaximo="420px"
        ariaLabelledby="tituloModalHistorialEstado"
        className={estilos.contenedorModal}
      >
        {tareaMotivoSuspension && (
          <>
            <div className={estilos.cabeceraModalMotivo}>
              <h3 id="tituloModalHistorialEstado" className={estilos.tituloModalMotivo}>
                Historial de cambios de estado — {tareaMotivoSuspension.nombre}
              </h3>
              <button
                type="button"
                className={estilos.botonCerrarHeader}
                onClick={() => setTareaMotivoSuspension(null)}
                title="Cerrar"
                aria-label="Cerrar historial de cambios de estado"
              >
                <X size={16} />
              </button>
            </div>
            <div className={estilos.cuerpoModalMotivo}>
              <p className={estilos.textoModalMotivo}>
                {ordenarMotivosDescendente(tareaMotivoSuspension.motivo)}
              </p>
            </div>
          </>
        )}
      </Modal>
    </>
  );
};

export default ModalTareasOR;
