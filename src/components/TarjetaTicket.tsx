import React from "react";
import { Monitor, Trash2, Wrench, Plus, Check } from "lucide-react";
import estilos from "./TarjetaOR.module.css";
import { Avatar } from "./Avatar";
import type { Ticket } from "../types/ticket";
import { MAPA_ESTADO_TICKET } from "../types/ticket";

interface PropiedadesTarjetaTicket {
  ticket: Ticket;
  esAdmin: boolean;
  alEliminar: (ticket: Ticket) => void;
  alCrearOR?: (ticket: Ticket) => void;
  alHacerClic: (ticket: Ticket) => void;
  modoSeleccion?: boolean;
  estaSeleccionado?: boolean;
  deshabilitadoSeleccion?: boolean;
  motivoDeshabilitarSeleccion?: string;
  alAlternarSeleccion?: (id: number) => void;
  motivoDeshabilitarEliminar?: (ticket: Ticket) => string | undefined;
  orCorrectivaActivaId?: number | null;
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
  alCrearOR,
  alHacerClic,
  modoSeleccion = false,
  estaSeleccionado = false,
  deshabilitadoSeleccion = false,
  motivoDeshabilitarSeleccion,
  alAlternarSeleccion,
  motivoDeshabilitarEliminar,
  orCorrectivaActivaId = null,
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

  // HU-83: solo se puede anular un ticket que está en "Abierto" (0)
  const puedeAnular = ticket.estado === 0;
  let motivoAnular = "Anular ticket";
  if (ticket.estado === 1) {
    motivoAnular = "No se puede anular un ticket en curso (cancelar su OR lo anula automáticamente)";
  } else if (ticket.estado === 2) {
    motivoAnular = "No se puede anular un ticket resuelto";
  } else if (ticket.estado === 3) {
    motivoAnular = "El ticket ya está anulado";
  }

  if (motivoDeshabilitarEliminar) {
    const motivoCustom = motivoDeshabilitarEliminar(ticket);
    if (motivoCustom) motivoAnular = motivoCustom;
  }

  // Crear una nueva OR a partir de este ticket (solo administradores y para tickets abiertos sin OR ni otra OR correctiva activa en el equipo)
  const tieneOrCorrectivaActiva = Boolean(orCorrectivaActivaId);
  const puedeCrearOR = esAdmin && ticket.estado === 0 && !tieneOrCorrectivaActiva && Boolean(alCrearOR);
  let tituloCrearOR = "Crear Orden de Reparación para este ticket";
  if (!esAdmin) {
    tituloCrearOR = "Solo administradores pueden crear órdenes de reparación";
  } else if (ticket.estado === 1) {
    tituloCrearOR = "El ticket ya se encuentra en curso con una orden de reparación vinculada";
  } else if (ticket.estado === 2) {
    tituloCrearOR = "No se puede generar una orden de reparación para un ticket resuelto";
  } else if (ticket.estado === 3) {
    tituloCrearOR = "No se puede generar una orden de reparación para un ticket anulado";
  } else if (tieneOrCorrectivaActiva) {
    tituloCrearOR = `No se puede crear otra OR: el equipo ya tiene una OR de mantenimiento correctivo activa (#${String(orCorrectivaActivaId).padStart(3, "0")})`;
  }

  const anularDisponible = puedeAnular;
  const tituloAnular = motivoAnular;

  const textoFin = (ticket.estado === 2 || ticket.estado === 3) ? MAPA_ESTADO_TICKET[ticket.estado] : "En curso";
  const claseFin = (ticket.estado === 2 || ticket.estado === 3) ? estilos.valorDetalle : estilos.valorIncompleto;

  return (
    <div
      className={`${estilos.tarjeta} ${estilos.tarjetaTicket} ${estaSeleccionado ? estilos.tarjetaSeleccionada : ""} ${
        modoSeleccion && deshabilitadoSeleccion ? estilos.tarjetaDeshabilitadaSeleccion : ""
      }`}
      onClick={() => {
        if (modoSeleccion) {
          if (!deshabilitadoSeleccion && alAlternarSeleccion) {
            alAlternarSeleccion(ticket.id);
          }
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
        <div className={`${estilos.badgeEstado} ${estilos.badgeEstadoStubMovil} ${eMeta.clase}`}>
          {MAPA_ESTADO_TICKET[ticket.estado]}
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
          {esAdmin && (
            <div className={estilos.bloqueDetalle}>
              <div className={estilos.etiquetaDetalle}>OR VINCULADA</div>
              <div className={`${estilos.valorDetalle} ${ticket.orId ? estilos.valorDetalleConOr : estilos.valorDetalleSinOr}`}>
                {ticket.orId ? `#${ticket.orId}` : "Aun ninguna"}
              </div>
            </div>
          )}
          <div className={estilos.bloqueDetalle}>
            <div className={estilos.etiquetaDetalle}>ALTA</div>
            <div className={estilos.valorMono}>{formatoFecha(ticket.fechaCreado) || "-"}</div>
          </div>
          <div className={estilos.bloqueDetalle}>
            <div className={estilos.etiquetaDetalle}>FIN</div>
            <div className={claseFin}>{textoFin}</div>
          </div>

          <div className={estilos.grupoReporteroAcciones}>
            {esAdmin && (
              <Avatar
                initials={initials}
                size={28}
                tipo="autorizado"
                title={`Reportado por: ${ticket.usrautNombre}`}
                urlImagen={ticket.usrautFoto}
              />
            )}

            <div className={`${estilos.acciones} ${estilos.accionesTicket}`}>
              {modoSeleccion && esAdmin && (
                <button
                  type="button"
                  className={`${estilos.casillaCheckbox} ${
                    estaSeleccionado ? estilos.casillaCheckboxMarcada : ""
                  } ${deshabilitadoSeleccion ? estilos.casillaCheckboxDeshabilitada : ""}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!deshabilitadoSeleccion && alAlternarSeleccion) {
                      alAlternarSeleccion(ticket.id);
                    }
                  }}
                  disabled={deshabilitadoSeleccion}
                  title={
                    deshabilitadoSeleccion
                      ? (motivoDeshabilitarSeleccion || "Solo podés seleccionar tickets del mismo equipo")
                      : estaSeleccionado
                      ? "Deseleccionar ticket"
                      : "Seleccionar ticket para la Orden de Reparación"
                  }
                  aria-label={estaSeleccionado ? "Deseleccionar ticket" : "Seleccionar ticket"}
                >
                  {estaSeleccionado && <Check size={12} strokeWidth={3} />}
                </button>
              )}
              {!modoSeleccion && (
                <>
                  {esAdmin && (
                    <button
                      type="button"
                      className={`${estilos.botonAccion} ${estilos.botonCrearORCard}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        if (puedeCrearOR && alCrearOR) alCrearOR(ticket);
                      }}
                      title={tituloCrearOR}
                      disabled={!puedeCrearOR}
                      aria-label="Crear Orden de Reparación para este ticket"
                    >
                      <div className={estilos.contenedorIconoWrenchPlus}>
                        <Wrench size={13} strokeWidth={2} className={estilos.iconoBlanco} />
                        <Plus size={11} strokeWidth={2.5} className={estilos.iconoBlanco} />
                      </div>
                    </button>
                  )}
                  <button
                    type="button"
                    className={`${estilos.botonAccion} ${estilos.botonEliminar}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      if (anularDisponible) {
                        alEliminar(ticket);
                      }
                    }}
                    title={tituloAnular}
                    disabled={!anularDisponible}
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
