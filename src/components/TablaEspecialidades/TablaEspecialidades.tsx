import React, { useState, useEffect } from 'react';
import { MoreVertical, Tag, AlertCircle, RefreshCw, Check, X, Edit2, Trash2 } from 'lucide-react';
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
  alEditarEspecialidad?: (
    especialidadOriginal: Especialidad,
    datosEditados: Partial<Especialidad>
  ) => Promise<void> | void;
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
  alEliminarEspecialidad,
  alEditarEspecialidad,
  modoBorrado = false,
  idsSeleccionados = [],
  alAlternarSeleccion,
  alAlternarSeleccionarTodos,
}) => {
  const [identificadorMenuAbierto, setIdentificadorMenuAbierto] = useState<string | null>(null);

  // Estado para la edición inline de filas
  const [idFilaEditando, setIdFilaEditando] = useState<string | null>(null);
  const [datosEdicion, setDatosEdicion] = useState<{
    id: string;
    nombre: string;
    descripcion: string;
  }>({
    id: '',
    nombre: '',
    descripcion: '',
  });

  const todosSeleccionados =
    especialidades.length > 0 &&
    especialidades.every((item) => idsSeleccionados.includes(item.id));

  const manejarAlternarMenu = (eventoClick: React.MouseEvent, idFila: string) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto((previo) => (previo === idFila ? null : idFila));
  };

  const manejarIniciarEdicion = (eventoClick: React.MouseEvent, especialidad: Especialidad) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto(null);
    setIdFilaEditando(especialidad.id);
    setDatosEdicion({
      id: especialidad.id,
      nombre: especialidad.nombre,
      descripcion: especialidad.descripcion === 'Sin descripción' ? '' : especialidad.descripcion,
    });
  };

  const manejarGuardarEdicion = async (
    eventoClick: React.MouseEvent,
    especialidadOriginal: Especialidad
  ) => {
    eventoClick.stopPropagation();
    if (alEditarEspecialidad) {
      await alEditarEspecialidad(especialidadOriginal, {
        id: datosEdicion.id.trim(),
        nombre: datosEdicion.nombre.trim(),
        descripcion: datosEdicion.descripcion.trim(),
      });
    }
    setIdFilaEditando(null);
  };

  const manejarCancelarEdicion = (eventoClick: React.MouseEvent) => {
    eventoClick.stopPropagation();
    setIdFilaEditando(null);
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
              especialidades.map((especialidadItem, posicionIndice) => {
                const estaFilaSeleccionada =
                  modoBorrado && especialidadSeleccionadaId === especialidadItem.id;
                const estaFilaMarcadaBorrado = modoBorrado && idsSeleccionados.includes(especialidadItem.id);
                const estaMenuAbierto = identificadorMenuAbierto === especialidadItem.id;
                const estaEditandoFila = idFilaEditando === especialidadItem.id;
                const esUltimasFilas = posicionIndice >= especialidades.length - 2 && especialidades.length > 2;

                return (
                  <tr
                    key={especialidadItem.id}
                    className={`${estilos.filaDato} ${
                      estaFilaSeleccionada || estaFilaMarcadaBorrado || estaEditandoFila
                        ? estilos.filaSeleccionada
                        : ''
                    }`}
                    onClick={() => {
                      if (estaEditandoFila) return;
                      if (modoBorrado && alAlternarSeleccion) {
                        alAlternarSeleccion(especialidadItem.id);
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
                    {/* Celda ID */}
                    <td className={`${estilos.celdaDato} ${estilos.celdaId}`}>
                      {estaEditandoFila ? (
                        <input
                          type="text"
                          className={estilos.inputEditarInline}
                          value={datosEdicion.id}
                          onChange={(e) =>
                            setDatosEdicion((prev) => ({ ...prev, id: e.target.value }))
                          }
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        especialidadItem.id
                      )}
                    </td>
                    {/* Celda Nombre */}
                    <td className={`${estilos.celdaDato} ${estilos.celdaNombre}`}>
                      {estaEditandoFila ? (
                        <input
                          type="text"
                          className={estilos.inputEditarInline}
                          value={datosEdicion.nombre}
                          onChange={(e) =>
                            setDatosEdicion((prev) => ({ ...prev, nombre: e.target.value }))
                          }
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        especialidadItem.nombre
                      )}
                    </td>
                    {/* Celda Descripción */}
                    <td className={`${estilos.celdaDato} ${estilos.celdaDescripcion}`}>
                      {estaEditandoFila ? (
                        <input
                          type="text"
                          className={estilos.inputEditarInline}
                          value={datosEdicion.descripcion}
                          onChange={(e) =>
                            setDatosEdicion((prev) => ({ ...prev, descripcion: e.target.value }))
                          }
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        especialidadItem.descripcion || '-'
                      )}
                    </td>
                    {/* Celda Acciones */}
                    <td className={`${estilos.celdaDato} ${estilos.celdaAcciones}`}>
                      {estaEditandoFila ? (
                        <div className={estilos.contenedorAccionesEdicion}>
                          <button
                            type="button"
                            className={estilos.botonGuardarFila}
                            title="Guardar cambios"
                            onClick={(e) => manejarGuardarEdicion(e, especialidadItem)}
                          >
                            <Check size={14} />
                          </button>
                          <button
                            type="button"
                            className={estilos.botonCancelarFila}
                            title="Cancelar edición"
                            onClick={manejarCancelarEdicion}
                          >
                            <X size={14} />
                          </button>
                        </div>
                      ) : (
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
                            <div
                              className={`${estilos.menuDesplegable} ${
                                esUltimasFilas ? estilos.menuDesplegableArriba : ''
                              }`}
                              role="menu"
                            >
                              <button
                                type="button"
                                role="menuitem"
                                className={estilos.opcionMenuEliminar}
                                onClick={(eventoClickOpcion) =>
                                  manejarAccionEliminar(eventoClickOpcion, especialidadItem.id)
                                }
                              >
                                <Trash2 size={13} style={{ marginRight: 6 }} />
                                Eliminar especialidad
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                className={estilos.opcionMenuEditar}
                                onClick={(eventoClickOpcion) =>
                                  manejarIniciarEdicion(eventoClickOpcion, especialidadItem)
                                }
                              >
                                <Edit2 size={13} style={{ marginRight: 6 }} />
                                Editar especialidad
                              </button>
                            </div>
                          )}
                        </div>
                      )}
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
