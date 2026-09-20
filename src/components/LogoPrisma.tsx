import React from 'react';
import logoPrismaImg from '../assets/logoPrisma.png';
import estilos from './LogoPrisma.module.css';

interface PropiedadesLogoPrisma {
  tamano?: 'pequeno' | 'mediano' | 'grande';
  mostrarTexto?: boolean;
  subtitulo?: string;
}

export const LogoPrisma: React.FC<PropiedadesLogoPrisma> = ({
  tamano = 'mediano',
  mostrarTexto = true,
  subtitulo,
}) => {
  return (
    <div className={`${estilos.contenedorLogo} ${estilos[tamano]}`}>
      <img
        src={logoPrismaImg}
        alt="PRISMA Logo"
        className={estilos.iconoCubo}
      />
      {mostrarTexto && (
        <div className={estilos.columnaTexto}>
          <span className={estilos.textoMarca}>prisma</span>
          {subtitulo && <span className={estilos.subtituloMarca}>{subtitulo}</span>}
        </div>
      )}
    </div>
  );
};

export default LogoPrisma;
