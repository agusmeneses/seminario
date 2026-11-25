import React, { useState } from 'react';
import { X, Check } from 'lucide-react';
import { SelectorRangoFecha } from '../../../components/ModalFiltros';
import type { GrupoFiltro } from '../../../lib/utilsFiltros';
import estilos from './FiltrosTicketSheetMovil.module.css';

interface PropiedadesFiltrosTicketSheetMovil {
  estadosSeleccionados: string[];
  periodoSeleccionado: string[];
  ordenSeleccionado: string;
  alCerrar: () => void;
  alAplicar: (estados: string[], periodo: string[], orden: string) => void;
}

const OPCIONES_ESTADOS = [
  { valor: '0', etiqueta: 'Abierto', claseActiva: estilos.chipOpcionAbiertoActivo },
  { valor: '1', etiqueta: 'En curso', claseActiva: estilos.chipOpcionEnCursoActivo },
  { valor: '2', etiqueta: 'Resuelto', claseActiva: estilos.chipOpcionResueltoActivo },
  { valor: '3', etiqueta: 'Anulado', claseActiva: estilos.chipOpcionAnuladoActivo },
];

const GRUPO_PERIODO: GrupoFiltro = {
  id: 'periodo',
  etiqueta: 'Período',
  tipo: 'rangoFecha',
  placeholder: 'Período',
};

const OPCIONES_ORDEN = [
  { valor: 'fecha_desc', etiqueta: 'Fecha (Más recientes)' },
  { valor: 'fecha_asc', etiqueta: 'Fecha (Más antiguos)' },
  { valor: 'id_desc', etiqueta: 'ID (Mayor a menor)' },
  { valor: 'id_asc', etiqueta: 'ID (Menor a mayor)' },
  { valor: 'nombre_asc', etiqueta: 'Equipo (A - Z)' },
  { valor: 'nombre_desc', etiqueta: 'Equipo (Z - A)' },
];

export const FiltrosTicketSheetMovil: React.FC<PropiedadesFiltrosTicketSheetMovil> = ({
  estadosSeleccionados: estadosIniciales,
  periodoSeleccionado: periodoInicial,
  ordenSeleccionado: ordenInicial,
  alCerrar,
  alAplicar,
}) => {
  const [estados, setEstados] = useState<string[]>(estadosIniciales);
  const [periodo, setPeriodo] = useState<string[]>(periodoInicial);
  const [calendarioAbierto, setCalendarioAbierto] = useState<boolean>(false);
  const [orden, setOrden] = useState<string>(ordenInicial);

  const esTodosActivo =
    estados.length === 0 || estados.length === OPCIONES_ESTADOS.length;

  const seleccionarTodos = () => {
    setEstados([]);
  };

  const alternarEstado = (valor: string) => {
    setEstados((prev) =>
      prev.includes(valor) ? prev.filter((item) => item !== valor) : [...prev, valor]
    );
  };

  const limpiar = () => {
    setEstados(['0', '1']);
    setPeriodo([]);
    setCalendarioAbierto(false);
    setOrden('fecha_desc');
  };

  const aplicar = () => {
    alAplicar(estados, periodo, orden);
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
            <button
              type="button"
              className={`${estilos.chipOpcionEstado} ${
                esTodosActivo ? estilos.chipOpcionTodosActivo : ''
              }`}
              onClick={seleccionarTodos}
            >
              {esTodosActivo && <Check size={14} />}
              <span>Todos</span>
            </button>
            {OPCIONES_ESTADOS.map((opcion) => {
              const estaActivo = !esTodosActivo && estados.includes(opcion.valor);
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
            PERÍODO
          </div>
          <SelectorRangoFecha
            grupo={GRUPO_PERIODO}
            valores={periodo}
            estaAbierto={calendarioAbierto}
            alAlternar={() => setCalendarioAbierto((prev) => !prev)}
            alCambiar={(nuevos) => {
              setPeriodo(nuevos);
              setCalendarioAbierto(false);
            }}
          />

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
