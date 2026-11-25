import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Play,
  CheckCircle2,
  PauseCircle,
  Wrench,
  Monitor,
  Calendar,
  Clock,
  Loader2,
  Layers,
  FileText,
  RotateCcw,
  History,
  MapPin,
  Tag,
  AlertOctagon,
} from 'lucide-react';
import { Modal } from '../../components/Modal';
import { BotonAccion } from '../../components/BotonAccion';
import { TareaTecnico } from '../../types/tareaTecnico';
import {
  EstadoLineaTarea,
  MAPA_ESTADO_LINEA_TAREA,
  MAPA_ESTADO_OR,
  MAPA_PRIORIDAD_OR,
  PrioridadOR,
} from '../../types/or';
import { MAPA_ICONOS_ESPECIALIDADES } from '../../utils/iconosEspecialidades';
import { ordenarMotivosDescendente } from '../../lib/formatoMotivos';
import estilos from './ModalDetalleTareaTecnico.module.css';

interface PropiedadesModalDetalleTareaTecnico {
  tarea: TareaTecnico | null;
  estaAbierto: boolean;
  alCerrar: () => void;
  alActualizarEstado: (
    tarea: TareaTecnico,
    nuevoEstado: EstadoLineaTarea,
    motivoSuspension?: string
  ) => Promise<void>;
  estaActualizando: boolean;
  iniciarEnModoSuspension?: boolean;
}

const formatearFecha = (fechaISO?: string | null): string => {
  if (!fechaISO) return 'No registrada';
  try {
    const fecha = new Date(fechaISO);
    return isNaN(fecha.getTime())
      ? 'No registrada'
      : fecha.toLocaleString('es-AR', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        });
  } catch {
    return 'No registrada';
  }
};

export const ModalDetalleTareaTecnico: React.FC<
  PropiedadesModalDetalleTareaTecnico
