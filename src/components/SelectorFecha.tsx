import React, { useState, useEffect, useRef } from 'react';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import estilos from './ModalFormulario.module.css';

interface PropiedadesSelectorFecha {
  valor: string;
  alCambiar: (fecha: string) => void;
  placeholder?: string;
  deshabilitado?: boolean;
  conError?: boolean;
  maxHoy?: boolean;
}

const NOMBRES_DIAS = ['Do', 'Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sa'];
const NOMBRES_MESES = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'
];

const descomponerFecha = (fecha: string) => {
  const [anio, mes, dia] = fecha.split('-').map(Number);
  return { anio, mes, dia };
};

export const SelectorFecha: React.FC<PropiedadesSelectorFecha> = ({
  valor,
  alCambiar,
  placeholder = 'DD/MM/AAAA',
  deshabilitado = false,
  conError = false,
  maxHoy = false,
}) => {
  const [panelAbierto, setPanelAbierto] = useState<boolean>(false);
  const [mesVisible, setMesVisible] = useState<Date>(() => {
    const fechaInicial = valor ? descomponerFecha(valor) : null;
    if (fechaInicial && !Number.isNaN(fechaInicial.anio)) {
      return new Date(fechaInicial.anio, fechaInicial.mes - 1, 1);
    }
    const hoy = new Date();
    return new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  });
  const refContenedor = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const manejarClicFuera = (evento: MouseEvent) => {
      if (refContenedor.current && !refContenedor.current.contains(evento.target as Node)) {
        setPanelAbierto(false);
      }
    };

    document.addEventListener('mousedown', manejarClicFuera);
    return () => document.removeEventListener('mousedown', manejarClicFuera);
  }, []);

  const fechaSeleccionada = valor ? descomponerFecha(valor) : null;
  const fechaFormateada = fechaSeleccionada && !Number.isNaN(fechaSeleccionada.dia)
    ? `${String(fechaSeleccionada.dia).padStart(2, '0')}/${String(fechaSeleccionada.mes).padStart(2, '0')}/${fechaSeleccionada.anio}`
    : '';

  const anioVisible = mesVisible.getFullYear();
  const mesVisibleNumero = mesVisible.getMonth();
  const primerDiaSemana = new Date(anioVisible, mesVisibleNumero, 1).getDay();
  const diasEnMes = new Date(anioVisible, mesVisibleNumero + 1, 0).getDate();

  const celdas: (number | null)[] = [];
  for (let i = 0; i < primerDiaSemana; i++) celdas.push(null);
  for (let i = 1; i <= diasEnMes; i++) celdas.push(i);

  const abrirPanel = () => {
    if (!deshabilitado) {
      setPanelAbierto((previo) => !previo);
    }
  };

  const irMesAnterior = () => {
    setMesVisible((previo) => new Date(previo.getFullYear(), previo.getMonth() - 1, 1));
  };

  const irMesSiguiente = () => {
    const proximoMes = new Date(anioVisible, mesVisibleNumero + 1, 1);
    if (maxHoy) {
      const hoy = new Date();
      if (proximoMes > hoy) return;
    }
    setMesVisible(proximoMes);
  };

  const elegirDia = (dia: number) => {
    const fechaNueva = `${String(anioVisible).padStart(4, '0')}-${String(mesVisibleNumero + 1).padStart(2, '0')}-${String(dia).padStart(2, '0')}`;
    alCambiar(fechaNueva);
    setPanelAbierto(false);
  };

  return (
    <div className={estilos.contenedorSelectPersonalizado} ref={refContenedor}>
      <div
        role="button"
        tabIndex={deshabilitado ? -1 : 0}
        className={`${estilos.botonSelectPersonalizado} ${conError ? estilos.inputConError : ''} ${deshabilitado ? estilos.inputDeshabilitado : ''}`}
        onClick={deshabilitado ? undefined : abrirPanel}
        onKeyDown={(e) => {
          if (deshabilitado) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            abrirPanel();
          }
        }}
        aria-disabled={deshabilitado}
      >
        <Calendar size={14} className={estilos.iconoInputPersonalizado} />
        <span className={`${estilos.textoSelectPersonalizado} ${!fechaFormateada ? `${estilos.textoPlaceholder} ${estilos.textoPlaceholderClaro}` : ''}`}>
          {fechaFormateada || placeholder}
        </span>
        {valor && !deshabilitado && (
          <button
            type="button"
            className={estilos.btnClearInputRelativo}
            onClick={(e) => {
              e.stopPropagation();
              e.preventDefault();
              alCambiar('');
            }}
            title="Borrar fecha"
            aria-label="Borrar fecha"
          >
            <X size={13} />
          </button>
        )}
        <ChevronDown size={14} className={`${estilos.dropdownIconPersonalizado} ${panelAbierto ? estilos.dropdownIconRotado : ''}`} />
      </div>
      {panelAbierto && (
        <div className={estilos.panelCalendario}>
          <div className={estilos.cabeceraCalendario}>
            <button type="button" className={estilos.botonNavCalendario} onClick={irMesAnterior}>
              <ChevronLeft size={14} />
            </button>
            <span className={estilos.tituloCalendario}>
              {NOMBRES_MESES[mesVisibleNumero]} {anioVisible}
            </span>
            <button 
              type="button" 
              className={estilos.botonNavCalendario} 
              onClick={irMesSiguiente}
              disabled={maxHoy && new Date(anioVisible, mesVisibleNumero + 1, 1) > new Date()}
            >
              <ChevronRight size={14} />
            </button>
          </div>
          <div className={estilos.gridCalendario}>
            {NOMBRES_DIAS.map((diaSemana, i) => (
              <span key={`${diaSemana}-${i}`} className={estilos.celdaDiaSemana}>
                {diaSemana}
              </span>
            ))}
            {celdas.map((dia, i) => {
              if (dia === null) return <span key={`vacio-${i}`} />;
              
              const esFuturo = maxHoy && new Date(anioVisible, mesVisibleNumero, dia) > new Date(new Date().setHours(0,0,0,0));
              
              return (
                <button
                  key={`dia-${i}`}
                  type="button"
                  className={`${estilos.celdaDia} ${
                    fechaSeleccionada &&
                    fechaSeleccionada.anio === anioVisible &&
                    fechaSeleccionada.mes === mesVisibleNumero + 1 &&
                    fechaSeleccionada.dia === dia
                      ? estilos.celdaDiaSeleccionado
                      : ''
                  }`}
                  onClick={() => !esFuturo && elegirDia(dia)}
                  disabled={esFuturo}
                  style={esFuturo ? { color: '#a1a1aa', cursor: 'not-allowed' } : {}}
                >
                  {dia}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default SelectorFecha;