import React, { useEffect } from 'react';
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
  ariaLabelledby,
  anchoMaximo,
  className = '',
  children,
}) => {
  useEffect(() => {
    if (estaAbierto) {
      document.body.style.overflow = 'hidden';
      document.body.classList.add('modal-abierto');
    } else {
      document.body.style.overflow = '';
      document.body.classList.remove('modal-abierto');
    }
    return () => {
      document.body.style.overflow = '';
      document.body.classList.remove('modal-abierto');
    };
  }, [estaAbierto]);

  if (!estaAbierto) {
    return null;
  }

  return (
    <div
      className={estilos.overlayBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledby}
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