> = ({
  tarea,
  estaAbierto,
  alCerrar,
  alActualizarEstado,
  estaActualizando,
  iniciarEnModoSuspension,
}) => {
  const [modoSuspension, setModoSuspension] = useState<boolean>(false);
  const [motivoSuspensionTexto, setMotivoSuspensionTexto] = useState<string>('');
  const [errorSuspension, setErrorSuspension] = useState<string>('');
  const refTextareaSuspension = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (estaAbierto) {
      setModoSuspension(Boolean(iniciarEnModoSuspension));
      setMotivoSuspensionTexto('');
      setErrorSuspension('');
    }
  }, [estaAbierto, tarea?.orId, tarea?.lintarNro, iniciarEnModoSuspension]);

  useEffect(() => {
    if (modoSuspension && refTextareaSuspension.current) {
      refTextareaSuspension.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
      refTextareaSuspension.current.focus();
    }
  }, [modoSuspension]);

  if (!tarea) return null;

  const manejarConfirmarSuspension = async () => {
    const limpio = motivoSuspensionTexto.trim();
    if (!limpio) {
      setErrorSuspension('Debés ingresar el justificativo de la suspensión.');
      return;
    }
    await alActualizarEstado(tarea, 2, limpio);
    setModoSuspension(false);
    setMotivoSuspensionTexto('');
    setErrorSuspension('');
  };

  const IconoEspecialidad =
    tarea.especialidadIcono && MAPA_ICONOS_ESPECIALIDADES[tarea.especialidadIcono]
      ? MAPA_ICONOS_ESPECIALIDADES[tarea.especialidadIcono]
      : Layers;

  const idLineaTarea = (() => {
    if (typeof tarea.lintarNro === 'number' || /^\d{1,6}$/.test(String(tarea.lintarNro))) {
      return String(tarea.lintarNro).padStart(3, '0');
    }
    if (tarea.tarId) {
      return String(tarea.tarId).padStart(3, '0');
    }
    return '001';
  })();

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

  const clasePrioridad =
    tarea.orPrioridad === 2
      ? estilos.prioridadAlta
      : tarea.orPrioridad === 1
      ? estilos.prioridadMedia
      : estilos.prioridadBaja;

  const etiquetaPrioridad = MAPA_PRIORIDAD_OR[tarea.orPrioridad as PrioridadOR] || 'Baja';

  const puedeIniciar = !esCancelada && (estadoLinea === 0 || estadoLinea === 2);
  const puedeCompletar = !esCancelada && estadoLinea === 1;
  const puedeSuspender = !esCancelada && estadoLinea === 1;
  const tieneAccionesFooter = !esCancelada && (modoSuspension || puedeIniciar || puedeCompletar || puedeSuspender);

  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      anchoMaximo="720px"
      ariaLabelledby="tituloModalDetalleTarea"
      className={estilos.contenedorModal}
    >
      {/* Header estilo talón PRISMA */}
      <div className={estilos.ticketHeader}>
        <div className={estilos.ticketNumberBlock}>
          <div className={estilos.ticketNumberLabel}>TAREA N.º</div>
          <div className={estilos.ticketNumberValue}>{idLineaTarea}</div>
        </div>

        <div className={estilos.ticketDivider} />

        <div className={estilos.ticketInfo}>
          <div className={estilos.ticketType} title={tarea.especialidadNombre || 'Mantenimiento'}>
            <Wrench size={12} strokeWidth={2} />
            <span>{(tarea.especialidadNombre || tarea.tipoEquipoNombre || 'MANTENIMIENTO').toUpperCase()}</span>
          </div>

          <h2
            className={estilos.ticketTitle}
            id="tituloModalDetalleTarea"
            title={tarea.tarNombre}
          >
            {tarea.tarNombre}
          </h2>

          <div className={estilos.filaContextoHeader}>
            <span className={estilos.etiquetaContextoInline}>EQUIPO:</span>
            <span className={estilos.valorContextoInline} title={tarea.equipoNombre}>
              {tarea.equipoNombre}
            </span>
            <span className={estilos.separadorContexto}>·</span>
            <span className={estilos.etiquetaContextoInline}>OR:</span>
            <span
              className={estilos.valorContextoInline}
              title={`Orden #${tarea.orId} (${MAPA_ESTADO_OR[tarea.orEstado] || 'Abierta'})`}
            >
              #{String(tarea.orId).padStart(3, '0')}
            </span>
            <span className={estilos.separadorContexto}>·</span>
            <span className={estilos.etiquetaContextoInline}>PRIORIDAD:</span>
            <span
              className={`${estilos.valorContextoInline} ${clasePrioridad}`}
              title={`Prioridad: ${etiquetaPrioridad}`}
            >
              {etiquetaPrioridad}
            </span>
          </div>
        </div>

        <div className={estilos.columnaDerechaHeader}>
          <div className={estilos.ticketStatusGroup}>
            <div className={`${estilos.badgeStatus} ${claseEstado}`}>
              {esCancelada ? 'Cancelada' : (MAPA_ESTADO_LINEA_TAREA[tarea.lintarEstado] || 'Pendiente')}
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

      {/* Cuerpo del modal con diseño limpio PRISMA */}
      <div className={estilos.modalBody}>
        {/* Estado de la tarea en pantallas pequeñas */}
        <div className={estilos.filaEstadoCuerpoMovil}>
          <div className={estilos.sectionHeader}>
            <span>Estado</span>
          </div>
          <div className={`${estilos.badgeStatus} ${claseEstado}`}>
            {esCancelada ? 'Cancelada' : (MAPA_ESTADO_LINEA_TAREA[tarea.lintarEstado] || 'Pendiente')}
          </div>
        </div>

        {/* Descripción de la tarea */}
        <div className={estilos.seccionBloque}>
          <div className={estilos.sectionHeader}>
            <FileText size={12} />
            <span>DESCRIPCIÓN DE LA TAREA</span>
          </div>
          <p
            className={
              tarea.tarDescripcion
                ? estilos.descriptionText
                : estilos.descriptionTextVacia
            }
          >
            {tarea.tarDescripcion || 'Esta tarea no posee una descripción detallada.'}
          </p>
          {tarea.especialidadNombre && (
            <div className={estilos.badgeEspecialidad}>
              <IconoEspecialidad size={11} />
              <span>{tarea.especialidadNombre}</span>
            </div>
          )}
        </div>

        {/* Grilla estructurada de metadatos (Estilo PRISMA) */}
        <div className={estilos.metaGrid}>
          {/* Fila 1: Equipo, Marca, Modelo */}
          <div className={estilos.metaGridFila}>
            <div className={estilos.itemMetadato}>
              <div className={estilos.etiquetaMetadato}>
                <Monitor size={11} strokeWidth={2} />
                <span>EQUIPO</span>
              </div>
              <div className={estilos.valorMetadato} title={tarea.equipoNombre}>
                {tarea.equipoNombre}
              </div>
            </div>

            <div className={estilos.itemMetadato}>
              <div className={estilos.etiquetaMetadato}>
                <Tag size={11} strokeWidth={2} />
                <span>MARCA</span>
              </div>
              <div
                className={
                  tarea.equipoMarca?.trim()
                    ? estilos.valorMetadato
                    : estilos.valorMetadatoAtenuado
                }
                title={tarea.equipoMarca?.trim() || 'No especificada'}
              >
                {tarea.equipoMarca?.trim() || 'No especificada'}
              </div>
            </div>

            <div className={estilos.itemMetadato}>
              <div className={estilos.etiquetaMetadato}>
                <Layers size={11} strokeWidth={2} />
                <span>MODELO</span>
              </div>
              <div
                className={
                  tarea.equipoModelo?.trim()
                    ? estilos.valorMetadato
                    : estilos.valorMetadatoAtenuado
                }
                title={tarea.equipoModelo?.trim() || 'No especificado'}
              >
                {tarea.equipoModelo?.trim() || 'No especificado'}
              </div>
            </div>
          </div>

          <div className={estilos.lineaSeparadoraMeta} />

          {/* Fila 2: Ubicación física, Fecha inicio, Fecha fin */}
          <div className={estilos.metaGridFila}>
            <div className={estilos.itemMetadato}>
              <div className={estilos.etiquetaMetadato}>
                <MapPin size={11} strokeWidth={2} />
                <span>UBICACIÓN</span>
              </div>
              <div
                className={
                  tarea.ubicacionTexto?.trim()
                    ? estilos.valorMetadato
                    : estilos.valorMetadatoAtenuado
                }
                title={tarea.ubicacionTexto || 'Sin ubicación registrada'}
              >
                {tarea.ubicacionTexto || 'Sin ubicación registrada'}
              </div>
            </div>

            <div className={estilos.itemMetadato}>
              <div className={estilos.etiquetaMetadato}>
                <Clock size={11} strokeWidth={2} />
                <span>FECHA INICIO</span>
              </div>
              <div
                className={
                  tarea.fechaInicioReal
                    ? estilos.valorMetadato
                    : estilos.valorMetadatoAtenuado
                }
              >
                {formatearFecha(tarea.fechaInicioReal)}
              </div>
            </div>

            <div className={estilos.itemMetadato}>
              <div className={estilos.etiquetaMetadato}>
                <Calendar size={11} strokeWidth={2} />
                <span>FECHA FIN</span>
              </div>
              <div
                className={
                  tarea.fechaFinReal
                    ? estilos.valorMetadato
                    : estilos.valorMetadatoAtenuado
                }
              >
                {formatearFecha(tarea.fechaFinReal)}
              </div>
            </div>
          </div>
        </div>

        {/* Contexto de la Orden */}
        <div
          className={`${estilos.seccionBloque} ${
            !tarea.orDescripcion ? estilos.seccionContextoSoloMovil : ''
          }`.trim()}
        >
          <div className={estilos.sectionHeader}>
            <FileText size={12} />
            <span>CONTEXTO DE LA ORDEN DE REPARACIÓN</span>
          </div>
          <div className={estilos.tarjetaContextoOR}>
            <div className={estilos.filaDatosORMovil}>
              <div className={estilos.datoORMovil}>
                <span className={estilos.etiquetaContextoInline}>OR:</span>
                <span
                  className={estilos.valorContextoInline}
                  title={`Orden #${tarea.orId} (${MAPA_ESTADO_OR[tarea.orEstado] || 'Abierta'})`}
                >
                  #{String(tarea.orId).padStart(3, '0')}
                </span>
              </div>
              <span className={estilos.separadorContexto}>·</span>
              <div className={estilos.datoORMovil}>
                <span className={estilos.etiquetaContextoInline}>PRIORIDAD:</span>
                <span
                  className={`${estilos.valorContextoInline} ${clasePrioridad}`}
                  title={`Prioridad: ${etiquetaPrioridad}`}
                >
                  {etiquetaPrioridad}
                </span>
              </div>
            </div>
            {tarea.orDescripcion && (
              <p className={estilos.descriptionText}>
                {tarea.orDescripcion}
              </p>
            )}
          </div>
        </div>

        {/* Motivo de cancelación registrado al cancelarse la OR */}
        {esCancelada && (
          <div className={estilos.seccionBloque}>
            <div className={`${estilos.sectionHeader} ${estilos.sectionHeaderCancelada}`}>
              <AlertOctagon size={12} />
              <span>MOTIVO DE CANCELACIÓN DE LA OR</span>
            </div>
            <div className={estilos.tarjetaMotivoCancelada}>
              <p className={estilos.descriptionText}>
                {tarea.motivoCancelacion || 'Esta orden de reparación fue cancelada.'}
              </p>
            </div>
          </div>
        )}

        {/* Historial de cambios de estado registrado */}
        {tarea.motivoSuspension && !modoSuspension && (
          <div className={estilos.seccionBloque}>
            <div className={estilos.sectionHeader}>
              <History size={12} />
              <span>HISTORIAL DE CAMBIOS DE ESTADO</span>
            </div>
            <div className={estilos.tarjetaMotivoLectura}>
              <p className={estilos.descriptionText}>
                {ordenarMotivosDescendente(tarea.motivoSuspension)}
              </p>
            </div>
          </div>
        )}

        {/* Motivo de reapertura registrado */}
        {tarea.motivoReapertura && (
          <div className={estilos.seccionBloque}>
            <div className={estilos.sectionHeader}>
              <RotateCcw size={12} />
              <span>MOTIVO DE REAPERTURA</span>
            </div>
            <div className={estilos.tarjetaMotivoLectura}>
              <p className={estilos.descriptionText}>
                {ordenarMotivosDescendente(tarea.motivoReapertura)}
              </p>
            </div>
          </div>
        )}

        {/* Justificar suspensión en modo edición */}
        {modoSuspension && (
          <div className={estilos.seccionBloque}>
            <div className={estilos.sectionHeader}>
              <PauseCircle size={12} />
              <span>
                JUSTIFICAR SUSPENSIÓN
                <span className={estilos.asteriscoObligatorio}>*</span>
              </span>
            </div>
            <textarea
              ref={refTextareaSuspension}
              rows={3}
              maxLength={500}
              className={`${estilos.textareaSuspension} ${errorSuspension ? estilos.textareaSuspensionError : ''}`}
              placeholder="Explicá el motivo por el cual se suspende esta tarea..."
              value={motivoSuspensionTexto}
              onChange={(e) => {
                setMotivoSuspensionTexto(e.target.value);
                if (errorSuspension) setErrorSuspension('');
              }}
              disabled={estaActualizando}
            />
            {errorSuspension && (
              <span className={estilos.mensajeErrorSuspension}>{errorSuspension}</span>
            )}
          </div>
        )}
      </div>

      {/* Footer alineado a la derecha con estilos PRISMA, sin botón de cerrar redundant */}
      {tieneAccionesFooter && (
        <div className={estilos.modalFooter}>
          {modoSuspension ? (
            <>
              <BotonAccion
                variante="cancelar"
                texto="Cancelar"
                onClick={() => {
                  setModoSuspension(false);
                  setMotivoSuspensionTexto('');
                  setErrorSuspension('');
                }}
                disabled={estaActualizando}
              />
              <BotonAccion
                className={estilos.botonConfirmarSuspension}
                texto={estaActualizando ? 'Suspendiendo...' : 'Confirmar suspensión'}
                icono={
                  estaActualizando ? (
                    <Loader2 size={14} className={estilos.spinnerActualizando} />
                  ) : (
                    <PauseCircle size={14} />
                  )
                }
                posicionIcono="derecha"
                onClick={manejarConfirmarSuspension}
                disabled={estaActualizando}
                title="Confirmar suspensión de la tarea"
              />
            </>
          ) : (
            <>
              {puedeSuspender && (
                <BotonAccion
                  className={estilos.botonSuspender}
                  texto="Suspender tarea"
                  icono={<PauseCircle size={14} />}
                  posicionIcono="derecha"
                  onClick={() => setModoSuspension(true)}
                  disabled={estaActualizando}
                  title="Suspender tarea justificando el motivo"
                />
              )}

              {puedeIniciar && (
                <BotonAccion
                  className={estilos.botonComenzar}
                  texto={
                    estaActualizando
                      ? 'Iniciando...'
                      : estadoLinea === 2
                      ? 'Reanudar tarea'
                      : 'Iniciar tarea'
                  }
                  icono={
                    estaActualizando ? (
                      <Loader2 size={14} className={estilos.spinnerActualizando} />
                    ) : (
                      <Play size={14} />
                    )
                  }
                  posicionIcono="derecha"
                  onClick={() => alActualizarEstado(tarea, 1)}
                  disabled={estaActualizando}
                  title={estadoLinea === 2 ? 'Reanudar la tarea' : 'Iniciar la tarea'}
                />
              )}

              {puedeCompletar && (
                <BotonAccion
                  className={estilos.botonCompletar}
                  texto={estaActualizando ? 'Completando...' : 'Completar tarea'}
                  icono={
                    estaActualizando ? (
                      <Loader2 size={14} className={estilos.spinnerActualizando} />
                    ) : (
                      <CheckCircle2 size={14} />
                    )
                  }
                  posicionIcono="derecha"
                  onClick={() => alActualizarEstado(tarea, 3)}
                  disabled={estaActualizando}
                  title="Marcar la tarea como completada"
                />
              )}
            </>
          )}
        </div>
      )}
    </Modal>
  );
};

export default ModalDetalleTareaTecnico;
