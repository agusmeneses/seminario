import React, { useState, useEffect } from 'react';
import { MoreVertical, Tag, AlertCircle, RefreshCw, Check } from 'lucide-react';
import { Especialidad } from '../../types/usuario';
import estilos from './TablaEspecialidades.module.css';

interface PropiedadesTablaEspecialidades {
  especialidades: Especialidad[];
  estaCargando?: boolean;
  mensajeError?: string | null;
  alReintentar?: () => void;
  especialidadSeleccionadaId?: string | null;
  alSeleccionarEspecialidad?: (especialidadSeleccionada: Especialidad) => void;
  alEliminarEspecialidad?: (idEspecialidad: string) => void;
  modoBorrado?: boolean;
  idsSeleccionados?: string[];
  alAlternarSeleccion?: (idEspecialidad: string) => void;
  alAlternarSeleccionarTodos?: () => void;
}

export const TablaEspecialidades: React.FC<PropiedadesTablaEspecialidades> = ({
  especialidades,
  estaCargando = false,
  mensajeError = null,
  alReintentar,
  especialidadSeleccionadaId,
  alSeleccionarEspecialidad,
  alEliminarEspecialidad,
  modoBorrado = false,
  idsSeleccionados = [],
  alAlternarSeleccion,
  alAlternarSeleccionarTodos,
}) => {
  const [identificadorMenuAbierto, setIdentificadorMenuAbierto] = useState<string | null>(null);

  const todosSeleccionados =
    especialidades.length > 0 &&
    especialidades.every((item) => idsSeleccionados.includes(item.id));

  const manejarAlternarMenu = (eventoClick: React.MouseEvent, idFila: string) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto((previo) => (previo === idFila ? null : idFila));
  };

  const manejarAccionEliminar = (eventoClick: React.MouseEvent, idEspecialidad: string) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto(null);
    if (alEliminarEspecialidad) {
      alEliminarEspecialidad(idEspecialidad);
    }
  };

  useEffect(() => {
    const manejarClickFuera = () => {
      setIdentificadorMenuAbierto(null);
    };

    window.addEventListener('click', manejarClickFuera);
    return () => {
      window.removeEventListener('click', manejarClickFuera);
    };
  }, []);

  const totalColumnas = modoBorrado ? 5 : 4;

  return (
    <section className={estilos.contenedorTabla} aria-label="Tabla de especialidades">
      <div className={estilos.envoltorioScroll}>
        <table className={estilos.tablaPrincipal}>
          <thead>
            <tr className={estilos.filaCabecera}>
              {modoBorrado && (
                <th
                  scope="col"
                  className={`${estilos.celdaCabecera} ${estilos.celdaSeleccionCabecera}`}
                  onClick={(eventoCabecera) => {
                    eventoCabecera.stopPropagation();
                    if (alAlternarSeleccionarTodos) {
                      alAlternarSeleccionarTodos();
                    }
                  }}
                >
                  <div
                    className={estilos.envoltorioCheckbox}
                    title="Seleccionar o deseleccionar todos"
                    role="checkbox"
                    aria-checked={todosSeleccionados}
                  >
                    <span
                      className={`${estilos.cajaCheckbox} ${
                        todosSeleccionados ? estilos.cajaCheckboxMarcada : ''
                      }`}
                    >
                      {todosSeleccionados && <Check size={12} strokeWidth={3} />}
                    </span>
                  </div>
                </th>
              )}
              <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaId}`}>
                Id
              </th>
              <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaNombre}`}>
                Nombre
              </th>
              <th scope="col" className={estilos.celdaCabecera}>
                Descripción
              </th>
              <th
                scope="col"
                className={`${estilos.celdaCabecera} ${estilos.celdaAccionesCabecera}`}
              >
                <span className={estilos.textoOcultoAccesibilidad}>Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {/* Estado 1: Cargando datos desde Supabase */}
            {estaCargando && (
              <tr>
                <td colSpan={totalColumnas} className={estilos.celdaCarga}>
                  <div className={estilos.contenedorCarga}>
                    <div className={estilos.spinnerCarga} role="status" aria-label="Cargando..." />
                    <p className={estilos.textoCarga}>Cargando especialidades...</p>
                    <span className={estilos.subtextoCarga}>
                      Obteniendo registros desde la base de datos de Supabase.
                    </span>
                  </div>
                </td>
              </tr>
            )}

            {/* Estado 2: Error en la conexión */}
            {!estaCargando && mensajeError && (
              <tr>
                <td colSpan={totalColumnas} className={estilos.celdaError}>
                  <div className={estilos.contenedorError}>
                    <AlertCircle size={36} className={estilos.iconoError} />
                    <p className={estilos.textoError}>Error al cargar la información</p>
                    <span className={estilos.descripcionError}>{mensajeError}</span>
                    {alReintentar && (
                      <button
                        type="button"
                        className={estilos.botonReintentar}
                        onClick={alReintentar}
                      >
                        <RefreshCw size={15} />
                        <span>Reintentar conexión</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )}

            {/* Estado 3: Lista vacía */}
            {!estaCargando && !mensajeError && especialidades.length === 0 && (
              <tr>
                <td colSpan={totalColumnas} className={estilos.celdaVacia}>
                  <div className={estilos.contenedorEstadoVacio}>
                    <Tag size={32} className={estilos.iconoVacio} />
                    <p className={estilos.textoEstadoVacio}>No se encontraron especialidades</p>
                    <span className={estilos.subtextoEstadoVacio}>
                      No hay registros disponibles o no coinciden con la búsqueda.
                    </span>
                  </div>
                </td>
              </tr>
            )}

            {/* Estado 4: Renderizado de registros */}
            {!estaCargando &&
              !mensajeError &&
              especialidades.length > 0 &&
              especialidades.map((especialidadItem) => {
                const estaFilaSeleccionada =
                  especialidadSeleccionadaId === especialidadItem.id;
                const estaFilaMarcadaBorrado = idsSeleccionados.includes(especialidadItem.id);
                const estaMenuAbierto = identificadorMenuAbierto === especialidadItem.id;

                return (
                  <tr
                    key={especialidadItem.id}
                    className={`${estilos.filaDato} ${
                      estaFilaSeleccionada || estaFilaMarcadaBorrado
                        ? estilos.filaSeleccionada
                        : ''
                    }`}
                    onClick={() => {
                      if (modoBorrado) {
                        if (alAlternarSeleccion) {
                          alAlternarSeleccion(especialidadItem.id);
                        }
                      } else if (alSeleccionarEspecialidad) {
                        alSeleccionarEspecialidad(especialidadItem);
                      }
                    }}
                  >
                    {modoBorrado && (
                      <td
                        className={`${estilos.celdaDato} ${estilos.celdaSeleccionDato}`}
                        onClick={(eventoCelda) => {
                          eventoCelda.stopPropagation();
                          if (alAlternarSeleccion) {
                            alAlternarSeleccion(especialidadItem.id);
                          }
                        }}
                      >
                        <div
                          className={estilos.envoltorioCheckbox}
                          role="checkbox"
                          aria-checked={estaFilaMarcadaBorrado}
                        >
                          <span
                            className={`${estilos.cajaCheckbox} ${
                              estaFilaMarcadaBorrado ? estilos.cajaCheckboxMarcada : ''
                            }`}
                          >
                            {estaFilaMarcadaBorrado && <Check size={12} strokeWidth={3} />}
                          </span>
                        </div>
                      </td>
                    )}
                    <td className={`${estilos.celdaDato} ${estilos.celdaId}`}>
                      {especialidadItem.id}
                    </td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaNombre}`}>
                      {especialidadItem.nombre}
                    </td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaDescripcion}`}>
                      {especialidadItem.descripcion || '-'}
                    </td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaAcciones}`}>
                      <div className={estilos.posicionadorMenu}>
                        <button
                          type="button"
                          className={estilos.botonMenuAcciones}
                          aria-label={`Acciones para ${especialidadItem.nombre}`}
                          aria-expanded={estaMenuAbierto}
                          onClick={(eventoClickBoton) =>
                            manejarAlternarMenu(eventoClickBoton, especialidadItem.id)
                          }
                        >
                          <MoreVertical size={16} />
                        </button>

                        {estaMenuAbierto && (
                          <div className={estilos.menuDesplegable} role="menu">
                            <button
                              type="button"
                              role="menuitem"
                              className={estilos.opcionMenuEliminar}
                              onClick={(eventoClickOpcion) =>
                                manejarAccionEliminar(eventoClickOpcion, especialidadItem.id)
                              }
                            >
                              Eliminar especialidad
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export default TablaEspecialidades;
