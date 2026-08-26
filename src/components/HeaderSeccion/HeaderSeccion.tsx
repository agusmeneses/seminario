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
        {/* Modo normal: Botón principal de creación y botón secundario de borrar */}
        {!modoBorrado && (
          <div key="modo-normal" className={estilos.contenedorAccionAnimada}>
            <button
              type="button"
              className={estilos.botonAgregar}
              onClick={alHacerClicAgregar}
              title="Agregar nuevo usuario"
            >
              <Plus size={18} className={estilos.iconoBoton} />
              <span>Agregar nuevo</span>
            </button>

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
        )}

        {/* Modo borrado masivo: Botones de Confirmar (Check) y Cancelar (X) con animación de transición */}
        {modoBorrado && (
          <div key="modo-borrado" className={estilos.contenedorAccionAnimada}>
            {alConfirmarBorradoMasivo && (
              <button
                type="button"
                className={estilos.botonConfirmarBorrado}
                onClick={alConfirmarBorradoMasivo}
                disabled={deshabilitarConfirmar}
                aria-label="Confirmar borrado masivo"
                title="Confirmar eliminación de seleccionados"
              >
                <Check size={18} className={estilos.iconoBoton} />
                <span>Confirmar</span>
              </button>
            )}

            {alCancelarBorradoMasivo && (
              <button
                type="button"
                className={estilos.botonCancelarBorrado}
                onClick={alCancelarBorradoMasivo}
                aria-label="Cancelar borrado masivo"
                title="Cancelar selección"
              >
                <X size={18} className={estilos.iconoBoton} />
                <span>Cancelar</span>
              </button>
            )}
          </div>
        )}
      </div>
    </header>
  );
};

export default HeaderSeccion;
