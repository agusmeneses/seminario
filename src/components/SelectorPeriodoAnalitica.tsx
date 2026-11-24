import React, { useEffect, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { obtenerFechaLocalISO } from '../lib/utilsFechas';
import { useEsMovil } from '../hooks/useEsMovil';
import { PeriodoMeses, RangoFechaPersonalizado } from '../views/Analitica/tiposAnalitica';
import estilos from './SelectorPeriodoAnalitica.module.css';

const OPCIONES_PERIODO = [1, 3, 6, 12] as const;

const NOMBRES_MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

const NOMBRES_DIAS_SEMANA = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá'];

const formatearFechaCorta = (iso: string): string => {
  const partes = iso.split('-');
  return partes.length < 3 ? iso : `${partes[2]}/${partes[1]}`;
};

const formatearFechaCompleta = (iso: string): string => {
  const partes = iso.split('-');
  return partes.length < 3 ? iso : `${partes[2]}/${partes[1]}/${partes[0].slice(2)}`;
};

const construirFechaISO = (anio: number, mesIndice: number, dia: number): string =>
  `${anio}-${String(mesIndice + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;

interface SelectorPeriodoAnaliticaProps {
  periodo: PeriodoMeses;
  rangoPersonalizado: RangoFechaPersonalizado | null;
  alCambiarPeriodo: (periodo: PeriodoMeses) => void;
  alCambiarRango: (rango: RangoFechaPersonalizado | null) => void;
}

export const SelectorPeriodoAnalitica: React.FC<SelectorPeriodoAnaliticaProps> = ({
  periodo,
  rangoPersonalizado,
  alCambiarPeriodo,
  alCambiarRango,
}) => {
  const esMovil = useEsMovil();
  const [calendarioAbierto, setCalendarioAbierto] = useState<boolean>(false);
  const [mesVisible, setMesVisible] = useState<Date>(() => {
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  });
  const [inicioTemporal, setInicioTemporal] = useState<string | null>(null);
  const [diaHover, setDiaHover] = useState<string | null>(null);
  const contenedorRef = useRef<HTMLDivElement>(null);

  const hoyISO = obtenerFechaLocalISO();
  const hoy = new Date();
  const hoyAnio = hoy.getFullYear();
  const hoyMes = hoy.getMonth();

  const cerrarCalendario = () => {
    setCalendarioAbierto(false);
    setInicioTemporal(null);
    setDiaHover(null);
  };

  useEffect(() => {
    if (!calendarioAbierto) return;
    const manejarClickFuera = (evento: MouseEvent) => {
      if (contenedorRef.current && !contenedorRef.current.contains(evento.target as Node)) {
        setCalendarioAbierto(false);
        setInicioTemporal(null);
        setDiaHover(null);
      }
    };
    document.addEventListener('mousedown', manejarClickFuera);
    return () => document.removeEventListener('mousedown', manejarClickFuera);
  }, [calendarioAbierto]);

  const alternarCalendario = () => {
    if (!calendarioAbierto && rangoPersonalizado?.desde) {
      const [a, m] = rangoPersonalizado.desde.split('-').map(Number);
      if (!Number.isNaN(a) && !Number.isNaN(m)) {
        setMesVisible(new Date(a, m - 1, 1));
      }
    }
    setInicioTemporal(null);
    setDiaHover(null);
    setCalendarioAbierto((prev) => !prev);
  };

  const confirmarRango = (desde: string, hasta: string) => {
    alCambiarRango({ desde, hasta });
    alCambiarPeriodo('personalizado');
    cerrarCalendario();
  };

  const manejarClicDia = (diaISO: string) => {
    if (diaISO > hoyISO) return;
    if (!inicioTemporal || diaISO < inicioTemporal) {
      setInicioTemporal(diaISO);
      return;
    }
    confirmarRango(inicioTemporal, diaISO);
  };

  const limpiarRango = () => {
    alCambiarRango(null);
    if (periodo === 'personalizado') {
      alCambiarPeriodo(6);
    }
    cerrarCalendario();
  };

  const anio = mesVisible.getFullYear();
  const mesIndice = mesVisible.getMonth();
  const primerDiaSemana = new Date(anio, mesIndice, 1).getDay();
  const diasEnMes = new Date(anio, mesIndice + 1, 0).getDate();
  const puedeAvanzarMes = anio < hoyAnio || (anio === hoyAnio && mesIndice < hoyMes);

  const celdas: (number | null)[] = [];
  for (let i = 0; i < primerDiaSemana; i++) celdas.push(null);
  for (let i = 1; i <= diasEnMes; i++) celdas.push(i);

  const desdeEfectivo = inicioTemporal || rangoPersonalizado?.desde || null;
  const hastaEfectivo = !inicioTemporal ? rangoPersonalizado?.hasta || null : null;

  const personalizadoActivo = periodo === 'personalizado' && rangoPersonalizado !== null;

  return (
    <div className={estilos.segmentadoPeriodo}>
      {OPCIONES_PERIODO.map((cantidad) => (
        <button
          key={cantidad}
          type="button"
          className={`${estilos.botonSegmentado} ${
            periodo === cantidad ? estilos.botonSegmentadoActivo : ''
          }`}
          onClick={() => {
            alCambiarPeriodo(cantidad);
            cerrarCalendario();
          }}
        >
          {esMovil ? `${cantidad}m` : cantidad === 1 ? '1 mes' : `${cantidad} meses`}
        </button>
      ))}

      <div className={estilos.envoltorioBotonPersonalizado} ref={contenedorRef}>
        <button
          type="button"
          className={`${estilos.botonSegmentado} ${
            personalizadoActivo || calendarioAbierto ? estilos.botonSegmentadoActivo : ''
          }`}
          onClick={alternarCalendario}
          aria-label="Seleccionar rango de fechas personalizado"
          aria-expanded={calendarioAbierto}
          title={
            personalizadoActivo && rangoPersonalizado
              ? `Rango personalizado: ${formatearFechaCompleta(rangoPersonalizado.desde)} a ${formatearFechaCompleta(rangoPersonalizado.hasta)}`
              : 'Seleccionar rango de fechas personalizado'
          }
        >
          <Calendar size={13} />
          {personalizadoActivo && rangoPersonalizado && (
            <span>
              {rangoPersonalizado.desde === rangoPersonalizado.hasta
                ? formatearFechaCompleta(rangoPersonalizado.desde)
                : `${formatearFechaCorta(rangoPersonalizado.desde)} - ${formatearFechaCorta(rangoPersonalizado.hasta)}`}
            </span>
          )}
        </button>

        {calendarioAbierto && (
          <div
            className={estilos.panelCalendarioRango}
            role="dialog"
            aria-label="Seleccionar rango de fechas"
          >
            <div className={estilos.cabeceraCalendario}>
              <button
                type="button"
                className={estilos.botonNavCalendario}
                onClick={() =>
                  setMesVisible((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
                }
                title="Mes anterior"
              >
                <ChevronLeft size={14} />
              </button>
              <span className={estilos.tituloCalendario}>
                {NOMBRES_MESES[mesIndice]} {anio}
              </span>
              <button
                type="button"
                className={estilos.botonNavCalendario}
                disabled={!puedeAvanzarMes}
                onClick={() =>
                  setMesVisible((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
                }
                title={puedeAvanzarMes ? 'Mes siguiente' : 'No se pueden seleccionar fechas futuras'}
              >
                <ChevronRight size={14} />
              </button>
            </div>

            <div className={estilos.indicadorGuiaRango}>
              {inicioTemporal
                ? 'Seleccioná la fecha de fin'
                : desdeEfectivo && hastaEfectivo
                  ? `${formatearFechaCompleta(desdeEfectivo)} — ${formatearFechaCompleta(hastaEfectivo)}`
                  : 'Seleccioná la fecha de inicio'}
            </div>

            <div className={estilos.gridCalendario}>
              {NOMBRES_DIAS_SEMANA.map((nombreDia, idx) => (
                <span key={`${nombreDia}-${idx}`} className={estilos.celdaDiaSemana}>
                  {nombreDia}
                </span>
              ))}

              {celdas.map((dia, idx) => {
                if (dia === null) return <span key={`vacio-${idx}`} />;

                const diaISO = construirFechaISO(anio, mesIndice, dia);
                const esFuturo = diaISO > hoyISO;
                const esExtremo = diaISO === desdeEfectivo || diaISO === hastaEfectivo;
                const enRangoConfirmado =
                  desdeEfectivo !== null &&
                  hastaEfectivo !== null &&
                  diaISO > desdeEfectivo &&
                  diaISO < hastaEfectivo;
                const enRangoTentativo =
                  inicioTemporal !== null &&
                  diaHover !== null &&
                  diaHover >= inicioTemporal &&
                  diaISO > inicioTemporal &&
                  diaISO <= diaHover;

                const claseDia = esFuturo
                  ? estilos.celdaDiaFuturo
                  : esExtremo
                    ? estilos.celdaDiaExtremo
                    : enRangoConfirmado || enRangoTentativo
                      ? estilos.celdaDiaEnRango
                      : '';

                return (
                  <button
                    key={`dia-${dia}`}
                    type="button"
                    disabled={esFuturo}
                    className={`${estilos.celdaDia} ${claseDia}`}
                    onClick={() => manejarClicDia(diaISO)}
                    onMouseEnter={() => {
                      if (!esFuturo && inicioTemporal) setDiaHover(diaISO);
                    }}
                    title={esFuturo ? 'No se pueden seleccionar fechas futuras' : undefined}
                  >
                    {dia}
                  </button>
                );
              })}
            </div>

            <div className={estilos.pieCalendario}>
              <button
                type="button"
                className={estilos.btnAccionCalendario}
                onClick={() => confirmarRango(hoyISO, hoyISO)}
              >
                Hoy
              </button>
              {(rangoPersonalizado || inicioTemporal) && (
                <button
                  type="button"
                  className={estilos.btnAccionCalendario}
                  onClick={limpiarRango}
                >
                  Limpiar
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
