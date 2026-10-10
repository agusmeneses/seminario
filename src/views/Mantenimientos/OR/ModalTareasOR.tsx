import React, { useState, useEffect, useCallback, useMemo } from "react";
import {
  FileText,
  ListChecks,
  Monitor,
  Check,
  ChevronDown,
  Loader2,
  ChevronRight,
  Pencil,
  X,
  Trash2,
} from "lucide-react";
import { Modal } from "../../../components/Modal";
import { BotonAccion } from "../../../components/BotonAccion";
import {
  OR,
  MAPA_PRIORIDAD_OR,
  MAPA_ESTADO_OR,
  EstadoOR,
  GrupoORPreventiva,
} from "../../../types/or";
import { LineaTareaTabla } from "../../../types/database";
import { TecnicoOpcion, TareaGenericaOpcion } from "./FormularioOR";
import { supabaseCliente } from "../../../lib/supabaseCliente";
import { Avatar } from "../../../components/Avatar";
import estilos from "./ModalTareasOR.module.css";

interface LineaTareaConEmpresa extends LineaTareaTabla {
  Empresa_Externa?: { EMPEX_nombre: string } | { EMPEX_nombre: string }[] | null;
}

interface PropiedadesModalTareasOR {
  estaAbierto: boolean;
  alCerrar: () => void;
  alSeleccionarOrden: (orden: OR) => void;
  orden: OR | null;
  grupoPreventivo?: GrupoORPreventiva | null;
  tecnicos: TecnicoOpcion[];
  tareasGenericas: TareaGenericaOpcion[];
  alCancelarOrden?: (orden: OR) => void;
}

// Meta info de Prioridad
const getPriorityMeta = (prioridad: number) => {
  const meta: Record<number, { color: string; soft: string }> = {
    0: { color: "#3cc2c2", soft: "rgba(60,194,194,0.14)" }, // Baja
    1: { color: "#c9b04f", soft: "rgba(201,176,79,0.14)" }, // Media
    2: { color: "#c9754f", soft: "rgba(201,117,79,0.16)" }, // Alta
  };
  return meta[prioridad] || meta[1];
};

// Meta info de Estado OR (canónico: 0 Abierta, 1 Cerrada, 2 Suspendida, 3 Cancelada)
const getEstadoMeta = (estado: number) => {
  const meta: Record<number, { label: string; color: string; style: "outline" | "filled" | "muted" }> = {
    0: { label: MAPA_ESTADO_OR[0], color: "#4fa89f", style: "outline" },
    1: { label: MAPA_ESTADO_OR[1], color: "#256c66", style: "filled" },
    2: { label: MAPA_ESTADO_OR[2], color: "#c9754f", style: "outline" },
    3: { label: MAPA_ESTADO_OR[3], color: "rgba(255,255,255,0.46)", style: "muted" },
  };
  return meta[estado] || meta[0];
};

interface AsignacionTareaPreventiva {
  orden: OR;
  estadoTarea: number;
}

interface TareaPreventivaAgrupada {
  id: number;
  nombre: string;
  asignaciones: AsignacionTareaPreventiva[];
}

interface PropiedadesModalGrupoPreventivo {
  estaAbierto: boolean;
  alCerrar: () => void;
  alSeleccionarOrden: (orden: OR) => void;
  tareaAbierta: number | null;
  alAlternarTarea: (idTarea: number | null) => void;
  grupo: GrupoORPreventiva;
  tareasGenericas: TareaGenericaOpcion[];
}

const formatoFechaPlan = (fecha: string | null) => {
  if (!fecha) return "En curso";
  const [anio, mes, dia] = fecha.slice(0, 10).split("-");
  return `${dia}/${mes}/${anio.slice(-2)}`;
};

