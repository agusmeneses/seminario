import React from 'react';
import estilos from './SeccionCabecera.module.css';

interface PropiedadesSeccionCabecera {
  titulo: string;
  alHacerClicAgregar?: () => void; // Lo mantengo opcional por si hay referencias residuales
}

export const SeccionCabecera: React.FC<PropiedadesSeccionCabecera> = ({
  titulo,
}) => {
  return (
    <header className={estilos.cabeceraSeccion}>
      <h1 className={estilos.tituloPrincipal}>{titulo}</h1>
    </header>
  );
};

export default SeccionCabecera;
