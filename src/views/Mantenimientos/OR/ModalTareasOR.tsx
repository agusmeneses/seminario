import React, { useState, useEffect, useCallback } from "react";
import {
  FileText,
  ListChecks,
  Monitor,
  Check,
  ChevronDown,
  Loader2,
} from "lucide-react";
import { Modal } from "../../../components/Modal";
import {
  OR,
  MAPA_PRIORIDAD_OR,
  MAPA_ESTADO_OR,
  EstadoOR,
} from "../../../types/or";
import { LineaTareaTabla } from "../../../types/database";
import { TecnicoOpcion, TareaGenericaOpcion } from "./FormularioOR";
import { supabaseCliente } from "../../../lib/supabaseCliente";
import { Avatar } from "../../../components/Avatar";
import estilos from "./ModalTareasOR.module.css";

interface PropiedadesModalTareasOR {
  estaAbierto: boolean;
  alCerrar: () => void;
  orden: OR | null;
  tecnicos: TecnicoOpcion[];
  tareasGenericas: TareaGenericaOpcion[];
  alCambiarEstado?: (orden: OR, nuevoEstado: EstadoOR) => Promise<void>;
  estaCambiandoEstado?: boolean;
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
  alCambiarEstado,
  estaCambiandoEstado = false,
}) => {
  const [listaTareas, setListaTareas] = useState<LineaTareaTabla[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(false);
  const [nombreAdmin, setNombreAdmin] = useState<string>("");
  const [nombreUsuarioAutorizado, setNombreUsuarioAutorizado] = useState<string>("");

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

    // 2. Usuario autorizado que reportó el ticket vinculado a esta OR
    const cargarUsuarioReporto = async () => {
      try {
        interface TicketConUsuario {
          TCK_ID: number;
          USRAUT_LEG: number;
          Usuario_Autorizado?: { USRAUT_nya: string } | { USRAUT_nya: string }[] | null;
        }

        const { data: ticketPorOR } = await supabaseCliente
          .from("Ticket")
          .select("TCK_ID, USRAUT_LEG, Usuario_Autorizado(USRAUT_nya)")
          .eq("OR_ID", Number(orden.or_id))
          .limit(1)
          .maybeSingle();

        const ticketORCast = ticketPorOR as unknown as TicketConUsuario | null;
        const usuarioAutorizadoOR = Array.isArray(ticketORCast?.Usuario_Autorizado)
          ? ticketORCast.Usuario_Autorizado[0]
          : ticketORCast?.Usuario_Autorizado;
        let nombre = usuarioAutorizadoOR?.USRAUT_nya;

        if (!nombre && orden.eqp_id) {
          const { data: ticketPorEquipo } = await supabaseCliente
            .from("Ticket")
            .select("TCK_ID, USRAUT_LEG, Usuario_Autorizado(USRAUT_nya)")
            .eq("EQP_ID", Number(orden.eqp_id))
            .order("TCK_ID", { ascending: false })
            .limit(1)
            .maybeSingle();

          const ticketEquipoCast = ticketPorEquipo as unknown as TicketConUsuario | null;
          const usuarioAutorizadoEquipo = Array.isArray(ticketEquipoCast?.Usuario_Autorizado)
            ? ticketEquipoCast.Usuario_Autorizado[0]
            : ticketEquipoCast?.Usuario_Autorizado;
          nombre = usuarioAutorizadoEquipo?.USRAUT_nya;
        }

        if (!cancelado) {
          setNombreUsuarioAutorizado(nombre || "Usuario autorizado");
        }
      } catch {
        if (!cancelado) {
          setNombreUsuarioAutorizado("Usuario autorizado");
        }
      }
    };

    cargarUsuarioReporto();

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

      setListaTareas((data as LineaTareaTabla[]) || []);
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
          className={estilos.ticketHeader}
          style={{ background: `linear-gradient(135deg, ${pMeta.color}44 0%, #081b1d 60%)` }}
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
          </div>

          <div className={estilos.bloqueAutorHeader}>
            <div className={estilos.etiquetaAutor}>LEVANTADA POR</div>
            <div className={estilos.valorAutor} title={nombreAdmin || "Administrador"}>
              {nombreAdmin || "Administrador"}
            </div>
          </div>

          <div className={estilos.ticketStatusGroup}>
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

            {/* Prioridad Badge */}
            <div
              className={estilos.badgePriority}
              style={{
                color: pMeta.color,
                border: `1px solid ${pMeta.color}55`,
              }}
            >
              PRIORIDAD {prioridadLabel.toUpperCase()}
            </div>
          </div>
        </div>

        <div className={estilos.modalBody}>
          {/* Descripción y Autor de Ticket */}
          <div className={estilos.seccionDescripcionFila}>
            <div className={estilos.columnaDescripcion}>
              <div className={estilos.sectionHeader}>
                <FileText size={12} /> DESCRIPCIÓN DEL PROBLEMA
              </div>
              <p className={estilos.descriptionText}>
                {orden.descripcion || "Sin descripción proporcionada."}
              </p>
            </div>

            <div className={estilos.bloqueAutorTicket}>
              <div className={estilos.etiquetaAutor}>REPORTADO POR</div>
              <div className={estilos.valorAutor} title={nombreUsuarioAutorizado || "Usuario autorizado"}>
                {nombreUsuarioAutorizado || "Usuario autorizado"}
              </div>
            </div>

            {/* Espaciador para alinear horizontalmente con ticketStatusGroup del header */}
            <div className={estilos.espaciadorStatusHeader} />
          </div>

          {/* Meta grid */}
          <div className={estilos.metaGrid}>
            <div>
              <div className={estilos.metaLabel}>TIPO DE MANTENIMIENTO</div>
              <div className={estilos.metaValue}>Correctivo</div>
            </div>
            <div>
              <div className={estilos.metaLabel}>FECHA ALTA</div>
              <div className={`${estilos.metaValue} ${estilos.metaValueMono}`}>
                {new Date(orden.fecha_alta).toLocaleDateString("es-AR")}
              </div>
            </div>
            <div>
              <div className={estilos.metaLabel}>FECHA FIN</div>
              <div className={`${estilos.metaValue} ${estilos.metaValueFaint}`}>En curso</div>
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
                const nombreTarea = tareasGenericas.find((t) => t.id === l.TAR_ID)?.nombre || `Tarea #${l.TAR_ID}`;
                const esCompletada = l.LINTAR_estado === 3;
                let nombreAsignado = `Empresa #${l.EMPEX_CUIT || (l as any).EMP_CUIT}`;
                if (l.TEC_LEG) {
                  nombreAsignado = tecnicos.find((t) => t.legajo === l.TEC_LEG)?.nombre || `Técnico #${l.TEC_LEG}`;
                } else {
                  let empexObj = (l as any).Empresa_Externa;
                  if (empexObj) {
                    const extracted = Array.isArray(empexObj) ? empexObj[0]?.EMPEX_nombre : empexObj.EMPEX_nombre;
                    if (extracted) nombreAsignado = extracted;
                  }
                }
                const inicialesAsig = nombreAsignado.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();
                const tipoAsig = l.TEC_LEG ? "tecnico" : "empresa";

                return (
                  <div key={i} className={estilos.taskItem} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1 }}>
                      <div className={`${estilos.taskCheckbox} ${esCompletada ? estilos.taskCheckboxDone : estilos.taskCheckboxPending}`}>
                        {esCompletada && <Check size={11} color="#ffffff" />}
                      </div>

                      <div className={estilos.taskInfo}>
                        <div className={esCompletada ? estilos.taskNameDone : estilos.taskNamePending}>
                          {nombreTarea}
                        </div>
                      </div>
                    </div>

                    <div style={{ marginLeft: "auto" }}>
                      <Avatar initials={inicialesAsig} size={24} tipo={tipoAsig} title={nombreAsignado} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className={estilos.modalFooter}>
          {/* HU-44: avance de OR propaga a tickets */}
          {alCambiarEstado && orden && (
            <div className={estilos.seccionAvanzarEstado}>
              <label htmlFor="selectAvanzarEstadoOR" className={estilos.labelAvanzarEstado}>
                Avanzar OR a:
              </label>
              <div className={estilos.envoltorioSelect}>
                <select
                  id="selectAvanzarEstadoOR"
                  name="selectAvanzarEstadoOR"
                  value={String(orden.estado)}
                  onChange={(e) => alCambiarEstado(orden, Number(e.target.value) as EstadoOR)}
                  disabled={estaCambiandoEstado}
                  className={estilos.selectEstado}
                  aria-label="Avanzar estado de la orden de reparación"
                >
                  <option value="0">0 Abierta</option>
                  <option value="1">1 Cerrada</option>
                  <option value="2">2 Suspendida</option>
                  <option value="3">3 Cancelada</option>
                </select>
                <ChevronDown size={14} className={estilos.iconoSelect} />
              </div>
              {estaCambiandoEstado && (
                <span className={estilos.textoActualizando}>
                  <Loader2 size={12} className={estilos.spinner} />
                  Actualizando tickets...
                </span>
              )}
            </div>
          )}

          <button onClick={alCerrar} className={estilos.botonCerrar}>
            Cerrar
          </button>
        </div>
      </>
    </Modal>
  );
};

export default ModalTareasOR;
