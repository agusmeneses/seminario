import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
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
  '820px': estilos.ancho820,
  'min(820px, calc(100vw - 24px))': estilos.ancho820,
};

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
  const [montado, setMontado] = useState<boolean>(false);

  useEffect(() => {
    setMontado(true);
  }, []);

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

  const claseAncho = anchoMaximo ? MAPA_ANCHO_MAXIMO[anchoMaximo] || '' : '';

  const elementoModal = (
    <div
      className={`${estilos.overlayBackdrop} ${claseOverlay}`.trim()}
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

  if (montado && typeof document !== 'undefined') {
    return createPortal(elementoModal, document.body);
  }

  return elementoModal;
};

export default Modal;
