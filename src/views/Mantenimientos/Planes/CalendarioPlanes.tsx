import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Repeat } from 'lucide-react';
import { PlanPreventivo } from '../../../types/planPreventivo';
import { MAPA_ICONOS } from '../../Inventario/TabTipos';
import estilos from './CalendarioPlanes.module.css';

interface CalendarioPlanesProps {
  planes: PlanPreventivo[];
  alSeleccionarPlan: (plan: PlanPreventivo) => void;
}

const DIAS_SEMANA = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];

export const CalendarioPlanes: React.FC<CalendarioPlanesProps> = ({
  planes,
  alSeleccionarPlan,
}) => {
  const [mesActual, setMesActual] = useState<Date>(() => {
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  });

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

  const obtenerOcurrencias = (dia: number | null): PlanPreventivo[] => {
    if (!dia) return [];
    const fechaObjetivo = new Date(anio, mes, dia);

    return planes.filter((plan) => {
      if (!plan.activo) return false;
      if (!plan.periodoMeses || plan.periodoMeses <= 0) return false;
      const partes = plan.fechaInicio.split('T')[0].split('-');
      if (partes.length !== 3) return false;

      const iniAnio = Number(partes[0]);
      const iniMes = Number(partes[1]) - 1;
      const iniDia = Number(partes[2]);
      const fechaInicio = new Date(iniAnio, iniMes, iniDia);

      if (fechaObjetivo < fechaInicio) return false;

      const diffMeses = (anio - iniAnio) * 12 + (mes - iniMes);
      if (diffMeses < 0) return false;
      if (diffMeses % plan.periodoMeses !== 0) return false;

      const maxDiasEsteMes = new Date(anio, mes + 1, 0).getDate();
      const diaObjetivoEfectivo = Math.min(iniDia, maxDiasEsteMes);

      return dia === diaObjetivoEfectivo;
    });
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

          const ocurrencias = obtenerOcurrencias(dia);
          const tieneEventos = ocurrencias.length > 0;
          const visibles = ocurrencias.slice(0, 4);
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
                {visibles.map((plan) => {
                  const IconoTipo =
                    plan.tipoEquipoIcono && MAPA_ICONOS[plan.tipoEquipoIcono]
                      ? MAPA_ICONOS[plan.tipoEquipoIcono]
                      : Repeat;

                  const titulo = `${plan.tipoEquipoNombre} — ${plan.titulo || plan.descripcion}`;

                  return (
                    <button
                      key={plan.id}
                      type="button"
                      className={estilos.marcadorEvento}
                      title={titulo}
                      aria-label={titulo}
                      onClick={() => alSeleccionarPlan(plan)}
                    >
                      <IconoTipo size={12} strokeWidth={2.2} />
                    </button>
                  );
                })}

                {exceso > 0 && (
                  <button
                    type="button"
                    className={estilos.marcadorExceso}
                    title={`${exceso} plan${exceso > 1 ? 'es' : ''} más en esta fecha`}
                    onClick={() => {
                      if (ocurrencias[4]) {
                        alSeleccionarPlan(ocurrencias[4]);
                      }
                    }}
                  >
                    +{exceso}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
