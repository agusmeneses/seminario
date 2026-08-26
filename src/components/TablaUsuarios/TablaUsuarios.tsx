import React, { useState, useEffect } from 'react';
import { MoreVertical, UserX, AlertCircle, RefreshCw, Check } from 'lucide-react';
import { Usuario } from '../../types/usuario';
import estilos from './TablaUsuarios.module.css';

interface PropiedadesTablaUsuarios {
  usuarios: Usuario[];
  estaCargando?: boolean;
  mensajeError?: string | null;
  alReintentar?: () => void;
  usuarioSeleccionadoId?: string | null;
  alSeleccionarUsuario?: (usuarioSeleccionado: Usuario) => void;
  alEliminarUsuario?: (identificadorUsuario: string) => void;
  modoBorrado?: boolean;
  idsSeleccionados?: string[];
  alAlternarSeleccion?: (identificadorUsuario: string) => void;
  alAlternarSeleccionarTodos?: () => void;
}

export const TablaUsuarios: React.FC<PropiedadesTablaUsuarios> = ({
  usuarios,
  estaCargando = false,
  mensajeError = null,
  alReintentar,
  usuarioSeleccionadoId,
  alSeleccionarUsuario,
  alEliminarUsuario,
  modoBorrado = false,
  idsSeleccionados = [],
  alAlternarSeleccion,
  alAlternarSeleccionarTodos,
}) => {
  // Control de estado para el identificador de la fila cuyo menú contextual se encuentra abierto
  const [identificadorMenuAbierto, setIdentificadorMenuAbierto] = useState<string | null>(null);

  const todosSeleccionados =
    usuarios.length > 0 && idsSeleccionados.length === usuarios.length;

  // Alterna la visibilidad del menú contextual de una fila específica
  const manejarAlternarMenu = (eventoClick: React.MouseEvent, identificadorFila: string) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto((identificadorPrevio) =>
      identificadorPrevio === identificadorFila ? null : identificadorFila
    );
  };

  // Ejecuta la eliminación de un usuario seleccionado desde el menú contextual
  const manejarAccionEliminar = (eventoClick: React.MouseEvent, identificadorUsuario: string) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto(null);
    if (alEliminarUsuario) {
      alEliminarUsuario(identificadorUsuario);
    }
  };

  // Cierra cualquier menú contextual abierto al hacer clic fuera del mismo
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
    <section className={estilos.contenedorTabla} aria-label="Tabla de usuarios registrados">
      <div className={estilos.envoltorioScroll}>
        <table className={estilos.tablaPrincipal}>
          <thead>
            <tr className={estilos.filaCabecera}>
              {modoBorrado && (
                <th
                  scope="col"
                  className={`${estilos.celdaCabecera} ${estilos.celdaSeleccionCabecera}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (alAlternarSeleccionarTodos) alAlternarSeleccionarTodos();
                  }}
                >
                  <label
                    className={estilos.envoltorioCheckbox}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="checkbox"
                      className={estilos.inputCheckboxOculto}
                      checked={todosSeleccionados}
                      onChange={() => {
                        if (alAlternarSeleccionarTodos) alAlternarSeleccionarTodos();
                      }}
                    />
                    <div
                      className={`${estilos.cajaCheckbox} ${
                        todosSeleccionados ? estilos.cajaCheckboxMarcada : ''
                      }`}
                    >
                      {todosSeleccionados && <Check size={12} strokeWidth={3} />}
                    </div>
                  </label>
                </th>
              )}
              <th scope="col" className={estilos.celdaCabecera}>Legajo</th>
              <th scope="col" className={estilos.celdaCabecera}>Nombre</th>
              <th scope="col" className={estilos.celdaCabecera}>Tipo</th>
              <th scope="col" className={estilos.celdaCabecera}>Correo</th>
              <th scope="col" className={estilos.celdaCabecera}>Teléfono</th>
              <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaAccionesCabecera}`}>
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
                    <p className={estilos.textoCarga}>Cargando usuarios desde Supabase...</p>
                    <span className={estilos.subtextoCarga}>
                      Consultando las tablas de administración, técnicos y usuarios autorizados.
                    </span>
                  </div>
                </td>
              </tr>
            )}

            {/* Estado 2: Error en la conexión o consulta a la base de datos */}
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

            {/* Estado 3: Lista vacía o sin coincidencias */}
            {!estaCargando && !mensajeError && usuarios.length === 0 && (
              <tr>
                <td colSpan={totalColumnas} className={estilos.celdaVacia}>
                  <div className={estilos.contenedorEstadoVacio}>
                    <UserX size={32} className={estilos.iconoVacio} />
                    <p className={estilos.textoEstadoVacio}>No se encontraron usuarios</p>
                    <span className={estilos.subtextoEstadoVacio}>
                      No hay registros en la base de datos o no coinciden con los filtros aplicados.
                    </span>
                  </div>
                </td>
              </tr>
            )}

            {/* Estado 4: Renderizado de registros obtenidos con éxito */}
            {!estaCargando && !mensajeError && usuarios.length > 0 && (
              usuarios.map((usuarioElemento) => {
                const estaFilaSeleccionada = usuarioSeleccionadoId === usuarioElemento.id;
                const estaMenuAbierto = identificadorMenuAbierto === usuarioElemento.id;
                const estaMarcadoBorrado = idsSeleccionados.includes(usuarioElemento.id);

                return (
                  <tr
                    key={usuarioElemento.id}
                    className={`${estilos.filaDato} ${
                      estaFilaSeleccionada || estaMarcadoBorrado ? estilos.filaSeleccionada : ''
                    }`}
                    onClick={() => {
                      if (modoBorrado) {
                        if (alAlternarSeleccion) alAlternarSeleccion(usuarioElemento.id);
                      } else if (alSeleccionarUsuario) {
                        alSeleccionarUsuario(usuarioElemento);
                      }
                    }}
                  >
                    {modoBorrado && (
                      <td
                        className={`${estilos.celdaDato} ${estilos.celdaSeleccionDato}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (alAlternarSeleccion) alAlternarSeleccion(usuarioElemento.id);
                        }}
                      >
                        <label
                          className={estilos.envoltorioCheckbox}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            className={estilos.inputCheckboxOculto}
                            checked={estaMarcadoBorrado}
                            onChange={() => {
                              if (alAlternarSeleccion) alAlternarSeleccion(usuarioElemento.id);
                            }}
                          />
                          <div
                            className={`${estilos.cajaCheckbox} ${
                              estaMarcadoBorrado ? estilos.cajaCheckboxMarcada : ''
                            }`}
                          >
                            {estaMarcadoBorrado && <Check size={12} strokeWidth={3} />}
                          </div>
                        </label>
                      </td>
                    )}
                    <td className={estilos.celdaDato}>{usuarioElemento.legajo}</td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaNombre}`}>
                      {usuarioElemento.nombre}
                    </td>
                    <td className={estilos.celdaDato}>{usuarioElemento.tipo}</td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaCorreo}`}>
                      {usuarioElemento.correo}
                    </td>
                    <td className={estilos.celdaDato}>{usuarioElemento.telefono}</td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaAcciones}`}>
                      <div className={estilos.posicionadorMenu}>
                        <button
                          type="button"
                          className={estilos.botonMenuAcciones}
                          aria-label={`Acciones para ${usuarioElemento.nombre}`}
                          aria-expanded={estaMenuAbierto}
                          onClick={(eventoClickBoton) =>
                            manejarAlternarMenu(eventoClickBoton, usuarioElemento.id)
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
                                manejarAccionEliminar(eventoClickOpcion, usuarioElemento.id)
                              }
                            >
                              Eliminar usuario
                            </button>
                          </div>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};

export default TablaUsuarios;
