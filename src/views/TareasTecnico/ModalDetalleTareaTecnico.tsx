import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Play,
  CheckCircle2,
  PauseCircle,
  Wrench,
  Monitor,
  Calendar,
  Loader2,
  Layers,
  FileText,
  RotateCcw,
} from 'lucide-react';
import { Modal } from '../../components/Modal';
import { TareaTecnico } from '../../types/tareaTecnico';
import {
  EstadoLineaTarea,
  MAPA_ESTADO_LINEA_TAREA,
  MAPA_PRIORIDAD_OR,
  MAPA_ESTADO_OR,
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
}) => {
    const [modoSuspension, setModoSuspension] = useState<boolean>(false);
    const [motivoSuspensionTexto, setMotivoSuspensionTexto] = useState<string>('');
    const [errorSuspension, setErrorSuspension] = useState<string>('');
    const refTextareaSuspension = useRef<HTMLTextAreaElement>(null);

    useEffect(() => {
      if (estaAbierto) {
        setModoSuspension(false);
        setMotivoSuspensionTexto('');
        setErrorSuspension('');
      }
    }, [estaAbierto, tarea?.orId, tarea?.lintarNro]);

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
      tarea.especialidadIcono &&
        MAPA_ICONOS_ESPECIALIDADES[tarea.especialidadIcono]
        ? MAPA_ICONOS_ESPECIALIDADES[tarea.especialidadIcono]
        : Layers;

    const clasePrioridad =
      tarea.orPrioridad === 2
        ? estilos.prioridadAlta
        : tarea.orPrioridad === 1
          ? estilos.prioridadMedia
          : estilos.prioridadBaja;

    const claseEstado =
      tarea.lintarEstado === 3
        ? estilos.estadoCompletada
        : tarea.lintarEstado === 2
          ? estilos.estadoSuspendida
          : tarea.lintarEstado === 4
            ? estilos.estadoCancelada
          : tarea.lintarEstado === 1
            ? estilos.estadoEnCurso
            : estilos.estadoPendiente;

    const noEstaCancelada = tarea.lintarEstado !== 4 && tarea.orEstado !== 3;
    const puedeIniciar = (tarea.lintarEstado === 0 || tarea.lintarEstado === 2) && noEstaCancelada;
    const puedeCompletar = tarea.lintarEstado === 1 && noEstaCancelada;
    const puedeSuspender = tarea.lintarEstado === 1 && noEstaCancelada;

    return (
      <Modal
        estaAbierto={estaAbierto}
        alCerrar={alCerrar}
        ariaLabelledby="tituloModalDetalleTarea"
        className={estilos.contenedorModal}
      >
        <header className={estilos.cabeceraModal}>
          <div className={estilos.bloqueTitulo}>
            <div className={estilos.subtituloOrden}>
              <span>ORDEN DE REPARACIÓN #{String(tarea.orId).padStart(3, '0')}</span>
              <span className={`${estilos.badgePrioridad} ${clasePrioridad}`}>
                PRIORIDAD {MAPA_PRIORIDAD_OR[tarea.orPrioridad]}
              </span>
            </div>
            <h2 id="tituloModalDetalleTarea" className={estilos.tituloPrincipal}>
              {tarea.tarNombre}
            </h2>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            className={estilos.botonCerrarIcono}
            aria-label="Cerrar modal de detalle de tarea"
          >
            <X size={20} />
          </button>
        </header>

        <section className={estilos.cuerpoModal}>
          {/* Tarea y Especialidad */}
          <div className={estilos.tarjetaSeccion}>
            <div className={estilos.cabeceraSeccionInterna}>
              <Wrench size={15} className={estilos.iconoSeccion} />
              <span>Detalle de la Tarea</span>
            </div>
            <p
              className={
                tarea.tarDescripcion
                  ? estilos.textoDescripcion
                  : estilos.textoDescripcionAtenuado
              }
            >
              {tarea.tarDescripcion || 'Esta tarea no tiene una descripción detallada.'}
            </p>
            {tarea.especialidadNombre && (
              <div className={estilos.badgeEspecialidad}>
                <IconoEspecialidad size={14} />
                <span>{tarea.especialidadNombre}</span>
              </div>
            )}
          </div>

          {/* Equipo y Ubicación */}
          <div className={estilos.tarjetaSeccion}>
            <div className={estilos.cabeceraSeccionInterna}>
              <Monitor size={15} className={estilos.iconoSeccion} />
              <span>Equipo e Intervención</span>
            </div>
            <div className={estilos.gridMetadatos}>
              <div className={estilos.itemMetadato}>
                <span className={estilos.etiquetaMetadato}>Equipo</span>
                <span className={estilos.valorMetadato}>{tarea.equipoNombre}</span>
              </div>
              <div className={estilos.itemMetadato}>
                <span className={estilos.etiquetaMetadato}>Modelo</span>
                <span className={estilos.valorMetadato}>
                  {tarea.equipoModelo || 'No especificado'}
                </span>
              </div>
              <div className={estilos.itemMetadato}>
                <span className={estilos.etiquetaMetadato}>Marca</span>
                <span className={estilos.valorMetadato}>
                  {tarea.equipoMarca || 'No especificada'}
                </span>
              </div>
              <div className={estilos.itemMetadato}>
                <span className={estilos.etiquetaMetadato}>Ubicación física</span>
                <span className={estilos.valorMetadato}>
                  {tarea.ubicacionTexto}
                </span>
              </div>
            </div>
          </div>

          {/* Orden de Reparación */}
          <div className={estilos.tarjetaSeccion}>
            <div className={estilos.cabeceraSeccionInterna}>
              <FileText size={15} className={estilos.iconoSeccion} />
              <span>Contexto de la Orden de Reparación</span>
            </div>
            <p
              className={
                tarea.orDescripcion
                  ? estilos.textoDescripcion
                  : estilos.textoDescripcionAtenuado
              }
            >
              {tarea.orDescripcion || 'Sin descripción adicional en la orden de reparación.'}
            </p>
            <div className={estilos.gridMetadatos}>
              <div className={estilos.itemMetadato}>
                <span className={estilos.etiquetaMetadato}>Estado de la OR</span>
                <span className={estilos.valorMetadato}>
                  {MAPA_ESTADO_OR[tarea.orEstado]}
                </span>
              </div>
            </div>
          </div>

          {/* Estado actual y cronología */}
          <div className={estilos.tarjetaSeccion}>
            <div className={estilos.cabeceraSeccionInterna}>
              <Calendar size={15} className={estilos.iconoSeccion} />
              <span>Estado y Cronología</span>
            </div>
            <div className={estilos.filaEstadoTiempos}>
              <div className={estilos.itemMetadato}>
                <span className={estilos.etiquetaMetadato}>Estado de la tarea</span>
                <div className={`${estilos.badgeEstado} ${claseEstado}`}>
                  {tarea.lintarEstado === 1 && <span className={estilos.puntoPulsante} />}
                  <span>{MAPA_ESTADO_LINEA_TAREA[tarea.lintarEstado]}</span>
                </div>
              </div>
              <div className={estilos.itemMetadato}>
                <span className={estilos.etiquetaMetadato}>Hora de inicio</span>
                <span className={estilos.valorMetadato}>
                  {formatearFecha(tarea.fechaInicioReal)}
                </span>
              </div>
              <div className={estilos.itemMetadato}>
                <span className={estilos.etiquetaMetadato}>Hora de fin</span>
                <span className={estilos.valorMetadato}>
                  {formatearFecha(tarea.fechaFinReal)}
                </span>
              </div>
            </div>
          </div>

          {/* Motivo de suspensión registrado (cuando la tarea está suspendida o tuvo suspensiones) */}
          {tarea.motivoSuspension && !modoSuspension && (
            <div className={estilos.tarjetaSeccion}>
              <div className={estilos.cabeceraSeccionInterna}>
                <PauseCircle size={15} className={estilos.iconoSeccion} />
                <span>Motivo de Suspensión</span>
              </div>
              <p className={estilos.textoDescripcionReapertura}>
                {ordenarMotivosDescendente(tarea.motivoSuspension)}
              </p>
            </div>
          )}

          {/* Motivo de reapertura */}
          {tarea.motivoReapertura && (
            <div className={estilos.tarjetaSeccion}>
              <div className={estilos.cabeceraSeccionInterna}>
                <RotateCcw size={15} className={estilos.iconoSeccion} />
                <span>Motivo de Reapertura</span>
              </div>
              <p className={estilos.textoDescripcionReapertura}>
                {ordenarMotivosDescendente(tarea.motivoReapertura)}
              </p>
            </div>
          )}

          {/* Campo editable de Justificar Suspensión cuando el técnico toca Suspender Tarea */}
          {modoSuspension && (
            <div className={estilos.tarjetaSeccion}>
              <div className={estilos.cabeceraSeccionInterna}>
                <PauseCircle size={15} className={estilos.iconoSeccion} />
                <span>
                  Justificar Suspensión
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
        </section>

        <footer className={estilos.pieModal}>
          <div className={estilos.grupoAccionesEstado}>
            {modoSuspension ? (
              <button
                type="button"
                className={estilos.botonSuspender}
                onClick={manejarConfirmarSuspension}
                disabled={estaActualizando}
              >
                {estaActualizando ? (
                  <Loader2 size={14} className={estilos.spinnerActualizando} />
                ) : (
                  <PauseCircle size={14} />
                )}
                <span>Suspender Tarea</span>
              </button>
            ) : (
              <>
                {puedeIniciar && (
                  <button
                    type="button"
                    className={estilos.botonComenzar}
                    onClick={() => alActualizarEstado(tarea, 1)}
                    disabled={estaActualizando}
                  >
                    {estaActualizando ? (
                      <Loader2 size={15} className={estilos.spinnerActualizando} />
                    ) : (
                      <Play size={15} />
                    )}
                    <span>{tarea.lintarEstado === 2 ? 'Reanudar tarea' : 'Comenzar tarea'}</span>
                  </button>
                )}

                {puedeCompletar && (
                  <button
                    type="button"
                    className={estilos.botonCompletar}
                    onClick={() => alActualizarEstado(tarea, 3)}
                    disabled={estaActualizando}
                  >
                    {estaActualizando ? (
                      <Loader2 size={15} className={estilos.spinnerActualizando} />
                    ) : (
                      <CheckCircle2 size={15} />
                    )}
                    <span>Completar tarea</span>
                  </button>
                )}

                {puedeSuspender && (
                  <button
                    type="button"
                    className={estilos.botonSuspender}
                    onClick={() => setModoSuspension(true)}
                    disabled={estaActualizando}
                  >
                    <PauseCircle size={14} />
                    <span>Suspender Tarea</span>
                  </button>
                )}
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              if (modoSuspension) {
                setModoSuspension(false);
                setMotivoSuspensionTexto('');
                setErrorSuspension('');
              } else {
                alCerrar();
              }
            }}
            className={estilos.botonCerrar}
            disabled={estaActualizando}
          >
            {modoSuspension ? 'Volver' : 'Cerrar'}
          </button>
        </footer>
      </Modal>
    );
  };

