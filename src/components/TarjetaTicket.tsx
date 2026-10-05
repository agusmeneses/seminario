import React from "react";
import { Monitor, Trash2, Edit2 } from "lucide-react";
import estilos from "./TarjetaOR.module.css";
import { Avatar } from "./Avatar";
import type { Ticket } from "../types/ticket";
import { MAPA_ESTADO_TICKET } from "../types/ticket";

interface PropiedadesTarjetaTicket {
  ticket: Ticket;
  esAdmin: boolean;
  alEliminar: (ticket: Ticket) => void;
  alEditar?: (ticket: Ticket) => void;
  alHacerClic: (ticket: Ticket) => void;
  modoSeleccion?: boolean;
  estaSeleccionado?: boolean;
  alAlternarSeleccion?: (id: number) => void;
  motivoDeshabilitarEliminar?: (ticket: Ticket) => string | undefined;
}

const MAPA_ESTADO = {
  0: { etiqueta: "Abierto", clase: estilos.estadoAbierta },
  1: { etiqueta: "En curso", clase: estilos.estadoSuspendida },
  2: { etiqueta: "Resuelto", clase: estilos.estadoCerrada },
  3: { etiqueta: "Anulado", clase: estilos.estadoCancelada },
};

export const TarjetaTicket: React.FC<PropiedadesTarjetaTicket> = ({
  ticket,
  esAdmin,
  alEliminar,
  alEditar,
  alHacerClic,
  modoSeleccion = false,
  estaSeleccionado = false,
  alAlternarSeleccion,
  motivoDeshabilitarEliminar,
}) => {
  const eMeta = MAPA_ESTADO[ticket.estado as keyof typeof MAPA_ESTADO] || MAPA_ESTADO[0];
  
  const TipoIcon = Monitor;
  
  const formatoFecha = (f?: string | null) => {
    if (!f) return null;
    return new Date(f).toLocaleDateString("es-AR");
  };

  const initials = ticket.usrautNombre
    ? ticket.usrautNombre.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase()
    : "US";

  // Solo se pueden anular manualmente tickets que están en "Abierto" (0)
  const puedeAnular = ticket.estado === 0;

  let tituloAnular = "Anula ticket";
  if (ticket.estado === 1) {
    tituloAnular = "No se puede anular un ticket en curso directamente (se anula al cancelar su OR)";
  } else if (ticket.estado === 2) {
    tituloAnular = "No se puede anular un ticket resuelto";
  } else if (ticket.estado === 3) {
    tituloAnular = "El ticket ya está anulado";
  }

  if (motivoDeshabilitarEliminar) {
    const motivoCustom = motivoDeshabilitarEliminar(ticket);
    if (motivoCustom) tituloAnular = motivoCustom;
  }

  // Todos los tickets que no estén resueltos (2) o anulados (3), se pueden editar
  const puedeEditar = ticket.estado !== 2 && ticket.estado !== 3;
  let tituloEditar = "Edita ticket";
  if (ticket.estado === 2) {
    tituloEditar = "No se puede editar un ticket resuelto";
  } else if (ticket.estado === 3) {
    tituloEditar = "No se puede editar un ticket anulado";
  }

  // Funcionalidad futura (sprint posterior): temporalmente deshabilitada la edición de tickets
  const EDICION_TICKET_HABILITADA = false;

  const textoFin = (ticket.estado === 2 || ticket.estado === 3) ? MAPA_ESTADO_TICKET[ticket.estado] : "En curso";
  const claseFin = (ticket.estado === 2 || ticket.estado === 3) ? estilos.valorDetalle : estilos.valorIncompleto;

  return (
    <div
      className={`${estilos.tarjeta} ${estaSeleccionado ? estilos.tarjetaSeleccionada : ""}`}
      onClick={() => {
        if (modoSeleccion && alAlternarSeleccion) {
          alAlternarSeleccion(ticket.id);
        } else {
          alHacerClic(ticket);
        }
      }}
    >
      <div className={`${estilos.stub} ${estilos.prioridadBaja}`}>
        <div className={estilos.stubEtiqueta}>TICKET N.º</div>
        <div className={estilos.stubNumero}>
          {String(ticket.id).padStart(3, "0")}
        </div>
      </div>

      <div className={estilos.perforacionContenedor}>
        <div className={estilos.perforacionLinea} />
      </div>

      <div className={estilos.cuerpo}>
        <div className={estilos.cabecera}>
          <div className={estilos.infoPrincipal}>
            <div className={estilos.tipoEquipo}>
              <TipoIcon size={12} strokeWidth={2} />
              {ticket.eqpTipoNombre.toUpperCase()}
            </div>
            <h3 className={estilos.tituloEquipo}>
              {ticket.eqpNombre}
            </h3>
          </div>
          <div className={`${estilos.badgeEstado} ${eMeta.clase}`}>
            {MAPA_ESTADO_TICKET[ticket.estado]}
          </div>
        </div>

        <div className={estilos.detalles}>
          <div className={estilos.bloqueDetalle}>
            <div className={estilos.etiquetaDetalle}>OR VINCULADA</div>
            <div className={`${estilos.valorDetalle} ${ticket.orId ? estilos.valorDetalleConOr : estilos.valorDetalleSinOr}`}>
              {ticket.orId ? `#${ticket.orId}` : "Aun ninguna"}
            </div>
          </div>
          <div className={estilos.bloqueDetalle}>
            <div className={estilos.etiquetaDetalle}>ALTA</div>
            <div className={estilos.valorMono}>{formatoFecha(ticket.fechaCreado) || "-"}</div>
          </div>
          <div className={estilos.bloqueDetalle}>
            <div className={estilos.etiquetaDetalle}>FIN</div>
            <div className={claseFin}>{textoFin}</div>
          </div>

          <div className={estilos.grupoReporteroAcciones}>
            <Avatar initials={initials} size={28} tipo="autorizado" title={`Reportado por: ${ticket.usrautNombre}`} />

            <div className={`${estilos.acciones} ${estilos.accionesTicket}`}>
              {modoSeleccion && esAdmin && (
                <input
                  type="checkbox"
                  className={estilos.checkboxSeleccion}
                  checked={estaSeleccionado}
                  onChange={() => alAlternarSeleccion && alAlternarSeleccion(ticket.id)}
                  disabled={ticket.estado !== 0}
                  onClick={(e) => e.stopPropagation()}
                />
              )}
              {!modoSeleccion && (
                <>
                  <button
                    type="button"
                    className={`${estilos.botonAccion} ${estilos.botonEditar}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (EDICION_TICKET_HABILITADA && puedeEditar && alEditar) alEditar(ticket);
                    }}
                    title={tituloEditar}
                    disabled={!EDICION_TICKET_HABILITADA || !puedeEditar || !alEditar}
                  >
                    <Edit2 size={14} />
                  </button>
                  <button
                    type="button"
                    className={`${estilos.botonAccion} ${estilos.botonEliminar}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (puedeAnular) {
                        alEliminar(ticket);
                      }
                    }}
                    title={tituloAnular}
                    disabled={!puedeAnular}
                  >
                    <Trash2 size={14} />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
