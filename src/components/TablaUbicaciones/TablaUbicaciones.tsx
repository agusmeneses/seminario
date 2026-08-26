import React, { useState, useEffect } from 'react';
import { MoreVertical, MapPin, AlertCircle, RefreshCw, Check, Trash2 } from 'lucide-react';
import { Ubicacion } from '../../types/ubicacion';
import estilos from './TablaUbicaciones.module.css';

interface PropiedadesTablaUbicaciones {
  ubicaciones: Ubicacion[];
  estaCargando?: boolean;
  mensajeError?: string | null;
  alReintentar?: () => void;
  ubicacionSeleccionadaId?: number | null;
  alSeleccionarUbicacion?: (ubicacionSeleccionada: Ubicacion) => void;
  alEliminarUbicacion?: (idUbicacion: number) => void;
  modoBorrado?: boolean;
  idsSeleccionados?: number[];
  alAlternarSeleccion?: (idUbicacion: number) => void;
  alAlternarSeleccionarTodos?: () => void;
}

export const TablaUbicaciones: React.FC<PropiedadesTablaUbicaciones> = ({
  ubicaciones,
  estaCargando = false,
  mensajeError = null,
  alReintentar,
  ubicacionSeleccionadaId,
  alEliminarUbicacion,
  modoBorrado = false,
  idsSeleccionados = [],
  alAlternarSeleccion,
  alAlternarSeleccionarTodos,
}) => {
  const [identificadorMenuAbierto, setIdentificadorMenuAbierto] = useState<number | null>(null);

  const todosSeleccionados =
    ubicaciones.length > 0 &&
    ubicaciones.every((item) => idsSeleccionados.includes(item.id));

  const manejarAlternarMenu = (eventoClick: React.MouseEvent, idFila: number) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto((previo) => (previo === idFila ? null : idFila));
  };

  const manejarAccionEliminar = (eventoClick: React.MouseEvent, idUbicacion: number) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto(null);
    if (alEliminarUbicacion) {
      alEliminarUbicacion(idUbicacion);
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

  const totalColumnas = modoBorrado ? 6 : 5;

  return (
    <section className={estilos.contenedorTabla} aria-label="Tabla de ubicaciones">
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
              <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaEdificio}`}>
                Edificio ID
              </th>
              <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaPiso}`}>
                Piso
              </th>
              <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaOficina}`}>
                Oficina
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
                    <p className={estilos.textoCarga}>Cargando ubicaciones desde Supabase...</p>
                    <span className={estilos.subtextoCarga}>
                      Consultando la tabla public."Ubicacion".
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
            {!estaCargando && !mensajeError && ubicaciones.length === 0 && (
              <tr>
                <td colSpan={totalColumnas} className={estilos.celdaVacia}>
                  <div className={estilos.contenedorEstadoVacio}>
                    <MapPin size={32} className={estilos.iconoVacio} />
                    <p className={estilos.textoEstadoVacio}>No se encontraron ubicaciones</p>
                    <span className={estilos.subtextoEstadoVacio}>
                      No hay registros guardados o no coinciden con la búsqueda.
                    </span>
                  </div>
                </td>
              </tr>
            )}

            {/* Estado 4: Renderizado de registros de Ubicación */}
            {!estaCargando &&
              !mensajeError &&
              ubicaciones.length > 0 &&
              ubicaciones.map((ubicacionItem, posicionIndice) => {
                const estaFilaSeleccionada =
                  modoBorrado && ubicacionSeleccionadaId === ubicacionItem.id;
                const estaFilaMarcadaBorrado = modoBorrado && idsSeleccionados.includes(ubicacionItem.id);
                const estaMenuAbierto = identificadorMenuAbierto === ubicacionItem.id;
                const esUltimasFilas = posicionIndice >= ubicaciones.length - 2 && ubicaciones.length > 2;

                return (
                  <tr
                    key={ubicacionItem.id}
                    className={`${estilos.filaDato} ${
                      estaFilaSeleccionada || estaFilaMarcadaBorrado
                        ? estilos.filaSeleccionada
                        : ''
                    }`}
                    onClick={() => {
                      if (modoBorrado && alAlternarSeleccion) {
                        alAlternarSeleccion(ubicacionItem.id);
                      }
                    }}
                  >
                    {modoBorrado && (
                      <td
                        className={`${estilos.celdaDato} ${estilos.celdaSeleccionDato}`}
                        onClick={(eventoCelda) => {
                          eventoCelda.stopPropagation();
                          if (alAlternarSeleccion) {
                            alAlternarSeleccion(ubicacionItem.id);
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
                      {ubicacionItem.id}
                    </td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaEdificio}`}>
                      {ubicacionItem.idEdificio}
                    </td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaPiso}`}>
                      {ubicacionItem.piso}
                    </td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaOficina}`}>
                      {ubicacionItem.oficina}
                    </td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaAcciones}`}>
                      <div className={estilos.posicionadorMenu}>
                        <button
                          type="button"
                          className={estilos.botonMenuAcciones}
                          aria-label={`Acciones para ubicación ${ubicacionItem.id}`}
                          aria-expanded={estaMenuAbierto}
                          onClick={(eventoClickBoton) =>
                            manejarAlternarMenu(eventoClickBoton, ubicacionItem.id)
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
                                manejarAccionEliminar(eventoClickOpcion, ubicacionItem.id)
                              }
                            >
                              <Trash2 size={13} style={{ marginRight: 6 }} />
                              Eliminar ubicación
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

export default TablaUbicaciones;
