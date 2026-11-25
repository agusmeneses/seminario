import React, { useState, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Repeat,
  Wrench,
  Clock,
  X,
} from 'lucide-react';
import {
  PlanPreventivo,
  EventoCalendarioPreventivo,
} from '../../../types/planPreventivo';
import { MAPA_ESTADO_OR, EstadoOR } from '../../../types/or';
import { MAPA_ICONOS } from '../../Inventario/TabTipos';
import { Avatar, obtenerIniciales } from '../../../components/Avatar';
import { formatearPeriodo } from './utilsPlanes';
import estilos from './CalendarioPlanes.module.css';

interface CalendarioPlanesProps {
  eventos: EventoCalendarioPreventivo[];
  planes?: PlanPreventivo[];
  alSeleccionarPlan?: (plan: PlanPreventivo) => void;
  alSeleccionarOR?: (orId: number) => void;
}

const DIAS_SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
const LIMITE_EVENTOS_VISIBLES = 8;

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
  alSeleccionarOR,
}) => {
  const [mesActual, setMesActual] = useState<Date>(() => {
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  });

  const [modalDiaConfig, setModalDiaConfig] = useState<{
    fecha: string;
    soloProgramados: boolean;
    idsFallback: string[];
  } | null>(null);
  const [indiceEventoModal, setIndiceEventoModal] = useState<number>(0);
  const [diasExpandidos, setDiasExpandidos] = useState<Set<number>>(new Set());

  const eventosModal = useMemo<EventoCalendarioPreventivo[] | null>(() => {
    if (!modalDiaConfig) return null;
    if (modalDiaConfig.soloProgramados) {
      const delDia = eventos.filter(
        (e) => e.tipo === 'programado' && e.fecha.split('T')[0] === modalDiaConfig.fecha
      );
      return delDia.length > 0 ? delDia : null;
    }
    const porIds = modalDiaConfig.idsFallback
      .map((id) => eventos.find((e) => e.id === id))
      .filter((e): e is EventoCalendarioPreventivo => Boolean(e));
    return porIds.length > 0 ? porIds : null;
  }, [modalDiaConfig, eventos]);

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
    setDiasExpandidos(new Set());
  };

  const irMesSiguiente = () => {
    setMesActual(new Date(anio, mes + 1, 1));
    setDiasExpandidos(new Set());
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

  const alternarExpansionDia = (dia: number, e: React.MouseEvent) => {
    e.stopPropagation();
    setDiasExpandidos((prev) => {
      const nuevo = new Set(prev);
      if (nuevo.has(dia)) {
        nuevo.delete(dia);
      } else {
        nuevo.add(dia);
      }
      return nuevo;
    });
  };

  const manejarClicMarcador = (
    ev: EventoCalendarioPreventivo,
    ocurrencias: EventoCalendarioPreventivo[]
  ) => {
    if (ev.tipo !== 'programado' && ev.orId && alSeleccionarOR) {
      alSeleccionarOR(ev.orId);
      return;
    }
    const soloProgramados = ocurrencias.filter((o) => o.tipo === 'programado');
    const idx = soloProgramados.findIndex((o) => o.id === ev.id);
    setModalDiaConfig({
      fecha: ev.fecha.split('T')[0],
      soloProgramados: soloProgramados.length > 0,
      idsFallback: soloProgramados.length > 0 ? [] : [ev.id],
    });
    setIndiceEventoModal(idx >= 0 ? idx : 0);
  };

  const cerrarModal = () => {
    setModalDiaConfig(null);
    setIndiceEventoModal(0);
  };

  const indiceModalSeguro = eventosModal
    ? Math.min(indiceEventoModal, Math.max(0, eventosModal.length - 1))
    : 0;

  const irAnteriorEvento = () => {
    if (indiceModalSeguro > 0) {
      setIndiceEventoModal(indiceModalSeguro - 1);
    }
  };

  const irSiguienteEvento = () => {
    if (eventosModal && indiceModalSeguro < eventosModal.length - 1) {
      setIndiceEventoModal(indiceModalSeguro + 1);
    }
  };

  const eventoActual = eventosModal ? eventosModal[indiceModalSeguro] : null;

  const obtenerClaseMarcador = (ev: EventoCalendarioPreventivo) => {
    if (ev.tipo === 'programado') {
      return estilos.marcadorProgramado;
    }
    if (ev.orEstado === 4) {
      return estilos.marcadorORPendiente;
    }
    if (ev.orEstado === 2) {
      return estilos.marcadorORSuspendida;
    }
    if (ev.orEstado === 5) {
      return estilos.marcadorORRevision;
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
          const estaExpandido = diasExpandidos.has(dia);
          const debeLimitar = ocurrencias.length > LIMITE_EVENTOS_VISIBLES;
          const limiteCorte = LIMITE_EVENTOS_VISIBLES - 1;
          const visibles = estaExpandido || !debeLimitar ? ocurrencias : ocurrencias.slice(0, limiteCorte);
          const exceso = debeLimitar ? ocurrencias.length - limiteCorte : 0;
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
                {visibles.map((ev) => {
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
                      onClick={() => manejarClicMarcador(ev, ocurrencias)}
                    >
                      <IconoTipo size={12} strokeWidth={2.2} />
                    </button>
                  );
                })}

                {!estaExpandido && exceso > 0 && (
                  <button
                    type="button"
                    className={estilos.marcadorExceso}
                    title={`Ver todas las ${ocurrencias.length} badges de este día`}
                    aria-label={`Ver todas las ${ocurrencias.length} badges de este día`}
                    onClick={(e) => alternarExpansionDia(dia, e)}
                  >
                    +{exceso}
                  </button>
                )}

                {estaExpandido && exceso > 0 && (
                  <button
                    type="button"
                    className={estilos.marcadorColapsar}
                    title="Mostrar menos badges"
                    aria-label="Mostrar menos badges"
                    onClick={(e) => alternarExpansionDia(dia, e)}
                  >
                    −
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
          <span>OR Abierta</span>
        </div>
        <div className={estilos.itemLeyenda}>
          <span className={`${estilos.indicadorLeyenda} ${estilos.indicadorSuspendida}`} />
          <span>OR Suspendida</span>
        </div>
        <div className={estilos.itemLeyenda}>
          <span className={`${estilos.indicadorLeyenda} ${estilos.indicadorRevision}`} />
          <span>OR en Revisión</span>
        </div>
        <div className={estilos.itemLeyenda}>
          <span className={`${estilos.indicadorLeyenda} ${estilos.indicadorCerrada}`} />
          <span>OR Cerrada</span>
        </div>
      </div>

      {/* Modal Detalle de Mantenimiento al hacer clic en cualquier badge */}
      {eventoActual && (
        <div className={estilos.overlayModal} onClick={cerrarModal}>
          <div
            className={estilos.contenedorModal}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
          >
            <div className={estilos.cabeceraModal}>
              <div className={estilos.tituloModalContenedor}>
                <div className={estilos.iconoModalTipo}>
                  {(() => {
                    const Icono =
                      eventoActual.tipoEquipoIcono &&
                      MAPA_ICONOS[eventoActual.tipoEquipoIcono]
                        ? MAPA_ICONOS[eventoActual.tipoEquipoIcono]
                        : Wrench;
                    return <Icono size={16} strokeWidth={2.2} />;
                  })()}
                </div>
                <div>
                  <div className={estilos.tituloModalTexto}>
                    {eventoActual.equipoNombre}
                  </div>
                  <div className={estilos.subtituloModalTexto}>
                    {eventoActual.tipoEquipoNombre}
                    {eventoActual.equipoModelo ? ` · ${eventoActual.equipoModelo}` : ''}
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

            <div className={estilos.cuerpoModal}>
              {eventosModal && eventosModal.length > 1 && (
                <div className={estilos.selectorEventosDia}>
                  <span className={estilos.textoSelectorEventos}>
                    Mantenimiento {indiceModalSeguro + 1} de {eventosModal.length} en este día
                  </span>
                  <div className={estilos.botonesSelector}>
                    <button
                      type="button"
                      className={estilos.botonPaginador}
                      onClick={irAnteriorEvento}
                      disabled={indiceModalSeguro === 0}
                      title="Mantenimiento anterior"
                    >
                      <ChevronLeft size={13} />
                    </button>
                    <button
                      type="button"
                      className={estilos.botonPaginador}
                      onClick={irSiguienteEvento}
                      disabled={indiceModalSeguro === eventosModal.length - 1}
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
                  <span className={estilos.badgeEstadoProgramado}>
                    <Clock size={12} />
                    Programado en cronograma
                  </span>
                </span>
              </div>

              <div className={estilos.filaInfoModal}>
                <span className={estilos.etiquetaModal}>Fecha</span>
                <span className={estilos.valorModal}>
                  {formatearFechaCompleta(eventoActual.fecha)}
                </span>
              </div>

              <div className={estilos.filaInfoModal}>
                <span className={estilos.etiquetaModal}>Plan preventivo</span>
                <span className={estilos.valorModal}>
                  Plan #{eventoActual.planId} - {eventoActual.planTitulo}
                </span>
              </div>

              <div className={estilos.filaInfoModal}>
                <span className={estilos.etiquetaModal}>Periodicidad</span>
                <span className={estilos.valorModal}>
                  {formatearPeriodo(eventoActual.planPeriodoMeses)}
                </span>
              </div>

              <div className={estilos.filaInfoModal}>
                <span className={estilos.etiquetaModal}>Equipo</span>
                <span className={estilos.valorModal}>
                  {eventoActual.equipoNombre}
                </span>
              </div>

              <div className={estilos.bloqueTareasModal}>
                <div className={estilos.tituloTareasModal}>
                  Tareas del mantenimiento ({eventoActual.tareas?.length || 0})
                </div>
                {eventoActual.tareas && eventoActual.tareas.length > 0 ? (
                  <ul className={estilos.listaTareasModal}>
                    {eventoActual.tareas.map((tarea, i) => {
                      const esTecnico = tarea.tipo === 'Técnico';
                      const tieneAsignado =
                        tarea.tipo !== 'Sin asignar' &&
                        Boolean(tarea.asignadoNombre) &&
                        tarea.asignadoNombre !== 'Sin asignar' &&
                        (Boolean(tarea.tecLeg) || Boolean(tarea.empexCuit));

                      return (
                        <li key={tarea.targenplanId || i} className={estilos.tareaItemModal}>
                          <div className={estilos.tareaInfoModal}>
                            <span className={estilos.tareaBulletModal} />
                            <span className={estilos.tareaNombreModal}>{tarea.nombreTarea}</span>
                          </div>

                          <div className={estilos.tareaAsignadoModal}>
                            {tieneAsignado ? (
                              <>
                                <Avatar
                                  initials={obtenerIniciales(tarea.asignadoNombre)}
                                  size={18}
                                  tipo={esTecnico ? 'tecnico' : 'empresa'}
                                  title={tarea.asignadoNombre}
                                  urlImagen={tarea.asignadoFoto}
                                />
                                <span
                                  className={estilos.asignadoTextoModal}
                                  title={tarea.asignadoNombre}
                                >
                                  {tarea.asignadoNombre}
                                </span>
                              </>
                            ) : (
                              <span className={estilos.sinAsignarBadgeModal}>Sin asignar</span>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className={estilos.subtituloModalTexto}>
                    Sin tareas especificadas en el plan.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
