import React from "react";
import estilos from "./BotonAccion.module.css";

interface PropiedadesBotonAccion extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icono?: React.ReactNode;
  texto?: string;
  variante?: 'confirmar' | 'cancelar' | 'peligro';
}

export const BotonAccion: React.FC<PropiedadesBotonAccion> = ({
  icono,
  texto,
  variante = 'confirmar',
  className = "",
  ...props
}) => {
  const claseVariante = estilos[variante] || estilos.confirmar;

  return (
    <button
      className={`${estilos.botonAccion} ${claseVariante} ${className}`}
      {...props}
    >
      {icono && <span className={estilos.contenedorIcono}>{icono}</span>}
      {texto && <span className={estilos.texto}>{texto}</span>}
    </button>
  );
};

export default BotonAccion;
