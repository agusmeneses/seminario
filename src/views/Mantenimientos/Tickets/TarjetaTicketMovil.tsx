import React from 'react';
import { Check, Ban, ChevronRight, Wrench, Ticket as IconoTicket, Clock } from 'lucide-react';
import type { Ticket } from '../../../types/ticket';
import {
  tiempoRelativo,
  padNumeroTicket,
  obtenerIconoTipoEquipo,
} from './utilsTickets';
import estilos from './TarjetaTicketMovil.module.css';

interface PropiedadesTarjetaTicketMovil {
  ticket: Ticket;
  alHacerClic: (ticket: Ticket) => void;
}

export const TarjetaTicketMovil: React.FC<PropiedadesTarjetaTicketMovil> = ({
  ticket,
  alHacerClic,
}) => {
  const IconoTipo = obtenerIconoTipoEquipo(ticket.eqpTipoNombre);
  const esAnulado = ticket.estado === 3;
  const descripcionTexto =
    ticket.lineas.length > 0
      ? ticket.lineas.map((l) => l.descripcion).join(' · ')
      : 'Sin descripción detallada';

  // Paso del stepper según el estado del ticket:
  // 0: Abierto (paso 0 completado)
  // 1: En curso (paso 1 activo con pulso)
  // 2: Resuelto (paso 2 completado)
  // 3: Anulado (banner de anulación)
  const pasoActual = ticket.estado;

  // Clase de talón según el estado
  const claseTalon =
    ticket.estado === 0
      ? estilos.talonAbierto
      : ticket.estado === 1
      ? estilos.talonEnCurso
      : ticket.estado === 2
      ? estilos.talonResuelto
      : estilos.talonAnulado;

  // Chip de estado
  const renderizarChipEstado = () => {
    switch (ticket.estado) {
      case 0:
        return <span className={`${estilos.chipEstado} ${estilos.chipAbierto}`}>Abierto</span>;
      case 1:
        return (
          <span className={`${estilos.chipEstado} ${estilos.chipEnCurso}`}>
            <span className={estilos.puntoPulso} aria-hidden="true" />
            En curso
          </span>
        );
      case 2:
        return <span className={`${estilos.chipEstado} ${estilos.chipResuelto}`}>Resuelto</span>;
      case 3:
      default:
        return <span className={`${estilos.chipEstado} ${estilos.chipAnulado}`}>Anulado</span>;
    }
  };

  // Stepper visual
  const renderizarStepper = () => {
    if (esAnulado) {
      return (
        <div className={estilos.stepperAnulado}>
          <Ban size={14} />
          <span>Este ticket fue anulado</span>
        </div>
      );
    }

    const etiquetasPasos = ['Recibido', 'En curso', 'Resuelto'];

    return (
      <div className={estilos.stepperPista}>
        <div className={estilos.lineaProgresoFondo}>
          <div
            className={estilos.lineaProgresoRelleno}
            data-paso={pasoActual}
          />
        </div>
        <div className={estilos.pasosGrid}>
          {etiquetasPasos.map((etiqueta, idx) => {
            let esCompletado = false;
            let esEnCursoActivo = false;
            let claseEtiqueta = estilos.etiquetaPaso;

            if (idx === 0) {
              // Paso 0: Recibido. Al crearse el ticket ya fue recibido en el sistema.
              esCompletado = true;
              if (ticket.estado === 0) {
                claseEtiqueta = `${estilos.etiquetaPaso} ${estilos.etiquetaPasoActivoRecibido}`;
              } else {
                claseEtiqueta = `${estilos.etiquetaPaso} ${estilos.etiquetaPasoHecho}`;
              }
            } else if (idx === 1) {
              // Paso 1: En curso. Activo con pulso si estado === 1, completado si estado === 2.
              if (ticket.estado === 1) {
                esEnCursoActivo = true;
                claseEtiqueta = `${estilos.etiquetaPaso} ${estilos.etiquetaPasoActivoCurso}`;
              } else if (ticket.estado === 2) {
                esCompletado = true;
                claseEtiqueta = `${estilos.etiquetaPaso} ${estilos.etiquetaPasoHecho}`;
              }
            } else if (idx === 2) {
              // Paso 2: Resuelto. Completado cuando estado === 2.
              if (ticket.estado === 2) {
                esCompletado = true;
                claseEtiqueta = `${estilos.etiquetaPaso} ${estilos.etiquetaPasoActivoResuelto}`;
              }
            }

            return (
              <div key={etiqueta} className={estilos.pasoColumna}>
                <div
                  className={`${estilos.puntoPaso} ${
                    esCompletado
                      ? estilos.puntoPasoHecho
                      : esEnCursoActivo
                      ? estilos.puntoPasoActualCurso
                      : ''
                  }`}
                >
                  {esCompletado && (
                    <Check size={8} strokeWidth={4} />
                  )}
                </div>
                <span className={claseEtiqueta}>
                  {etiqueta}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <button
      type="button"
      className={`${estilos.tarjetaMovil} ${esAnulado ? estilos.tarjetaAnulada : ''}`}
      onClick={() => alHacerClic(ticket)}
      aria-label={`Ver detalles del ticket #${padNumeroTicket(ticket.id)} - ${ticket.eqpNombre}`}
    >
      {/* Talón Superior */}
      <div className={`${estilos.talonCabecera} ${claseTalon}`}>
        <div className={estilos.talonInfoIzquierda}>
          <span className={estilos.talonEtiqueta}>TICKET</span>
          <span className={estilos.talonNumero}>{padNumeroTicket(ticket.id)}</span>
          <span className={estilos.talonTiempo}>· {tiempoRelativo(ticket.fechaCreado)}</span>
        </div>
        {renderizarChipEstado()}
      </div>

      {/* Perforación Horizontal */}
      <div className={estilos.perforacionHorizontal} aria-hidden="true">
        <span className={estilos.muescaIzquierda} />
        <span className={estilos.muescaDerecha} />
      </div>

      {/* Cuerpo de la tarjeta */}
      <div className={estilos.cuerpoTarjeta}>
        <div className={estilos.tipoEquipoFila}>
          <IconoTipo size={13} />
          <span>{ticket.eqpTipoNombre}</span>
        </div>

        <div className={estilos.nombreEquipo}>{ticket.eqpNombre}</div>
        <div className={estilos.descripcionFalla}>{descripcionTexto}</div>

        {/* Stepper de progreso */}
        <div className={estilos.contenedorStepper}>{renderizarStepper()}</div>

        {/* Pie: información de OR / Ubicación */}
        <div className={estilos.pieTarjeta}>
          <div className={estilos.infoOrEstado}>
            {ticket.orId ? (
              <>
                <Wrench size={13} className={estilos.infoOrDestacado} />
                <span>
                  En reparación · <strong className={estilos.infoOrDestacado}>OR #{padNumeroTicket(ticket.orId)}</strong>
                </span>
              </>
            ) : ticket.estado === 1 ? (
              <>
                <IconoTicket size={13} className={estilos.infoOrDestacado} />
                <span>En curso de atención técnica</span>
              </>
            ) : ticket.estado === 2 ? (
              <>
                <Check size={13} className={estilos.infoOrDestacado} />
                <span>Finalizado</span>
              </>
            ) : ticket.estado === 3 ? (
              <>
                <Ban size={13} />
                <span>Ticket anulado</span>
              </>
            ) : (
              <>
                <Clock size={13} />
                <span>Esperando revisión de orden</span>
              </>
            )}
          </div>
          <ChevronRight size={16} className={estilos.iconoFlecha} />
        </div>
      </div>
    </button>
  );
};
