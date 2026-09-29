import React from "react";
import { Monitor, Trash2 } from "lucide-react";
import estilos from "./TarjetaOR.module.css";
import { Avatar } from "./Avatar";
import type { Ticket } from "../types/ticket";
import { MAPA_ESTADO_TICKET } from "../types/ticket";

interface PropiedadesTarjetaTicket {
  ticket: Ticket;
  esAdmin: boolean;
  alEliminar: (ticket: Ticket) => void;
  alHacerClic: (ticket: Ticket) => void;
  modoSeleccion?: boolean;
  estaSeleccionado?: boolean;
  alAlternarSeleccion?: (id: number) => void;
  motivoDeshabilitarEliminar?: (ticket: Ticket) => string | undefined;
}

const MAPA_ESTADO = {
  0: { etiqueta: "Abierto", clase: estilos.estadoAbierta },
  1: { etiqueta: "En curso", clase: estilos.estadoSuspendida }, // Similar to 'En curso' color, suspendida is yellowish
  2: { etiqueta: "Resuelto", clase: estilos.estadoCerrada }, // Cerrada is green
  3: { etiqueta: "Anulado", clase: estilos.estadoCancelada }, // Cancelada is red
};

export const TarjetaTicket: React.FC<PropiedadesTarjetaTicket> = ({
  ticket,
  esAdmin,
  alEliminar,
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
    return new Date(f).toLocaleDateString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const lineasCount = ticket.lineas.length;
  const textoDetalle = lineasCount > 0 ? ticket.lineas[0].descripcion : '—';

  const initials = ticket.usrautNombre
    ? ticket.usrautNombre.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase()
    : "US";

  const disableDelete = ticket.estado !== 0;
  const deleteTitle = motivoDeshabilitarEliminar ? motivoDeshabilitarEliminar(ticket) || "Anular" : "Anular";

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
      style={{ border: estaSeleccionado ? '2px solid var(--primario)' : undefined }}
    >
      <div className={`${estilos.stub} ${estilos.prioridadMedia}`}>
        <div className={estilos.stubEtiqueta}>TICKET N.º</div>
        <div className={estilos.stubNumero}>
          {String(ticket.id).padStart(3, "0")}
        </div>
        <div className={estilos.stubPrioridad}>
          Falla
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
              {ticket.eqpNombre.toUpperCase()}
            </div>
            <h3 className={estilos.tituloEquipo}>
              {textoDetalle.length > 50 ? textoDetalle.slice(0, 50) + "..." : textoDetalle}
            </h3>
          </div>
          <div className={`${estilos.badgeEstado} ${eMeta.clase}`}>
            {MAPA_ESTADO_TICKET[ticket.estado]}
          </div>
        </div>

        <div className={estilos.detalles}>
          <div className={estilos.bloqueDetalle}>
            <div className={estilos.etiquetaDetalle}>CREADO</div>
            <div className={estilos.valorMono}>{formatoFecha(ticket.fechaCreado) || "-"}</div>
          </div>
          <div className={estilos.bloqueDetalle}>
            <div className={estilos.etiquetaDetalle}>OR VINCULADA</div>
            <div className={estilos.valorDetalle}>{ticket.orId ? `#${ticket.orId}` : "Ninguna"}</div>
          </div>
          <div className={estilos.bloqueDetalle}>
            <div className={estilos.etiquetaDetalle}>LÍNEAS</div>
            <div className={estilos.valorMono}>{lineasCount}</div>
          </div>

          <div className={estilos.progresoYAsignados}>
            <div className={estilos.avatarList}>
              <div className={estilos.avatarWrapper}>
                <Avatar initials={initials} size={28} tipo="autorizado" title={`Reportado por: ${ticket.usrautNombre}`} />
              </div>
            </div>
          </div>

          <div className={estilos.acciones}>
            {modoSeleccion && esAdmin && (
              <input
                type="checkbox"
                checked={estaSeleccionado}
                onChange={() => alAlternarSeleccion && alAlternarSeleccion(ticket.id)}
                disabled={ticket.estado !== 0}
                style={{ cursor: ticket.estado !== 0 ? 'not-allowed' : 'pointer' }}
                onClick={(e) => e.stopPropagation()}
              />
            )}
            {!disableDelete && !modoSeleccion && (
              <button
                className={`${estilos.botonAccion} ${estilos.botonEliminar}`}
                onClick={(e) => {
                  e.stopPropagation();
                  alEliminar(ticket);
                }}
                title={deleteTitle}
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
