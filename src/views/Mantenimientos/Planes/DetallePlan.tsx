import React from 'react';
import { Pencil, Repeat, ListChecks, FileText, X, Trash2 } from 'lucide-react';
import { Modal } from '../../../components/Modal';
import { BotonAccion } from '../../../components/BotonAccion';
import { Avatar, obtenerIniciales } from '../../../components/Avatar';
import { PlanPreventivo } from '../../../types/planPreventivo';
import { formatearPeriodo } from './utilsPlanes';
import { MAPA_ICONOS } from '../../Inventario/TabTipos';
import estilos from './DetallePlan.module.css';

interface DetallePlanProps {
  plan: PlanPreventivo | null;
  alCerrar: () => void;
  alEditar: (plan: PlanPreventivo) => void;
  alInhabilitar?: (plan: PlanPreventivo) => void;
}

const formatearFechaCorta = (fechaIso?: string): string => {
  if (!fechaIso) return '-';
  const partes = fechaIso.split('T')[0].split('-');
  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}/${partes[0]}`;
  }
  return fechaIso;
};

export const DetallePlan: React.FC<DetallePlanProps> = ({
  plan,
  alCerrar,
  alEditar,
  alInhabilitar,
}) => {
  if (!plan) return null;

  const IconoTipo =
    plan.tipoEquipoIcono && MAPA_ICONOS[plan.tipoEquipoIcono]
      ? MAPA_ICONOS[plan.tipoEquipoIcono]
      : Repeat;

  return (
    <Modal
      estaAbierto={Boolean(plan)}
      alCerrar={alCerrar}
      anchoMaximo="720px"
      className={estilos.contenedorModal}
      ariaLabelledby="tituloDetallePlan"
      cerrarAlClicFuera
    >
      {/* Header estilo talón idéntico a ModalTareasOR */}
      <div className={estilos.ticketHeader}>
        <div className={estilos.ticketNumberBlock}>
          <div className={estilos.ticketNumberLabel}>PLAN N.º</div>
          <div className={estilos.ticketNumberValue}>
            {String(plan.id).padStart(3, '0')}
          </div>
        </div>

        <div className={estilos.ticketDivider} />

        <div className={estilos.ticketInfo}>
          <div className={estilos.ticketType}>
            <IconoTipo size={12} strokeWidth={2} />
            <span>{plan.tipoEquipoNombre.toUpperCase()}</span>
          </div>
          <h2
            id="tituloDetallePlan"
            className={estilos.ticketTitle}
            title={plan.titulo || plan.descripcion}
          >
            {plan.titulo || plan.descripcion}
          </h2>
          <div className={estilos.filaAutorHeader}>
            <span className={estilos.etiquetaAutorInline}>CREADO POR:</span>
            <span
              className={estilos.valorAutorInline}
              title={plan.creadoPor || 'Administrador'}
            >
              {plan.creadoPor || 'Administrador'}
            </span>
          </div>
        </div>

        <div className={estilos.columnaDerechaHeader}>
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

      {/* Cuerpo del modal con descripción, grilla y tareas */}
      <div className={estilos.modalBody}>
        {/* Duración del plan */}
        <div className={estilos.filaBadgesCuerpo}>
          <div className={estilos.badgePeriodo}>
            {formatearPeriodo(plan.periodoMeses).toUpperCase()}
          </div>
        </div>

        {/* Descripción */}
        <div className={estilos.seccionDescripcionFila}>
          <div className={estilos.columnaDescripcion}>
            <div className={estilos.sectionHeader}>
              <FileText size={12} />
              <span>DESCRIPCIÓN DEL PLAN</span>
            </div>
            <p className={estilos.descriptionText}>
              {plan.descripcion || 'Sin descripción detallada.'}
            </p>
          </div>
        </div>

        {/* Grilla de metadatos (4 columnas: fecha de alta, periodicidad, equipos afectados, próximo equipo afectado) */}
        <div className={estilos.metaGrid}>
          <div className={estilos.metaColumna}>
            <div className={estilos.metaLabel}>FECHA DE ALTA</div>
            <div className={`${estilos.metaValue} ${estilos.metaValueMono}`}>
              {formatearFechaCorta(plan.fechaInicio || plan.creadoEl)}
            </div>
          </div>
          <div className={estilos.metaColumna}>
            <div className={estilos.metaLabel}>PERIODICIDAD</div>
            <div className={estilos.metaValue}>
              {formatearPeriodo(plan.periodoMeses)}
            </div>
          </div>
          <div className={estilos.metaColumna}>
            <div className={estilos.metaLabel}>EQUIPOS AFECTADOS</div>
            <div className={estilos.metaValue}>
              {plan.equiposAfectadosCount ?? 0}{' '}
              {plan.equiposAfectadosCount === 1 ? 'equipo' : 'equipos'}
            </div>
          </div>
          <div className={estilos.metaColumna}>
            <div className={estilos.metaLabel}>PRÓXIMO EQUIPO AFECTADO</div>
            <div
              className={`${estilos.metaValue} ${estilos.metaValueMono}`}
              title={
                plan.proximoEquipoAfectado
                  ? `${plan.proximoEquipoAfectado.equipoNombre} (${plan.proximoEquipoAfectado.fechaFormateada})`
                  : undefined
              }
            >
              {plan.proximoEquipoAfectado
                ? `${plan.proximoEquipoAfectado.equipoNombre} (${plan.proximoEquipoAfectado.fechaFormateada})`
                : '-'}
            </div>
          </div>
        </div>

        {/* Líneas de tarea asociadas */}
        <div>
          <div className={estilos.tasksHeader}>
            <ListChecks size={12} />
            <span className={estilos.tasksLabel}>TAREAS ASOCIADAS DEL PLAN</span>
            <span className={estilos.tasksCount}>
              {plan.tareas.length}{' '}
              {plan.tareas.length === 1 ? 'tarea' : 'tareas'}
            </span>
          </div>

          <div className={estilos.tasksList}>
            {plan.tareas.length === 0 ? (
              <div className={estilos.emptyTasks}>
                No se han agregado tareas asociadas a este plan preventivo.
              </div>
            ) : (
              plan.tareas.map((tarea, index) => {
                const esTecnico = tarea.tipo === 'Técnico';
                const iniciales = obtenerIniciales(tarea.asignadoNombre);
                return (
                  <div
                    key={tarea.targenplanId || index}
                    className={estilos.taskItem}
                  >
                    <div className={estilos.taskColumnaPrincipal}>
                      <div className={estilos.taskInfo}>
                        <div className={estilos.taskName}>{tarea.nombreTarea}</div>
                        {tarea.espNombre && (
                          <div className={estilos.taskMeta}>
                            <span className={estilos.especialidadGris}>
                              {tarea.espNombre}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className={estilos.taskColumnaAsignado}>
                      {tarea.tipo === 'Sin asignar' || (!tarea.tecLeg && !tarea.empexCuit) ? (
                        <span className={estilos.sinAsignarBadge}>Sin asignar</span>
                      ) : (
                        <>
                          <Avatar
                            initials={iniciales}
                            size={20}
                            tipo={esTecnico ? 'tecnico' : 'empresa'}
                            title={tarea.asignadoNombre}
                            urlImagen={tarea.asignadoFoto}
                          />
                          <span
                            className={estilos.asignadoTexto}
                            title={tarea.asignadoNombre}
                          >
                            {tarea.asignadoNombre}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Pie del modal con acciones */}
      <div className={estilos.modalFooter}>
        <BotonAccion
          variante="peligro"
          texto="Inhabilitar Plan"
          icono={<Trash2 size={14} />}
          posicionIcono="derecha"
          disabled={!plan.activo}
          onClick={() => {
            if (alInhabilitar) alInhabilitar(plan);
          }}
          title={!plan.activo ? "El plan ya está inhabilitado" : "Inhabilitar plan"}
        />
        <BotonAccion
          variante="confirmar"
          texto="Editar plan"
          icono={<Pencil size={14} />}
          posicionIcono="derecha"
          onClick={() => alEditar(plan)}
        />
      </div>
    </Modal>
  );
};
