import React from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { Modal } from "./Modal";
import { BotonAccion } from "./BotonAccion";
import estilos from "./ModalConfirmacion.module.css";

export interface PropiedadesModalConfirmacion {
  estaAbierto: boolean;
  titulo?: string;
  mensaje: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  alConfirmar: () => void;
  alCancelar: () => void;
  estaCargando?: boolean;
  variante?: "peligro" | "advertencia";
  iconoConfirmar?: React.ReactNode;
  ocultarCancelar?: boolean;
}

export const ModalConfirmacion: React.FC<PropiedadesModalConfirmacion> = ({
  estaAbierto,
  titulo = "Confirmar acción",
  mensaje,
  textoConfirmar = "Eliminar",
  textoCancelar = "Cancelar",
  alConfirmar,
  alCancelar,
  estaCargando = false,
  variante = "peligro",
  iconoConfirmar,
  ocultarCancelar = false,
}) => {
  const iconoPorDefecto =
    variante === "peligro" ? <Trash2 size={14} /> : undefined;

  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={estaCargando ? () => {} : alCancelar}
      ariaLabelledby="tituloModalConfirmacion"
    >
      {/* Cabecera con icono y título */}
      <div className={estilos.cabecera}>
        <div
          className={`${estilos.contenedorIcono} ${
            variante === "peligro"
              ? estilos.iconoPeligro
              : estilos.iconoAdvertencia
          }`}
          aria-hidden="true"
        >
          <AlertTriangle size={18} />
        </div>
        <div id="tituloModalConfirmacion" className={estilos.titulo}>
          {titulo}
        </div>
      </div>

      {/* Cuerpo con mensaje de advertencia */}
      <div className={estilos.cuerpo}>
        <p className={estilos.mensaje}>{mensaje}</p>
      </div>

      {/* Pie con botones de acción */}
      <div className={estilos.pie}>
        {!ocultarCancelar && (
          <BotonAccion
            variante="cancelar"
            type="button"
            texto={textoCancelar}
            onClick={alCancelar}
            disabled={estaCargando}
          />
        )}
        <BotonAccion
          variante="confirmar"
          type="button"
          texto={
            estaCargando
              ? textoConfirmar === "Eliminar"
                ? "Eliminando..."
                : "Procesando..."
              : textoConfirmar
          }
          icono={iconoConfirmar !== undefined ? iconoConfirmar : iconoPorDefecto}
          onClick={alConfirmar}
          disabled={estaCargando}
        />
      </div>
    </Modal>
  );
};

export default ModalConfirmacion;
