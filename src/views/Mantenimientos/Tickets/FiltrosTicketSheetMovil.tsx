import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import estilos from './FiltrosTicketSheetMovil.module.css';

interface PropiedadesFiltrosTicketSheetMovil {
  estadosSeleccionados: string[];
  ordenSeleccionado: string;
  alCerrar: () => void;
  alAplicar: (estados: string[], orden: string) => void;
}

const OPCIONES_ESTADOS = [
  { valor: '0', etiqueta: 'Abierto', claseActiva: estilos.chipOpcionAbiertoActivo },
  { valor: '1', etiqueta: 'En curso', claseActiva: estilos.chipOpcionEnCursoActivo },
  { valor: '2', etiqueta: 'Resuelto', claseActiva: estilos.chipOpcionResueltoActivo },
  { valor: '3', etiqueta: 'Anulado', claseActiva: estilos.chipOpcionAnuladoActivo },
];

const OPCIONES_ORDEN = [
  { valor: 'fecha_desc', etiqueta: 'Más recientes primero' },
  { valor: 'fecha_asc', etiqueta: 'Más antiguos primero' },
  { valor: 'estado', etiqueta: 'Por estado' },
  { valor: 'nombre_asc', etiqueta: 'Por equipo (A - Z)' },
];

export const FiltrosTicketSheetMovil: React.FC<PropiedadesFiltrosTicketSheetMovil> = ({
  estadosSeleccionados: estadosIniciales,
  ordenSeleccionado: ordenInicial,
  alCerrar,
  alAplicar,
}) => {
  const [estados, setEstados] = useState<string[]>(estadosIniciales);
  const [orden, setOrden] = useState<string>(ordenInicial);

  const alternarEstado = (valor: string) => {
    setEstados((prev) =>
      prev.includes(valor) ? prev.filter((item) => item !== valor) : [...prev, valor]
    );
  };

  const limpiar = () => {
    setEstados([]);
    setOrden('fecha_desc');
  };

  const aplicar = () => {
    alAplicar(estados, orden);
    alCerrar();
  };

  return (
    <div className={estilos.overlaySheet} onClick={alCerrar} role="dialog" aria-modal="true">
      <div className={estilos.contenedorSheet} onClick={(e) => e.stopPropagation()}>
        {/* Manija táctil */}
        <div className={estilos.manijaArrastreContenedor}>
          <div className={estilos.manijaArrastre} />
        </div>

        {/* Cabecera */}
        <div className={estilos.cabeceraSheet}>
          <div>
            <div className={estilos.kicker}>FILTRAR Y ORDENAR</div>
            <h2 className={estilos.titulo}>Filtros</h2>
          </div>
          <button
            type="button"
            className={estilos.botonCerrar}
            onClick={alCerrar}
            aria-label="Cerrar filtros"
          >
            <X size={18} />
          </button>
        </div>

        {/* Cuerpo */}
        <div className={estilos.cuerpoScroll}>
          <div className={estilos.subtituloFiltro}>ESTADO</div>
          <div className={estilos.filaChipsEstado}>
            {OPCIONES_ESTADOS.map((opcion) => {
              const estaActivo = estados.includes(opcion.valor);
              return (
                <button
                  key={opcion.valor}
                  type="button"
                  className={`${estilos.chipOpcionEstado} ${estaActivo ? opcion.claseActiva : ''}`}
                  onClick={() => alternarEstado(opcion.valor)}
                >
                  {estaActivo && <Check size={14} />}
                  <span>{opcion.etiqueta}</span>
                </button>
              );
            })}
          </div>

          <div className={`${estilos.subtituloFiltro} ${estilos.espaciadorSeccion}`}>
            ORDENAR POR
          </div>
          <div className={estilos.listaOpcionesOrden}>
            {OPCIONES_ORDEN.map((opcion) => {
              const estaActivo = orden === opcion.valor;
              return (
                <button
                  key={opcion.valor}
                  type="button"
                  className={`${estilos.botonOpcionOrden} ${
                    estaActivo ? estilos.botonOpcionOrdenActivo : ''
                  }`}
                  onClick={() => setOrden(opcion.valor)}
                >
                  <span>{opcion.etiqueta}</span>
                  <div
                    className={`${estilos.radioCirculo} ${
                      estaActivo ? estilos.radioCirculoActivo : ''
                    }`}
                  >
                    {estaActivo && <span className={estilos.radioPuntoInterior} />}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className={estilos.footerAcciones}>
          <button type="button" className={estilos.botonLimpiar} onClick={limpiar}>
            Limpiar
          </button>
          <button type="button" className={estilos.botonAplicar} onClick={aplicar}>
            Aplicar filtros
          </button>
        </div>
      </div>
    </div>
  );
};
