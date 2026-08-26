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
}

export const HeaderSeccion: React.FC<PropiedadesHeaderSeccion> = ({
  titulo,
  alHacerClicAgregar,
  alHacerClicBorrar,
  deshabilitarBorrar = false,
  modoBorrado = false,
  alConfirmarBorradoMasivo,
  alCancelarBorradoMasivo,
}) => {
  return (
    <header className={estilos.cabeceraSeccion}>
      <h1 className={estilos.tituloPrincipal}>{titulo}</h1>

      <div className={estilos.grupoAcciones}>
        {modoBorrado ? (
          <div className={estilos.contenedorAccionAnimada}>
            <button
              type="button"
              className={estilos.botonConfirmarBorrado}
              onClick={alConfirmarBorradoMasivo}
              title="Confirmar eliminación masiva"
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
          <>
            {/* Botón principal para abrir el modal de creación */}
            <button
              type="button"
              className={estilos.botonAgregar}
              onClick={alHacerClicAgregar}
            >
              <Plus size={16} className={estilos.iconoBoton} />
              <span>Agregar nuevo</span>
            </button>

            {/* Botón secundario para activar el modo de borrado */}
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
          </>
        )}
      </div>
    </header>
  );
};

export default HeaderSeccion;
