import React, { createContext, useContext, useState, useCallback, useMemo, ReactNode } from 'react';
import { Notificacion, TipoNotificacion } from '../components/Notificacion';
import estilos from '../components/Notificacion.module.css';

export interface OpcionesNotificacion {
  duracionMs?: number;
  textoBoton?: string;
  alHacerClicBoton?: () => void;
  varianteBoton?: 'confirmar' | 'cancelar' | 'peligro';
  iconoBoton?: React.ReactNode;
}

interface ItemNotificacion {
  id: string;
  mensaje: string;
  tipo: TipoNotificacion;
  opciones?: OpcionesNotificacion;
}

interface PropsContextoNotificacion {
  mostrarNotificacion: (
    mensaje: string,
    tipo?: TipoNotificacion,
    opciones?: OpcionesNotificacion
  ) => void;
}

const ContextoNotificacion = createContext<PropsContextoNotificacion | undefined>(undefined);

export const ProveedorNotificacion: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [notificaciones, setNotificaciones] = useState<ItemNotificacion[]>([]);

  const mostrarNotificacion = useCallback(
    (
      mensaje: string,
      tipo: TipoNotificacion = 'exito',
      opciones?: OpcionesNotificacion
    ) => {
      const nuevaNotificacion: ItemNotificacion = {
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        mensaje,
        tipo,
        opciones,
      };

      setNotificaciones((previas) => {
        // Máximo 3 notificaciones apiladas:
        // Si ya hay 3 o más, se descartan las más antiguas (inicio del array)
        // La nueva se coloca al final (abajo de las ya activas)
        const previasRecortadas =
          previas.length >= 3 ? previas.slice(previas.length - 2) : previas;
        return [...previasRecortadas, nuevaNotificacion];
      });
    },
    []
  );

  const cerrarNotificacion = useCallback((id: string) => {
    setNotificaciones((previas) => previas.filter((n) => n.id !== id));
  }, []);

  const contextoValor = useMemo(() => ({ mostrarNotificacion }), [mostrarNotificacion]);

  return (
    <ContextoNotificacion.Provider value={contextoValor}>
      {children}
      {notificaciones.length > 0 && (
        <div className={estilos.contenedorStack}>
          {notificaciones.map((notif) => (
            <Notificacion
              key={notif.id}
              mensaje={notif.mensaje}
              tipo={notif.tipo}
              duracionMs={notif.opciones?.duracionMs}
              textoBoton={notif.opciones?.textoBoton}
              alHacerClicBoton={notif.opciones?.alHacerClicBoton}
              varianteBoton={notif.opciones?.varianteBoton}
              iconoBoton={notif.opciones?.iconoBoton}
              alCerrar={() => cerrarNotificacion(notif.id)}
            />
          ))}
        </div>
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
