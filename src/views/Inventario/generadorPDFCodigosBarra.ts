/**
 * generadorPDFCodigosBarra.ts
 * Generador de informe imprimible / PDF con etiquetas de código de barras
 * agrupadas por tipo de equipo, con vectores SVG de alta definición.
 */

import { Equipo } from '../../types/equipo';
import { TipoEquipo } from '../../types/tipoEquipo';
import { Ubicacion } from '../../types/ubicacion';
import { generarSVGCodigoBarras } from '../../utils/codigoBarras';

export interface OpcionesExportarCodigosBarra {
  equipos: Equipo[];
  tiposEquipo: TipoEquipo[];
  ubicaciones: Ubicacion[];
  titulo?: string;
  fechaEmision?: Date;
}

function escaparHTML(texto: string | number | undefined | null): string {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function exportarCodigosBarraPDF(opciones: OpcionesExportarCodigosBarra): void {
  const {
    equipos,
    tiposEquipo,
    ubicaciones,
    titulo = 'Catálogo de Códigos de Barra de Equipos',
    fechaEmision = new Date(),
  } = opciones;

  if (equipos.length === 0) return;

  const mapaTipos = new Map<number, TipoEquipo>();
  tiposEquipo.forEach((t) => mapaTipos.set(t.id, t));

  const mapaUbis = new Map<number, Ubicacion>();
  ubicaciones.forEach((u) => mapaUbis.set(u.id, u));

  // Agrupar equipos por Tipo de Equipo
  const mapaGrupos = new Map<number, { tipoNombre: string; equipos: Equipo[] }>();

  equipos.forEach((eq) => {
    const teqId = eq.teqId || 0;
    const tipoObj = mapaTipos.get(teqId);
    const tipoNombre = tipoObj?.nombre || 'Otros Equipos';

    if (!mapaGrupos.has(teqId)) {
      mapaGrupos.set(teqId, { tipoNombre, equipos: [] });
    }
    mapaGrupos.get(teqId)?.equipos.push(eq);
  });

  const fechaFormateada = fechaEmision.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  // Generar tarjetas de códigos de barra por grupo
  let htmlGrupos = '';

  mapaGrupos.forEach((grupo) => {
    let htmlTarjetas = '';

    grupo.equipos.forEach((eq) => {
      const ubiObj = mapaUbis.get(eq.ubiId);
      const ubiTexto = ubiObj
        ? [
            ubiObj.nombreEdificio,
            ubiObj.piso ? `Piso ${ubiObj.piso}` : null,
            ubiObj.oficina ? `Of. ${ubiObj.oficina}` : null,
          ]
            .filter(Boolean)
            .join(' · ')
        : 'Sin ubicación asignada';

      const codigoValor = String(eq.id).padStart(3, '0');
      const textoLegible = `EQP #${codigoValor}`;

      const svgBarras = generarSVGCodigoBarras(codigoValor, {
        anchoModulo: 1.8,
        alto: 50,
        textoLegible,
        colorBarras: '#051113',
        colorFondo: '#FFFFFF',
      });

      htmlTarjetas += `
        <div class="tarjeta-etiqueta">
          <div class="etiqueta-header">
            <span class="marca-prisma">PRISMA</span>
            <span class="tipo-badge">${escaparHTML(grupo.tipoNombre)}</span>
          </div>
          <div class="equipo-nombre" title="${escaparHTML(eq.nombre)}">${escaparHTML(eq.nombre)}</div>
          <div class="equipo-meta">${escaparHTML(eq.marca || '')} ${eq.modelo ? `· ${escaparHTML(eq.modelo)}` : ''}</div>
          <div class="barcode-svg">${svgBarras}</div>
          <div class="equipo-ubi">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
              <circle cx="12" cy="10" r="3"/>
            </svg>
            <span>${escaparHTML(ubiTexto)}</span>
          </div>
        </div>
      `;
    });

    htmlGrupos += `
      <section class="seccion-grupo">
        <div class="cabecera-grupo">
          <span class="titulo-grupo">${escaparHTML(grupo.tipoNombre)}</span>
          <span class="conteo-grupo">${grupo.equipos.length} ${grupo.equipos.length === 1 ? 'equipo' : 'equipos'}</span>
        </div>
        <div class="grilla-etiquetas">
          ${htmlTarjetas}
        </div>
      </section>
    `;
  });

  const htmlCompleto = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>${escaparHTML(titulo)} - PRISMA</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 10mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #0b1719;
      background: #ffffff;
      padding: 0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .documento-impresion {
      width: 100%;
      max-width: 190mm;
      margin: 0 auto;
    }
    .encabezado-general {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #0f4c4a;
      padding-bottom: 10px;
      margin-bottom: 16px;
    }
    .marca-titular {
      font-size: 20px;
      font-weight: 800;
      color: #0f4c4a;
      letter-spacing: 1.5px;
    }
    .subtitulo-documento {
      font-size: 13px;
      color: #334155;
      font-weight: 500;
      margin-top: 2px;
    }
    .meta-emision {
      text-align: right;
      font-size: 10px;
      color: #64748b;
      line-height: 1.4;
    }
    .seccion-grupo {
      margin-bottom: 18px;
      page-break-inside: auto;
    }
    .cabecera-grupo {
      display: flex;
      align-items: center;
      justify-content: space-between;
      background: #f1f5f9;
      border-left: 4px solid #0f4c4a;
      padding: 6px 12px;
      margin-bottom: 10px;
      border-radius: 0 4px 4px 0;
      page-break-after: avoid;
    }
    .titulo-grupo {
      font-size: 13px;
      font-weight: 700;
      color: #0f4c4a;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .conteo-grupo {
      font-size: 11px;
      font-weight: 600;
      color: #475569;
    }
    .grilla-etiquetas {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 12px;
    }
    .tarjeta-etiqueta {
      border: 1.5px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 12px;
      background: #ffffff;
      display: flex;
      flex-direction: column;
      align-items: center;
      text-align: center;
      page-break-inside: avoid;
      box-shadow: 0 1px 3px rgba(0,0,0,0.05);
    }
    .etiqueta-header {
      width: 100%;
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 4px;
      margin-bottom: 6px;
    }
    .marca-prisma {
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 1px;
      color: #0f4c4a;
    }
    .tipo-badge {
      font-size: 8.5px;
      font-weight: 700;
      text-transform: uppercase;
      color: #126360;
      background: #e6f6f5;
      padding: 1px 5px;
      border-radius: 3px;
    }
    .equipo-nombre {
      font-size: 13px;
      font-weight: 700;
      color: #0f172a;
      line-height: 1.2;
      margin-bottom: 2px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
    }
    .equipo-meta {
      font-size: 10px;
      color: #64748b;
      margin-bottom: 6px;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 100%;
    }
    .barcode-svg {
      display: flex;
      align-items: center;
      justify-content: center;
      margin: 4px 0;
      width: 100%;
      overflow: hidden;
    }
    .barcode-svg svg {
      max-width: 100%;
      height: 48px;
    }
    .equipo-ubi {
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 4px;
      font-size: 9px;
      color: #64748b;
      border-top: 1px dashed #e2e8f0;
      padding-top: 4px;
      margin-top: 4px;
      width: 100%;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    @media print {
      body {
        padding: 0;
      }
      .tarjeta-etiqueta {
        border-color: #94a3b8;
      }
    }
  </style>
</head>
<body>
  <div class="documento-impresion">
    <header class="encabezado-general">
      <div>
        <h1 class="marca-titular">PRISMA</h1>
        <p class="subtitulo-documento">${escaparHTML(titulo)}</p>
      </div>
      <div class="meta-emision">
        <div><strong>Emisión:</strong> ${escaparHTML(fechaFormateada)}</div>
        <div><strong>Total equipos:</strong> ${equipos.length}</div>
      </div>
    </header>

    ${htmlGrupos}
  </div>

  <script>
    window.onload = function() {
      window.focus();
      window.print();
    };
  </script>
</body>
</html>
  `;

  const ventana = window.open('', '_blank', 'width=1000,height=800');
  if (ventana) {
    ventana.document.open();
    ventana.document.write(htmlCompleto);
    ventana.document.close();
    ventana.focus();
    return;
  }

  // Fallback con iframe si el navegador bloquea la ventana emergente
  const iframe = document.createElement('iframe');
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;';
  document.body.appendChild(iframe);

  const docIframe = iframe.contentWindow?.document;
  if (!docIframe) {
    document.body.removeChild(iframe);
    return;
  }

  docIframe.open();
  docIframe.write(htmlCompleto);
  docIframe.close();

  const imprimir = (): void => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (iframe.parentNode) document.body.removeChild(iframe);
    }, 2000);
  };

  docIframe.fonts.ready.then(imprimir).catch(imprimir);
}
