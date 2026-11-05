import React, { useState, useRef, useEffect } from 'react';
import {
  Bell,
  ClipboardCheck,
  PauseCircle,
  RotateCcw,
  Wrench,
  CheckCircle2,
  AlertCircle,
  BellOff,
  Ticket as IconoTicket,
  XCircle,
} from 'lucide-react';
import { useNotificacionesOperativas } from '../context/ContextoNotificacionesOperativas';
import { AlertaOperativa, TipoAlertaOperativa } from '../types/notificacionOperativa';
import estilos from './CampanaNotificaciones.module.css';

export const CampanaNotificaciones: React.FC = () => {
  const {
    alertas,
    cantidadAlertas,
    cantidadNoLeidas,
    descartarAlerta,
    descartarTodas,
    marcarTodasComoVistas,
    marcarAlertasVisualesComoLeidas,
  } = useNotificacionesOperativas();
  const [menuAbierto, setMenuAbierto] = useState<boolean>(false);
  const contenedorRef = useRef<HTMLDivElement>(null);

  // Cerrar al hacer clic fuera
  useEffect(() => {
    const manejarClicFuera = (e: MouseEvent) => {
      if (
        contenedorRef.current &&
        !contenedorRef.current.contains(e.target as Node)
      ) {
        setMenuAbierto(false);
        marcarAlertasVisualesComoLeidas();
      }
    };
    document.addEventListener('mousedown', manejarClicFuera);
    return () => {
      document.removeEventListener('mousedown', manejarClicFuera);
    };
  }, [marcarAlertasVisualesComoLeidas]);

  const manejarAlternarMenu = () => {
    const nuevoEstado = !menuAbierto;
    if (nuevoEstado) {
      marcarTodasComoVistas();
    } else {
      marcarAlertasVisualesComoLeidas();
    }
    setMenuAbierto(nuevoEstado);
  };

  const manejarClicAlerta = (alerta: AlertaOperativa) => {
    // 1. Descarta la alerta de inmediato (desaparece de la lista y se guarda en localStorage)
    descartarAlerta(alerta.id);
    setMenuAbierto(false);

    // 2. Redirección y apertura del modal correspondiente
    if (alerta.tipo === 'or_revision' || alerta.tipo === 'tarea_suspendida') {
      sessionStorage.setItem('prisma_or_abrir', String(alerta.orId));
      window.dispatchEvent(
        new CustomEvent('prisma:navegar', {
          detail: {
            seccion: 'ordenes_reparacion',
            idOR: String(alerta.orId),
          },
        })
      );
    } else if (
      alerta.tipo === 'tarea_asignada' ||
      alerta.tipo === 'tarea_reabierta' ||
      alerta.tipo === 'tarea_cancelada'
    ) {
      if (alerta.lintarNro) {
        sessionStorage.setItem('prisma_tarea_abrir', String(alerta.lintarNro));
      }
      if (alerta.orId) {
        sessionStorage.setItem('prisma_or_abrir', String(alerta.orId));
      }
      window.dispatchEvent(
        new CustomEvent('prisma:navegar', {
          detail: {
            seccion: 'tareas_tecnico',
            idOR: String(alerta.orId),
            lintarNro: alerta.lintarNro,
          },
        })
      );
    } else if (
      alerta.tipo === 'ticket_aceptado' ||
      alerta.tipo === 'ticket_denegado' ||
      alerta.tipo === 'ticket_resuelto' ||
      alerta.tipo === 'ticket_creado'
    ) {
      if (alerta.ticketId) {
        sessionStorage.setItem('prisma_ticket_abrir', String(alerta.ticketId));
      }
      window.dispatchEvent(
        new CustomEvent('prisma:navegar', {
          detail: {
            seccion: 'tickets',
            ticketId: alerta.ticketId,
          },
        })
      );
    }
  };

  const renderizarIcono = (tipo: TipoAlertaOperativa) => {
    switch (tipo) {
      case 'or_revision':
        return (
          <div className={`${estilos.iconoAlertaContenedor} ${estilos.iconoRevision}`}>
            <ClipboardCheck size={16} />
          </div>
        );
      case 'tarea_suspendida':
        return (
          <div className={`${estilos.iconoAlertaContenedor} ${estilos.iconoSuspension}`}>
            <PauseCircle size={16} />
          </div>
        );
      case 'tarea_reabierta':
        return (
          <div className={`${estilos.iconoAlertaContenedor} ${estilos.iconoReapertura}`}>
            <RotateCcw size={16} />
          </div>
        );
      case 'tarea_asignada':
        return (
          <div className={`${estilos.iconoAlertaContenedor} ${estilos.iconoAsignacion}`}>
            <Wrench size={16} />
          </div>
        );
      case 'tarea_cancelada':
        return (
          <div className={`${estilos.iconoAlertaContenedor} ${estilos.iconoCancelacion}`}>
            <XCircle size={16} />
          </div>
        );
      case 'ticket_aceptado':
        return (
          <div className={`${estilos.iconoAlertaContenedor} ${estilos.iconoTicketAceptado}`}>
            <CheckCircle2 size={16} />
          </div>
        );
      case 'ticket_resuelto':
        return (
          <div className={`${estilos.iconoAlertaContenedor} ${estilos.iconoTicketResuelto}`}>
            <CheckCircle2 size={16} />
          </div>
        );
      case 'ticket_denegado':
        return (
          <div className={`${estilos.iconoAlertaContenedor} ${estilos.iconoTicketDenegado}`}>
            <AlertCircle size={16} />
          </div>
        );
      case 'ticket_creado':
        return (
          <div className={`${estilos.iconoAlertaContenedor} ${estilos.iconoTicketCreado}`}>
            <IconoTicket size={16} />
          </div>
        );
      default:
        return (
          <div className={estilos.iconoAlertaContenedor}>
            <Bell size={16} />
          </div>
        );
    }
  };

  const textoBadge = cantidadNoLeidas > 9 ? '+9' : String(cantidadNoLeidas);

  return (
    <div className={estilos.contenedorCampana} ref={contenedorRef}>
      <button
        type="button"
        className={`${estilos.botonCampana} ${
          menuAbierto ? estilos.botonCampanaActivo : ''
        }`}
        onClick={manejarAlternarMenu}
        aria-label="Notificaciones"
        aria-expanded={menuAbierto}
        title={
          cantidadNoLeidas > 0
            ? `${cantidadNoLeidas} notificaciones nuevas`
            : 'Notificaciones'
        }
      >
        <Bell size={20} />
        {cantidadNoLeidas > 0 && (
          <span className={estilos.badgeContador}>{textoBadge}</span>
        )}
      </button>

      {menuAbierto && (
        <div className={estilos.menuDesplegable}>
          <div className={estilos.cabeceraMenu}>
            <h2 className={estilos.tituloCabecera}>
              <span>Notificaciones</span>
              {cantidadNoLeidas > 0 && (
                <span className={estilos.etiquetaCantidad}>{cantidadNoLeidas}</span>
              )}
            </h2>
            {cantidadAlertas > 0 && (
              <button
                type="button"
                className={estilos.botonLimpiarTodo}
                onClick={descartarTodas}
                title="Descartar todas las notificaciones"
              >
                <span>Limpiar todo</span>
              </button>
            )}
          </div>

          <div className={estilos.cuerpoMenu}>
            {alertas.length === 0 ? (
              <div className={estilos.estadoVacio}>
                <BellOff size={28} className={estilos.iconoVacio} />
                <p className={estilos.tituloVacio}>No tenés notificaciones</p>
                <p className={estilos.descripcionVacio}>
                  Las alertas operativas aparecerán aquí cuando requieran tu atención.
                </p>
              </div>
            ) : (
              alertas.map((alerta) => (
                <button
                  key={alerta.id}
                  type="button"
                  className={`${estilos.itemAlerta} ${
                    alerta.esNueva ? estilos.itemAlertaNuevo : ''
                  }`}
                  onClick={() => manejarClicAlerta(alerta)}
                >
                  {renderizarIcono(alerta.tipo)}
                  <div className={estilos.contenidoAlerta}>
                    <span className={estilos.tituloAlerta}>{alerta.titulo}</span>
                    <span className={estilos.mensajeAlerta}>{alerta.mensaje}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
