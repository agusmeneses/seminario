import React from 'react';
import { X, ArrowLeft } from 'lucide-react';
import { Modal } from './Modal';
import estilos from './VisorImagen.module.css';

export interface PropiedadesVisorImagen {
  url: string | null;
  alCerrar: () => void;
  alt?: string;
  textoVolver?: string;
}

// Muestra una imagen ampliada: se cierra con el botón, tocando fuera o con la acción de volver
export const VisorImagen: React.FC<PropiedadesVisorImagen> = ({
  url,
  alCerrar,
  alt = 'Imagen ampliada',
  textoVolver,
}) => {
  return (
    <Modal
      estaAbierto={url !== null}
      alCerrar={alCerrar}
      cerrarAlClicFuera
      ariaLabelledby="tituloVisorImagen"
      anchoMaximo="720px"
      className={estilos.modalVisor}
      claseOverlay={estilos.overlayVisor}
    >
      {url && (
        <div className={estilos.contenedorVisor}>
          <button
            type="button"
            className={estilos.botonCerrar}
            onClick={alCerrar}
            aria-label="Cerrar imagen ampliada"
            title="Volver"
          >
            <X size={16} />
          </button>
          <img id="tituloVisorImagen" src={url} alt={alt} className={estilos.imagenAmpliada} />
          {textoVolver && (
            <div className={estilos.barraAcciones}>
              <button
                type="button"
                className={estilos.botonVolver}
                onClick={alCerrar}
              >
                <ArrowLeft size={14} />
                <span>{textoVolver}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </Modal>
  );
};

export default VisorImagen;
