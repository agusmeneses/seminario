import React, { useState, useEffect } from 'react';
import { MoreVertical, Layers, AlertCircle, RefreshCw, Check, Trash2, Edit2 } from 'lucide-react';
import { Equipo } from '../../types/equipo';
import { TipoEquipo } from '../../types/tipoEquipo';
import { Proveedor } from '../../types/proveedor';
import { Ubicacion } from '../../types/ubicacion';
import estilos from './TablaEquipos.module.css';

interface PropiedadesTablaEquipos {
  equipos: Equipo[];
  tiposEquipo: TipoEquipo[];
  proveedores: Proveedor[];
  ubicaciones: Ubicacion[];
  estaCargando?: boolean;
  mensajeError?: string | null;
  alReintentar?: () => void;
  alEliminarEquipo?: (idEquipo: number) => void;
  alEditarEquipo?: (equipo: Equipo) => void;
  modoBorrado?: boolean;
  idsSeleccionados?: number[];
  alAlternarSeleccion?: (idEquipo: number) => void;
  alAlternarSeleccionarTodos?: () => void;
}

export const TablaEquipos: React.FC<PropiedadesTablaEquipos> = ({
  equipos,
  tiposEquipo,
  proveedores,
  ubicaciones,
  estaCargando = false,
  mensajeError = null,
  alReintentar,
  alEliminarEquipo,
  alEditarEquipo,
  modoBorrado = false,
  idsSeleccionados = [],
  alAlternarSeleccion,
  alAlternarSeleccionarTodos,
}) => {
  const [identificadorMenuAbierto, setIdentificadorMenuAbierto] = useState<number | null>(null);

  const mapaTipos = React.useMemo(() => {
    const mapa = new Map<number, string>();
    tiposEquipo.forEach((t) => mapa.set(t.id, t.nombre));
    return mapa;
  }, [tiposEquipo]);

  const mapaProveedores = React.useMemo(() => {
    const mapa = new Map<number, string>();
    proveedores.forEach((p) => mapa.set(p.cuit, p.nombre));
    return mapa;
  }, [proveedores]);

  const mapaUbicaciones = React.useMemo(() => {
    const mapa = new Map<number, string>();
    ubicaciones.forEach((u) => mapa.set(u.id, `Piso ${u.piso} - Of ${u.oficina}`));
    return mapa;
  }, [ubicaciones]);

  const todosSeleccionados =
    equipos.length > 0 && equipos.every((item) => idsSeleccionados.includes(item.id));

  const manejarAlternarMenu = (e: React.MouseEvent, idFila: number) => {
    e.stopPropagation();
    setIdentificadorMenuAbierto((prev) => (prev === idFila ? null : idFila));
  };

  const manejarAccionEditar = (e: React.MouseEvent, item: Equipo) => {
    e.stopPropagation();
    setIdentificadorMenuAbierto(null);
    if (alEditarEquipo) {
      alEditarEquipo(item);
    }
  };

  const manejarAccionEliminar = (e: React.MouseEvent, idEquipo: number) => {
    e.stopPropagation();
    setIdentificadorMenuAbierto(null);
    if (alEliminarEquipo) {
      alEliminarEquipo(idEquipo);
    }
  };

  useEffect(() => {
    const clickFuera = () => setIdentificadorMenuAbierto(null);
    window.addEventListener('click', clickFuera);
    return () => window.removeEventListener('click', clickFuera);
  }, []);

  const totalColumnas = modoBorrado ? 9 : 8;

  return (
    <section className={estilos.contenedorTabla} aria-label="Tabla de equipos">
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
                  <div className={estilos.envoltorioCheckbox} role="checkbox" aria-checked={todosSeleccionados}>
                    <span className={`${estilos.cajaCheckbox} ${todosSeleccionados ? estilos.cajaCheckboxMarcada : ''}`}>
                      {todosSeleccionados && <Check size={12} strokeWidth={3} />}
                    </span>
                  </div>
                </th>
              )}
              <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaId}`}>Id</th>
              <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaNombre}`}>Nombre</th>
              <th scope="col" className={estilos.celdaCabecera}>Modelo</th>
              <th scope="col" className={estilos.celdaCabecera}>Tipo</th>
              <th scope="col" className={estilos.celdaCabecera}>Ubicación</th>
              <th scope="col" className={estilos.celdaCabecera}>Proveedor</th>
              <th scope="col" className={estilos.celdaCabecera}>Fecha Compra</th>
              <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaAccionesCabecera}`}>
                <span className={estilos.textoOcultoAccesibilidad}>Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {estaCargando && (
              <tr>
                <td colSpan={totalColumnas} className={estilos.celdaCarga}>
                  <div className={estilos.contenedorCarga}>
                    <div className={estilos.spinnerCarga} role="status" aria-label="Cargando..." />
                    <p className={estilos.textoCarga}>Cargando equipos desde Supabase...</p>
                  </div>
                </td>
              </tr>
            )}

            {!estaCargando && mensajeError && (
              <tr>
                <td colSpan={totalColumnas} className={estilos.celdaError}>
                  <div className={estilos.contenedorError}>
                    <AlertCircle size={36} className={estilos.iconoError} />
                    <p className={estilos.textoError}>Error al cargar equipos</p>
                    <span className={estilos.descripcionError}>{mensajeError}</span>
                    {alReintentar && (
                      <button type="button" className={estilos.botonReintentar} onClick={alReintentar}>
                        <RefreshCw size={15} />
                        <span>Reintentar</span>
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            )}

            {!estaCargando && !mensajeError && equipos.length === 0 && (
              <tr>
                <td colSpan={totalColumnas} className={estilos.celdaVacia}>
                  <div className={estilos.contenedorEstadoVacio}>
                    <Layers size={32} className={estilos.iconoVacio} />
                    <p className={estilos.textoEstadoVacio}>No se encontraron equipos registrados</p>
                    <span className={estilos.subtextoEstadoVacio}>Crea un nuevo equipo con el botón superior.</span>
                  </div>
                </td>
              </tr>
            )}

            {!estaCargando &&
              !mensajeError &&
              equipos.length > 0 &&
              equipos.map((item, idx) => {
                const estaMarcado = modoBorrado && idsSeleccionados.includes(item.id);
                const estaMenuAbierto = identificadorMenuAbierto === item.id;
                const esUltimas = idx >= equipos.length - 2 && equipos.length > 2;

                return (
                  <tr
                    key={item.id}
                    className={`${estilos.filaDato} ${estaMarcado ? estilos.filaSeleccionada : ''}`}
                    onClick={() => {
                      if (modoBorrado && alAlternarSeleccion) alAlternarSeleccion(item.id);
                    }}
                  >
                    {modoBorrado && (
                      <td
                        className={`${estilos.celdaDato} ${estilos.celdaSeleccionDato}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (alAlternarSeleccion) alAlternarSeleccion(item.id);
                        }}
                      >
                        <div className={estilos.envoltorioCheckbox} role="checkbox" aria-checked={estaMarcado}>
                          <span className={`${estilos.cajaCheckbox} ${estaMarcado ? estilos.cajaCheckboxMarcada : ''}`}>
                            {estaMarcado && <Check size={12} strokeWidth={3} />}
                          </span>
                        </div>
                      </td>
                    )}
                    <td className={`${estilos.celdaDato} ${estilos.celdaId}`}>{item.id}</td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaNombre}`}>{item.nombre}</td>
                    <td className={estilos.celdaDato}>{item.modelo || '-'}</td>
                    <td className={estilos.celdaDato}>{mapaTipos.get(item.teqId) || `ID: ${item.teqId}`}</td>
                    <td className={estilos.celdaDato}>{mapaUbicaciones.get(item.ubiId) || `ID: ${item.ubiId}`}</td>
                    <td className={estilos.celdaDato}>{mapaProveedores.get(item.provCuit) || `${item.provCuit}`}</td>
                    <td className={estilos.celdaDato}>{item.fechaCompra || '-'}</td>
                    <td className={`${estilos.celdaDato} ${estilos.celdaAcciones}`}>
                      <div className={estilos.posicionadorMenu}>
                        <button
                          type="button"
                          className={estilos.botonMenuAcciones}
                          aria-label={`Acciones para ${item.nombre}`}
                          aria-expanded={estaMenuAbierto}
                          onClick={(e) => manejarAlternarMenu(e, item.id)}
                        >
                          <MoreVertical size={16} />
                        </button>
                        {estaMenuAbierto && (
                          <div
                            className={`${estilos.menuDesplegable} ${esUltimas ? estilos.menuDesplegableArriba : ''}`}
                            role="menu"
                          >
                            <button
                              type="button"
                              role="menuitem"
                              className={estilos.opcionMenuEditar}
                              onClick={(e) => manejarAccionEditar(e, item)}
                            >
                              <Edit2 size={13} style={{ marginRight: 6 }} />
                              Editar equipo
                            </button>
                            <button
                              type="button"
                              role="menuitem"
                              className={estilos.opcionMenuEliminar}
                              onClick={(e) => manejarAccionEliminar(e, item.id)}
                            >
                              <Trash2 size={13} style={{ marginRight: 6 }} />
                              Eliminar equipo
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

export default TablaEquipos;
