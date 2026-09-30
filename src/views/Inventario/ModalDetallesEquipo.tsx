import React from 'react';
import { BookOpenText, X } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { BotonAccion } from '../../components/BotonAccion';
import { Equipo } from '../../types/equipo';
import estilos from './ModalDetallesEquipo.module.css';

interface PropiedadesModalDetallesEquipo {
  estaAbierto: boolean;
  equipo: Equipo | null;
  alCerrar: () => void;
}

export const ModalDetallesEquipo: React.FC<PropiedadesModalDetallesEquipo> = ({
  estaAbierto,
  equipo,
  alCerrar,
}) => {
  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      anchoMaximo="520px"
      cerrarAlClicFuera
    >
      <div className={estilos.cabecera}>
        <div className={estilos.titulo}>
          <BookOpenText size={18} />
          <span>
            {equipo ? `Detalles del equipo: ${equipo.nombre}` : 'Detalles del equipo'}
          </span>
        </div>
        <button
          type="button"
          className={estilos.botonCerrar}
          onClick={alCerrar}
          title="Cerrar"
          aria-label="Cerrar ventana emergente"
        >
          <X size={18} />
        </button>
      </div>

      <div className={estilos.cuerpo}>
        {/* Espacio reservado para los futuros detalles del equipo */}
      </div>

      <div className={estilos.pie}>
        <BotonAccion
          variante="cancelar"
          texto="Cerrar"
          onClick={alCerrar}
        />
      </div>
    </Modal>
  );
};

export default ModalDetallesEquipo;
