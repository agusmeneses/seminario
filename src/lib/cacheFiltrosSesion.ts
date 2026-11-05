import { useState, useCallback } from 'react';

/**
 * Almacén en memoria de filtros durante la sesión del usuario en la SPA.
 * Se conserva al alternar pestañas o cambiar de vista,
 * pero se reinicia automáticamente si se recarga la página (F5) o se cierra sesión.
 */
const cacheFiltros = new Map<string, unknown>();

export const obtenerFiltroSesion = <T>(clave: string, valorInicial: T): T => {
  if (cacheFiltros.has(clave)) {
    return cacheFiltros.get(clave) as T;
  }
  return valorInicial;
};

export const guardarFiltroSesion = <T>(clave: string, valor: T): void => {
  cacheFiltros.set(clave, valor);
};

export const limpiarFiltrosSesion = (): void => {
  cacheFiltros.clear();
};

/**
 * Hook reactivo para sincronizar el estado de un filtro con el almacén de sesión.
 */
export function useFiltrosSesion<T>(
  clave: string,
  valorInicial: T
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [estado, setEstado] = useState<T>(() => obtenerFiltroSesion(clave, valorInicial));

  const setEstadoPersistente: React.Dispatch<React.SetStateAction<T>> = useCallback(
    (accion) => {
      setEstado((prev) => {
        const nuevoValor =
          typeof accion === 'function'
            ? (accion as (prevValor: T) => T)(prev)
            : accion;
        guardarFiltroSesion(clave, nuevoValor);
        return nuevoValor;
      });
    },
    [clave]
  );

  return [estado, setEstadoPersistente];
}
