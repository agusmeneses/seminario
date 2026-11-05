import React from "react";
import estilos from "./BotonAccion.module.css";

interface PropiedadesBotonAccion extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icono?: React.ReactNode;
  texto?: string;
  variante?: 'confirmar' | 'cancelar' | 'peligro' | 'peligroOutline';
  posicionIcono?: 'izquierda' | 'derecha';
}

export const BotonAccion: React.FC<PropiedadesBotonAccion> = ({
  icono,
  texto,
  variante = 'confirmar',
  posicionIcono = 'izquierda',
  className = "",
  type = "button",
  ...props
}) => {
  const claseVariante = estilos[variante] || estilos.confirmar;

  return (
    <button
      type={type}
      className={`${estilos.botonAccion} ${claseVariante} ${className}`}
      {...props}
    >
      {icono && posicionIcono === 'izquierda' && <span className={estilos.contenedorIcono}>{icono}</span>}
      {texto && <span className={estilos.texto}>{texto}</span>}
      {icono && posicionIcono === 'derecha' && <span className={estilos.contenedorIcono}>{icono}</span>}
    </button>
  );
};

export default BotonAccion;
