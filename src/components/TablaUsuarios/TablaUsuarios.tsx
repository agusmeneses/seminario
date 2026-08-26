import React, { useState, useEffect } from 'react';
import { MoreVertical, UserX, AlertCircle, RefreshCw, Check, X, Edit2, Trash2 } from 'lucide-react';
import { Usuario, RolUsuario } from '../../types/usuario';
import estilos from './TablaUsuarios.module.css';

interface PropiedadesTablaUsuarios {
  usuarios: Usuario[];
  estaCargando?: boolean;
  mensajeError?: string | null;
  alReintentar?: () => void;
  usuarioSeleccionadoId?: string | null;
  alSeleccionarUsuario?: (usuarioSeleccionado: Usuario) => void;
  alEliminarUsuario?: (identificadorUsuario: string) => void;
  alEditarUsuario?: (usuarioOriginal: Usuario, datosEditados: Partial<Usuario>) => Promise<void> | void;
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
  alEliminarUsuario,
  alEditarUsuario,
  modoBorrado = false,
  idsSeleccionados = [],
  alAlternarSeleccion,
  alAlternarSeleccionarTodos,
}) => {
  // Control de estado para el identificador de la fila cuyo menú contextual se encuentra abierto
  const [identificadorMenuAbierto, setIdentificadorMenuAbierto] = useState<string | null>(null);

  // Estado para la edición inline de filas
  const [idFilaEditando, setIdFilaEditando] = useState<string | null>(null);
  const [datosEdicion, setDatosEdicion] = useState<{
    legajo: string;
    nombre: string;
    tipo: RolUsuario;
    correo: string;
    telefono: string;
  }>({
    legajo: '',
    nombre: '',
    tipo: 'Usuario autorizado',
    correo: '',
    telefono: '',
  });

  // Comprueba si todas las filas actualmente visibles están seleccionadas
  const todosSeleccionados =
    usuarios.length > 0 &&
    usuarios.every((usuarioItem) => idsSeleccionados.includes(usuarioItem.id));

  // Alterna la visibilidad del menú contextual de una fila específica
  const manejarAlternarMenu = (eventoClick: React.MouseEvent, identificadorFila: string) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto((identificadorPrevio) =>
      identificadorPrevio === identificadorFila ? null : identificadorFila
    );
  };

  // Inicia el modo edición inline para una fila
  const manejarIniciarEdicion = (eventoClick: React.MouseEvent, usuario: Usuario) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto(null);
    setIdFilaEditando(usuario.id);
    setDatosEdicion({
      legajo: usuario.legajo,
      nombre: usuario.nombre,
      tipo: usuario.tipo,
      correo: usuario.correo,
      telefono: usuario.telefono === 'Sin teléfono' ? '' : usuario.telefono,
    });
  };

  // Guarda los cambios realizados en el modo edición inline
  const manejarGuardarEdicion = async (eventoClick: React.MouseEvent, usuarioOriginal: Usuario) => {
    eventoClick.stopPropagation();
    if (alEditarUsuario) {
      await alEditarUsuario(usuarioOriginal, {
        legajo: datosEdicion.legajo.trim(),
        nombre: datosEdicion.nombre.trim(),
        tipo: datosEdicion.tipo,
        correo: datosEdicion.correo.trim(),
        telefono: datosEdicion.telefono.trim(),
      });
    }
    setIdFilaEditando(null);
  };

  // Cancela la edición inline sin guardar
  const manejarCancelarEdicion = (eventoClick: React.MouseEvent) => {
    eventoClick.stopPropagation();
    setIdFilaEditando(null);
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
              usuarios.map((usuarioElemento, posicionIndice) => {
                const estaFilaSeleccionada = modoBorrado && usuarioSeleccionadoId === usuarioElemento.id;
                const estaFilaMarcadaBorrado = modoBorrado && idsSeleccionados.includes(usuarioElemento.id);
                const estaMenuAbierto = identificadorMenuAbierto === usuarioElemento.id;
                const estaEditandoFila = idFilaEditando === usuarioElemento.id;
                const esUltimasFilas = posicionIndice >= usuarios.length - 2 && usuarios.length > 2;

                return (
                  <tr
                    key={usuarioElemento.id}
                    className={`${estilos.filaDato} ${
                      estaFilaSeleccionada || estaFilaMarcadaBorrado || estaEditandoFila
                        ? estilos.filaSeleccionada
                        : ''
                    }`}
                    onClick={() => {
                      if (estaEditandoFila) return;
                      if (modoBorrado && alAlternarSeleccion) {
                        alAlternarSeleccion(usuarioElemento.id);
                      }
                    }}
                  >
                    {/* Checkbox de fila en modo borrado */}
                    {modoBorrado && (
                      <td
                        className={`${estilos.celdaDato} ${estilos.celdaSeleccionDato}`}
                        onClick={(eventoCelda) => {
                          eventoCelda.stopPropagation();
                          if (alAlternarSeleccion) {
                            alAlternarSeleccion(usuarioElemento.id);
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
                    {/* Celda Legajo */}
                    <td className={estilos.celdaDato}>
                      {estaEditandoFila ? (
                        <input
                          type="text"
                          className={estilos.inputEditarInline}
                          value={datosEdicion.legajo}
                          onChange={(e) =>
                            setDatosEdicion((prev) => ({ ...prev, legajo: e.target.value }))
                          }
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        usuarioElemento.legajo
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
                        usuarioElemento.nombre
                      )}
                    </td>
                    {/* Celda Tipo (bloqueada durante edición) */}
                    <td className={estilos.celdaDato}>
                      {estaEditandoFila ? (
                        <input
                          type="text"
                          disabled
                          className={`${estilos.inputEditarInline} ${estilos.inputEditarDisabled}`}
                          value={usuarioElemento.tipo}
                          title="El tipo de usuario no se puede modificar durante la edición"
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        usuarioElemento.tipo
                      )}
                    </td>
                    {/* Celda Correo */}
                    <td className={`${estilos.celdaDato} ${estilos.celdaCorreo}`}>
                      {estaEditandoFila ? (
                        <input
                          type="email"
                          className={estilos.inputEditarInline}
                          value={datosEdicion.correo}
                          onChange={(e) =>
                            setDatosEdicion((prev) => ({ ...prev, correo: e.target.value }))
                          }
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        usuarioElemento.correo
                      )}
                    </td>
                    {/* Celda Teléfono */}
                    <td className={estilos.celdaDato}>
                      {estaEditandoFila ? (
                        <input
                          type="text"
                          className={estilos.inputEditarInline}
                          value={datosEdicion.telefono}
                          onChange={(e) =>
                            setDatosEdicion((prev) => ({ ...prev, telefono: e.target.value }))
                          }
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        usuarioElemento.telefono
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
                            onClick={(e) => manejarGuardarEdicion(e, usuarioElemento)}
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
                            aria-label={`Acciones para ${usuarioElemento.nombre}`}
                            aria-expanded={estaMenuAbierto}
                            onClick={(eventoClickBoton) =>
                              manejarAlternarMenu(eventoClickBoton, usuarioElemento.id)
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
                                  manejarAccionEliminar(eventoClickOpcion, usuarioElemento.id)
                                }
                              >
                                <Trash2 size={13} style={{ marginRight: 6 }} />
                                Eliminar usuario
                              </button>
                              <button
                                type="button"
                                role="menuitem"
                                className={estilos.opcionMenuEditar}
                                onClick={(eventoClickOpcion) =>
                                  manejarIniciarEdicion(eventoClickOpcion, usuarioElemento)
                                }
                              >
                                <Edit2 size={13} style={{ marginRight: 6 }} />
                                Editar usuario
                              </button>
                            </div>
                          )}
                        </div>
                      )}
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

