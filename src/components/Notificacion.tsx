import React, { useEffect, useState, useRef } from "react";
import { Check, AlertCircle, Info } from "lucide-react";
import { BotonAccion } from "./BotonAccion";
import estilos from "./Notificacion.module.css";

export type TipoNotificacion = "exito" | "error" | "info";

export interface PropiedadesNotificacion {
  mensaje: string;
  tipo: TipoNotificacion;
  alCerrar: () => void;
  duracionMs?: number;
  textoBoton?: string;
  alHacerClicBoton?: () => void;
  varianteBoton?: 'confirmar' | 'cancelar' | 'peligro';
  iconoBoton?: React.ReactNode;
}

export const Notificacion: React.FC<PropiedadesNotificacion> = ({
  mensaje,
  tipo,
  alCerrar,
  duracionMs = 5000,
  textoBoton = "Cerrar",
  alHacerClicBoton,
  varianteBoton = "cancelar",
  iconoBoton,
}) => {
  const [saliendo, setSaliendo] = useState(false);
  const [clickeado, setClickeado] = useState(false);
  const alCerrarRef = useRef(alCerrar);
  const alHacerClicBotonRef = useRef(alHacerClicBoton);

  useEffect(() => {
    alCerrarRef.current = alCerrar;
    alHacerClicBotonRef.current = alHacerClicBoton;
  });

  useEffect(() => {
    const temporizadorOcultar = setTimeout(() => {
      setSaliendo(true);
    }, duracionMs);

    const temporizadorDesmontar = setTimeout(() => {
      alCerrarRef.current();
    }, duracionMs + 300); // 300ms de la animación de salida

    return () => {
      clearTimeout(temporizadorOcultar);
      clearTimeout(temporizadorDesmontar);
    };
  }, [duracionMs]);

  const manejarClickBoton = () => {
    if (clickeado) return;
    setClickeado(true);
    if (alHacerClicBotonRef.current) {
      alHacerClicBotonRef.current();
    }
    setSaliendo(true);
    setTimeout(() => {
      alCerrarRef.current();
    }, 300);
  };

  const Icono =
    tipo === "exito" ? (
      <Check size={20} className={estilos.iconoExito} />
    ) : tipo === "error" ? (
      <AlertCircle size={20} className={estilos.iconoError} />
    ) : (
      <Info size={20} className={estilos.iconoInfo} />
    );

  return (
    <div
      className={`${estilos.contenedorNotificacion} ${saliendo ? estilos.saliendo : ""}`}
      style={{ "--duracion-notificacion": `${duracionMs}ms` } as React.CSSProperties}
    >
      <div className={estilos.fondo} />
      <div className={estilos.contenido}>
        {Icono}
        <p className={estilos.mensaje}>{mensaje}</p>
      </div>
      <div className={estilos.botonContenedor}>
        <BotonAccion
          texto={textoBoton}
          variante={varianteBoton}
          icono={iconoBoton}
          onClick={manejarClickBoton}
        />
      </div>
    </div>
  );
};
