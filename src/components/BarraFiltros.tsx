import React, { useRef, useState, useEffect } from "react";
import { Search, Plus } from "lucide-react";
import estilos from "./BarraFiltros.module.css";
import { BotonAccion } from "./BotonAccion";

interface PropiedadesBarraFiltros {
  terminoBusqueda: string;
  alCambiarBusqueda: (nuevoTermino: string) => void;
  filtroActivo?: string;
  opcionesFiltro?: string[];
  alCambiarFiltro?: (nuevoFiltro: string) => void;
  placeholderBusqueda?: string;
  alHacerClicAgregar?: () => void;
  modoBorrado?: boolean;
  alHacerClicBorrar?: () => void;
  alHacerClicCancelarBorrar?: () => void;
  cantidadSeleccionada?: number;
  deshabilitarAccionBorrado?: boolean;
}

export const BarraFiltros: React.FC<PropiedadesBarraFiltros> = ({
  terminoBusqueda,
  alCambiarBusqueda,
  filtroActivo,
  opcionesFiltro,
  alCambiarFiltro,
  placeholderBusqueda = "Buscar",
  alHacerClicAgregar,
  modoBorrado = false,
  alHacerClicBorrar,
  alHacerClicCancelarBorrar,
  cantidadSeleccionada = 0,
  deshabilitarAccionBorrado = false,
}) => {
  const contenedorTabsRef = useRef<HTMLDivElement>(null);
  const [estiloIndicador, setEstiloIndicador] = useState({ left: 0, width: 0, opacity: 0 });

  useEffect(() => {
    if (!contenedorTabsRef.current || !filtroActivo) return;
    const tabActivo = contenedorTabsRef.current.querySelector('[aria-selected="true"]') as HTMLElement;
    if (tabActivo) {
      setEstiloIndicador({
        left: tabActivo.offsetLeft,
        width: tabActivo.offsetWidth,
        opacity: 1,
      });
    }
  }, [filtroActivo, opcionesFiltro]);

  const manejarCambioTexto = (evento: React.ChangeEvent<HTMLInputElement>) => {
    alCambiarBusqueda(evento.target.value);
  };

  return (
    <section
      className={estilos.contenedorFiltros}
      aria-label="Filtros y búsqueda"
    >
      <div className={estilos.grupoIzquierdo}>
        {/* Campo de búsqueda con icono */}
        <div className={estilos.envoltorioBusqueda}>
          <Search
            size={15}
            className={estilos.iconoBusqueda}
            aria-hidden="true"
          />
          <input
            type="text"
            className={estilos.inputBusqueda}
            placeholder={placeholderBusqueda}
            value={terminoBusqueda}
            onChange={manejarCambioTexto}
            aria-label="Buscar"
          />
        </div>

        {/* Botones de acción */}
        {modoBorrado ? (
          <div className={estilos.grupoBotonesBorrado}>
            <button
              type="button"
              className={estilos.botonCancelar}
              onClick={alHacerClicCancelarBorrar}
            >
              Cancelar
            </button>
            <button
              type="button"
              className={estilos.botonBorrar}
              onClick={alHacerClicBorrar}
              disabled={cantidadSeleccionada === 0 || deshabilitarAccionBorrado}
            >
              Borrar seleccionados {cantidadSeleccionada !== undefined && cantidadSeleccionada > 0 ? `(${cantidadSeleccionada})` : ''}
            </button>
          </div>
        ) : (
          alHacerClicAgregar && (
            <BotonAccion
              onClick={alHacerClicAgregar}
              aria-label="Agregar nuevo"
              title="Agregar nuevo"
              icono={<Plus size={18} strokeWidth={1.5} />}
            />
          )
        )}
      </div>

      {/* Selector de pestañas / Filtro */}
      {opcionesFiltro && opcionesFiltro.length > 0 && alCambiarFiltro && (
        <div
          className={estilos.grupoPestanas}
          role="tablist"
          aria-label="Filtrar"
          ref={contenedorTabsRef}
        >
          {/* Indicador animado del fondo */}
          <div 
            className={estilos.indicadorAnimado} 
            style={{ 
              left: `${estiloIndicador.left}px`, 
              width: `${estiloIndicador.width}px`, 
              opacity: estiloIndicador.opacity 
            }} 
            aria-hidden="true"
          />
          
          {opcionesFiltro.map((opcion) => {
            const estaSeleccionada = filtroActivo === opcion;

            return (
              <button
                key={opcion}
                type="button"
                role="tab"
                aria-selected={estaSeleccionada}
                className={`${estilos.botonPestana} ${
                  estaSeleccionada ? estilos.botonPestanaActivo : ""
                }`}
                onClick={() => alCambiarFiltro(opcion)}
              >
                {opcion}
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
};

export default BarraFiltros;
