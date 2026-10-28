import React from 'react';
import {
  X,
  FileText,
  Check,
  Ban,
  MapPin,
  Ticket as IconoTicket,
  Camera,
  Calendar,
  Trash2,
  AlertCircle,
} from 'lucide-react';
import type { Ticket } from '../../../types/ticket';
import {
  fechaHoraFormato,
  padNumeroTicket,
  obtenerIconoTipoEquipo,
} from './utilsTickets';
import estilosTarjeta from './TarjetaTicketMovil.module.css';
import estilos from './DetalleTicketSheetMovil.module.css';

interface PropiedadesDetalleTicketSheetMovil {
  ticket: Ticket;
  alCerrar: () => void;
  alAnular: (ticket: Ticket) => void;
  alAmpliarFoto: (url: string) => void;
  estadoOrVinculada?: string | null;
}

export const DetalleTicketSheetMovil: React.FC<PropiedadesDetalleTicketSheetMovil> = ({
  ticket,
  alCerrar,
  alAnular,
  alAmpliarFoto,
  estadoOrVinculada,
}) => {
  const IconoTipo = obtenerIconoTipoEquipo(ticket.eqpTipoNombre);
  const esAnulado = ticket.estado === 3;
  const puedeAnular = ticket.estado === 0;

  // Paso del progreso
  const paso = ticket.estado;

  // Timeline events
  const eventos = [
    {
      etiqueta: 'Recibido',
      fecha: ticket.fechaCreado,
      activo: true,
      descripcion: 'Ticket reportado en el sistema',
    },
    {
      etiqueta: 'En curso',
      fecha: ticket.estado >= 1 ? ticket.fechaCreado : undefined,
      activo: paso >= 1,
      descripcion: ticket.orId
        ? `OR #${padNumeroTicket(ticket.orId)}${estadoOrVinculada ? ` · ${estadoOrVinculada}` : ''}`
        : paso >= 1
        ? 'En atención técnica'
        : 'Pendiente de asignación',
    },
    {
      etiqueta: 'Resuelto',
      fecha: ticket.estado === 2 ? ticket.fechaCreado : undefined,
      activo: paso === 2,
      descripcion: paso === 2 ? 'Falla solucionada con éxito' : 'Pendiente de resolución',
    },
  ];

  // Chip de estado
  const renderizarChipEstado = () => {
    switch (ticket.estado) {
      case 0:
        return <span className={`${estilosTarjeta.chipEstado} ${estilosTarjeta.chipAbierto}`}>Abierto</span>;
      case 1:
        return <span className={`${estilosTarjeta.chipEstado} ${estilosTarjeta.chipEnCurso}`}>En curso</span>;
      case 2:
        return <span className={`${estilosTarjeta.chipEstado} ${estilosTarjeta.chipResuelto}`}>Resuelto</span>;
      case 3:
      default:
        return <span className={`${estilosTarjeta.chipEstado} ${estilosTarjeta.chipAnulado}`}>Anulado</span>;
    }
  };

  const textoLineas =
    ticket.lineas.length > 0
      ? ticket.lineas.map((l) => l.descripcion).join('\n')
      : 'Sin descripción adicional proporcionada.';

  return (
    <div className={estilos.overlaySheet} onClick={alCerrar} role="dialog" aria-modal="true">
      <div
        className={estilos.contenedorSheet}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Manija de arrastre táctil */}
        <div className={estilos.manijaArrastreContenedor}>
          <div className={estilos.manijaArrastre} />
        </div>

        {/* Cabecera */}
        <div className={estilos.cabeceraSheet}>
          <div>
            <div className={estilos.kicker}>TICKET {padNumeroTicket(ticket.id)}</div>
            <h2 className={estilos.titulo}>{ticket.eqpNombre}</h2>
          </div>
          <button
            type="button"
            className={estilos.botonCerrar}
            onClick={alCerrar}
            aria-label="Cerrar detalles del ticket"
          >
            <X size={18} />
          </button>
        </div>

        {/* Cuerpo con Scroll */}
        <div className={estilos.cuerpoScroll}>
          {/* Fila estado y tipo */}
          <div className={estilos.filaEstadoYTipo}>
            {renderizarChipEstado()}
            <span className={estilos.etiquetaTipoEquipo}>
              <IconoTipo size={13} /> {ticket.eqpTipoNombre}
            </span>
          </div>

          {/* Lo que reportaste */}
          <div className={estilos.cajaDescripcion}>
            <div className={estilos.tituloCajaDescripcion}>
              <FileText size={12} /> LO QUE REPORTASTE
            </div>
            {textoLineas}
          </div>

          {/* Razón de desestimación si el ticket está anulado o tiene motivo */}
          {(esAnulado || Boolean(ticket.motivoDesestimacion)) && (
            <div className={estilos.cajaDesestimacion}>
              <div className={estilos.tituloCajaDesestimacion}>
                <AlertCircle size={12} /> RAZÓN DE DESESTIMACIÓN
              </div>
              <div className={estilos.textoDesestimacion}>
                {ticket.motivoDesestimacion || 'El ticket fue anulado sin un motivo registrado.'}
              </div>
            </div>
          )}

          {/* Seguimiento / Línea de tiempo */}
          <div className={estilos.seccionSeguimiento}>
            <div className={estilos.tituloSeccion}>SEGUIMIENTO</div>

            {esAnulado ? (
              <div className={estilos.seguimientoAnulado}>
                <Ban size={16} />
                <span>Anulado · {fechaHoraFormato(ticket.fechaCreado)}</span>
              </div>
            ) : (
              <div className={estilos.listaEventos}>
                {eventos.map((ev, i) => {
                  const esEnCursoActivo = ev.etiqueta === 'En curso' && ticket.estado === 1;
                  const esCompletado = ev.activo && !esEnCursoActivo;

                  return (
                    <div key={ev.etiqueta} className={estilos.itemEvento}>
                      <div className={estilos.columnaEje}>
                        <div
                          className={`${estilos.nodoEvento} ${
                            esCompletado
                              ? estilos.nodoEventoActivo
                              : esEnCursoActivo
                              ? estilos.nodoEventoEnCurso
                              : ''
                          }`}
                        >
                          {esCompletado && <Check size={9} strokeWidth={3.5} />}
                        </div>
                        {i < eventos.length - 1 && (
                          <div
                            className={`${estilos.lineaEje} ${
                              eventos[i + 1].activo ? estilos.lineaEjeActiva : ''
                            }`}
                          />
                        )}
                      </div>
                      <div className={estilos.contenidoEvento}>
                        <div
                          className={`${estilos.nombreEvento} ${
                            esEnCursoActivo
                              ? estilos.nombreEventoEnCurso
                              : ev.activo
                              ? estilos.nombreEventoActivo
                              : ''
                          }`}
                        >
                          {ev.etiqueta}
                        </div>
                        <div className={estilos.fechaEvento}>
                          {ev.activo && ev.fecha ? fechaHoraFormato(ev.fecha) : '—'}
                        </div>
                        {ev.descripcion && (
                          <div className={estilos.descripcionEvento}>{ev.descripcion}</div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Grilla 2x2 de Metadatos */}
          <div className={estilos.grillaMeta}>
            <div className={estilos.cajaMetaItem}>
              <div className={estilos.etiquetaMetaItem}>
                <MapPin size={11} /> UBICACIÓN
              </div>
              <div className={estilos.valorMetaItem}>
                {ticket.edificioNombre} · {ticket.ubiDescripcion}
              </div>
            </div>

            <div className={estilos.cajaMetaItem}>
              <div className={estilos.etiquetaMetaItem}>
                <IconoTicket size={11} /> OR VINCULADA
              </div>
              <div className={`${estilos.valorMetaItem} ${estilos.valorMetaMono}`}>
                {ticket.orId ? `#${padNumeroTicket(ticket.orId)}` : esAnulado ? '-' : 'Todavía ninguna'}
              </div>
            </div>

            <div className={estilos.cajaMetaItem}>
              <div className={estilos.etiquetaMetaItem}>
                <Calendar size={11} /> FECHA ALTA
              </div>
              <div className={`${estilos.valorMetaItem} ${estilos.valorMetaMono}`}>
                {new Date(ticket.fechaCreado).toLocaleDateString('es-AR')}
              </div>
            </div>

            <div className={estilos.cajaMetaItem}>
              <div className={estilos.etiquetaMetaItem}>
                <Camera size={11} /> CAPTURAS
              </div>
              <div className={estilos.valorMetaItem}>
                {ticket.evidencias.length} adjunta{ticket.evidencias.length === 1 ? '' : 's'}
              </div>
            </div>
          </div>

          {/* Galería de capturas */}
          {ticket.evidencias.length > 0 && (
            <div className={estilos.seccionCapturas}>
              <div className={estilos.tituloSeccion}>FOTOS ADJUNTAS</div>
              <div className={estilos.galeriaCapturasFila}>
                {ticket.evidencias.map((ev) => (
                  <button
                    key={ev.id}
                    type="button"
                    className={estilos.marcoCaptura}
                    onClick={() => alAmpliarFoto(ev.url)}
                    title="Ampliar captura"
                  >
                    <img
                      src={ev.url}
                      alt={`Captura de ticket #${ticket.id}`}
                      className={estilos.imagenCaptura}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer si está en Abierto y se puede anular */}
        {puedeAnular && (
          <div className={estilos.footerAcciones}>
            <button
              type="button"
              className={estilos.botonAnular}
              onClick={() => {
                alCerrar();
                alAnular(ticket);
              }}
            >
              <Trash2 size={16} />
              <span>Anular este ticket</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
