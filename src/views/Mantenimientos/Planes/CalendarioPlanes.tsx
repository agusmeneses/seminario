import React, { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Repeat,
  Wrench,
  Clock,
  FileText,
  X,
  Layers,
  ArrowLeft,
  List as ListIcon,
  Calendar as CalendarIcon,
} from 'lucide-react';
import {
  PlanPreventivo,
  EventoCalendarioPreventivo,
} from '../../../types/planPreventivo';
import { MAPA_ESTADO_OR, EstadoOR } from '../../../types/or';
import { MAPA_ICONOS } from '../../Inventario/TabTipos';
import estilos from './CalendarioPlanes.module.css';

interface CalendarioPlanesProps {
  eventos: EventoCalendarioPreventivo[];
  planes: PlanPreventivo[];
  alSeleccionarPlan: (plan: PlanPreventivo) => void;
}

const DIAS_SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

const formatearFechaCompleta = (fechaIso: string): string => {
  const partes = fechaIso.split('T')[0].split('-');
  if (partes.length !== 3) return fechaIso;
  const anioNum = parseInt(partes[0], 10);
  const mesNum = parseInt(partes[1], 10) - 1;
  const diaNum = parseInt(partes[2], 10);
  const fecha = new Date(anioNum, mesNum, diaNum, 12, 0, 0);

  const raw = fecha.toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
};

