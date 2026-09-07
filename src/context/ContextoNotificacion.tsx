import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import { Notificacion, TipoNotificacion } from '../components/Notificacion';

interface PropsContextoNotificacion {
  mostrarNotificacion: (mensaje: string, tipo?: TipoNotificacion) => void;
}

const ContextoNotificacion = createContext<PropsContextoNotificacion | undefined>(undefined);

export const ProveedorNotificacion: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [notificacionActual, setNotificacionActual] = useState<{
    id: number;
    mensaje: string;
    tipo: TipoNotificacion;
  } | null>(null);

  const mostrarNotificacion = useCallback((mensaje: string, tipo: TipoNotificacion = 'exito') => {
    setNotificacionActual({
      id: Date.now(),
      mensaje,
      tipo,
    });
  }, []);

  const cerrarNotificacion = useCallback(() => {
    setNotificacionActual(null);
  }, []);

  return (
    <ContextoNotificacion.Provider value={{ mostrarNotificacion }}>
      {children}
      {notificacionActual && (
        <Notificacion
          key={notificacionActual.id}
          mensaje={notificacionActual.mensaje}
          tipo={notificacionActual.tipo}
          alCerrar={cerrarNotificacion}
        />
      )}
    </ContextoNotificacion.Provider>
  );
};

export const useNotificacion = (): PropsContextoNotificacion => {
  const contexto = useContext(ContextoNotificacion);
  if (!contexto) {
    throw new Error('useNotificacion debe ser usado dentro de un ProveedorNotificacion');
  }
  return contexto;
};
