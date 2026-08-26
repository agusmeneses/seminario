import React from 'react';
import { Plus, Trash2 } from 'lucide-react';
import estilos from './HeaderSeccion.module.css';

interface PropiedadesHeaderSeccion {
  titulo: string;
  alHacerClicAgregar: () => void;
  alHacerClicBorrar?: () => void;
  deshabilitarBorrar?: boolean;
}

export const HeaderSeccion: React.FC<PropiedadesHeaderSeccion> = ({
  titulo,
  alHacerClicAgregar,
  alHacerClicBorrar,
  deshabilitarBorrar = false,
}) => {
  return (
    <header className={estilos.cabeceraSeccion}>
      <h1 className={estilos.tituloPrincipal}>{titulo}</h1>

      <div className={estilos.grupoAcciones}>
        {/* Botón principal para abrir el modal de creación */}
        <button
          type="button"
          className={estilos.botonAgregar}
          onClick={alHacerClicAgregar}
        >
          <Plus size={18} className={estilos.iconoBoton} />
          <span>Agregar nuevo</span>
        </button>

        {/* Botón secundario para eliminación rápida */}
        {alHacerClicBorrar && (
          <button
            type="button"
            className={estilos.botonBorrar}
            onClick={alHacerClicBorrar}
            disabled={deshabilitarBorrar}
          >
            <Trash2 size={18} className={estilos.iconoBoton} />
            <span>Borrar</span>
          </button>
        )}
      </div>
    </header>
  );
};

export default HeaderSeccion;
