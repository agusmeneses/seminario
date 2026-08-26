import React, { useState, useEffect } from 'react';
import { MoreVertical, Truck, AlertCircle, RefreshCw, Check, Trash2 } from 'lucide-react';
import { Proveedor } from '../../types/proveedor';
import estilos from './TablaProveedores.module.css';

interface PropiedadesTablaProveedores {
  proveedores: Proveedor[];
  estaCargando?: boolean;
  mensajeError?: string | null;
  alReintentar?: () => void;
  proveedorSeleccionadoCuit?: number | null;
  alSeleccionarProveedor?: (proveedorSeleccionado: Proveedor) => void;
  alEliminarProveedor?: (cuitProveedor: number) => void;
  modoBorrado?: boolean;
  idsSeleccionados?: number[];
  alAlternarSeleccion?: (cuitProveedor: number) => void;
  alAlternarSeleccionarTodos?: () => void;
}

export const TablaProveedores: React.FC<PropiedadesTablaProveedores> = ({
  proveedores,
  estaCargando = false,
  mensajeError = null,
  alReintentar,
  proveedorSeleccionadoCuit,
  alEliminarProveedor,
  modoBorrado = false,
  idsSeleccionados = [],
  alAlternarSeleccion,
  alAlternarSeleccionarTodos,
}) => {
  const [identificadorMenuAbierto, setIdentificadorMenuAbierto] = useState<number | null>(null);

  const todosSeleccionados =
    proveedores.length > 0 &&
    proveedores.every((item) => idsSeleccionados.includes(item.cuit));

  const manejarAlternarMenu = (eventoClick: React.MouseEvent, cuit: number) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto((previo) => (previo === cuit ? null : cuit));
  };

  const manejarAccionEliminar = (eventoClick: React.MouseEvent, cuit: number) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto(null);
    if (alEliminarProveedor) {
      alEliminarProveedor(cuit);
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

  const totalColumnas = modoBorrado ? 7 : 6;

  return (
    <section className={estilos.contenedorTabla} aria-label="Tabla de proveedores">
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
              <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaCuit}`}>
                CUIT
              </th>
              <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaNombre}`}>
                Nombre
              </th>
              <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaCorreo}`}>
                Correo electrónico
              </th>
              <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaTelefono}`}>
                Teléfono
              </th>
              <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaDireccion}`}>
                Dirección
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
                    <p className={estilos.textoCarga}>Cargando proveedores desde Supabase...</p>
                    <span className={estilos.subtextoCarga}>
                      Consultando la tabla public."Proveedor".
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
            {!estaCargando && !mensajeError && proveedores.length === 0 && (
              <tr>
                <td colSpan={totalColumnas} className={estilos.celdaVacia}>
                  <div className={estilos.contenedorEstadoVacio}>
                    <Truck size={32} className={estilos.iconoVacio} />
                    <p className={estilos.textoEstadoVacio}>No se encontraron proveedores</p>
                    <span className={estilos.subtextoEstadoVacio}>
                      No hay proveedores registrados o no coinciden con la búsqueda.
                    </span>
                  </div>
                </td>
              </tr>
            )}

            {/* Estado 4: Renderizado de registros */}
            {!estaCargando &&
              !mensajeError &&
              proveedores.length > 0 &&
              proveedores.map((proveedorItem, posicionIndice) => {
                const estaFilaSeleccionada =
                  modoBorrado && proveedorSeleccionadoCuit === proveedorItem.cuit;
                const estaFilaMarcadaBorrado = modoBorrado && idsSeleccionados.includes(proveedorItem.cuit);
                const estaMenuAbierto = identificadorMenuAbierto === proveedorItem.cuit;
                const esUltimasFilas = posicionIndice >= proveedores.length - 2 && proveedores.length > 2;

                return (
                  <tr
                    key={proveedorItem.cuit}
                    className={`${estilos.filaDato} ${
                      estaFilaSeleccionada || estaFilaMarcadaBorrado
                        ? estilos.filaSeleccionada
                        : ''
                    }`}
                    onClick={() => {
                      if (modoBorrado && alAlternarSeleccion) {
                        alAlternarSeleccion(proveedorItem.cuit);
                      }
                    }}
                  >
                    {modoBorrado && (
                      <td
                        className={`${estilos.celdaDato} ${estilos.celdaSeleccionDato}`}
                        onClick={(eventoCelda) => {
                          eventoCelda.stopPropagation();
                          if (alAlternarSeleccion) {
                            alAlternarSeleccion(proveedorItem.cuit);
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
                    <td className={`${estilos.celdaDato} ${estilos.celdaCuit}`}>
                      {proveedorItem.cuit}
                    </td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaNombre}`}>
                      {proveedorItem.nombre}
                    </td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaCorreo}`}>
                      {proveedorItem.correo}
                    </td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaTelefono}`}>
                      {proveedorItem.telefono || '-'}
                    </td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaDireccion}`}>
                      {proveedorItem.direccion || '-'}
                    </td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaAcciones}`}>
                      <div className={estilos.posicionadorMenu}>
                        <button
                          type="button"
                          className={estilos.botonMenuAcciones}
                          aria-label={`Acciones para ${proveedorItem.nombre}`}
                          aria-expanded={estaMenuAbierto}
                          onClick={(eventoClickBoton) =>
                            manejarAlternarMenu(eventoClickBoton, proveedorItem.cuit)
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
                                manejarAccionEliminar(eventoClickOpcion, proveedorItem.cuit)
                              }
                            >
                              <Trash2 size={13} style={{ marginRight: 6 }} />
                              Eliminar proveedor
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

export default TablaProveedores;
