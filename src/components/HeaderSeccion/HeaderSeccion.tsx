import React from 'react';
import { Plus, Trash2, Check, X } from 'lucide-react';
import estilos from './HeaderSeccion.module.css';

interface PropiedadesHeaderSeccion {
  titulo: string;
  alHacerClicAgregar: () => void;
  alHacerClicBorrar?: () => void;
  deshabilitarBorrar?: boolean;
  modoBorrado?: boolean;
  alConfirmarBorradoMasivo?: () => void;
  alCancelarBorradoMasivo?: () => void;
  deshabilitarConfirmar?: boolean;
}

export const HeaderSeccion: React.FC<PropiedadesHeaderSeccion> = ({
  titulo,
  alHacerClicAgregar,
  alHacerClicBorrar,
  deshabilitarBorrar = false,
  modoBorrado = false,
  alConfirmarBorradoMasivo,
  alCancelarBorradoMasivo,
  deshabilitarConfirmar = false,
}) => {
  return (
    <header className={estilos.cabeceraSeccion}>
      <h1 className={estilos.tituloPrincipal}>{titulo}</h1>

      <div className={estilos.grupoAcciones}>
        {modoBorrado ? (
          <div key="modo-borrado" className={estilos.contenedorAccionAnimada}>
            <button
              type="button"
              className={estilos.botonConfirmarBorrado}
              onClick={alConfirmarBorradoMasivo}
              disabled={deshabilitarConfirmar}
              title="Confirmar eliminación de elementos seleccionados"
            >
              <Check size={16} className={estilos.iconoBoton} />
              <span>Confirmar</span>
            </button>

            <button
              type="button"
              className={estilos.botonCancelarBorrado}
              onClick={alCancelarBorradoMasivo}
              title="Cancelar borrado masivo"
            >
              <X size={16} className={estilos.iconoBoton} />
              <span>Cancelar</span>
            </button>
          </div>
        ) : (
          <div key="modo-normal" className={estilos.contenedorAccionAnimada}>
            <button
              type="button"
              className={estilos.botonAgregar}
              onClick={alHacerClicAgregar}
            >
              <Plus size={16} className={estilos.iconoBoton} />
              <span>Agregar nuevo</span>
            </button>

            {alHacerClicBorrar && (
              <button
                type="button"
                className={estilos.botonBorrar}
                onClick={alHacerClicBorrar}
                disabled={deshabilitarBorrar}
              >
                <Trash2 size={16} className={estilos.iconoBoton} />
                <span>Borrar</span>
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
};

export default HeaderSeccion;
