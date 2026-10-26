import React from "react";
import { SeccionCabecera } from "../../../components/SeccionCabecera";
import { VistaTickets } from "./VistaTickets";
import estilos from "./VistaMisTickets.module.css";

/**
 * Vista del Usuario autorizado: registra y sigue sus propios tickets.
 * En escritorio muestra la cabecera estándar con menú de perfil y logout.
 * En celular se adapta mediante media queries al layout móvil.
 */
export const VistaMisTickets: React.FC = () => {
  return (
    <main className={estilos.areaContenido}>
      <div className={estilos.envoltorioContenido}>
        <div className={estilos.cabeceraEscritorio}>
          <SeccionCabecera titulo="Mis tickets" />
        </div>

        <div className={estilos.contenidoLista}>
          <VistaTickets modo="usuario" />
        </div>
      </div>
    </main>
  );
};

export default VistaMisTickets;