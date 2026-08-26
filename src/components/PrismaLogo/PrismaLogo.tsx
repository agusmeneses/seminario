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
        width="39"
        height="38"
        viewBox="0 0 39 38"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M32.7726 26.4913L19.6542 33.8886L19.6535 18.6951L32.773 11.4842L32.7726 26.4913Z"
          fill="url(#paint0_linear_28_335)"
          stroke="#3A807A"
          strokeWidth="0.2"
        />
        <path
          d="M32.6616 11.3459L19.615 18.6854L6.70903 11.3446L19.6143 3.83864L32.6616 11.3459Z"
          fill="url(#paint1_linear_28_335)"
          stroke="#97AAAA"
          strokeWidth="0.2"
        />
        <path
          d="M19.5433 18.759L19.5429 33.8896L6.59498 26.4544L6.59359 11.4508L19.5433 18.759Z"
          fill="url(#paint2_linear_28_335)"
          stroke="#3A807A"
          strokeWidth="0.2"
        />
        <defs>
          <linearGradient
            id="paint0_linear_28_335"
            x1="19.2916"
            y1="19.8249"
            x2="32.1496"
            y2="26.4507"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#66B7B1" />
            <stop offset="0.870192" stopColor="#195A5B" />
          </linearGradient>
          <linearGradient
            id="paint1_linear_28_335"
            x1="11.9678"
            y1="8.29239"
            x2="19.6363"
            y2="17.8455"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#A7B4B4" />
            <stop offset="1" stopColor="#426967" />
            <stop offset="1" stopColor="#688584" />
          </linearGradient>
          <linearGradient
            id="paint2_linear_28_335"
            x1="5.53315"
            y1="21.5655"
            x2="19.0729"
            y2="31.0042"
            gradientUnits="userSpaceOnUse"
          >
            <stop stopColor="#3A807A" />
            <stop offset="0.880773" stopColor="#061113" />
          </linearGradient>
        </defs>
      </svg>

      {mostrarTexto && <span className={estilos.textoMarca}>prisma</span>}
    </div>
  );
};

export default PrismaLogo;
