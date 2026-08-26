import React from 'react';
import estilos from './PrismaLogo.module.css';

interface PropiedadesPrismaLogo {
  tamano?: 'pequeno' | 'mediano' | 'grande';
  mostrarTexto?: boolean;
}

export const PrismaLogo: React.FC<PropiedadesPrismaLogo> = ({
  tamano = 'mediano',
  mostrarTexto = true,
}) => {
  return (
    <div className={`${estilos.contenedorLogo} ${estilos[tamano]}`}>
      <svg
        className={estilos.iconoCubo}
        viewBox="0 0 100 100"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          {/* Gradiente para la cara superior del prisma */}
          <linearGradient id="gradienteCaraSuperior" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#79e2e2" />
            <stop offset="100%" stopColor="#45b6b6" />
          </linearGradient>

          {/* Gradiente para la cara izquierda del prisma */}
          <linearGradient id="gradienteCaraIzquierda" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#1f6969" />
            <stop offset="100%" stopColor="#0f3d3d" />
          </linearGradient>

          {/* Gradiente para la cara derecha del prisma */}
          <linearGradient id="gradienteCaraDerecha" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#2e8c8c" />
            <stop offset="100%" stopColor="#145050" />
          </linearGradient>
        </defs>

        {/* Cara Superior */}
        <polygon
          points="50,15 88,34 50,53 12,34"
          fill="url(#gradienteCaraSuperior)"
        />

        {/* Cara Izquierda */}
        <polygon
          points="12,34 50,53 50,91 12,72"
          fill="url(#gradienteCaraIzquierda)"
        />

        {/* Cara Derecha */}
        <polygon
          points="50,53 88,34 88,72 50,91"
          fill="url(#gradienteCaraDerecha)"
        />
      </svg>

      {mostrarTexto && (
        <span className={estilos.textoMarca}>prisma</span>
      )}
    </div>
  );
};

export default PrismaLogo;