const ModalGrupoPreventivo: React.FC<PropiedadesModalGrupoPreventivo> = ({
  estaAbierto,
  alCerrar,
  alSeleccionarOrden,
  tareaAbierta,
  alAlternarTarea,
  grupo,
  tareasGenericas,
}) => {
  const tareasAgrupadas = useMemo<TareaPreventivaAgrupada[]>(() => {
    const mapaTareas = new Map<number, TareaPreventivaAgrupada>();

    grupo.ordenes.forEach((orden) => {
      (orden.Linea_Tarea || []).filter((linea) => linea.LINTAR_activo).forEach((linea) => {
        const idTarea = Number(linea.TAR_ID);
        if (!Number.isFinite(idTarea)) return;

        const relacionTarea = linea.Tarea_Generica;
        const nombreRelacion = Array.isArray(relacionTarea)
          ? relacionTarea[0]?.TAR_nombre
          : relacionTarea?.TAR_nombre;
        const nombre = nombreRelacion
          || tareasGenericas.find((tarea) => Number(tarea.id) === idTarea)?.nombre
          || `Tarea #${idTarea}`;
        const tareaExistente = mapaTareas.get(idTarea);

        if (tareaExistente) {
          const asignacionExistente = tareaExistente.asignaciones.find(
            (asignacion) => asignacion.orden.or_id === orden.or_id,
          );

          if (asignacionExistente) {
            if (linea.LINTAR_estado !== 3) {
              asignacionExistente.estadoTarea = linea.LINTAR_estado;
            }
            return;
          }

          tareaExistente.asignaciones.push({ orden, estadoTarea: linea.LINTAR_estado });
        } else {
          mapaTareas.set(idTarea, {
            id: idTarea,
            nombre,
            asignaciones: [{ orden, estadoTarea: linea.LINTAR_estado }],
          });
        }
      });
    });

    return Array.from(mapaTareas.values()).sort((primera, segunda) =>
      primera.nombre.localeCompare(segunda.nombre, "es")
    );
  }, [grupo.ordenes, tareasGenericas]);

  const totalAsignaciones = tareasAgrupadas.reduce(
    (total, tarea) => total + tarea.asignaciones.length,
    0,
  );
  const asignacionesCompletadas = tareasAgrupadas.reduce(
    (total, tarea) => total + tarea.asignaciones.filter((asignacion) => asignacion.estadoTarea === 3).length,
    0,
  );
  const progresoTotal = totalAsignaciones > 0
    ? Math.round((asignacionesCompletadas / totalAsignaciones) * 100)
    : 0;
  const equiposUnicos = new Set(grupo.ordenes.map((orden) => orden.eqp_id)).size;
  const todasLasOrdenesCerradas = grupo.ordenes.length > 0
    && grupo.ordenes.every((orden) => orden.estado === 1);
  const fechaFin = todasLasOrdenesCerradas
    ? grupo.ordenes.reduce<string | null>((fechaMasReciente, orden) => {
        if (!orden.fecha_fin) return fechaMasReciente;
        if (!fechaMasReciente || orden.fecha_fin > fechaMasReciente) return orden.fecha_fin;
        return fechaMasReciente;
      }, null)
    : null;

  const clasesEstado: Record<EstadoOR, string> = {
    0: estilos.estadoEquipoAbierta,
    1: estilos.estadoEquipoCerrada,
    2: estilos.estadoEquipoSuspendida,
    3: estilos.estadoEquipoCancelada,
  };

  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      anchoMaximo="720px"
      ariaLabelledby="tituloModalPlanPreventivo"
      className={estilos.contenedorModal}
    >
      <>
        <div className={`${estilos.ticketHeader} ${estilos.ticketHeaderPlan}`}>
          <div className={estilos.ticketNumberBlock}>
            <div className={estilos.ticketNumberLabel}>PLAN N.º</div>
            <div className={estilos.ticketNumberValue}>{String(grupo.plan_id).padStart(3, "0")}</div>
          </div>
          <div className={estilos.ticketDivider} />
          <div className={estilos.ticketInfo}>
            <div className={estilos.ticketType}>
              <Monitor size={12} strokeWidth={2} />
              {grupo.eqp_tipo_nombre.toUpperCase()}
            </div>
            <h2 className={estilos.ticketTitle} id="tituloModalPlanPreventivo" title={`Plan #${grupo.plan_id}`}>
              Plan #{grupo.plan_id} · {grupo.descripcion}
            </h2>
          </div>
          <div className={estilos.ticketStatusGroup}>
            <span className={estilos.badgePlanPreventivo}>MANTENIMIENTO PREVENTIVO</span>
            <span className={estilos.badgePlanEquipos}>{equiposUnicos} {equiposUnicos === 1 ? "EQUIPO" : "EQUIPOS"}</span>
          </div>
        </div>

        <div className={estilos.modalBody}>
          <section className={estilos.seccionDescripcionFila}>
            <div className={estilos.columnaDescripcion}>
              <div className={estilos.sectionHeader}>
                <FileText size={12} /> DESCRIPCIÓN DEL PLAN
              </div>
              <p className={estilos.descriptionText}>{grupo.descripcion}</p>
            </div>
          </section>

          <div className={estilos.metaGrid}>
            <div>
              <div className={estilos.metaLabel}>TIPO DE EQUIPO</div>
              <div className={estilos.metaValue}>{grupo.eqp_tipo_nombre}</div>
            </div>
            <div>
              <div className={estilos.metaLabel}>EQUIPOS INCLUIDOS</div>
              <div className={estilos.metaValue}>{equiposUnicos}</div>
            </div>
            <div>
              <div className={estilos.metaLabel}>FECHA PROGRAMADA</div>
              <div className={`${estilos.metaValue} ${estilos.metaValueMono}`}>
                {formatoFechaPlan(grupo.fecha_programada)}
              </div>
            </div>
            <div>
              <div className={estilos.metaLabel}>FECHA FIN</div>
              <div className={`${estilos.metaValue} ${fechaFin ? estilos.metaValueMono : estilos.metaValueFaint}`}>
                {formatoFechaPlan(fechaFin)}
              </div>
            </div>
          </div>

          <section>
            <div className={estilos.tasksHeader}>
              <ListChecks size={12} color="rgba(255,255,255,0.24)" />
              <span className={estilos.tasksLabel}>PROGRESO DE TAREAS POR EQUIPO</span>
              <span className={estilos.tasksCount}>{asignacionesCompletadas}/{totalAsignaciones}</span>
            </div>
            <progress
              className={estilos.progressBarPlan}
              value={progresoTotal}
              max={100}
              aria-label={`Tareas completadas por equipo: ${asignacionesCompletadas} de ${totalAsignaciones}`}
            />

            <div className={estilos.tasksList}>
              {tareasAgrupadas.length === 0 && (
                <div className={estilos.emptyTasks}>No hay tareas activas en las órdenes de este plan.</div>
              )}
              {tareasAgrupadas.map((tarea) => {
                const tareaCompleta = tarea.asignaciones.filter((asignacion) => asignacion.estadoTarea === 3).length;
                const porcentajeTarea = tarea.asignaciones.length > 0
                  ? Math.round((tareaCompleta / tarea.asignaciones.length) * 100)
                  : 0;
                const estaAbierta = tareaAbierta === tarea.id;

                return (
                  <div className={estilos.tareaPlanGrupo} key={tarea.id}>
                    <button
                      type="button"
                      className={estilos.botonTareaPlan}
                      aria-expanded={estaAbierta}
                      onClick={() => alAlternarTarea(estaAbierta ? null : tarea.id)}
                    >
                      <span className={`${estilos.taskCheckbox} ${tareaCompleta === tarea.asignaciones.length ? estilos.taskCheckboxDone : estilos.taskCheckboxPending}`}>
                        {tareaCompleta === tarea.asignaciones.length && <Check size={11} color="#ffffff" />}
                      </span>
                      <span className={estilos.detalleTareaPlan}>
                        <span className={estilos.taskNamePending}>{tarea.nombre}</span>
                        <progress
                          className={estilos.progressBarTareaPlan}
                          value={porcentajeTarea}
                          max={100}
                          aria-label={`${tarea.nombre}: ${tareaCompleta} de ${tarea.asignaciones.length} equipos completados`}
                        />
                      </span>
                      <span className={estilos.contadorTareaPlan}>
                        {tareaCompleta}/{tarea.asignaciones.length} equipos
                      </span>
                      {estaAbierta ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
                    </button>

                    {estaAbierta && (
                      <div className={estilos.listaOrdenesTareaPlan}>
                        {tarea.asignaciones.map(({ orden }) => (
                          <button
                            type="button"
                            className={estilos.filaOrdenTareaPlan}
                            key={orden.or_id}
                            onClick={() => alSeleccionarOrden(orden)}
                            aria-label={`Ver detalle de la orden ${String(orden.or_id).padStart(3, "0")} del equipo ${orden.eqp_nombre}`}
                          >
                            <span className={estilos.infoOrdenTareaPlan}>
                              <span>{orden.eqp_nombre}</span>
                              <span className={estilos.numeroOrdenTareaPlan}>OR #{String(orden.or_id).padStart(3, "0")}</span>
                            </span>
                            <span className={`${estilos.estadoEquipoPlan} ${clasesEstado[orden.estado]}`}>
                              {MAPA_ESTADO_OR[orden.estado]}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        </div>

        <div className={`${estilos.modalFooter} ${estilos.modalFooterPlan}`}>
          <button type="button" onClick={alCerrar} className={estilos.botonCerrar}>Cerrar</button>
        </div>
      </>
    </Modal>
  );
};

export const ModalTareasOR: React.FC<PropiedadesModalTareasOR> = ({
  estaAbierto,
  alCerrar,
  alSeleccionarOrden,
  orden,
  grupoPreventivo,
  tecnicos,
  tareasGenericas,
  alCancelarOrden,
}) => {
  const [listaTareas, setListaTareas] = useState<LineaTareaConEmpresa[]>([]);
  const [tareaPreventivaAbierta, setTareaPreventivaAbierta] = useState<number | null>(null);
  const [estaCargando, setEstaCargando] = useState<boolean>(false);
  const [nombreAdmin, setNombreAdmin] = useState<string>("");
  const [ticketAsociadoTexto, setTicketAsociadoTexto] = useState<string>("Ninguno");

  useEffect(() => {
    setTareaPreventivaAbierta(null);
  }, [grupoPreventivo?.plan_id, grupoPreventivo?.fecha_programada]);

  // Cargar información de autores (administrador que levantó la OR y usuario autorizado que reportó el ticket)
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

  // Cargar tareas asociadas a la orden desde Supabase
  const cargarTareasDeOrden = useCallback(async () => {
    if (!orden) return;
    setEstaCargando(true);
    try {
      const { data, error } = await supabaseCliente
        .from("Linea_Tarea")
        .select("*, Empresa_Externa(EMPEX_nombre)")
        .eq("OR_ID", Number(orden.or_id))
        .eq("LINTAR_activo", true);

      if (error) throw new Error(error.message);

      setListaTareas((data as LineaTareaConEmpresa[]) || []);
    } catch (err: unknown) {
      console.error(err instanceof Error ? err.message : "Error al cargar tareas.");
    } finally {
      setEstaCargando(false);
    }
  }, [orden]);

  useEffect(() => {
    if (estaAbierto && orden) {
      cargarTareasDeOrden();
    }
  }, [estaAbierto, orden, cargarTareasDeOrden]);

  if (grupoPreventivo && !orden) {
    return (
      <ModalGrupoPreventivo
        estaAbierto={estaAbierto}
        alCerrar={alCerrar}
        alSeleccionarOrden={alSeleccionarOrden}
        tareaAbierta={tareaPreventivaAbierta}
        alAlternarTarea={setTareaPreventivaAbierta}
        grupo={grupoPreventivo}
        tareasGenericas={tareasGenericas}
      />
    );
  }

  if (!orden) return null;

  const pMeta = getPriorityMeta(orden.prioridad);
  const estadoMeta = getEstadoMeta(orden.estado);
  const prioridadLabel = MAPA_PRIORIDAD_OR[orden.prioridad] || "Media";
  const referenciaVinculada = orden.plmn_id
    ? `Plan N.º ${orden.plmn_id}`
    : ticketAsociadoTexto;
  const tituloReferenciaVinculada = orden.plmn_id
    ? `Plan preventivo asociado: #${orden.plmn_id}`
    : ticketAsociadoTexto !== "Ninguno"
      ? `Tickets vinculados: ${ticketAsociadoTexto}`
      : undefined;

  const tareasTotal = listaTareas.length;
  const tareasHechas = listaTareas.filter((t) => t.LINTAR_estado === 3).length; // Asumimos 3 = Completada
  const progressPct = tareasTotal ? Math.round((tareasHechas / tareasTotal) * 100) : 0;



  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      anchoMaximo="720px" // Adaptado al diseño
      ariaLabelledby="tituloModalDetalle"
      className={estilos.contenedorModal}
    >
      <>
        {/* Header estilo talón */}
        <div
          className={`${estilos.ticketHeader} ${orden.plmn_id ? estilos.ticketHeaderPreventivo : ""}`}
          style={orden.plmn_id ? undefined : { background: `linear-gradient(135deg, ${pMeta.color}44 0%, #081b1d 60%)` }}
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
              {/* Prioridad Badge (al lado izquierdo del badge de estado; solo para órdenes correctivas) */}
              {!orden.plmn_id && (
                <div
                  className={estilos.badgePriority}
                  style={{
                    color: pMeta.color,
                    border: `1px solid ${pMeta.color}55`,
                  }}
                >
                  PRIORIDAD {prioridadLabel.toUpperCase()}
                </div>
              )}

              {/* Estado Badge */}
              <div
                className={estilos.badgeStatus}
                style={{
                  border: `1px solid ${estadoMeta.style === "muted" ? "var(--color-borde-sutil)" : estadoMeta.color}`,
                  color: estadoMeta.style === "muted" ? "rgba(255,255,255,0.46)" : (estadoMeta.style === "filled" ? "#ffffff" : estadoMeta.color),
                  background: estadoMeta.style === "filled"
                    ? `linear-gradient(135deg, var(--color-primario), #14413d)`
                    : (estadoMeta.style === "muted" ? "transparent" : `${estadoMeta.color}18`),
                }}
              >
                {estadoMeta.style === "filled" && (
                  <span className={estilos.pulseDot} />
                )}
                {estadoMeta.label}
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

          {/* Meta grid: agrega la fecha programada cuando la OR proviene de un plan. */}
          <div className={estilos.metaGrid}>
            <div>
              <div className={estilos.metaLabel}>
                {orden.plmn_id ? "PLAN VINCULADO" : "TICKET VINCULADO"}
              </div>
              <div
                className={`${estilos.metaValue} ${referenciaVinculada !== "Ninguno" ? estilos.metaValueMono : ""}`}
                title={tituloReferenciaVinculada}
              >
                {referenciaVinculada}
              </div>
            </div>
            <div>
              <div className={estilos.metaLabel}>TIPO DE MANTENIMIENTO</div>
              <div className={estilos.metaValue}>
                {orden.plmn_id ? "Preventivo" : "Correctivo"}
              </div>
            </div>
            <div>
              <div className={estilos.metaLabel}>FECHA ALTA</div>
              <div className={`${estilos.metaValue} ${estilos.metaValueMono}`}>
                {orden.fecha_alta ? new Date(orden.fecha_alta).toLocaleDateString("es-AR") : "-"}
              </div>
            </div>
            {orden.fecha_programada && (
              <div>
                <div className={estilos.metaLabel}>FECHA PROGRAMADA</div>
                <div className={`${estilos.metaValue} ${estilos.metaValueMono}`}>
                  {new Date(`${orden.fecha_programada}T12:00:00`).toLocaleDateString("es-AR")}
                </div>
              </div>
            )}
            <div>
              <div className={estilos.metaLabel}>FECHA FIN</div>
              <div className={`${estilos.metaValue} ${orden.fecha_fin ? estilos.metaValueMono : estilos.metaValueFaint}`}>
                {orden.fecha_fin
                  ? new Date(orden.fecha_fin).toLocaleDateString("es-AR")
                  : (orden.estado === 3 ? "Cancelada" : orden.estado === 1 ? "Cerrada" : "En curso")}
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

            <div className={estilos.progressBarContainer}>
              <div className={estilos.progressBarFill} style={{ width: `${progressPct}%` }} />
            </div>

            <div className={estilos.tasksList}>
              {estaCargando && <div className={estilos.emptyTasks}>Cargando...</div>}
              {!estaCargando && listaTareas.length === 0 && (
                <div className={estilos.emptyTasks}>No hay tareas asignadas a esta orden.</div>
              )}

              {!estaCargando && listaTareas.map((l, i) => {
                const tg = tareasGenericas.find((t) => t.id === l.TAR_ID);
                const nombreTarea = tg?.nombre || `Tarea #${l.TAR_ID}`;
                const especialidadNombre = tg?.especialidadNombre;
                const esCompletada = l.LINTAR_estado === 3;
                let nombreAsignado = `Empresa #${l.EMPEX_CUIT ?? l.EMP_CUIT}`;
                if (l.TEC_LEG) {
                  nombreAsignado = tecnicos.find((t) => t.legajo === l.TEC_LEG)?.nombre || `Técnico #${l.TEC_LEG}`;
                } else {
                  const empexObj = l.Empresa_Externa;
                  if (empexObj) {
                    const extracted = Array.isArray(empexObj) ? empexObj[0]?.EMPEX_nombre : empexObj.EMPEX_nombre;
                    if (extracted) nombreAsignado = extracted;
                  }
                }
                const inicialesAsig = nombreAsignado.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();
                const tipoAsig = l.TEC_LEG ? "tecnico" : "empresa";

                return (
                  <div key={i} className={estilos.taskItem}>
                    <div className={estilos.taskColumnaPrincipal}>
                      <div className={`${estilos.taskCheckbox} ${esCompletada ? estilos.taskCheckboxDone : estilos.taskCheckboxPending}`}>
                        {esCompletada && <Check size={11} color="#ffffff" />}
                      </div>

                      <div className={estilos.taskInfo}>
                        <div className={esCompletada ? estilos.taskNameDone : estilos.taskNamePending}>
                          {nombreTarea}
                        </div>
                        {especialidadNombre && (
                          <div className={estilos.especialidadTextoGris}>
                            {especialidadNombre}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className={estilos.taskColumnaAsignado}>
                      <Avatar initials={inicialesAsig} size={20} tipo={tipoAsig} title={nombreAsignado} />
                      <span className={estilos.asignadoTexto} title={nombreAsignado}>
                        {nombreAsignado}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className={estilos.modalFooter}>
          <BotonAccion
            variante="peligro"
            texto="Cancelar Orden"
            icono={<Trash2 size={14} />}
            posicionIcono="derecha"
            disabled
            onClick={() => {
              if (orden && alCancelarOrden) alCancelarOrden(orden);
            }}
            title="La cancelación de órdenes de reparación se habilitará próximamente"
          />
          <BotonAccion
            variante="confirmar"
            texto="Editar Orden"
            icono={<Pencil size={14} />}
            posicionIcono="derecha"
            disabled
            title="La edición de órdenes de reparación se habilitará próximamente"
          />
        </div>
      </>
    </Modal>
  );
};

export default ModalTareasOR;
