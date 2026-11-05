import React from 'react';
import { X, Printer, MapPin, QrCode } from 'lucide-react';
import { Modal } from '../../components/Modal';
import { BotonAccion } from '../../components/BotonAccion';
import { CodigoBarras } from '../../components/CodigoBarras';
import { Equipo } from '../../types/equipo';
import { generarSVGCodigoBarras } from '../../utils/codigoBarras';
import estilos from './ModalCodigoBarrasEquipo.module.css';

interface PropiedadesModalCodigoBarrasEquipo {
  estaAbierto: boolean;
  alCerrar: () => void;
  equipo: Equipo | null;
  nombreTipo?: string;
  nombreUbicacion?: string;
}

export const ModalCodigoBarrasEquipo: React.FC<PropiedadesModalCodigoBarrasEquipo> = ({
  estaAbierto,
  alCerrar,
  equipo,
  nombreTipo = 'Equipo',
  nombreUbicacion = 'Sin ubicación asignada',
}) => {
  if (!estaAbierto || !equipo) return null;

  const codigoValor = String(equipo.id).padStart(3, '0');
  const textoLegible = `EQP #${codigoValor}`;

  const imprimirEtiqueta = () => {
    const svgHTML = generarSVGCodigoBarras(codigoValor, {
      anchoModulo: 2.2,
      alto: 64,
      textoLegible,
      colorBarras: '#000000',
      colorFondo: '#FFFFFF',
    });

    const ventana = window.open('', '_blank', 'width=600,height=500');
    if (!ventana) return;

    ventana.document.write(`
      <!DOCTYPE html>
      <html lang="es">
      <head>
        <meta charset="UTF-8">
        <title>Etiqueta Equipo #${codigoValor} - PRISMA</title>
        <style>
          @page { size: auto; margin: 10mm; }
          body {
            font-family: system-ui, sans-serif;
            display: flex;
            align-items: center;
            justify-content: center;
            margin: 0;
            padding: 20px;
            background: #ffffff;
            color: #000000;
          }
          .etiqueta {
            border: 2px solid #000000;
            border-radius: 8px;
            padding: 16px 20px;
            max-width: 320px;
            text-align: center;
            box-sizing: border-box;
          }
          .header {
            display: flex;
            justify-content: space-between;
            align-items: center;
            border-bottom: 1px solid #ccc;
            padding-bottom: 6px;
            margin-bottom: 8px;
            font-size: 11px;
            font-weight: bold;
          }
          .nombre {
            font-size: 16px;
            font-weight: bold;
            margin: 4px 0;
          }
          .meta {
            font-size: 11px;
            color: #333;
            margin-bottom: 8px;
          }
          .svg-wrapper {
            margin: 8px 0;
          }
          .ubi {
            border-top: 1px dashed #ccc;
            padding-top: 6px;
            font-size: 10px;
            color: #555;
          }
        </style>
      </head>
      <body>
        <div class="etiqueta">
          <div class="header">
            <span>PRISMA GESTIÓN</span>
            <span>${nombreTipo.toUpperCase()}</span>
          </div>
          <div class="nombre">${equipo.nombre}</div>
          <div class="meta">${equipo.marca || ''} ${equipo.modelo ? `- ${equipo.modelo}` : ''}</div>
          <div class="svg-wrapper">${svgHTML}</div>
          <div class="ubi">Ubicación: ${nombreUbicacion}</div>
        </div>
        <script>
          window.onload = function() {
            window.focus();
            window.print();
            window.onafterprint = function() { window.close(); };
          };
        </script>
      </body>
      </html>
    `);
    ventana.document.close();
  };

  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      anchoMaximo="480px"
      cerrarAlClicFuera
      ariaLabelledby="tituloModalCodigoBarras"
      className={estilos.contenedorModal}
    >
      <div className={estilos.cabecera}>
        <div className={estilos.titulo} id="tituloModalCodigoBarras">
          <QrCode size={18} />
          <span>Código de barras del equipo</span>
        </div>
        <button
          type="button"
          className={estilos.botonCerrar}
          onClick={alCerrar}
          title="Cerrar modal"
          aria-label="Cerrar modal"
        >
          <X size={16} />
        </button>
      </div>

      <div className={estilos.cuerpo}>
        <div className={estilos.tarjetaEtiqueta}>
          <div className={estilos.etiquetaEncabezado}>
            <span className={estilos.etiquetaMarcaPrisma}>PRISMA</span>
            <span className={estilos.etiquetaTipoBadge}>{nombreTipo}</span>
          </div>

          <h3 className={estilos.etiquetaNombreEquipo} title={equipo.nombre}>
            {equipo.nombre}
          </h3>

          <div className={estilos.etiquetaSubtitulo}>
            {equipo.marca || ''} {equipo.modelo ? `· ${equipo.modelo}` : ''}
          </div>

          <div className={estilos.etiquetaCodigoBarras}>
            <CodigoBarras
              valor={codigoValor}
              textoLegible={textoLegible}
              alto={64}
              anchoModulo={2}
            />
          </div>

          <div className={estilos.etiquetaUbicacion}>
            <MapPin size={11} />
            <span>{nombreUbicacion}</span>
          </div>
        </div>
      </div>

      <div className={estilos.pie}>
        <BotonAccion
          variante="confirmar"
          texto="Imprimir etiqueta"
          icono={<Printer size={14} />}
          posicionIcono="derecha"
          onClick={imprimirEtiqueta}
        />
      </div>
    </Modal>
  );
};

export default ModalCodigoBarrasEquipo;
