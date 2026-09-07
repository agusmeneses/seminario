import React from "react";
import { AlertTriangle, Trash2 } from "lucide-react";
import { Modal } from "./Modal";
import { BotonAccion } from "./BotonAccion";
import estilos from "./ModalConfirmacion.module.css";

interface PropiedadesModalConfirmacion {
  estaAbierto: boolean;
  titulo: string;
  mensaje: string;
  textoConfirmar?: string;
  textoCancelar?: string;
  alConfirmar: () => void;
  alCancelar: () => void;
  variante?: "advertencia" | "peligro";
  soloAviso?: boolean;
}

export const ModalConfirmacion: React.FC<PropiedadesModalConfirmacion> = ({
  estaAbierto,
  titulo,
  mensaje,
  textoConfirmar = "Confirmar",
  textoCancelar = "Cancelar",
  alConfirmar,
  alCancelar,
  variante = "advertencia",
  soloAviso = false,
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
          <div
            className={`${estilos.iconoContenedor} ${variante === "peligro" ? estilos.iconoPeligro : estilos.iconoAdvertencia}`}
          >
            <AlertTriangle size={22} />
          </div>
          <div className={estilos.headerTexto}>
            <div id="tituloModalConfirmacion" className={estilos.titulo}>
              {titulo}
            </div>
          </div>
        </div>

        {/* Mensaje */}
        <div className={estilos.cuerpo}>
          <p className={estilos.mensaje}>{mensaje}</p>
        </div>

        {/* Botones */}
        <div className={estilos.footer}>
          {!soloAviso && (
            <BotonAccion
              variante="cancelar"
              type="button"
              texto={textoCancelar}
              onClick={alCancelar}
            />
          )}
          <BotonAccion
            variante={soloAviso ? "cancelar" : "confirmar"}
            type="button"
            texto={soloAviso ? "Cerrar" : textoConfirmar}
            onClick={soloAviso ? alCancelar : alConfirmar}
            icono={!soloAviso && variante === "peligro" ? <Trash2 size={15} /> : undefined}
          />
        </div>
      </div>
    </Modal>
  );
};

export default ModalConfirmacion;
