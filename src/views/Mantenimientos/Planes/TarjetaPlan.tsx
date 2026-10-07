import React from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { PlanPreventivo } from '../../../types/planPreventivo';
import { calcularProximaFechaPlan } from './utilsPlanes';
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
    return `Cada ${anios} año${anios > 1 ? 's' : ''}`;
  }
  return `Cada ${meses} mes${meses > 1 ? 'es' : ''}`;
};

export const TarjetaPlan: React.FC<TarjetaPlanProps> = ({
  plan,
  alVerDetalle,
  alEditar,
  alInhabilitar,
}) => {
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
      {/* Talón izquierdo */}
      <div className={estilos.stub}>
        <span className={estilos.stubEtiqueta}>PLAN N.º</span>
        <span className={estilos.stubNumero}>
          {String(plan.id).padStart(3, '0')}
        </span>
        {!plan.activo && (
          <span
            className={`${estilos.stubEstado} ${estilos.stubEstadoInactivo}`}
          >
            Inhabilitado
          </span>
        )}
      </div>

      {/* Cuerpo principal del ticket */}
      <div className={estilos.cuerpo}>
        <h3 className={estilos.descripcion}>{plan.titulo || plan.descripcion}</h3>

        <div className={estilos.filaInferior}>
          <div className={estilos.detalles}>
            <div className={estilos.bloqueDetalle}>
              <span className={estilos.etiquetaDetalle}>PERIODICIDAD</span>
              <span className={estilos.valorDetalle}>
                {formatearPeriodo(plan.periodoMeses)}
              </span>
            </div>

            <div className={estilos.bloqueDetalle}>
              <span className={estilos.etiquetaDetalle}>PRÓXIMA FECHA</span>
              <span className={estilos.valorDetalle}>
                {calcularProximaFechaPlan(plan.fechaInicio, plan.periodoMeses)}
              </span>
            </div>

            <div className={estilos.bloqueDetalle}>
              <span className={estilos.etiquetaDetalle}>EQUIPOS AFECTADOS</span>
              <span className={estilos.valorDetalle}>
                {plan.equiposAfectadosCount ?? 0} equipo{(plan.equiposAfectadosCount ?? 0) === 1 ? '' : 's'}
              </span>
            </div>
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
              <Pencil size={13} />
            </button>
            <button
              type="button"
              className={`${estilos.botonAccion} ${estilos.botonAccionPeligro}`}
              title={plan.activo ? 'Inhabilitar plan' : 'Plan ya inhabilitado'}
              aria-label="Inhabilitar plan"
              disabled={!plan.activo}
              onClick={() => alInhabilitar(plan)}
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
