import React, { useEffect, useState } from "react";
import { Check, AlertCircle, Info } from "lucide-react";
import { BotonAccion } from "./BotonAccion";
import estilos from "./Notificacion.module.css";

export type TipoNotificacion = "exito" | "error" | "info";

interface PropiedadesNotificacion {
  mensaje: string;
  tipo: TipoNotificacion;
  alCerrar: () => void;
  duracionMs?: number;
}

export const Notificacion: React.FC<PropiedadesNotificacion> = ({
  mensaje,
  tipo,
  alCerrar,
  duracionMs = 5000,
}) => {
  const [saliendo, setSaliendo] = useState(false);

  useEffect(() => {
    const temporizadorOcultar = setTimeout(() => {
      setSaliendo(true);
    }, duracionMs);

    const temporizadorDesmontar = setTimeout(() => {
      alCerrar();
    }, duracionMs + 300); // 300ms de la animación de salida

    return () => {
      clearTimeout(temporizadorOcultar);
      clearTimeout(temporizadorDesmontar);
    };
  }, [duracionMs, alCerrar]);

  const manejarCierreManual = () => {
    setSaliendo(true);
    setTimeout(() => {
      alCerrar();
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
    >
      <div className={estilos.fondo} />
      <div className={estilos.contenido}>
        {Icono}
        <p className={estilos.mensaje}>{mensaje}</p>
      </div>
      <div style={{ position: "relative", zIndex: 1 }}>
        <BotonAccion
          texto="Cerrar"
          variante="cancelar"
          onClick={manejarCierreManual}
        />
      </div>
    </div>
  );
};
