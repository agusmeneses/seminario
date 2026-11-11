import React, { useRef, useState, useEffect } from "react";
import { Search, Plus, SlidersHorizontal, ArrowUpDown, Check } from "lucide-react";
import estilos from "./BarraFiltros.module.css";
import { BotonAccion } from "./BotonAccion";

export interface OpcionOrden {
  id: string;
  etiqueta: string;
}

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
  opcionesOrden?: OpcionOrden[];
  ordenActivo?: string;
  alCambiarOrden?: (nuevoOrden: string) => void;
  tooltipOrdenar?: string;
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
  opcionesOrden,
  ordenActivo,
  alCambiarOrden,
  tooltipOrdenar = "Ordenar",
  accionesIzquierda,
  accionesDerecha,
  estaFiltrosAbierto = false,
}) => {
  const contenedorTabsRef = useRef<HTMLDivElement>(null);
  const menuOrdenarRef = useRef<HTMLDivElement>(null);
  const [menuOrdenarAbierto, setMenuOrdenarAbierto] = useState(false);
  const [estiloIndicador, setEstiloIndicador] = useState({
    left: 0,
    width: 0,
    opacity: 0,
  });

  useEffect(() => {
    if (!menuOrdenarAbierto) return;
    const manejarClickFuera = (e: MouseEvent) => {
      if (menuOrdenarRef.current && !menuOrdenarRef.current.contains(e.target as Node)) {
        setMenuOrdenarAbierto(false);
      }
    };
    document.addEventListener("mousedown", manejarClickFuera);
    return () => document.removeEventListener("mousedown", manejarClickFuera);
  }, [menuOrdenarAbierto]);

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

        {/* Botón y menú desplegable de ordenar */}
        {opcionesOrden && opcionesOrden.length > 0 && alCambiarOrden && (
          <div className={estilos.contenedorOrdenar} ref={menuOrdenarRef}>
            <BotonAccion
              onClick={() => setMenuOrdenarAbierto((prev) => !prev)}
              aria-label={tooltipOrdenar}
              title={tooltipOrdenar}
              variante={menuOrdenarAbierto ? "confirmar" : "cancelar"}
              icono={<ArrowUpDown size={17} strokeWidth={1.5} />}
            />
            {menuOrdenarAbierto && (
              <div className={estilos.menuOrdenarDropdown} role="menu">
                <div className={estilos.tituloMenuOrdenar}>Ordenar por</div>
                {opcionesOrden.map((opcion) => {
                  const estaActivo = ordenActivo === opcion.id;
                  return (
                    <button
                      key={opcion.id}
                      type="button"
                      role="menuitem"
                      className={`${estilos.opcionOrden} ${estaActivo ? estilos.opcionOrdenActiva : ""}`}
                      onClick={() => {
                        alCambiarOrden(opcion.id);
                        setMenuOrdenarAbierto(false);
                      }}
                    >
                      <span>{opcion.etiqueta}</span>
                      {estaActivo && <Check size={14} className={estilos.iconoCheckOrden} />}
                    </button>
                  );
                })}
              </div>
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

      {/* Slot para ubicar el panel de filtros encima del botón "Nuevo" en móvil */}
      <div className={estilos.slotPanelFiltros} data-slot-filtros="true" />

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
