import React from 'react';
import {
  ChevronDown,
  Calendar,
  Monitor,
  AlertCircle,
  Wrench,
  ExternalLink,
} from 'lucide-react';
import { EstadoTicket, MAPA_ESTADO_TICKET } from '../types/ticket';
import estilos from './TarjetaHistorialTicketUsuario.module.css';

export interface HistorialTicketItem {
  id: number;
  eqpId: number;
  eqpNombre: string;
  fechaCreado: string;
  estado: EstadoTicket;
  activo: boolean;
  orId: number | null;
  descripcion: string;
  lineas?: { nro: number; descripcion: string }[];
}

export interface PropiedadesTarjetaHistorialTicketUsuario {
  ticket: HistorialTicketItem;
  estaDesplegada: boolean;
  alAlternarDespliegue: () => void;
  alNavegarAOR?: (orId: string) => void;
  alNavegarATicket?: (ticketId: number) => void;
}

const formatoFechaHora = (fechaISO?: string | null): string => {
  if (!fechaISO) return '-';
  try {
    const fecha = new Date(fechaISO);
    return isNaN(fecha.getTime())
      ? '-'
      : fecha.toLocaleDateString('es-AR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
  } catch {
    return '-';
  }
};

const MAPA_CLASE_ESTADO: Record<EstadoTicket, string> = {
  0: estilos.estadoAbierto,
  1: estilos.estadoEnCurso,
  2: estilos.estadoResuelto,
  3: estilos.estadoAnulado,
};

export const TarjetaHistorialTicketUsuario: React.FC<PropiedadesTarjetaHistorialTicketUsuario> = ({
  ticket,
  estaDesplegada,
  alAlternarDespliegue,
  alNavegarATicket,
}) => {
  const estadoClase = MAPA_CLASE_ESTADO[ticket.estado] || estilos.estadoAbierto;
  const estadoEtiqueta = MAPA_ESTADO_TICKET[ticket.estado] || 'Abierto';

  const nroTicket = String(ticket.id).padStart(3, '0');
  const tituloCard = `Ticket #${nroTicket}: ${ticket.eqpNombre}`;
  const tituloCardMovil = `Ticket #${nroTicket}`;

  const descripcionFalla = (() => {
    if (ticket.lineas && ticket.lineas.length > 0) {
      const lineasConTexto = ticket.lineas
        .map((l) => l.descripcion.trim().replace(/\.+$/, ''))
        .filter((txt) => txt.length > 0);
      if (lineasConTexto.length > 0) {
        return lineasConTexto.join('. ') + '.';
      }
    }
    if (ticket.descripcion && ticket.descripcion !== 'Sin descripción') {
      return ticket.descripcion.replace(/ • /g, '. ');
    }
    return 'Sin descripción de la falla.';
  })();

  const manejarClicLinkTicket = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (alNavegarATicket) {
      alNavegarATicket(ticket.id);
    } else {
      sessionStorage.setItem('prisma_ticket_abrir', String(ticket.id));
      window.dispatchEvent(
        new CustomEvent('prisma:navegar', {
          detail: { seccion: 'tickets', ticketId: ticket.id },
        })
      );
      window.dispatchEvent(
        new CustomEvent('prisma:abrir-ticket', {
          detail: { ticketId: ticket.id },
        })
      );
    }
  };

  return (
    <article
      className={`${estilos.tarjeta} ${estaDesplegada ? estilos.tarjetaExpandida : ''}`}
    >
      {/* Cabecera interactiva para alternar acordeón */}
      <div
        role="button"
        tabIndex={0}
        className={estilos.cabecera}
        onClick={alAlternarDespliegue}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            alAlternarDespliegue();
          }
        }}
        aria-expanded={estaDesplegada}
        title={estaDesplegada ? 'Ocultar detalles del ticket' : 'Ver detalles del ticket'}
      >
        <div className={estilos.filaPrincipal}>
          <div className={estilos.columnaInfo}>
            <button
              type="button"
              className={estilos.tituloCardLink}
              onClick={manejarClicLinkTicket}
              title={`Ir al Ticket #${nroTicket} en la vista de Tickets`}
            >
              <span className={`${estilos.textoTituloLink} ${estilos.tituloSoloEscritorio}`}>
                {tituloCard}
              </span>
              <span className={`${estilos.textoTituloLink} ${estilos.tituloSoloMovil}`}>
                {tituloCardMovil}
              </span>
              <ExternalLink size={13} className={estilos.iconoLinkTicket} />
            </button>

            <div className={estilos.filaFechas}>
              <span className={estilos.itemFecha}>
                <Calendar size={11} />
                <span>Reportado: {formatoFechaHora(ticket.fechaCreado)}</span>
              </span>

              {ticket.orId && (
                <>
                  <span className={`${estilos.separadorPunto} ${estilos.soloEscritorioOR}`}>·</span>
                  <span
                    className={`${estilos.chipORAsociada} ${estilos.soloEscritorioOR}`}
                    title={`Asociado a Orden de Reparación #${ticket.orId}`}
                  >
                    <Wrench size={10} />
                    <span>OR #{ticket.orId}</span>
                  </span>
                </>
              )}
            </div>
          </div>

          <div className={estilos.columnaBadgesYChevron}>
            <div className={estilos.grupoBadges}>
              <span className={`${estilos.badgeEstado} ${estadoClase}`}>
                <span>{estadoEtiqueta}</span>
              </span>
              {ticket.orId && (
                <span
                  className={`${estilos.chipORAsociada} ${estilos.soloMovilOR}`}
                  title={`Asociado a Orden de Reparación #${ticket.orId}`}
                >
                  <Wrench size={10} />
                  <span>OR #{ticket.orId}</span>
                </span>
              )}
            </div>

            <span
              className={`${estilos.chevronBoton} ${
                estaDesplegada ? estilos.chevronRotado : ''
              }`}
            >
              <ChevronDown size={18} />
            </span>
          </div>
        </div>
      </div>

      {/* Contenido desplegado hacia abajo */}
      {estaDesplegada && (
        <div className={estilos.cuerpoDesplegado}>
          {/* Equipo reportado */}
          <div className={estilos.bloqueEquipo}>
            <h4 className={estilos.tituloSeccionDesplegada}>
              <Monitor size={12} />
              <span>Equipo reportado</span>
            </h4>
            <div className={estilos.tarjetaInfoEquipo}>
              <Monitor size={15} className={estilos.iconoMonitor} />
              <div className={estilos.datosEquipo}>
                <span className={estilos.nombreEquipo}>{ticket.eqpNombre}</span>
                <span className={estilos.codigoEquipo}>
                  ID: #{ticket.eqpId}
                </span>
              </div>
            </div>
          </div>

          {/* Descripción de la falla */}
          <div className={estilos.bloqueFallas}>
            <h4 className={estilos.tituloSeccionDesplegada}>
              <AlertCircle size={12} />
              <span>Descripción de la falla</span>
            </h4>

            <p className={estilos.textoDescripcionCompleta}>
              {descripcionFalla}
            </p>
          </div>
        </div>
      )}
    </article>
  );
};

export default TarjetaHistorialTicketUsuario;
