import React from 'react';
import { Plus } from 'lucide-react';
import estilos from './HeaderSeccion.module.css';

interface PropiedadesHeaderSeccion {
  titulo: string;
  alHacerClicAgregar: () => void;
}

export const HeaderSeccion: React.FC<PropiedadesHeaderSeccion> = ({
  titulo,
  alHacerClicAgregar,
}) => {
  return (
    <header className={estilos.cabeceraSeccion}>
      <h1 className={estilos.tituloPrincipal}>{titulo}</h1>

      <div className={estilos.grupoAcciones}>
        <div key="modo-normal" className={estilos.contenedorAccionAnimada}>
          <button
            type="button"
            className={estilos.botonAgregar}
            onClick={alHacerClicAgregar}
          >
            <Plus size={16} className={estilos.iconoBoton} />
            <span>Agregar nuevo</span>
          </button>
        </div>
      </div>
    </header>
  );
};

export default HeaderSeccion;
