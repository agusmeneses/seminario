import React from 'react';
import {
  ChevronDown,
  Calendar,
  ListChecks,
  Check,
  Pause,
  X,
  User,
  Building2,
  FileText,
  AlertTriangle,
  Layers,
  ExternalLink,
} from 'lucide-react';
import { OR, EstadoOR, PrioridadOR, MAPA_ESTADO_OR, MAPA_PRIORIDAD_OR } from '../types/or';
import { MAPA_ICONOS_ESPECIALIDADES } from '../utils/iconosEspecialidades';
import estilos from './TarjetaHistorialOREquipo.module.css';

export interface PropiedadesTarjetaHistorialOREquipo {
  orden: OR;
  estaDesplegada: boolean;
  alAlternarDespliegue: () => void;
  alNavegarAOR?: (orId: string) => void;
}

const formatoFecha = (fechaISO?: string | null): string => {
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

const MAPA_CLASE_ESTADO: Record<EstadoOR, string> = {
  0: estilos.estadoAbierta,
  1: estilos.estadoCerrada,
  2: estilos.estadoSuspendida,
  3: estilos.estadoCancelada,
  4: estilos.estadoAbierta,
  5: estilos.estadoRevision,
};

const MAPA_CLASE_PRIORIDAD: Record<PrioridadOR, string> = {
  0: estilos.prioridadBaja,
  1: estilos.prioridadMedia,
  2: estilos.prioridadAlta,
};

export const TarjetaHistorialOREquipo: React.FC<PropiedadesTarjetaHistorialOREquipo> = ({
  orden,
  estaDesplegada,
  alAlternarDespliegue,
  alNavegarAOR,
}) => {
  const esPreventivo = Boolean(orden.plmn_id);
  const estadoClase = MAPA_CLASE_ESTADO[orden.estado] || estilos.estadoAbierta;
  const estadoEtiqueta = MAPA_ESTADO_OR[orden.estado] || 'Abierta';
  const prioridadClase = MAPA_CLASE_PRIORIDAD[orden.prioridad] || estilos.prioridadMedia;
  const prioridadEtiqueta = MAPA_PRIORIDAD_OR[orden.prioridad] || 'Media';

  // Tareas activas
  const tareas = (orden.Linea_Tarea || []).filter((t) => t.LINTAR_activo !== false);
  const totalTareas = tareas.length;
  const tareasCompletadas = tareas.filter((t) => t.LINTAR_estado === 3).length;
  const progresoPct = totalTareas > 0 ? Math.round((tareasCompletadas / totalTareas) * 100) : 0;

  // Fallas activas
  const fallas = (orden.FallaOR || []).filter((f) => f.FAOR_activo !== false);

  // Título de la card cerrada: "Orden #nnn: Mantenimiento correctivo" (o preventivo)
  const nroOR = String(orden.or_id).padStart(3, '0');
  const tituloCard = esPreventivo
    ? `Orden #${nroOR}: Mantenimiento preventivo${orden.plmn_id ? ` (Plan #${orden.plmn_id})` : ''}`
    : `Orden #${nroOR}: Mantenimiento correctivo`;
  const tituloCardMovil = `Orden #${nroOR}`;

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
        title={estaDesplegada ? 'Ocultar detalles de la orden' : 'Ver detalles de la orden'}
      >
        <div className={estilos.filaPrincipal}>
          <div className={estilos.columnaInfo}>
            {alNavegarAOR ? (
              <button
                type="button"
                className={estilos.tituloCardLink}
                onClick={(e) => {
                  e.stopPropagation();
                  alNavegarAOR(orden.or_id);
                }}
                title={`Ir a la Orden #${nroOR} en la vista de Órdenes de Reparación`}
              >
                <span className={`${estilos.textoTituloLink} ${estilos.tituloSoloEscritorio}`}>
                  {tituloCard}
                </span>
                <span className={`${estilos.textoTituloLink} ${estilos.tituloSoloMovil}`}>
                  {tituloCardMovil}
                </span>
                <ExternalLink size={13} className={estilos.iconoLinkOR} />
              </button>
            ) : (
              <>
                <h3 className={`${estilos.tituloCard} ${estilos.tituloSoloEscritorio}`} title={tituloCard}>
                  {tituloCard}
                </h3>
                <h3 className={`${estilos.tituloCard} ${estilos.tituloSoloMovil}`} title={tituloCardMovil}>
                  {tituloCardMovil}
                </h3>
              </>
            )}

            <div className={estilos.filaFechas}>
              <span className={estilos.itemFecha}>
                <Calendar size={11} />
                <span>Alta: {formatoFecha(orden.fecha_alta)}</span>
              </span>
              <span className={estilos.separadorPunto}>·</span>
              <span className={estilos.itemFecha}>
                {orden.fecha_fin
                  ? `Fin: ${formatoFecha(orden.fecha_fin)}`
                  : orden.estado === 3
                  ? 'Cancelada'
                  : 'En curso'}
              </span>
            </div>
          </div>

          <div className={estilos.columnaBadgesYChevron}>
            <div className={estilos.grupoBadges}>
              {!esPreventivo && (
                <span className={`${estilos.badgePrioridad} ${prioridadClase}`}>
                  Prioridad {prioridadEtiqueta}
                </span>
              )}

              <span className={`${estilos.badgeEstado} ${estadoClase}`}>
                <span>{estadoEtiqueta}</span>
              </span>
            </div>

            <span className={`${estilos.chevronBoton} ${estaDesplegada ? estilos.chevronRotado : ''}`}>
              <ChevronDown size={18} />
            </span>
          </div>
        </div>
      </div>

      {/* Contenido desplegado hacia abajo */}
      {estaDesplegada && (
        <div className={estilos.cuerpoDesplegado}>
          {/* Tipo de mantenimiento y plan en pantallas pequeñas */}
          <div className={estilos.bloqueTipoMantenimientoMovil}>
            <span className={estilos.badgeTipoMantenimientoMovil}>
              {esPreventivo ? 'Mantenimiento preventivo' : 'Mantenimiento correctivo'}
            </span>
            {esPreventivo && orden.plmn_id && (
              <span className={estilos.badgePlanMovil}>Plan #{orden.plmn_id}</span>
            )}
          </div>

          {/* Descripción del trabajo si existe */}
          {orden.descripcion && (
            <div className={estilos.bloqueDescripcion}>
              <h4 className={estilos.tituloSeccionDesplegada}>
                <FileText size={12} />
                <span>Descripción del trabajo</span>
              </h4>
              <p className={estilos.textoDescripcionCompleta}>
                {orden.descripcion}
              </p>
            </div>
          )}

          {/* Tareas asociadas con barra de progreso */}
          <div className={estilos.seccionTareas}>
            <div className={estilos.cabeceraProgresoTareas}>
              <h4 className={estilos.tituloSeccionDesplegada}>
                <ListChecks size={12} />
                <span>Tareas ({tareasCompletadas}/{totalTareas})</span>
              </h4>
              <span className={estilos.porcentajeTexto}>
                {progresoPct}% completado
              </span>
            </div>

            <progress
              className={estilos.barraProgreso}
              value={progresoPct}
              max={100}
              aria-label={`${progresoPct}% de tareas completadas`}
            />

            <div className={estilos.listaTareasOR}>
              {tareas.length === 0 ? (
                <div className={estilos.textoDescripcionCompleta}>
                  No hay tareas registradas en esta orden.
                </div>
              ) : (
                tareas.map((t, idx) => {
                  const tarGenericaObj = Array.isArray(t.Tarea_Generica)
                    ? t.Tarea_Generica[0]
                    : t.Tarea_Generica;
                  const nombreTarea =
                    tarGenericaObj?.TAR_nombre || (t.TAR_ID ? `Tarea #${t.TAR_ID}` : `Tarea #${idx + 1}`);

                  const espObj = tarGenericaObj?.Especialidad
                    ? Array.isArray(tarGenericaObj.Especialidad)
                      ? tarGenericaObj.Especialidad[0]
                      : tarGenericaObj.Especialidad
                    : null;
                  const espNombre = espObj?.ESP_nombre;
                  const espIconoClave = espObj?.ESP_icono;
                  const IconoEsp =
                    espIconoClave && MAPA_ICONOS_ESPECIALIDADES[espIconoClave]
                      ? MAPA_ICONOS_ESPECIALIDADES[espIconoClave]
                      : Layers;

                  const esCompletada = t.LINTAR_estado === 3;
                  const esEnCurso = t.LINTAR_estado === 1;
                  const esSuspendida = t.LINTAR_estado === 2;
                  const esCancelada = t.LINTAR_estado === 4;

                  let nombreAsignado = 'Sin asignar';
                  let esEmpresa = false;
                  if (t.Tecnico?.TEC_nya) {
                    nombreAsignado = t.Tecnico.TEC_nya;
                  } else if (t.Empresa_Externa?.EMPEX_nombre) {
                    nombreAsignado = t.Empresa_Externa.EMPEX_nombre;
                    esEmpresa = true;
                  } else if (t.TEC_LEG) {
                    nombreAsignado = `Técnico #${t.TEC_LEG}`;
                  } else if (t.EMPEX_CUIT) {
                    nombreAsignado = `Empresa #${t.EMPEX_CUIT}`;
                    esEmpresa = true;
                  }

                  return (
                    <div key={idx} className={estilos.itemTareaOR}>
                      <div className={estilos.itemTareaFilaPrincipal}>
                        <div className={estilos.itemTareaIzquierda}>
                          <div
                            className={`${estilos.iconoEstadoTarea} ${
                              esCompletada
                                ? estilos.iconoEstadoCompletada
                                : esEnCurso
                                ? estilos.iconoEstadoEnCurso
                                : esSuspendida
                                ? estilos.iconoEstadoSuspendida
                                : esCancelada
                                ? estilos.iconoEstadoCancelada
                                : estilos.iconoEstadoPendiente
                            }`}
                            title={
                              esCompletada
                                ? 'Completada'
                                : esEnCurso
                                ? 'En curso'
                                : esSuspendida
                                ? 'Suspendida'
                                : esCancelada
                                ? 'Cancelada'
                                : 'Pendiente'
                            }
                          >
                            {esCompletada && <Check size={11} strokeWidth={2.5} />}
                            {esSuspendida && <Pause size={10} />}
                            {esCancelada && <X size={11} />}
                          </div>

                          <span
                            className={`${estilos.nombreTarea} ${
                              esCompletada ? estilos.nombreTareaCompletada : ''
                            }`}
                          >
                            {nombreTarea}
                          </span>
                        </div>

                        <div className={estilos.itemTareaDerecha}>
                          {espNombre && (
                            <span className={estilos.badgeEspecialidad}>
                              <IconoEsp size={10} />
                              <span>{espNombre}</span>
                            </span>
                          )}

                          <span className={estilos.badgeAsignado} title={`Asignado a: ${nombreAsignado}`}>
                            {esEmpresa ? <Building2 size={10} /> : <User size={10} />}
                            <span>{nombreAsignado}</span>
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Fallas asociadas sin descripción */}
          {!esPreventivo && fallas.length > 0 && (
            <div className={estilos.seccionFallas}>
              <h4 className={estilos.tituloSeccionDesplegada}>
                <AlertTriangle size={12} />
                <span>Fallas asociadas ({fallas.length})</span>
              </h4>

              <div className={estilos.grillaFallas}>
                {fallas.map((f, i) => {
                  const fNombre = f.Falla?.FA_nombre || `Falla #${f.FA_ID}`;
                  return (
                    <div key={i} className={estilos.chipFalla}>
                      <AlertTriangle size={12} className={estilos.iconoFalla} />
                      <span className={estilos.nombreFalla}>{fNombre}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </article>
  );
};

export default TarjetaHistorialOREquipo;
