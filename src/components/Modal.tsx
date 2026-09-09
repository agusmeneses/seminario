import React from 'react';
import estilos from './Modal.module.css';

interface PropiedadesModal {
  estaAbierto: boolean;
  alCerrar: () => void;
  ariaLabelledby?: string;
  anchoMaximo?: string;
  className?: string;
  children: React.ReactNode;
}

export const Modal: React.FC<PropiedadesModal> = ({
  estaAbierto,
  alCerrar,
  ariaLabelledby,
  anchoMaximo,
  className = '',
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
        className={`${estilos.contenidoModal} ${className}`.trim()}
        style={anchoMaximo ? { maxWidth: anchoMaximo } : undefined}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
};

export default Modal;
