import React from "react";
import estilos from "./BotonAccion.module.css";

interface PropiedadesBotonAccion extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icono?: React.ReactNode;
  texto?: string;
}

export const BotonAccion: React.FC<PropiedadesBotonAccion> = ({
  icono,
  texto,
  className = "",
  ...props
}) => {
  return (
    <button
      className={`${estilos.botonAccion} ${className}`}
      {...props}
    >
      {icono && <span className={estilos.contenedorIcono}>{icono}</span>}
      {texto && <span className={estilos.texto}>{texto}</span>}
    </button>
  );
};

export default BotonAccion;
