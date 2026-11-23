import React from 'react';
import { Edit2, Trash2, AlertCircle, RefreshCw } from 'lucide-react';
import estilos from './Tabla.module.css';
import { CuboAnimado } from './CuboAnimado';

// Definición de una columna para la Tabla genérica
export interface ColumnaTabla<T> {
  clave: string;
  titulo: string;
  claseCelda?: string;
  ancho?: string;
  renderizar?: (fila: T, valor: unknown) => React.ReactNode;
}

// Props de la Tabla genérica
export interface PropiedadesDataTable<T> {
  // Datos
  filas: T[];
  obtenerIdFila: (fila: T) => string | number;
  columnas: ColumnaTabla<T>[];

  // Estados de carga
  estaCargando?: boolean;
  mensajeError?: string | null;
  alReintentar?: () => void;

  // Textos personalizables
  textoCargando?: string;

  textoVacio?: string;
  subtextoVacio?: string;
  iconoVacio?: React.ReactNode;
  ariaLabel?: string;

  // Acciones por fila (botones visibles)
  alEditar?: (fila: T) => void;
  alEliminar?: (fila: T) => void;
  deshabilitarEliminar?: (fila: T) => boolean;
  // Textos del botón eliminar (por defecto "Inhabilitar") y motivo al estar deshabilitado
  tituloEliminar?: string;
  motivoDeshabilitarEliminar?: (fila: T) => string | undefined;

  // Interacción y selección por fila
  alHacerClicFila?: (fila: T) => void;
  idFilaSeleccionada?: string | number | null;
}

export function Tabla<T>({
  filas,
  obtenerIdFila,
  columnas,
  estaCargando = false,
  mensajeError = null,
  alReintentar,
  textoCargando = 'Cargando datos...',

  textoVacio = 'No se encontraron registros',
  subtextoVacio = 'No hay registros disponibles o no coinciden con la búsqueda.',
  iconoVacio,
  ariaLabel = 'Tabla de datos',
  alEditar,
  alEliminar,
  deshabilitarEliminar,
  tituloEliminar = 'Inhabilitar',
  motivoDeshabilitarEliminar,
  alHacerClicFila,
  idFilaSeleccionada,
}: PropiedadesDataTable<T>) {
  const tieneAcciones = !!(alEditar || alEliminar);
  const totalColumnas = columnas.length + (tieneAcciones ? 1 : 0);

  return (
    <section className={estilos.contenedorTabla} aria-label={ariaLabel}>
      <div className={estilos.envoltorioScroll}>
        {estaCargando ? (
          <div className={estilos.contenedorCargaGlobal}>
            <div className={estilos.contenedorCarga}>
              <CuboAnimado modo="cargando" size={48} />
              <p className={estilos.textoCarga}>{textoCargando}</p>
            </div>
          </div>
        ) : (
          <table className={estilos.tablaPrincipal}>
            <thead>
              <tr className={estilos.filaCabecera}>
                {columnas.map((columna) => (
                  <th
                    key={columna.clave}
                    scope="col"
                    className={`${estilos.celdaCabecera} ${columna.claseCelda || ''}`}
                  >
                    {columna.titulo}
                  </th>
                ))}
              {tieneAcciones && (
                <th
                  scope="col"
                  className={`${estilos.celdaCabecera} ${estilos.celdaAccionesCabecera}`}
                >
                  <span className={estilos.textoOcultoAccesibilidad}>Acciones</span>
                </th>
              )}
            </tr>
          </thead>
            <tbody>
              {/* Estado 2: Error */}
              {mensajeError && (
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
              {!mensajeError && filas.length === 0 && (
                <tr>
                  <td colSpan={totalColumnas} className={estilos.celdaVacia}>
                    <div className={estilos.contenedorEstadoVacio}>
                    {iconoVacio && (
                      <div className={estilos.iconoVacio}>{iconoVacio}</div>
                    )}
                    <p className={estilos.textoEstadoVacio}>{textoVacio}</p>
                    <span className={estilos.subtextoEstadoVacio}>{subtextoVacio}</span>
                  </div>
                </td>
              </tr>
            )}

              {/* Estado 4: Renderizado de filas */}
              {!mensajeError &&
                filas.length > 0 &&
                filas.map((fila) => {
                const idFila = obtenerIdFila(fila);
                const estaSeleccionada =
                  idFilaSeleccionada != null &&
                  String(idFila) === String(idFilaSeleccionada);
                const esClickeable = !!alHacerClicFila;

                return (
                  <tr
                    key={idFila}
                    className={`${estilos.filaDato} ${
                      esClickeable ? estilos.filaClickeable : ''
                    } ${estaSeleccionada ? estilos.filaSeleccionada : ''}`}
                    onClick={() => alHacerClicFila && alHacerClicFila(fila)}
                  >
                    {columnas.map((columna) => {
                      const valor = (fila as Record<string, unknown>)[columna.clave];
                      return (
                        <td
                          key={columna.clave}
                          data-columna={columna.clave}
                          data-label={columna.clave === 'correo' ? 'Correo' : columna.titulo}
                          className={`${estilos.celdaDato} ${columna.claseCelda || ''}`}
                        >
                          <div className={estilos.contenidoCeldaValor}>
                            {columna.renderizar
                              ? columna.renderizar(fila, valor)
                              : valor != null && String(valor).trim() !== ''
                                ? String(valor)
                                : <span className={estilos.textoSecundario}>Sin {columna.titulo.toLowerCase()}</span>}
                          </div>
                        </td>
                      );
                    })}
                    {tieneAcciones && (
                      <td className={`${estilos.celdaDato} ${estilos.celdaAcciones}`}>
                        <div className={estilos.contenedorAccionesFila}>
                          {alEditar && (
                            <button
                              type="button"
                              className={estilos.botonEditar}
                              title="Editar"
                              aria-label="Editar registro"
                              onClick={(e) => {
                                e.stopPropagation();
                                alEditar(fila);
                              }}
                            >
                              <Edit2 size={14} />
                            </button>
                          )}
                          {alEliminar && (() => {
                            const estaDeshabilitado = deshabilitarEliminar ? deshabilitarEliminar(fila) : false;
                            const motivo = estaDeshabilitado && motivoDeshabilitarEliminar
                              ? motivoDeshabilitarEliminar(fila)
                              : undefined;
                            const boton = (
                              <button
                                type="button"
                                className={estilos.botonEliminar}
                                title={motivo || tituloEliminar}
                                aria-label={`${tituloEliminar} registro`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  alEliminar(fila);
                                }}
                                disabled={estaDeshabilitado}
                              >
                                <Trash2 size={14} />
                              </button>
                            );
                            // El botón deshabilitado no muestra hover: se envuelve para explicar el motivo
                            return motivo
                              ? <span className={estilos.envoltorioDeshabilitado} title={motivo}>{boton}</span>
                              : boton;
                          })()}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

export default Tabla;
