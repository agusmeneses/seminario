import React from 'react';
import { X } from 'lucide-react';
import { Modal } from './Modal';
import estilos from './VisorImagen.module.css';

interface PropiedadesVisorImagen {
  url: string | null;
  alCerrar: () => void;
}

// Muestra una imagen ampliada: se cierra con el botón o tocando fuera
export const VisorImagen: React.FC<PropiedadesVisorImagen> = ({ url, alCerrar }) => {
  return (
    <Modal
      estaAbierto={url !== null}
      alCerrar={alCerrar}
      cerrarAlClicFuera
      ariaLabelledby="tituloVisorImagen"
      anchoMaximo="720px"
      className={estilos.modalVisor}
    >
      {url && (
        <div className={estilos.contenedorVisor}>
          <button
            type="button"
            className={estilos.botonCerrar}
            onClick={alCerrar}
            aria-label="Cerrar imagen ampliada"
            title="Cerrar"
          >
            <X size={16} />
          </button>
          <img id="tituloVisorImagen" src={url} alt="Imagen ampliada" className={estilos.imagenAmpliada} />
        </div>
      )}
    </Modal>
  );
};

export default VisorImagen;
