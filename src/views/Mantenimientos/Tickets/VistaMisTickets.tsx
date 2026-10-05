import React from "react";
import { SeccionCabecera } from "../../../components/SeccionCabecera";
import { VistaTickets } from "./VistaTickets";
import estilos from "./VistaTickets.module.css";

/**
 * Vista del Usuario autorizado: registra y sigue sus propios tickets.
 * Incluye la cabecera con el título de la sección y el menú de sesión
 * (necesario para poder cerrar sesión), ya que no pasa por VistaMantenimientos.
 */
export const VistaMisTickets: React.FC = () => {
  return (
    <main className={estilos.areaContenido}>
      <div className={estilos.envoltorioContenido}>
        <SeccionCabecera titulo="Mis tickets" />

        <div className={estilos.contenidoLista}>
          <VistaTickets modo="usuario" />
        </div>
      </div>
    </main>
  );
};

export default VistaMisTickets;