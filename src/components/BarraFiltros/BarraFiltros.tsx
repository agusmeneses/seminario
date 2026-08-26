import React from 'react';
import { Search } from 'lucide-react';
import { TipoFiltroRol } from '../../types/usuario';
import estilos from './BarraFiltros.module.css';

interface PropiedadesBarraFiltros {
  terminoBusqueda: string;
  alCambiarBusqueda: (nuevoTermino: string) => void;
  filtroRol: TipoFiltroRol;
  alCambiarFiltroRol: (nuevoRol: TipoFiltroRol) => void;
}

export const BarraFiltros: React.FC<PropiedadesBarraFiltros> = ({
  terminoBusqueda,
  alCambiarBusqueda,
  filtroRol,
  alCambiarFiltroRol,
}) => {
  const opcionesFiltro: TipoFiltroRol[] = [
    'Todos',
    'Administrador',
    'Técnico',
    'Usuario autorizado',
  ];

  // Manejador del evento de cambio en el campo de texto de búsqueda
  const manejarCambioTexto = (evento: React.ChangeEvent<HTMLInputElement>) => {
    alCambiarBusqueda(evento.target.value);
  };

  return (
    <section className={estilos.contenedorFiltros} aria-label="Filtros y búsqueda de usuarios">
      {/* Campo de búsqueda con icono */}
      <div className={estilos.envoltorioBusqueda}>
        <Search size={18} className={estilos.iconoBusqueda} aria-hidden="true" />
        <input
          type="text"
          className={estilos.inputBusqueda}
          placeholder="Buscar"
          value={terminoBusqueda}
          onChange={manejarCambioTexto}
          aria-label="Buscar usuarios por nombre, correo, legajo o teléfono"
        />
      </div>

      {/* Selector de pestañas / Filtro por rol */}
      <div className={estilos.grupoPestanas} role="tablist" aria-label="Filtrar por rol de usuario">
        {opcionesFiltro.map((opcion) => {
          const estaSeleccionada = filtroRol === opcion;

          return (
            <button
              key={opcion}
              type="button"
              role="tab"
              aria-selected={estaSeleccionada}
              className={`${estilos.botonPestana} ${
                estaSeleccionada ? estilos.botonPestanaActivo : ''
              }`}
              onClick={() => alCambiarFiltroRol(opcion)}
            >
              {opcion}
            </button>
          );
        })}
      </div>
    </section>
  );
};

export default BarraFiltros;
