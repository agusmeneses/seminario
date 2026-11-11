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

const MAPA_ANCHO_MAXIMO: Record<string, string> = {
  '380px': estilos.ancho380,
  '418px': estilos.ancho418,
  '420px': estilos.ancho420,
  '460px': estilos.ancho460,
  '480px': estilos.ancho480,
  '520px': estilos.ancho520,
  '610px': estilos.ancho610,
  '620px': estilos.ancho620,
  '640px': estilos.ancho640,
  '680px': estilos.ancho680,
  '720px': estilos.ancho720,
};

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

  const claseAncho = anchoMaximo ? MAPA_ANCHO_MAXIMO[anchoMaximo] || '' : '';

  return (
    <div
      className={estilos.overlayBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby={ariaLabelledby}
      onClick={cerrarAlClicFuera ? alCerrar : undefined}
    >
      <div
        className={`${estilos.contenidoModal} ${claseAncho} ${className}`.trim()}
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
};

export default Modal;
