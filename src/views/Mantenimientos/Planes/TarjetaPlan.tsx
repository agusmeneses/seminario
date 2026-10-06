import React from 'react';
import { Repeat, Pencil, Trash2, User, ListChecks, Calendar } from 'lucide-react';
import { PlanPreventivo } from '../../../types/planPreventivo';
import { MAPA_ICONOS } from '../../Inventario/TabTipos';
import estilos from './TarjetaPlan.module.css';

interface TarjetaPlanProps {
  plan: PlanPreventivo;
  alVerDetalle: (plan: PlanPreventivo) => void;
  alEditar: (plan: PlanPreventivo) => void;
  alInhabilitar: (plan: PlanPreventivo) => void;
}

const formatearPeriodo = (meses: number): string => {
  if (meses % 12 === 0 && meses >= 12) {
    const anios = meses / 12;
    return `cada ${anios} año${anios > 1 ? 's' : ''}`;
  }
  return `cada ${meses} mes${meses > 1 ? 'es' : ''}`;
};

export const TarjetaPlan: React.FC<TarjetaPlanProps> = ({
  plan,
  alVerDetalle,
  alEditar,
  alInhabilitar,
}) => {
  const IconoTipo =
    plan.tipoEquipoIcono && MAPA_ICONOS[plan.tipoEquipoIcono]
      ? MAPA_ICONOS[plan.tipoEquipoIcono]
      : Repeat;

  return (
    <div
      className={`${estilos.tarjeta} ${!plan.activo ? estilos.tarjetaInactiva : ''}`}
      onClick={() => alVerDetalle(plan)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          alVerDetalle(plan);
        }
      }}
    >
      <div className={estilos.iconoContenedor} title={plan.tipoEquipoNombre}>
        <IconoTipo size={18} strokeWidth={1.7} />
      </div>

      <div className={estilos.cuerpoInfo}>
        <div className={estilos.filaTitulo}>
          <span className={estilos.idPlan}>#{plan.id}</span>
          <p className={estilos.descripcion}>{plan.descripcion}</p>
          {!plan.activo && (
            <span className={estilos.badgeInhabilitado}>Inhabilitado</span>
          )}
        </div>

        <div className={estilos.subInfo}>
          <User size={12} className={estilos.iconoSubInfo} />
          <span>Creado por {plan.creadoPor || 'Administrador'}</span>
          <span className={estilos.separadorPunto}>·</span>
          <ListChecks size={12} className={estilos.iconoSubInfo} />
          <span>
            {plan.tareas.length} tarea{plan.tareas.length !== 1 ? 's' : ''}
          </span>
          {plan.fechaInicio && (
            <>
              <span className={estilos.separadorPunto}>·</span>
              <Calendar size={12} className={estilos.iconoSubInfo} />
              <span>Inicio: {plan.fechaInicio}</span>
            </>
          )}
        </div>
      </div>

      <div className={estilos.badgePeriodo}>
        <Repeat size={12} />
        <span>{formatearPeriodo(plan.periodoMeses)}</span>
      </div>

      <div
        className={estilos.acciones}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className={estilos.botonAccion}
          title="Editar plan"
          aria-label="Editar plan"
          onClick={() => alEditar(plan)}
        >
          <Pencil size={14} />
        </button>
        <button
          type="button"
          className={`${estilos.botonAccion} ${estilos.botonAccionPeligro}`}
          title={plan.activo ? 'Inhabilitar plan' : 'Plan ya inhabilitado'}
          aria-label="Inhabilitar plan"
          disabled={!plan.activo}
          onClick={() => alInhabilitar(plan)}
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
};
