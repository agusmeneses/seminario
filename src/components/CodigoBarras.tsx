import React, { useMemo } from 'react';
import { generarSVGCodigoBarras, OpcionesCodigoBarrasSVG } from '../utils/codigoBarras';
import estilos from './CodigoBarras.module.css';

export interface PropiedadesCodigoBarras {
  valor: string;
  nombreEquipo?: string;
  textoLegible?: string;
  anchoModulo?: number;
  alto?: number;
  colorBarras?: string;
  colorFondo?: string;
  className?: string;
}

export const CodigoBarras: React.FC<PropiedadesCodigoBarras> = ({
  valor,
  nombreEquipo,
  textoLegible,
  anchoModulo = 2,
  alto = 64,
  colorBarras = '#051113',
  colorFondo = '#FFFFFF',
  className = '',
}) => {
  const svgHTML = useMemo(() => {
    const opciones: OpcionesCodigoBarrasSVG = {
      anchoModulo,
      alto,
      colorBarras,
      colorFondo,
      incluirTexto: true,
      textoLegible: textoLegible || valor,
    };
    return generarSVGCodigoBarras(valor, opciones);
  }, [valor, textoLegible, anchoModulo, alto, colorBarras, colorFondo]);

  return (
    <div className={`${estilos.contenedorCodigoBarras} ${className}`.trim()}>
      <div
        className={estilos.svgWrapper}
        dangerouslySetInnerHTML={{ __html: svgHTML }}
      />
      {nombreEquipo && (
        <span className={estilos.leyendaEquipo} title={nombreEquipo}>
          {nombreEquipo}
        </span>
      )}
    </div>
  );
};

export default CodigoBarras;
