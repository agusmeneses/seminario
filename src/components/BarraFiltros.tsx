import React, { useRef, useState, useEffect } from "react";
import { Search, Plus, SlidersHorizontal } from "lucide-react";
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
  tooltipAgregar?: string;
  alHacerClicFiltrar?: () => void;
  tooltipFiltrar?: string;
  cantidadFiltrosAplicados?: number;
  accionesIzquierda?: React.ReactNode;
  accionesDerecha?: React.ReactNode;
  estaFiltrosAbierto?: boolean;
}

export const BarraFiltros: React.FC<PropiedadesBarraFiltros> = ({
  terminoBusqueda,
  alCambiarBusqueda,
  filtroActivo,
  opcionesFiltro,
  alCambiarFiltro,
  placeholderBusqueda = "Buscar",
  alHacerClicAgregar,
  tooltipAgregar = "Agregar nuevo",
  alHacerClicFiltrar,
  tooltipFiltrar = "Filtrar",
  cantidadFiltrosAplicados = 0,
  accionesIzquierda,
  accionesDerecha,
  estaFiltrosAbierto = false,
}) => {
  const contenedorTabsRef = useRef<HTMLDivElement>(null);
  const [estiloIndicador, setEstiloIndicador] = useState({
    left: 0,
    width: 0,
    opacity: 0,
  });

  useEffect(() => {
    if (!contenedorTabsRef.current || !filtroActivo) return;
    const tabActivo = contenedorTabsRef.current.querySelector(
      '[aria-selected="true"]',
    ) as HTMLElement;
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
      <div className={estilos.seccionFiltros}>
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
        {/* Botón abrir modal de filtros */}
        {alHacerClicFiltrar && (
          <div className={estilos.contenedorFiltrar}>
            <BotonAccion
              onClick={alHacerClicFiltrar}
              aria-label={tooltipFiltrar}
              title={tooltipFiltrar}
              variante={estaFiltrosAbierto ? "confirmar" : "cancelar"}
              icono={<SlidersHorizontal size={17} strokeWidth={1.5} />}
            />
            {cantidadFiltrosAplicados > 0 && (
              <span
                className={estilos.indicadorFiltros}
                aria-label={`${cantidadFiltrosAplicados} filtros aplicados`}
              >
                {cantidadFiltrosAplicados}
              </span>
            )}
          </div>
        )}
        
        {accionesIzquierda}
      </div>
      
      {/* Selector de pestañas / Filtro */}
      {opcionesFiltro && opcionesFiltro.length > 0 && alCambiarFiltro && (
        <div className={estilos.envoltorioFiltros}>
          <span className={estilos.etiquetaFiltro}>Filtros:</span>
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
                opacity: estiloIndicador.opacity,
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
        </div>
      )}
      </div>

      {/* Botones de acción derecha */}
      {(alHacerClicAgregar || accionesDerecha) && (
        <div className={estilos.grupoDerecho}>
          {accionesDerecha}
          {!accionesDerecha && alHacerClicAgregar && (
            <BotonAccion
              onClick={alHacerClicAgregar}
              aria-label={tooltipAgregar}
              title={tooltipAgregar}
              texto={tooltipAgregar}
              icono={<Plus size={18} strokeWidth={1.5} />}
              posicionIcono="derecha"
            />
          )}
        </div>
      )}
    </section>
  );
};

export default BarraFiltros;
