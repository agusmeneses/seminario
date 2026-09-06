import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { Modal } from './Modal';
import estilos from './ModalConfirmacion.module.css';

interface PropiedadesModalConfirmacion {
  estaAbierto: boolean;
  titulo: string;
  mensaje: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  alConfirmar: () => void;
  alCancelar: () => void;
  variante?: 'advertencia' | 'peligro';
}

export const ModalConfirmacion: React.FC<PropiedadesModalConfirmacion> = ({
  estaAbierto,
  titulo,
  mensaje,
  textoConfirmar = 'Confirmar',
  textoCancelar = 'Cancelar',
  alConfirmar,
  alCancelar,
  variante = 'advertencia',
}) => {
  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCancelar}
      ariaLabelledby="tituloModalConfirmacion"
    >
      <div className={estilos.tarjeta}>
        {/* Icono + Cabecera */}
        <div className={estilos.header}>
          <div className={`${estilos.iconoContenedor} ${variante === 'peligro' ? estilos.iconoPeligro : estilos.iconoAdvertencia}`}>
            <AlertTriangle size={22} />
          </div>
          <div className={estilos.headerTexto}>
            <div id="tituloModalConfirmacion" className={estilos.titulo}>{titulo}</div>
          </div>
          <button
            type="button"
            className={estilos.botonCerrar}
            onClick={alCancelar}
            aria-label="Cerrar dialogo"
          >
            <X size={15} />
          </button>
        </div>

        {/* Mensaje */}
        <div className={estilos.cuerpo}>
          <p className={estilos.mensaje}>{mensaje}</p>
        </div>

        {/* Botones */}
        <div className={estilos.footer}>
          <button
            type="button"
            className={estilos.botonCancelar}
            onClick={alCancelar}
          >
            {textoCancelar}
          </button>
          <button
            type="button"
            className={`${estilos.botonConfirmar} ${variante === 'peligro' ? estilos.botonConfirmarPeligro : estilos.botonConfirmarAdvertencia}`}
            onClick={alConfirmar}
          >
            {textoConfirmar}
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default ModalConfirmacion;
