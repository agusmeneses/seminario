import { useState, useEffect } from 'react';

// Detecta pantalla de móvil para adaptar la UI (solo afecta donde se usa)
export function useEsMovil(puntoQuiebre = 768): boolean {
  const [esMovil, setEsMovil] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return false;
    return window.matchMedia(`(max-width: ${puntoQuiebre}px)`).matches;
  });

  useEffect(() => {
    const consulta = window.matchMedia(`(max-width: ${puntoQuiebre}px)`);
    const manejarCambio = (e: MediaQueryListEvent) => setEsMovil(e.matches);
    if (consulta.addEventListener) {
      consulta.addEventListener('change', manejarCambio);
      return () => consulta.removeEventListener('change', manejarCambio);
    }
    // Alternativa para navegadores viejos
    consulta.addListener(manejarCambio);
    return () => consulta.removeListener(manejarCambio);
  }, [puntoQuiebre]);

  return esMovil;
}

export default useEsMovil;
