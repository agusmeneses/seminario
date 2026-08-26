import React from 'react';
import { MoreVertical, UserX } from 'lucide-react';
import { Usuario } from '../../types/usuario';
import estilos from './TablaUsuarios.module.css';

interface PropiedadesTablaUsuarios {
  usuarios: Usuario[];
  usuarioSeleccionadoId?: string | null;
  alSeleccionarUsuario?: (usuario: Usuario) => void;
  alEliminarUsuario?: (idUsuario: string) => void;
}

export const TablaUsuarios: React.FC<PropiedadesTablaUsuarios> = ({
  usuarios,
  usuarioSeleccionadoId,
  alSeleccionarUsuario,
  alEliminarUsuario,
}) => {
  // Estado local para controlar el menú de acciones abierto en una fila específica
  const [menuAbiertoId, setMenuAbiertoId] = React.useState<string | null>(null);

  // Manejador para alternar la visibilidad del menú contextual de una fila
  const manejarAlternarMenu = (evento: React.MouseEvent, idFila: string) => {
    evento.stopPropagation();
    setMenuAbiertoId((idAnterior) => (idAnterior === idFila ? null : idFila));
  };

  // Manejador para ejecutar la eliminación de un usuario
  const manejarAccionEliminar = (evento: React.MouseEvent, idUsuario: string) => {
    evento.stopPropagation();
    setMenuAbiertoId(null);
    if (alEliminarUsuario) {
      alEliminarUsuario(idUsuario);
    }
  };

  // Cerrar el menú si se hace clic fuera
  React.useEffect(() => {
    const manejarClickFuera = () => {
      setMenuAbiertoId(null);
    };

    window.addEventListener('click', manejarClickFuera);
    return () => {
      window.removeEventListener('click', manejarClickFuera);
    };
  }, []);

  return (
    <section className={estilos.contenedorTabla} aria-label="Tabla de usuarios registrados">
      <div className={estilos.envoltorioScroll}>
        <table className={estilos.tablaPrincipal}>
          <thead>
            <tr className={estilos.filaCabecera}>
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
            {usuarios.length === 0 ? (
              <tr>
                <td colSpan={6} className={estilos.celdaVacia}>
                  <div className={estilos.contenedorEstadoVacio}>
                    <UserX size={32} className={estilos.iconoVacio} />
                    <p className={estilos.textoEstadoVacio}>No se encontraron usuarios</p>
                    <span className={estilos.subtextoEstadoVacio}>
                      Intenta ajustar los filtros de búsqueda o agrega un nuevo usuario.
                    </span>
                  </div>
                </td>
              </tr>
            ) : (
              usuarios.map((usuario) => {
                const estaFilaSeleccionada = usuarioSeleccionadoId === usuario.id;
                const estaMenuAbierto = menuAbiertoId === usuario.id;

                return (
                  <tr
                    key={usuario.id}
                    className={`${estilos.filaDato} ${
                      estaFilaSeleccionada ? estilos.filaSeleccionada : ''
                    }`}
                    onClick={() => alSeleccionarUsuario && alSeleccionarUsuario(usuario)}
                  >
                    <td className={estilos.celdaDato}>{usuario.legajo}</td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaNombre}`}>{usuario.nombre}</td>
                    <td className={estilos.celdaDato}>{usuario.tipo}</td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaCorreo}`}>{usuario.correo}</td>
                    <td className={estilos.celdaDato}>{usuario.telefono}</td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaAcciones}`}>
                      <div className={estilos.posicionadorMenu}>
                        <button
                          type="button"
                          className={estilos.botonMenuAcciones}
                          aria-label={`Acciones para ${usuario.nombre}`}
                          aria-expanded={estaMenuAbierto}
                          onClick={(eventoClick) => manejarAlternarMenu(eventoClick, usuario.id)}
                        >
                          <MoreVertical size={16} />
                        </button>

                        {estaMenuAbierto && (
                          <div className={estilos.menuDesplegable} role="menu">
                            <button
                              type="button"
                              role="menuitem"
                              className={estilos.opcionMenuEliminar}
                              onClick={(eventoClick) => manejarAccionEliminar(eventoClick, usuario.id)}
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
