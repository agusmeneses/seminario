import React from 'react';
import { Edit2, Trash2, AlertCircle, RefreshCw } from 'lucide-react';
import estilos from './DataTable.module.css';
import { CuboAnimado } from './CuboAnimado';

// Definición de una columna para la DataTable genérica
export interface ColumnaDataTable<T> {
  clave: string;
  titulo: string;
  claseCelda?: string;
  renderizar?: (fila: T, valor: unknown) => React.ReactNode;
}

// Props de la DataTable genérica
export interface PropiedadesDataTable<T> {
  // Datos
  filas: T[];
  obtenerIdFila: (fila: T) => string | number;
  columnas: ColumnaDataTable<T>[];

  // Estados de carga
  estaCargando?: boolean;
  mensajeError?: string | null;
  alReintentar?: () => void;

  // Textos personalizables
  textoCargando?: string;
  subtextoCargando?: string;
  textoVacio?: string;
  subtextoVacio?: string;
  iconoVacio?: React.ReactNode;
  ariaLabel?: string;

  // Acciones por fila (botones visibles)
  alEditar?: (fila: T) => void;
  alEliminar?: (fila: T) => void;
}

export function DataTable<T>({
  filas,
  obtenerIdFila,
  columnas,
  estaCargando = false,
  mensajeError = null,
  alReintentar,
  textoCargando = 'Cargando datos...',
  subtextoCargando = 'Consultando la base de datos.',
  textoVacio = 'No se encontraron registros',
  subtextoVacio = 'No hay registros disponibles o no coinciden con la búsqueda.',
  iconoVacio,
  ariaLabel = 'Tabla de datos',
  alEditar,
  alEliminar,
}: PropiedadesDataTable<T>) {
  const tieneAcciones = !!(alEditar || alEliminar);
  const totalColumnas = columnas.length + (tieneAcciones ? 1 : 0);

  return (
    <section className={estilos.contenedorTabla} aria-label={ariaLabel}>
      <div className={estilos.envoltorioScroll}>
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
            {/* Estado 1: Cargando datos */}
            {estaCargando && (
              <tr>
                <td colSpan={totalColumnas} className={estilos.celdaCarga}>
                  <div className={estilos.contenedorCarga}>
                    <CuboAnimado modo="cargando" size={48} />
                    <p className={estilos.textoCarga}>{textoCargando}</p>
                    <span className={estilos.subtextoCarga}>{subtextoCargando}</span>
                  </div>
                </td>
              </tr>
            )}

            {/* Estado 2: Error */}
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
            {!estaCargando && !mensajeError && filas.length === 0 && (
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
            {!estaCargando &&
              !mensajeError &&
              filas.length > 0 &&
              filas.map((fila) => {
                const idFila = obtenerIdFila(fila);

                return (
                  <tr key={idFila} className={estilos.filaDato}>
                    {columnas.map((columna) => {
                      const valor = (fila as Record<string, unknown>)[columna.clave];
                      return (
                        <td
                          key={columna.clave}
                          className={`${estilos.celdaDato} ${columna.claseCelda || ''}`}
                        >
                          {columna.renderizar
                            ? columna.renderizar(fila, valor)
                            : valor != null
                              ? String(valor)
                              : '-'}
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
                              onClick={() => alEditar(fila)}
                            >
                              <Edit2 size={14} />
                            </button>
                          )}
                          {alEliminar && (
                            <button
                              type="button"
                              className={estilos.botonEliminar}
                              title="Eliminar"
                              aria-label="Eliminar registro"
                              onClick={() => alEliminar(fila)}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default DataTable;
