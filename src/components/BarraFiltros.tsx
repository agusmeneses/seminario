import React from 'react';
import { Search } from 'lucide-react';
import estilos from './BarraFiltros.module.css';

interface PropiedadesBarraFiltros {
  terminoBusqueda: string;
  alCambiarBusqueda: (nuevoTermino: string) => void;
  filtroActivo?: string;
  opcionesFiltro?: string[];
  alCambiarFiltro?: (nuevoFiltro: string) => void;
  placeholderBusqueda?: string;
}

export const BarraFiltros: React.FC<PropiedadesBarraFiltros> = ({
  terminoBusqueda,
  alCambiarBusqueda,
  filtroActivo,
  opcionesFiltro,
  alCambiarFiltro,
  placeholderBusqueda = 'Buscar',
}) => {
  const manejarCambioTexto = (evento: React.ChangeEvent<HTMLInputElement>) => {
    alCambiarBusqueda(evento.target.value);
  };

  return (
    <section className={estilos.contenedorFiltros} aria-label="Filtros y búsqueda">
      {/* Campo de búsqueda con icono */}
      <div className={estilos.envoltorioBusqueda}>
        <Search size={15} className={estilos.iconoBusqueda} aria-hidden="true" />
        <input
          type="text"
          className={estilos.inputBusqueda}
          placeholder={placeholderBusqueda}
          value={terminoBusqueda}
          onChange={manejarCambioTexto}
          aria-label="Buscar"
        />
      </div>

      {/* Selector de pestañas / Filtro */}
      {opcionesFiltro && opcionesFiltro.length > 0 && alCambiarFiltro && (
        <div className={estilos.grupoPestanas} role="tablist" aria-label="Filtrar">
          {opcionesFiltro.map((opcion) => {
            const estaSeleccionada = filtroActivo === opcion;

            return (
              <button
                key={opcion}
                type="button"
                role="tab"
                aria-selected={estaSeleccionada}
                className={`${estilos.botonPestana} ${
                  estaSeleccionada ? estilos.botonPestanaActivo : ''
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
