import React, { useState, useEffect } from 'react';
import { MoreVertical, Layers, AlertCircle, RefreshCw, Check, Trash2, Edit2 } from 'lucide-react';
import { TipoEquipo } from '../../types/tipoEquipo';
import estilos from './TablaTipoEquipo.module.css';

interface PropiedadesTablaTipoEquipo {
  tiposEquipo: TipoEquipo[];
  estaCargando?: boolean;
  mensajeError?: string | null;
  alReintentar?: () => void;
  tipoEquipoSeleccionadoId?: number | null;
  alSeleccionarTipoEquipo?: (tipoEquipoSeleccionado: TipoEquipo) => void;
  alEliminarTipoEquipo?: (idTipoEquipo: number) => void;
  alEditarTipoEquipo?: (tipoEquipo: TipoEquipo) => void;
  modoBorrado?: boolean;
  idsSeleccionados?: number[];
  alAlternarSeleccion?: (idTipoEquipo: number) => void;
  alAlternarSeleccionarTodos?: () => void;
}

export const TablaTipoEquipo: React.FC<PropiedadesTablaTipoEquipo> = ({
  tiposEquipo,
  estaCargando = false,
  mensajeError = null,
  alReintentar,
  tipoEquipoSeleccionadoId,
  alEliminarTipoEquipo,
  alEditarTipoEquipo,
  modoBorrado = false,
  idsSeleccionados = [],
  alAlternarSeleccion,
  alAlternarSeleccionarTodos,
}) => {
  const [identificadorMenuAbierto, setIdentificadorMenuAbierto] = useState<number | null>(null);

  const todosSeleccionados =
    tiposEquipo.length > 0 &&
    tiposEquipo.every((item) => idsSeleccionados.includes(item.id));

  const manejarAlternarMenu = (eventoClick: React.MouseEvent, idFila: number) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto((previo) => (previo === idFila ? null : idFila));
  };

  const manejarAccionEditar = (eventoClick: React.MouseEvent, item: TipoEquipo) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto(null);
    if (alEditarTipoEquipo) {
      alEditarTipoEquipo(item);
    }
  };

  const manejarAccionEliminar = (eventoClick: React.MouseEvent, idTipoEquipo: number) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto(null);
    if (alEliminarTipoEquipo) {
      alEliminarTipoEquipo(idTipoEquipo);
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
    <section className={estilos.contenedorTabla} aria-label="Tabla de tipos de equipo">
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
                    <p className={estilos.textoCarga}>Cargando tipos de equipo desde Supabase...</p>
                    <span className={estilos.subtextoCarga}>
                      Consultando la tabla public."Tipo_Equipo".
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
            {!estaCargando && !mensajeError && tiposEquipo.length === 0 && (
              <tr>
                <td colSpan={totalColumnas} className={estilos.celdaVacia}>
                  <div className={estilos.contenedorEstadoVacio}>
                    <Layers size={32} className={estilos.iconoVacio} />
                    <p className={estilos.textoEstadoVacio}>No se encontraron tipos de equipo</p>
                    <span className={estilos.subtextoEstadoVacio}>
                      No hay registros guardados o no coinciden con la búsqueda.
                    </span>
                  </div>
                </td>
              </tr>
            )}

            {/* Estado 4: Renderizado de registros */}
            {!estaCargando &&
              !mensajeError &&
              tiposEquipo.length > 0 &&
              tiposEquipo.map((tipoEquipoItem, posicionIndice) => {
                const estaFilaSeleccionada =
                  modoBorrado && tipoEquipoSeleccionadoId === tipoEquipoItem.id;
                const estaFilaMarcadaBorrado = modoBorrado && idsSeleccionados.includes(tipoEquipoItem.id);
                const estaMenuAbierto = identificadorMenuAbierto === tipoEquipoItem.id;
                const esUltimasFilas = posicionIndice >= tiposEquipo.length - 2 && tiposEquipo.length > 2;

                return (
                  <tr
                    key={tipoEquipoItem.id}
                    className={`${estilos.filaDato} ${
                      estaFilaSeleccionada || estaFilaMarcadaBorrado
                        ? estilos.filaSeleccionada
                        : ''
                    }`}
                    onClick={() => {
                      if (modoBorrado && alAlternarSeleccion) {
                        alAlternarSeleccion(tipoEquipoItem.id);
                      }
                    }}
                  >
                    {modoBorrado && (
                      <td
                        className={`${estilos.celdaDato} ${estilos.celdaSeleccionDato}`}
                        onClick={(eventoCelda) => {
                          eventoCelda.stopPropagation();
                          if (alAlternarSeleccion) {
                            alAlternarSeleccion(tipoEquipoItem.id);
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
                      {tipoEquipoItem.id}
                    </td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaNombre}`}>
                      {tipoEquipoItem.nombre}
                    </td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaDescripcion}`}>
                      {tipoEquipoItem.descripcion || '-'}
                    </td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaAcciones}`}>
                      <div className={estilos.posicionadorMenu}>
                        <button
                          type="button"
                          className={estilos.botonMenuAcciones}
                          aria-label={`Acciones para ${tipoEquipoItem.nombre}`}
                          aria-expanded={estaMenuAbierto}
                          onClick={(eventoClickBoton) =>
                            manejarAlternarMenu(eventoClickBoton, tipoEquipoItem.id)
                          }
                        >
                          <MoreVertical size={16} />
                        </button>

                        {estaMenuAbierto && (
                          <div
                            className={`${estilos.menuDesplegable} ${
                              esUltimasFilas ? estilos.menuDesplegableArriba : ''
                            }`}
                            role="menu"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              className={estilos.opcionMenuEditar}
                              onClick={(eventoClickOpcion) =>
                                manejarAccionEditar(eventoClickOpcion, tipoEquipoItem)
                              }
                            >
                              <Edit2 size={13} style={{ marginRight: 6 }} />
                              Editar tipo de equipo
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className={estilos.opcionMenuEliminar}
                              onClick={(eventoClickOpcion) =>
                                manejarAccionEliminar(eventoClickOpcion, tipoEquipoItem.id)
                              }
                            >
                              <Trash2 size={13} style={{ marginRight: 6 }} />
                              Eliminar tipo de equipo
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

export default TablaTipoEquipo;