export const CalendarioPlanes: React.FC<CalendarioPlanesProps> = ({
  eventos,
  planes,
  alSeleccionarPlan,
}) => {
  const [mesActual, setMesActual] = useState<Date>(() => {
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  });

  const [eventosModal, setEventosModal] = useState<EventoCalendarioPreventivo[] | null>(null);
  const [indiceEventoModal, setIndiceEventoModal] = useState<number>(0);
  const [modoModal, setModoModal] = useState<'lista' | 'detalle'>('detalle');

  const anio = mesActual.getFullYear();
  const mes = mesActual.getMonth();

  const diasEnMes = new Date(anio, mes + 1, 0).getDate();
  const primerDiaSemana = (new Date(anio, mes, 1).getDay() + 6) % 7; // Lunes = 0

  const celdas: (number | null)[] = [];
  for (let i = 0; i < primerDiaSemana; i++) celdas.push(null);
  for (let d = 1; d <= diasEnMes; d++) celdas.push(d);
  while (celdas.length % 7 !== 0) celdas.push(null);

  const irMesAnterior = () => {
    setMesActual(new Date(anio, mes - 1, 1));
  };

  const irMesSiguiente = () => {
    setMesActual(new Date(anio, mes + 1, 1));
  };

  const etiquetaMes = (() => {
    const raw = mesActual.toLocaleDateString('es-AR', {
      month: 'long',
      year: 'numeric',
    });
    const limpia = raw.replace(/\bDe\b/g, 'de');
    return limpia.charAt(0).toUpperCase() + limpia.slice(1);
  })();

  const hoy = new Date();
  const esMesActual =
    hoy.getFullYear() === anio && hoy.getMonth() === mes;

  const obtenerEventosDia = (dia: number | null): EventoCalendarioPreventivo[] => {
    if (!dia) return [];
    const mesStr = String(mes + 1).padStart(2, '0');
    const diaStr = String(dia).padStart(2, '0');
    const fechaEsperada = `${anio}-${mesStr}-${diaStr}`;

    return eventos.filter((ev) => ev.fecha.split('T')[0] === fechaEsperada);
  };

  const abrirListaDia = (lista: EventoCalendarioPreventivo[]) => {
    setEventosModal(lista);
    setIndiceEventoModal(0);
    setModoModal('lista');
  };

  const abrirDetalleEvento = (lista: EventoCalendarioPreventivo[], indice: number) => {
    setEventosModal(lista);
    setIndiceEventoModal(indice);
    setModoModal('detalle');
  };

  const cerrarModal = () => {
    setEventosModal(null);
    setIndiceEventoModal(0);
    setModoModal('detalle');
  };

  const irAnteriorEvento = () => {
    if (indiceEventoModal > 0) {
      setIndiceEventoModal((prev) => prev - 1);
    }
  };

  const irSiguienteEvento = () => {
    if (eventosModal && indiceEventoModal < eventosModal.length - 1) {
      setIndiceEventoModal((prev) => prev + 1);
    }
  };

  const eventoActual = eventosModal ? eventosModal[indiceEventoModal] : null;
  const planAsociado = eventoActual
    ? planes.find((p) => p.id === eventoActual.planId)
    : null;

  const manejarVerPlan = () => {
    if (planAsociado) {
      cerrarModal();
      alSeleccionarPlan(planAsociado);
    }
  };

  const obtenerClaseMarcador = (ev: EventoCalendarioPreventivo) => {
    if (ev.tipo === 'programado') {
      return estilos.marcadorProgramado;
    }
    if (ev.orEstado === 4) {
      return estilos.marcadorORPendiente;
    }
    if (ev.orEstado === 1) {
      return estilos.marcadorORCerrada;
    }
    return estilos.marcadorORAbierta;
  };

  const obtenerTituloMarcador = (ev: EventoCalendarioPreventivo) => {
    if (ev.tipo === 'programado') {
      return `Programado: ${ev.equipoNombre} — ${ev.planTitulo}`;
    }
    const estadoTxt =
      ev.orEstado !== undefined && ev.orEstado !== null
        ? MAPA_ESTADO_OR[ev.orEstado as EstadoOR] || 'Abierta'
        : 'Abierta';
    return `OR #${ev.orId} (${estadoTxt}): ${ev.equipoNombre} — ${ev.planTitulo}`;
  };

  return (
    <div className={estilos.contenedorCalendario}>
      {/* Navegación del mes */}
      <div className={estilos.cabeceraMes}>
        <button
          type="button"
          className={estilos.botonNavegacion}
          onClick={irMesAnterior}
          title="Mes anterior"
          aria-label="Mes anterior"
        >
          <ChevronLeft size={14} />
        </button>

        <span className={estilos.tituloMes}>{etiquetaMes}</span>

        <button
          type="button"
          className={estilos.botonNavegacion}
          onClick={irMesSiguiente}
          title="Mes siguiente"
          aria-label="Mes siguiente"
        >
          <ChevronRight size={14} />
        </button>
      </div>

      {/* Días de la semana */}
      <div className={estilos.gridSemana}>
        {DIAS_SEMANA.map((d, idx) => (
          <div key={idx} className={estilos.diaSemana}>
            {d}
          </div>
        ))}
      </div>

      {/* Celdas del calendario */}
      <div className={estilos.gridDias}>
        {celdas.map((dia, idx) => {
          if (dia === null) {
            return (
              <div
                key={`vacia-${idx}`}
                className={`${estilos.celdaDia} ${estilos.celdaDiaVacia}`}
              />
            );
          }

          const ocurrencias = obtenerEventosDia(dia);
          const tieneEventos = ocurrencias.length > 0;
          const visibles = ocurrencias.slice(0, 3);
          const exceso = ocurrencias.length - visibles.length;
          const esHoy = esMesActual && hoy.getDate() === dia;

          return (
            <div
              key={`dia-${dia}`}
              className={`${estilos.celdaDia} ${tieneEventos ? estilos.celdaConEventos : ''}`}
            >
              <span
                className={`${estilos.numeroDia} ${
                  tieneEventos ? estilos.numeroDiaConEventos : ''
                } ${esHoy ? estilos.numeroDiaHoy : ''}`}
              >
                {dia}
              </span>

              <div className={estilos.contenedorMarcadores}>
                {visibles.map((ev, evIdx) => {
                  const IconoTipo =
                    ev.tipoEquipoIcono && MAPA_ICONOS[ev.tipoEquipoIcono]
                      ? MAPA_ICONOS[ev.tipoEquipoIcono]
                      : ev.tipo === 'programado'
                      ? Clock
                      : Repeat;

                  const titulo = obtenerTituloMarcador(ev);

                  return (
                    <button
                      key={ev.id}
                      type="button"
                      className={`${estilos.marcadorEvento} ${obtenerClaseMarcador(ev)}`}
                      title={titulo}
                      aria-label={titulo}
                      onClick={() => abrirDetalleEvento(ocurrencias, evIdx)}
                    >
                      <IconoTipo size={12} strokeWidth={2.2} />
                    </button>
                  );
                })}

                {exceso > 0 && (
                  <button
                    type="button"
                    className={estilos.marcadorExceso}
                    title={`Ver todos los ${ocurrencias.length} mantenimientos de esta fecha`}
                    aria-label={`Ver todos los ${ocurrencias.length} mantenimientos de esta fecha`}
                    onClick={() => abrirListaDia(ocurrencias)}
                  >
                    +{exceso}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Leyenda explicativa de estados */}
      <div className={estilos.barraLeyenda}>
        <div className={estilos.itemLeyenda}>
          <span className={`${estilos.indicadorLeyenda} ${estilos.indicadorProgramado}`} />
          <span>Programado en cronograma</span>
        </div>
        <div className={estilos.itemLeyenda}>
          <span className={`${estilos.indicadorLeyenda} ${estilos.indicadorPendiente}`} />
          <span>OR Pendiente de asignación</span>
        </div>
        <div className={estilos.itemLeyenda}>
          <span className={`${estilos.indicadorLeyenda} ${estilos.indicadorAbierta}`} />
          <span>OR Abierta / En curso</span>
        </div>
        <div className={estilos.itemLeyenda}>
          <span className={`${estilos.indicadorLeyenda} ${estilos.indicadorCerrada}`} />
          <span>OR Completada</span>
        </div>
      </div>

      {/* Modal de Agenda / Mantenimientos del Día */}
      {eventosModal && eventosModal.length > 0 && (
        <div className={estilos.overlayModal} onClick={cerrarModal}>
          <div
            className={estilos.contenedorModal}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            {modoModal === 'lista' ? (
              <>
                {/* Cabecera Modo Lista de Mantenimientos del Día */}
                <div className={estilos.cabeceraModal}>
                  <div className={estilos.tituloModalContenedor}>
                    <div className={estilos.iconoModalTipo}>
                      <CalendarIcon size={16} strokeWidth={2.2} />
                    </div>
                    <div>
                      <div className={estilos.tituloModalTexto}>
                        Mantenimientos del día
                      </div>
                      <div className={estilos.subtituloModalTexto}>
                        {formatearFechaCompleta(eventosModal[0].fecha)} · {eventosModal.length} equipo{eventosModal.length !== 1 ? 's' : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={estilos.botonCerrarModal}
                    onClick={cerrarModal}
                    title="Cerrar"
                    aria-label="Cerrar modal"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Cuerpo Modo Lista */}
                <div className={estilos.cuerpoModal}>
                  <div className={estilos.listaEventosDia}>
                    {eventosModal.map((ev, idx) => {
                      const IconoTipo =
                        ev.tipoEquipoIcono && MAPA_ICONOS[ev.tipoEquipoIcono]
                          ? MAPA_ICONOS[ev.tipoEquipoIcono]
                          : ev.tipo === 'programado'
                          ? Clock
                          : Wrench;

                      return (
                        <button
                          key={ev.id}
                          type="button"
                          className={estilos.tarjetaItemDia}
                          onClick={() => {
                            setIndiceEventoModal(idx);
                            setModoModal('detalle');
                          }}
                        >
                          <div className={estilos.itemDiaIzquierda}>
                            <div className={estilos.iconoItemDia}>
                              <IconoTipo size={16} strokeWidth={2.2} />
                            </div>
                            <div className={estilos.infoItemDia}>
                              <span className={estilos.nombreEquipoItem}>
                                {ev.equipoNombre}
                              </span>
                              <span className={estilos.subInfoItem}>
                                {ev.planTitulo}
                                {ev.equipoModelo ? ` · ${ev.equipoModelo}` : ''}
                              </span>
                            </div>
                          </div>

                          <div className={estilos.itemDiaDerecha}>
                            {ev.tipo === 'programado' ? (
                              <span className={estilos.badgeEstadoProgramado}>
                                <Clock size={11} />
                                Programado
                              </span>
                            ) : (
                              <span className={estilos.badgeEstadoOR}>
                                <FileText size={11} />
                                {`OR #${ev.orId ?? ''} — ${
                                  ev.orEstado !== undefined && ev.orEstado !== null
                                    ? MAPA_ESTADO_OR[ev.orEstado as EstadoOR] || 'Abierta'
                                    : 'Abierta'
                                }`}
                              </span>
                            )}
                            <ChevronRight size={15} className={estilos.chevronItemDia} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Pie Modo Lista */}
                <div className={estilos.pieModal}>
                  <button
                    type="button"
                    className={estilos.botonSecundarioModal}
                    onClick={cerrarModal}
                  >
                    Cerrar
                  </button>
                </div>
              </>
            ) : (
              <>
                {/* Cabecera Modo Detalle */}
                <div className={estilos.cabeceraModal}>
                  <div className={estilos.tituloModalContenedor}>
                    <div className={estilos.iconoModalTipo}>
                      {(() => {
                        const Icono =
                          eventoActual?.tipoEquipoIcono &&
                          MAPA_ICONOS[eventoActual.tipoEquipoIcono]
                            ? MAPA_ICONOS[eventoActual.tipoEquipoIcono]
                            : Wrench;
                        return <Icono size={16} strokeWidth={2.2} />;
                      })()}
                    </div>
                    <div>
                      <div className={estilos.tituloModalTexto}>
                        {eventoActual?.equipoNombre}
                      </div>
                      <div className={estilos.subtituloModalTexto}>
                        {eventoActual?.tipoEquipoNombre}
                        {eventoActual?.equipoModelo ? ` · ${eventoActual.equipoModelo}` : ''}
                        {eventoActual?.equipoCodigo ? ` (${eventoActual.equipoCodigo})` : ''}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className={estilos.botonCerrarModal}
                    onClick={cerrarModal}
                    title="Cerrar"
                    aria-label="Cerrar modal"
                  >
                    <X size={16} />
                  </button>
                </div>

                {/* Cuerpo Modo Detalle */}
                <div className={estilos.cuerpoModal}>
                  {eventosModal.length > 1 && (
                    <div className={estilos.selectorEventosDia}>
                      <span className={estilos.textoSelectorEventos}>
                        Mantenimiento {indiceEventoModal + 1} de {eventosModal.length} en este día
                      </span>
                      <div className={estilos.botonesSelector}>
                        <button
                          type="button"
                          className={estilos.botonVerTodosEnCabecera}
                          onClick={() => setModoModal('lista')}
                          title="Ver lista completa del día"
                        >
                          <ListIcon size={12} />
                          Ver todos ({eventosModal.length})
                        </button>
                        <button
                          type="button"
                          className={estilos.botonPaginador}
                          onClick={irAnteriorEvento}
                          disabled={indiceEventoModal === 0}
                          title="Mantenimiento anterior"
                        >
                          <ChevronLeft size={13} />
                        </button>
                        <button
                          type="button"
                          className={estilos.botonPaginador}
                          onClick={irSiguienteEvento}
                          disabled={indiceEventoModal === eventosModal.length - 1}
                          title="Mantenimiento siguiente"
                        >
                          <ChevronRight size={13} />
                        </button>
                      </div>
                    </div>
                  )}

                  <div className={estilos.filaInfoModal}>
                    <span className={estilos.etiquetaModal}>Estado</span>
                    <span className={estilos.valorModal}>
                      {eventoActual?.tipo === 'programado' ? (
                        <span className={estilos.badgeEstadoProgramado}>
                          <Clock size={12} />
                          Programado en cronograma
                        </span>
                      ) : (
                        <span className={estilos.badgeEstadoOR}>
                          <FileText size={12} />
                          {`OR #${eventoActual?.orId ?? ''} — ${
                            eventoActual?.orEstado !== undefined &&
                            eventoActual?.orEstado !== null
                              ? MAPA_ESTADO_OR[eventoActual.orEstado as EstadoOR] || 'Abierta'
                              : 'Abierta'
                          }`}
                        </span>
                      )}
                    </span>
                  </div>

                  <div className={estilos.filaInfoModal}>
                    <span className={estilos.etiquetaModal}>Fecha</span>
                    <span className={estilos.valorModal}>
                      {eventoActual ? formatearFechaCompleta(eventoActual.fecha) : ''}
                    </span>
                  </div>

                  <div className={estilos.filaInfoModal}>
                    <span className={estilos.etiquetaModal}>Plan preventivo</span>
                    <span className={estilos.valorModal}>
                      {eventoActual?.planTitulo} (cada {eventoActual?.planPeriodoMeses}{' '}
                      {eventoActual?.planPeriodoMeses === 1 ? 'mes' : 'meses'})
                    </span>
                  </div>

                  <div className={estilos.filaInfoModal}>
                    <span className={estilos.etiquetaModal}>Equipo</span>
                    <span className={estilos.valorModal}>
                      {eventoActual?.equipoNombre}
                    </span>
                  </div>

                  <div className={estilos.bloqueTareasModal}>
                    <div className={estilos.tituloTareasModal}>
                      Tareas del mantenimiento ({eventoActual?.tareas?.length || 0})
                    </div>
                    {eventoActual?.tareas && eventoActual.tareas.length > 0 ? (
                      <ul className={estilos.listaTareasModal}>
                        {eventoActual.tareas.map((tarea, i) => (
                          <li key={i} className={estilos.tareaItemModal}>
                            <span className={estilos.tareaBulletModal} />
                            <span>{tarea}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className={estilos.subtituloModalTexto}>
                        Sin tareas especificadas en el plan.
                      </div>
                    )}
                  </div>
                </div>

                {/* Pie Modo Detalle */}
                <div className={estilos.pieModal}>
                  {eventosModal.length > 1 && (
                    <button
                      type="button"
                      className={estilos.botonSecundarioModal}
                      onClick={() => setModoModal('lista')}
                    >
                      <ArrowLeft size={13} />
                      Volver a la lista
                    </button>
                  )}
                  <button
                    type="button"
                    className={estilos.botonSecundarioModal}
                    onClick={cerrarModal}
                  >
                    Cerrar
                  </button>
                  {planAsociado && (
                    <button
                      type="button"
                      className={estilos.botonAccionModal}
                      onClick={manejarVerPlan}
                    >
                      <Layers size={13} />
                      Ver Ficha del Plan
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
