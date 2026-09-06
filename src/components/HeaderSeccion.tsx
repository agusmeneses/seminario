import React from 'react';
import estilos from './HeaderSeccion.module.css';

interface PropiedadesHeaderSeccion {
  titulo: string;
  alHacerClicAgregar?: () => void; // Lo mantengo opcional por si hay referencias residuales
}

export const HeaderSeccion: React.FC<PropiedadesHeaderSeccion> = ({
  titulo,
}) => {
  return (
    <header className={estilos.cabeceraSeccion}>
      <h1 className={estilos.tituloPrincipal}>{titulo}</h1>
    </header>
  );
};

export default HeaderSeccion;
