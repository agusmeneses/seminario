import React, { useEffect } from 'react';
import estilos from './Modal.module.css';

interface PropiedadesModal {
  estaAbierto: boolean;
  alCerrar: () => void;
  ariaLabelledby?: string;
  anchoMaximo?: string;
  className?: string;
  claseOverlay?: string;
  // Si es true, tocar fuera del contenido también cierra (ej. lightbox). Por defecto false.
  cerrarAlClicFuera?: boolean;
  children: React.ReactNode;
}

let contadorModalesAbiertos = 0;

export const Modal: React.FC<PropiedadesModal> = ({
  estaAbierto,
  alCerrar,
  ariaLabelledby,
  anchoMaximo,
  className = '',
  claseOverlay = '',
  cerrarAlClicFuera = false,
  children,
}) => {
  useEffect(() => {
    if (estaAbierto) {
      contadorModalesAbiertos++;
      document.body.style.overflow = 'hidden';
      document.body.classList.add('modal-abierto');
    }
    return () => {
      if (estaAbierto) {
        contadorModalesAbiertos = Math.max(0, contadorModalesAbiertos - 1);
        if (contadorModalesAbiertos === 0) {
          document.body.style.overflow = '';
          document.body.classList.remove('modal-abierto');
        }
      }
    };
  }, [estaAbierto]);

  if (!estaAbierto) {
    return null;
  }

  return (
    <div
      className={`${estilos.overlayBackdrop} ${claseOverlay}`.trim()}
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
