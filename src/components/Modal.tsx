import React, { useEffect } from 'react';
import estilos from './Modal.module.css';

interface PropiedadesModal {
  estaAbierto: boolean;
  alCerrar: () => void;
  ariaLabelledby?: string;
  anchoMaximo?: string;
  className?: string;
  // Si es true, tocar fuera del contenido también cierra (ej. lightbox). Por defecto false.
  cerrarAlClicFuera?: boolean;
  children: React.ReactNode;
}

export const Modal: React.FC<PropiedadesModal> = ({
  estaAbierto,
  alCerrar,
  ariaLabelledby,
  anchoMaximo,
  className = '',
  cerrarAlClicFuera = false,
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
      onClick={cerrarAlClicFuera ? alCerrar : undefined}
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
