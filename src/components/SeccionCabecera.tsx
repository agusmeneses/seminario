import React from "react";
import estilos from "./SeccionCabecera.module.css";

interface PropiedadesSeccionCabecera {
  titulo: string;
  alHacerClicAgregar?: () => void;
  nombreUsuario?: string;
  rolUsuario?: string;
  inicialesUsuario?: string;
}

export const SeccionCabecera: React.FC<PropiedadesSeccionCabecera> = ({
  titulo,
  nombreUsuario = "Maria Fernanda Sosa",
  rolUsuario = "Administrador",
  inicialesUsuario = "MS",
}) => {
  return (
    <header className={estilos.cabeceraSeccion}>
      <h1 className={estilos.tituloPrincipal}>{titulo}</h1>

      {/* Perfil del usuario autenticado en la esquina superior derecha */}
      <div className={estilos.contenedorUsuario}>
        <div className={estilos.tarjetaUsuario}>
          <div className={estilos.informacionUsuario}>
            <span className={estilos.nombreUsuario}>{nombreUsuario}</span>
            <span className={estilos.rolUsuario}>{rolUsuario}</span>
          </div>
          <div className={estilos.avatar} aria-hidden="true">
            {inicialesUsuario}
          </div>
        </div>
      </div>
    </header>
  );
};

export default SeccionCabecera;
