import React from 'react';
import {
  Monitor,
  MapPin,
  Calendar,
  Clock,
  PauseCircle,
  CheckCircle2,
  Play,
  Loader2,
} from 'lucide-react';
import { TareaTecnico } from '../../types/tareaTecnico';
import { MAPA_ESTADO_LINEA_TAREA, MAPA_PRIORIDAD_OR, PrioridadOR } from '../../types/or';
import estilos from './TarjetaTareaTecnico.module.css';

export interface PropiedadesTarjetaTareaTecnico {
  tarea: TareaTecnico;
  alSeleccionar: (tarea: TareaTecnico) => void;
  alSuspender?: (tarea: TareaTecnico) => void;
  alCompletar?: (tarea: TareaTecnico) => void;
  alComenzar?: (tarea: TareaTecnico) => void;
  estaActualizando?: boolean;
}

const formatearFecha = (fechaISO?: string | null): string => {
  if (!fechaISO) return '-';
  try {
    const fecha = new Date(fechaISO);
    return isNaN(fecha.getTime())
      ? '-'
      : fecha.toLocaleDateString('es-AR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        });
  } catch {
    return '-';
  }
};

export const TarjetaTareaTecnico: React.FC<PropiedadesTarjetaTareaTecnico> = ({
  tarea,
  alSeleccionar,
  alSuspender,
  alCompletar,
  alComenzar,
  estaActualizando = false,
}) => {
  const idOR = String(tarea.orId).padStart(3, '0');

  const estadoLinea = Number(tarea.lintarEstado ?? 0);
  const estadoOR = Number(tarea.orEstado ?? 0);
  const esCancelada = estadoLinea === 4 || estadoOR === 3;

  const claseEstado =
    esCancelada
      ? estilos.estadoBadgeCancelada
      : estadoLinea === 3
      ? estilos.estadoBadgeCompletada
      : estadoLinea === 2
      ? estilos.estadoBadgeSuspendida
      : estadoLinea === 1
      ? estilos.estadoBadgeEnCurso
      : estilos.estadoBadgePendiente;

  const claseBordeLateral =
    esCancelada
      ? estilos.bordeCancelada
      : estadoLinea === 3
      ? estilos.bordeCompletada
      : estadoLinea === 2
      ? estilos.bordeSuspendida
      : estadoLinea === 1
      ? estilos.bordeEnCurso
      : estilos.bordePendiente;

  const clasePrioridad =
    tarea.orPrioridad === 2
      ? estilos.prioridadAlta
      : tarea.orPrioridad === 1
      ? estilos.prioridadMedia
      : estilos.prioridadBaja;

  const etiquetaPrioridad = MAPA_PRIORIDAD_OR[tarea.orPrioridad as PrioridadOR] || 'Baja';

  const mostrarAcciones = !esCancelada && estadoLinea !== 3;

  const puedeIniciar = estadoLinea === 0;
  const puedeReanudar = estadoLinea === 2;
  const puedeSuspender = estadoLinea === 1;
  const puedeCompletar = estadoLinea === 1 || estadoLinea === 2;

  const tieneFechaFin = !esCancelada && !!tarea.fechaFinReal;
  const claseFechaInicio = tieneFechaFin ? estilos.textoFechaGris : estilos.textoFechaMarcada;
  const claseIconoFechaInicio = tieneFechaFin ? estilos.iconoFechaGris : estilos.iconoFechaMarcada;

  return (
    <article
      className={`${estilos.tarjeta} ${claseBordeLateral}`}
      onClick={() => alSeleccionar(tarea)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          alSeleccionar(tarea);
        }
      }}
      tabIndex={0}
      role="button"
      aria-label={`Ver detalles de: ${tarea.tarNombre} (OR #${idOR})`}
    >
      {/* Cabecera: OR y Prioridad a la izquierda, Estado a la derecha */}
      <div className={estilos.cabecera}>
        <div className={estilos.etiquetasIzquierda}>
          <span className={estilos.badgeORId} title={`Orden de Reparación #${tarea.orId}`}>
            OR #{idOR}
          </span>
          <span
            className={`${estilos.chipPrioridad} ${clasePrioridad}`}
            title={`Prioridad de la orden de reparación: ${etiquetaPrioridad}`}
          >
            Prioridad {etiquetaPrioridad}
          </span>
        </div>

        <div className={`${estilos.badgeStatus} ${claseEstado}`}>
          {esCancelada ? 'Cancelada' : (MAPA_ESTADO_LINEA_TAREA[tarea.lintarEstado] || 'Pendiente')}
        </div>
      </div>

      {/* Cuerpo principal: Columna de textos a la izquierda y Bloque de fechas a la derecha */}
      <div className={estilos.cuerpoPrincipal}>
        <div className={estilos.columnaTextos}>
          <h3 className={estilos.tituloTarea} title={tarea.tarNombre}>
            {tarea.tarNombre}
          </h3>
          {tarea.tarDescripcion && (
            <p className={estilos.descripcion} title={tarea.tarDescripcion}>
              {tarea.tarDescripcion}
            </p>
          )}
        </div>

        {esCancelada && tarea.motivoCancelacion && (
          <div className={estilos.bloqueCancelacion} title={`Motivo de cancelación: ${tarea.motivoCancelacion}`}>
            <span className={estilos.etiquetaCancelacion}>Motivo de cancelación:</span>
            <span className={estilos.textoCancelacion}>{tarea.motivoCancelacion}</span>
          </div>
        )}

        {!esCancelada && (
          <div className={estilos.bloqueFechasLateral}>
            {tarea.fechaInicioReal ? (
              <span className={claseFechaInicio} title="Fecha de inicio real">
                <Clock size={12} className={claseIconoFechaInicio} />
                <span>Iniciada: {formatearFecha(tarea.fechaInicioReal)}</span>
              </span>
            ) : (
              <span className={claseFechaInicio} title="Fecha de alta de la OR">
                <Calendar size={12} className={claseIconoFechaInicio} />
                <span>Alta: {formatearFecha(tarea.orFechaAlta)}</span>
              </span>
            )}

            {tieneFechaFin && (
              <span className={estilos.textoFechaFin} title="Fecha de finalización">
                <CheckCircle2 size={12} className={estilos.iconoFechaFin} />
                <span>Terminada: {formatearFecha(tarea.fechaFinReal)}</span>
              </span>
            )}
          </div>
        )}
      </div>

      {/* Pie de metadatos: Equipo, Ubicación en negrita y Botones de acción estilo TarjetaOR */}
      <div className={estilos.pieMetadatos}>
        <div className={estilos.grupoContexto}>
          <div className={estilos.itemMetadato} title={`Equipo: ${tarea.equipoNombre}`}>
            <Monitor size={13} className={estilos.iconoMetadato} />
            <span className={estilos.textoEquipo}>{tarea.equipoNombre}</span>
            {tarea.equipoModelo && (
              <span className={estilos.textoModelo}>[{tarea.equipoModelo}]</span>
            )}
          </div>

          <span className={estilos.separadorPunto} aria-hidden="true">•</span>

          <div className={estilos.itemMetadato} title={`Ubicación: ${tarea.ubicacionTexto}`}>
            <MapPin size={13} className={estilos.iconoMetadato} />
            <span className={estilos.textoUbicacion}>{tarea.ubicacionTexto}</span>
          </div>
        </div>

        {/* Botones de acción icon-only (solo para tareas activas no terminadas ni anuladas) */}
        {mostrarAcciones && (
          <div className={estilos.acciones}>
            {puedeIniciar && alComenzar && (
              <button
                type="button"
                className={`${estilos.botonAccion} ${estilos.botonComenzar}`}
                onClick={(e) => {
                  e.stopPropagation();
                  alComenzar(tarea);
                }}
                disabled={estaActualizando}
                title="Iniciar tarea"
                aria-label="Iniciar tarea"
              >
                {estaActualizando ? (
                  <Loader2 size={14} className={estilos.spinnerBoton} />
                ) : (
                  <Play size={14} />
                )}
              </button>
            )}

            {puedeReanudar && alComenzar && (
              <button
                type="button"
                className={`${estilos.botonAccion} ${estilos.botonComenzar}`}
                onClick={(e) => {
                  e.stopPropagation();
                  alComenzar(tarea);
                }}
                disabled={estaActualizando}
                title="Reanudar tarea"
                aria-label="Reanudar tarea"
              >
                {estaActualizando ? (
                  <Loader2 size={14} className={estilos.spinnerBoton} />
                ) : (
                  <Play size={14} />
                )}
              </button>
            )}

            {puedeSuspender && alSuspender && (
              <button
                type="button"
                className={`${estilos.botonAccion} ${estilos.botonSuspender}`}
                onClick={(e) => {
                  e.stopPropagation();
                  alSuspender(tarea);
                }}
                disabled={estaActualizando}
                title="Suspender tarea"
                aria-label="Suspender tarea"
              >
                <PauseCircle size={15} />
              </button>
            )}

            {puedeCompletar && alCompletar && (
              <button
                type="button"
                className={`${estilos.botonAccion} ${estilos.botonCompletar}`}
                onClick={(e) => {
                  e.stopPropagation();
                  alCompletar(tarea);
                }}
                disabled={estaActualizando}
                title="Completar tarea"
                aria-label="Completar tarea"
              >
                {estaActualizando ? (
                  <Loader2 size={14} className={estilos.spinnerBoton} />
                ) : (
                  <CheckCircle2 size={15} />
                )}
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
};



