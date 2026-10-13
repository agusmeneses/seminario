import React, { useState, useEffect, useCallback } from "react";
import {
  FileText,
  ListChecks,
  Monitor,
  Check,
  Pencil,
  X,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { Modal } from "../../../components/Modal";
import { BotonAccion } from "../../../components/BotonAccion";
import {
  OR,
  MAPA_PRIORIDAD_OR,
  MAPA_ESTADO_OR,
} from "../../../types/or";
import { LineaTareaTabla } from "../../../types/database";
import { TecnicoOpcion, TareaGenericaOpcion } from "./FormularioOR";
import { supabaseCliente } from "../../../lib/supabaseCliente";
import { Avatar } from "../../../components/Avatar";
import estilos from "./ModalTareasOR.module.css";

interface LineaTareaConEmpresa extends LineaTareaTabla {
  Empresa_Externa?: { EMPEX_nombre: string } | { EMPEX_nombre: string }[] | null;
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

interface PropiedadesModalTareasOR {
  estaAbierto: boolean;
  alCerrar: () => void;
  orden: OR | null;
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

export const ModalTareasOR: React.FC<PropiedadesModalTareasOR> = ({
  estaAbierto,
  alCerrar,
  orden,
  tecnicos,
  tareasGenericas,
  alCancelarOrden,
}) => {
  const [listaTareas, setListaTareas] = useState<LineaTareaConEmpresa[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(false);
  const [listaFallas, setListaFallas] = useState<FallaORConDetalle[]>([]);
  const [estaCargandoFallas, setEstaCargandoFallas] = useState<boolean>(false);
  const [nombreAdmin, setNombreAdmin] = useState<string>("");
  const [ticketAsociadoTexto, setTicketAsociadoTexto] = useState<string>("Ninguno");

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

  // Cargar fallas asociadas a la orden desde Supabase (solo correctivo)
  const cargarFallasDeOrden = useCallback(async () => {
    if (!orden || orden.plmn_id) {
      setListaFallas([]);
      return;
    }
    setEstaCargandoFallas(true);
    try {
      const { data, error } = await supabaseCliente
        .from("FallaOR")
        .select("FA_ID, detalle_falla, FAOR_activo, Falla(FA_ID, FA_nombre, FA_descripcion)")
        .eq("OR_ID", Number(orden.or_id))
        .eq("FAOR_activo", true);

      if (error) throw new Error(error.message);

      setListaFallas((data as unknown as FallaORConDetalle[]) || []);
    } catch (err: unknown) {
      console.error(err instanceof Error ? err.message : "Error al cargar fallas de la orden.");
    } finally {
      setEstaCargandoFallas(false);
    }
  }, [orden]);

  useEffect(() => {
    if (estaAbierto && orden) {
      cargarTareasDeOrden();
      cargarFallasDeOrden();
    }
  }, [estaAbierto, orden, cargarTareasDeOrden, cargarFallasDeOrden]);

  if (!orden) return null;

  const pMeta = getPriorityMeta(orden.prioridad);
  const estadoMeta = getEstadoMeta(orden.estado);
  const prioridadLabel = MAPA_PRIORIDAD_OR[orden.prioridad] || "Media";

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

          {/* Meta grid (4 columnas: ticket vinculado, tipo de mantenimiento, fecha alta, fecha fin) */}
          <div className={estilos.metaGrid}>
            <div>
              <div className={estilos.metaLabel}>
                {orden.plmn_id ? "PLAN VINCULADO" : "TICKET VINCULADO"}
              </div>
              <div
                className={`${estilos.metaValue} ${
                  orden.plmn_id || ticketAsociadoTexto !== "Ninguno"
                    ? estilos.metaValueMono
                    : ""
                }`}
                title={
                  orden.plmn_id
                    ? `Plan preventivo #${orden.plmn_id}`
                    : ticketAsociadoTexto !== "Ninguno"
                    ? `Tickets vinculados: ${ticketAsociadoTexto}`
                    : undefined
                }
              >
                {orden.plmn_id ? `#${orden.plmn_id}` : ticketAsociadoTexto}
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
