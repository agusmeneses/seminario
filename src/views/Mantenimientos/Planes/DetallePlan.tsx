import React from 'react';
import { Pencil, Repeat, FileText, ListChecks } from 'lucide-react';
import { Modal } from '../../../components/Modal';
import { BotonAccion } from '../../../components/BotonAccion';
import { Avatar, obtenerIniciales } from '../../../components/Avatar';
import { PlanPreventivo } from '../../../types/planPreventivo';
import { MAPA_ICONOS } from '../../Inventario/TabTipos';
import estilos from './DetallePlan.module.css';

interface DetallePlanProps {
  plan: PlanPreventivo | null;
  alCerrar: () => void;
  alEditar: (plan: PlanPreventivo) => void;
}

const formatearPeriodo = (meses: number): string => {
  if (meses % 12 === 0 && meses >= 12) {
    const anios = meses / 12;
    return `Cada ${anios} año${anios > 1 ? 's' : ''}`;
  }
  return `Cada ${meses} mes${meses > 1 ? 'es' : ''}`;
};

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
      anchoMaximo="700px"
      className={estilos.contenedorModal}
      ariaLabelledby="tituloDetallePlan"
    >
      {/* Header estilo talón de ORs y Tickets */}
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
            {plan.tipoEquipoNombre.toUpperCase()}
          </div>
          <h2 id="tituloDetallePlan" className={estilos.ticketTitle} title={plan.descripcion}>
            {plan.descripcion}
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

        <div className={estilos.ticketStatusGroup}>
          <div
            className={`${estilos.badgeStatus} ${
              plan.activo ? estilos.badgeStatusActivo : estilos.badgeStatusInactivo
            }`}
          >
            {plan.activo && <span className={estilos.pulseDot} />}
            {plan.activo ? 'ACTIVO' : 'INHABILITADO'}
          </div>

          <div className={estilos.badgePeriodo}>
            {formatearPeriodo(plan.periodoMeses).toUpperCase()}
          </div>
        </div>
      </div>

      {/* Cuerpo del modal */}
      <div className={estilos.modalBody}>
        {/* Descripción del plan */}
        <div className={estilos.columnaDescripcion}>
          <div className={estilos.sectionHeader}>
            <FileText size={12} /> DESCRIPCIÓN DEL PLAN
          </div>
          <p className={estilos.descriptionText}>{plan.descripcion}</p>
        </div>

        {/* Grilla de metadatos (4 columnas como en ORs / Tickets) */}
        <div className={estilos.metaGrid}>
          <div>
            <div className={estilos.metaLabel}>PERÍODO</div>
            <div className={estilos.metaValue}>{formatearPeriodo(plan.periodoMeses)}</div>
          </div>
          <div>
            <div className={estilos.metaLabel}>FECHA DE INICIO</div>
            <div className={`${estilos.metaValue} ${estilos.metaValueMono}`}>
              {formatearFechaCorta(plan.fechaInicio)}
            </div>
          </div>
          <div>
            <div className={estilos.metaLabel}>EQUIPOS AFECTADOS</div>
            <div className={estilos.metaValue}>
              {plan.equiposAfectadosCount ?? 0} {plan.tipoEquipoNombre}
            </div>
          </div>
          <div>
            <div className={estilos.metaLabel}>FECHA CREACIÓN</div>
            <div className={`${estilos.metaValue} ${estilos.metaValueMono}`}>
              {formatearFechaCorta(plan.creadoEl)}
            </div>
          </div>
        </div>

        {/* Lista de tareas asociadas */}
        <div>
          <div className={estilos.tasksHeader}>
            <ListChecks size={12} color="rgba(255,255,255,0.3)" />
            <span className={estilos.tasksLabel}>TAREAS ASOCIADAS AL PLAN</span>
            <span className={estilos.tasksCount}>
              {plan.tareas.length} {plan.tareas.length === 1 ? 'tarea' : 'tareas'}
            </span>
          </div>

          <div className={estilos.tasksList}>
            {plan.tareas.length === 0 ? (
              <div className={estilos.emptyTasks}>
                No hay tareas configuradas para este plan preventivo.
              </div>
            ) : (
              plan.tareas.map((t, idx) => {
                const iniciales = obtenerIniciales(t.asignadoNombre);
                return (
                  <div key={t.targenplanId || idx} className={estilos.taskItemRow}>
                    <div className={estilos.taskLeft}>
                      <div className={estilos.taskNumberBadge}>{idx + 1}</div>
                      <div className={estilos.taskMainInfo}>
                        <div className={estilos.taskTitle}>{t.nombreTarea}</div>
                        <div className={estilos.taskSubtitle}>
                          {t.tipo}{' '}
                          {t.espNombre ? `· Especialidad: ${t.espNombre}` : ''}
                        </div>
                      </div>
                    </div>

                    <div className={estilos.taskRight}>
                      <Avatar
                        initials={iniciales}
                        size={22}
                        tipo={t.tipo === 'Técnico' ? 'tecnico' : 'empresa'}
                        title={t.asignadoNombre}
                      />
                      <span className={estilos.taskAssigneeName}>{t.asignadoNombre}</span>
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
          variante="cancelar"
          texto="Cerrar"
          onClick={alCerrar}
        />
        <BotonAccion
          variante="confirmar"
          texto="Editar plan"
          icono={<Pencil size={14} />}
          onClick={() => alEditar(plan)}
        />
      </div>
    </Modal>
  );
};
