import React, { useState, useMemo } from 'react';
import { ArrowDownUp, ArrowUp, ArrowDown } from 'lucide-react';
import estilos from './TablaDatos.module.css';

export type DireccionOrden = 'asc' | 'desc';

export interface ColumnaTabla<T> {
  id: string;
  cabecera: React.ReactNode;
  etiquetaMovil?: string;
  renderCelda: (item: T) => React.ReactNode;
  ancho?: string;
  alineacion?: 'left' | 'center' | 'right';
  ordenable?: boolean;
  direccionInicial?: DireccionOrden;
  esColumnaAcciones?: boolean;
  obtenerValorOrden?: (item: T) => string | number | null | undefined;
  comparador?: (a: T, b: T, direccion: DireccionOrden) => number;
}

interface TablaDatosProps<T> {
  columnas: ColumnaTabla<T>[];
  datos: T[];
  claveFila: (item: T) => string | number;
  inhabilitado?: (item: T) => boolean;
  claseFilaEspecial?: (item: T) => string;
  claseContenedor?: string;
  alHacerClicFila?: (item: T) => void;
  columnaOrden?: string | null;
  direccionOrden?: DireccionOrden;
  alCambiarOrden?: (columnaId: string, direccion: DireccionOrden) => void;
}

export function TablaDatos<T>({
  columnas,
  datos,
  claveFila,
  inhabilitado,
  claseFilaEspecial,
  claseContenedor,
  alHacerClicFila,
  columnaOrden: columnaOrdenProp,
  direccionOrden: direccionOrdenProp,
  alCambiarOrden,
}: TablaDatosProps<T>) {
  const [columnaOrdenInterna, setColumnaOrdenInterna] = useState<string | null>(null);
  const [direccionOrdenInterna, setDireccionOrdenInterna] = useState<DireccionOrden>('desc');

  const columnaOrdenActiva =
    columnaOrdenProp !== undefined ? columnaOrdenProp : columnaOrdenInterna;
  const direccionOrdenActiva =
    direccionOrdenProp !== undefined ? direccionOrdenProp : direccionOrdenInterna;

  const manejarClicCabecera = (col: ColumnaTabla<T>) => {
    if (col.ordenable === false || !col.cabecera) return;

    if (columnaOrdenActiva === col.id) {
      const nuevaDireccion: DireccionOrden =
        direccionOrdenActiva === 'asc' ? 'desc' : 'asc';
      if (alCambiarOrden) {
        alCambiarOrden(col.id, nuevaDireccion);
      } else {
        setDireccionOrdenInterna(nuevaDireccion);
      }
    } else {
      const direccionInicial: DireccionOrden = col.direccionInicial || 'desc';
      if (alCambiarOrden) {
        alCambiarOrden(col.id, direccionInicial);
      } else {
        setColumnaOrdenInterna(col.id);
        setDireccionOrdenInterna(direccionInicial);
      }
    }
  };

  const manejarKeyDownCabecera = (
    e: React.KeyboardEvent,
    col: ColumnaTabla<T>
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      manejarClicCabecera(col);
    }
  };

  const datosOrdenados = useMemo(() => {
    if (!columnaOrdenActiva) return datos;

    const col = columnas.find((c) => c.id === columnaOrdenActiva);
    if (!col) return datos;

    const copia = [...datos];

    return copia.sort((a, b) => {
      if (col.comparador) {
        return col.comparador(a, b, direccionOrdenActiva);
      }

      let valA: any;
      let valB: any;

      if (col.obtenerValorOrden) {
        valA = col.obtenerValorOrden(a);
        valB = col.obtenerValorOrden(b);
      } else {
        valA = (a as any)[col.id];
        valB = (b as any)[col.id];
        if (valA === undefined && (a as any).nombre !== undefined) {
          valA = (a as any).nombre;
        }
        if (valB === undefined && (b as any).nombre !== undefined) {
          valB = (b as any).nombre;
        }
      }

      const valANulo = valA == null || valA === '' || valA === '-';
      const valBNulo = valB == null || valB === '' || valB === '-';

      if (valANulo && valBNulo) return 0;
      if (valANulo) return 1;
      if (valBNulo) return -1;

      let resultado = 0;
      if (typeof valA === 'number' && typeof valB === 'number') {
        resultado = valA - valB;
      } else {
        const strA = String(valA).trim();
        const strB = String(valB).trim();
        resultado = strA.localeCompare(strB, 'es', {
          numeric: true,
          sensitivity: 'base',
        });
      }

      return direccionOrdenActiva === 'asc' ? resultado : -resultado;
    });
  }, [datos, columnas, columnaOrdenActiva, direccionOrdenActiva]);

  const obtenerClaseAlineacion = (alineacion?: 'left' | 'center' | 'right') => {
    if (alineacion === 'center') return estilos.alineacionCentro;
    if (alineacion === 'right') return estilos.alineacionDerecha;
    return estilos.alineacionIzquierda;
  };

  return (
    <div className={`${estilos.envoltorioTabla} ${claseContenedor || ''}`.trim()}>
      <table className={estilos.tablaEstructurada}>
        <thead>
          <tr>
            {columnas.map((col) => {
              const esOrdenable = col.ordenable !== false && Boolean(col.cabecera);
              const estaActiva = columnaOrdenActiva === col.id;
              const claseAlineacion = obtenerClaseAlineacion(col.alineacion);

              return (
                <th
                  key={col.id}
                  className={`${claseAlineacion} ${
                    esOrdenable ? estilos.cabeceraOrdenable : ''
                  } ${estaActiva ? estilos.cabeceraActiva : ''}`.trim()}
                  onClick={esOrdenable ? () => manejarClicCabecera(col) : undefined}
                  onKeyDown={
                    esOrdenable
                      ? (e) => manejarKeyDownCabecera(e, col)
                      : undefined
                  }
                  tabIndex={esOrdenable ? 0 : undefined}
                  role={esOrdenable ? 'button' : undefined}
                  aria-sort={
                    esOrdenable
                      ? estaActiva
                        ? direccionOrdenActiva === 'asc'
                          ? 'ascending'
                          : 'descending'
                        : 'none'
                      : undefined
                  }
                >
                  {esOrdenable ? (
                    <div className={estilos.cabeceraContenido}>
                      <span className={estilos.cabeceraTexto}>{col.cabecera}</span>
                      <span
                        className={estilos.envoltorioIcono}
                        aria-hidden="true"
                      >
                        {estaActiva ? (
                          direccionOrdenActiva === 'asc' ? (
                            <ArrowUp
                              size={13}
                              className={estilos.iconoOrdenActivo}
                            />
                          ) : (
                            <ArrowDown
                              size={13}
                              className={estilos.iconoOrdenActivo}
                            />
                          )
                        ) : (
                          <ArrowDownUp
                            size={13}
                            className={estilos.iconoOrdenHover}
                          />
                        )}
                      </span>
                    </div>
                  ) : (
                    col.cabecera
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {datosOrdenados.map((item) => {
            const estaInhabilitada = inhabilitado ? inhabilitado(item) : false;
            const claseEspecial = claseFilaEspecial
              ? claseFilaEspecial(item)
              : '';
            return (
              <tr
                key={claveFila(item)}
                className={`${estilos.filaTabla} ${
                  estaInhabilitada ? estilos.filaInhabilitada : ''
                } ${claseEspecial}`.trim()}
                onClick={
                  alHacerClicFila
                    ? (e) => {
                        const objetivo = e.target as HTMLElement;
                        if (objetivo.closest('button, a, input, select, textarea')) return;
                        alHacerClicFila(item);
                      }
                    : undefined
                }
              >
                {columnas.map((col) => {
                  const etiquetaCelda =
                    col.etiquetaMovil ||
                    (col.id === 'correo'
                      ? 'Correo'
                      : typeof col.cabecera === 'string'
                        ? col.cabecera
                        : '');
                  const claseAlineacion = obtenerClaseAlineacion(col.alineacion);

                  return (
                    <td
                      key={col.id}
                      data-columna={col.id}
                      data-label={etiquetaCelda}
                      className={`${claseAlineacion} ${
                        col.esColumnaAcciones ? estilos.celdaAcciones : ''
                      }`.trim()}
                    >
                      <div className={estilos.contenidoCeldaValor}>
                        {col.renderCelda(item)}
                      </div>
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
