import React from 'react';
import estilos from './Modal.module.css';

interface PropiedadesModal {
  estaAbierto: boolean;
  alCerrar: () => void;
  ariaLabelledby?: string;
  children: React.ReactNode;
}

export const Modal: React.FC<PropiedadesModal> = ({
  estaAbierto,
  alCerrar,
  ariaLabelledby,
  children,
}) => {
  if (!estaAbierto) {
    return null;
  }

  return (
    <div
      className={estilos.overlayBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledby}
      onClick={alCerrar}
    >
      <div
        className={estilos.contenidoModal}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
};

export default Modal;
