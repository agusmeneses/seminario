// Generador de Informes Ejecutivos de Analítica en PDF (A4 - 2 páginas por vista)
// Genera informes específicos según la vista activa ("Mantenimientos y Equipos" o "Desempeño de Técnicos")
// e incorpora la identidad de la empresa (nombre y logo si está cargado; si no tiene logo, muestra solo el nombre).

import {
  DatosAnaliticaProcesados,
  PeriodoMeses,
  RangoFechaPersonalizado,
  MesAnalitica,
  EquipoCriticoFalla,
  FallaPareto,
  EspecialidadCarga,
  VistaActivaAnalitica,
  DesempenoTecnicoItem,
  MetricaTareaGenerica,
} from './tiposAnalitica';
import {
  META_RESOLUCION_DIAS,
  META_ATENCION_TICKET_HORAS,
  UMBRAL_TERCERIZACION_BAJA,
  UMBRAL_TERCERIZACION_ALTA,
} from './calculosAnalitica';

export interface OpcionesInformePDF {
  datos: DatosAnaliticaProcesados;
  vistaActiva: VistaActivaAnalitica;
  periodo: PeriodoMeses;
  rangoPersonalizado?: RangoFechaPersonalizado | null;
  nombreUsuario?: string;
  rolUsuario?: string;
  nombreEmpresa?: string | null;
  logoEmpresaUrl?: string | null;
  filtrosAplicadosTexto?: string;
}

const PALETA_ESPECIALIDADES_PDF = [
  '#2d7a7b',
  '#b8542b',
  '#1d4ed8',
  '#d97706',
  '#6d28d9',
  '#4f6669',
];

function esc(texto: string | number | null | undefined): string {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function fmt(valor: number, decimales = 0): string {
  return Number(valor || 0).toLocaleString('es-AR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

function truncar(texto: string, max: number): string {
  if (!texto) return '';
  return texto.length > max ? `${texto.slice(0, max - 1)}…` : texto;
}

function renderDeltaKpi(
  delta: number | null | undefined,
  mejorSiBaja: boolean | null = false
): string {
  if (delta === null || delta === undefined || !Number.isFinite(delta)) {
    return '<span class="kpi-delta neutral">Sin base previa</span>';
  }
  if (Math.abs(delta) < 0.1) {
    return '<span class="kpi-delta neutral">= 0% vs. ant.</span>';
  }
  const sube = delta > 0;
  const flecha = sube ? '▲' : '▼';
  const signo = sube ? '+' : '';

  let clase = 'neutral';
  if (mejorSiBaja === true) {
    clase = sube ? 'warn' : 'good';
  } else if (mejorSiBaja === false) {
    clase = sube ? 'good' : 'warn';
  }

  return `<span class="kpi-delta ${clase}">${flecha} ${signo}${fmt(delta, 1)}% vs. ant.</span>`;
}

// =============================================================
// Cabecera Institucional con Nombre y Logo de Empresa
// (Si no tiene logo de empresa, NO muestra ningún logo, solo el nombre)
// =============================================================
function renderCabeceraEmpresa(params: {
  nombreEmpresa: string;
  logoEmpresaUrl: string | null;
  subtituloArea: string;
  tituloInforme: string;
  etiquetaPeriodo: string;
  rangoMesesTexto: string;
  filtrosTexto: string;
  fechaStr: string;
  horaStr: string;
  emisor: string;
  paginaActual: number;
  totalPaginas: number;
  esPortada: boolean;
}): string {
  const {
    nombreEmpresa,
    logoEmpresaUrl,
    subtituloArea,
    tituloInforme,
    etiquetaPeriodo,
    rangoMesesTexto,
    filtrosTexto,
    fechaStr,
    horaStr,
    emisor,
    paginaActual,
    totalPaginas,
    esPortada,
  } = params;

  const logoHtml = logoEmpresaUrl
    ? `<img class="empresa-logo" src="${esc(logoEmpresaUrl)}" alt="${esc(nombreEmpresa)}" crossorigin="anonymous" />`
    : '';

  if (!esPortada) {
    return `
      <header class="header-compact">
        <div class="brand-left">
          <div class="empresa-identidad">
            ${logoHtml}
            <div class="empresa-textos">
              <span class="empresa-nombre-compact">${esc(nombreEmpresa)}</span>
              <span class="brand-sub">${esc(subtituloArea)} · Continuación</span>
            </div>
          </div>
        </div>
        <div class="meta-right">
          <div>Período: <strong>${esc(etiquetaPeriodo)}</strong> (${esc(rangoMesesTexto)})</div>
          <div>Emitido: <strong>${esc(fechaStr)}</strong> · Página ${paginaActual} de ${totalPaginas}</div>
        </div>
      </header>
    `;
  }

  return `
    <header class="header">
      <div class="brand-left">
        <div class="empresa-identidad">
          ${logoHtml}
          <div class="empresa-textos">
            <span class="empresa-nombre">${esc(nombreEmpresa)}</span>
            <span class="brand-sub">${esc(subtituloArea)}</span>
          </div>
        </div>
        <h1 class="report-title">${esc(tituloInforme)}</h1>
        <div class="filters-bar">
          Período: <strong>${esc(etiquetaPeriodo)}</strong> (${esc(rangoMesesTexto)}) · ${esc(filtrosTexto)}
        </div>
      </div>
      <div class="meta-right">
        <div>Emitido: <strong>${esc(fechaStr)} · ${esc(horaStr)} hs</strong></div>
        <div>Generado por: <strong>${esc(emisor)}</strong></div>
        <div>Sistema: <strong>Prisma Gestión de Mantenimiento</strong></div>
      </div>
    </header>
  `;
}

// =============================================================
// Generadores de Gráficos Vectoriales SVG para el PDF
// =============================================================

/**
 * 1. Flujo de órdenes: abiertas vs. finalizadas por mes (Barras verticales agrupadas)
 */
function svgFlujoOrdenes(series: MesAnalitica[]): string {
  const W = 340;
  const H = 136;
  const padL = 28;
  const padR = 10;
  const padT = 16;
  const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  if (!series.length) {
    return '<div class="empty-chart">Sin órdenes registradas en el período</div>';
  }

  const maxVal = Math.max(...series.map((s) => Math.max(s.orCreadas, s.orFinalizadas)), 4);
  const stepMax = Math.ceil(maxVal * 1.15);
  const groupW = plotW / series.length;
  const barW = Math.min(13, Math.max(6, groupW * 0.28));

  const gridLines = [0, 0.5, 1]
    .map((pct) => {
      const y = padT + plotH * (1 - pct);
      const val = Math.round(stepMax * pct);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2ecec" stroke-dasharray="2 2" stroke-width="1" />
        <text x="${padL - 5}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="8" fill="#5a7376" font-family="JetBrains Mono, monospace">${val}</text>
      `;
    })
    .join('');

  const bars = series
    .map((s, idx) => {
      const cx = padL + idx * groupW + groupW / 2;
      const hAbiertas = (s.orCreadas / stepMax) * plotH;
      const hFin = (s.orFinalizadas / stepMax) * plotH;
      const yAbiertas = padT + plotH - hAbiertas;
      const yFin = padT + plotH - hFin;

      return `
        <g>
          <rect x="${(cx - barW - 1.5).toFixed(1)}" y="${yAbiertas.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(hAbiertas, 1.5).toFixed(1)}" rx="2" fill="#2d7a7b" />
          ${
            s.orCreadas > 0
              ? `<text x="${(cx - barW / 2 - 1.5).toFixed(1)}" y="${(yAbiertas - 3).toFixed(1)}" text-anchor="middle" font-size="7.2" fill="#2d7a7b" font-family="JetBrains Mono, monospace" font-weight="600">${s.orCreadas}</text>`
              : ''
          }
          <rect x="${(cx + 1.5).toFixed(1)}" y="${yFin.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(hFin, 1.5).toFixed(1)}" rx="2" fill="#68a39c" />
          ${
            s.orFinalizadas > 0
              ? `<text x="${(cx + barW / 2 + 1.5).toFixed(1)}" y="${(yFin - 3).toFixed(1)}" text-anchor="middle" font-size="7.2" fill="#0d2124" font-family="JetBrains Mono, monospace" font-weight="700">${s.orFinalizadas}</text>`
              : ''
          }
          <text x="${cx.toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="8" fill="#5a7376" font-family="JetBrains Mono, monospace">${esc(s.etiquetaMes)}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${W} ${H}" class="chart-svg">
      ${gridLines}
      <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#c5d8d9" stroke-width="1" />
      ${bars}
    </svg>
  `;
}

/**
 * 2. Tiempo promedio de atención de tickets por mes (Barras verticales + Meta 24 h)
 */
function svgAtencionTicketsMensual(series: MesAnalitica[]): string {
  const W = 340;
  const H = 136;
  const padL = 32;
  const padR = 12;
  const padT = 16;
  const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  if (!series.length) {
    return '<div class="empty-chart">Sin tickets vinculados en el período</div>';
  }

  const maxVal = Math.max(
    ...series.map((s) => s.tiempoPromedioAtencionTicketHoras),
    META_ATENCION_TICKET_HORAS + 4
  );
  const stepMax = Math.ceil(maxVal * 1.15);
  const groupW = plotW / series.length;
  const barW = Math.min(20, Math.max(10, groupW * 0.42));

  const yMeta = padT + plotH * (1 - META_ATENCION_TICKET_HORAS / stepMax);

  const gridLines = [0, 0.5, 1]
    .map((pct) => {
      const y = padT + plotH * (1 - pct);
      const val = Math.round(stepMax * pct);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2ecec" stroke-dasharray="2 2" stroke-width="1" />
        <text x="${padL - 5}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="8" fill="#5a7376" font-family="JetBrains Mono, monospace">${val}h</text>
      `;
    })
    .join('');

  const bars = series
    .map((s, idx) => {
      const cx = padL + idx * groupW + groupW / 2;
      const val = s.tiempoPromedioAtencionTicketHoras;
      const h = (val / stepMax) * plotH;
      const y = padT + plotH - h;
      const color = val > META_ATENCION_TICKET_HORAS ? '#b8542b' : '#2d7a7b';

      return `
        <g>
          <rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(h, 1.5).toFixed(1)}" rx="2.5" fill="${color}" />
          ${
            val > 0
              ? `<text x="${cx.toFixed(1)}" y="${(y - 3.5).toFixed(1)}" text-anchor="middle" font-size="7.5" fill="${color}" font-weight="700" font-family="JetBrains Mono, monospace">${fmt(val, 1)}h</text>`
              : ''
          }
          <text x="${cx.toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="8" fill="#5a7376" font-family="JetBrains Mono, monospace">${esc(s.etiquetaMes)}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${W} ${H}" class="chart-svg">
      ${gridLines}
      <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#c5d8d9" stroke-width="1" />
      <line x1="${padL}" y1="${yMeta.toFixed(1)}" x2="${W - padR}" y2="${yMeta.toFixed(1)}" stroke="#b8542b" stroke-dasharray="4 3" stroke-width="1.1" />
      <text x="${W - padR - 2}" y="${(yMeta - 3).toFixed(1)}" text-anchor="end" font-size="7.5" fill="#b8542b" font-family="JetBrains Mono, monospace" font-weight="600">Meta ${META_ATENCION_TICKET_HORAS} h</text>
      ${bars}
    </svg>
  `;
}

/**
 * 3. Tiempo promedio de cierre de OR por mes (Barras verticales + Meta 5 d)
 */
function svgCierreORMensual(series: MesAnalitica[]): string {
  const W = 340;
  const H = 136;
  const padL = 30;
  const padR = 12;
  const padT = 16;
  const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  if (!series.length) {
    return '<div class="empty-chart">Sin cierres de OR en el período</div>';
  }

  const maxVal = Math.max(
    ...series.map((s) => s.tiempoPromedioResolucionDias),
    META_RESOLUCION_DIAS + 2
  );
  const stepMax = Math.ceil(maxVal * 1.15);
  const groupW = plotW / series.length;
  const barW = Math.min(20, Math.max(10, groupW * 0.42));

  const yMeta = padT + plotH * (1 - META_RESOLUCION_DIAS / stepMax);

  const gridLines = [0, 0.5, 1]
    .map((pct) => {
      const y = padT + plotH * (1 - pct);
      const val = Math.round(stepMax * pct);
      return `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#e2ecec" stroke-dasharray="2 2" stroke-width="1" />
        <text x="${padL - 5}" y="${(y + 3).toFixed(1)}" text-anchor="end" font-size="8" fill="#5a7376" font-family="JetBrains Mono, monospace">${val}d</text>
      `;
    })
    .join('');

  const bars = series
    .map((s, idx) => {
      const cx = padL + idx * groupW + groupW / 2;
      const val = s.tiempoPromedioResolucionDias;
      const h = (val / stepMax) * plotH;
      const y = padT + plotH - h;
      const color = val > META_RESOLUCION_DIAS ? '#b8542b' : '#2d7a7b';

      return `
        <g>
          <rect x="${(cx - barW / 2).toFixed(1)}" y="${y.toFixed(1)}" width="${barW.toFixed(1)}" height="${Math.max(h, 1.5).toFixed(1)}" rx="2.5" fill="${color}" />
          ${
            val > 0
              ? `<text x="${cx.toFixed(1)}" y="${(y - 3.5).toFixed(1)}" text-anchor="middle" font-size="7.5" fill="${color}" font-weight="700" font-family="JetBrains Mono, monospace">${fmt(val, 1)}d</text>`
              : ''
          }
          <text x="${cx.toFixed(1)}" y="${H - 7}" text-anchor="middle" font-size="8" fill="#5a7376" font-family="JetBrains Mono, monospace">${esc(s.etiquetaMes)}</text>
        </g>
      `;
    })
    .join('');

  return `
    <svg viewBox="0 0 ${W} ${H}" class="chart-svg">
      ${gridLines}
      <line x1="${padL}" y1="${padT + plotH}" x2="${W - padR}" y2="${padT + plotH}" stroke="#c5d8d9" stroke-width="1" />
      <line x1="${padL}" y1="${yMeta.toFixed(1)}" x2="${W - padR}" y2="${yMeta.toFixed(1)}" stroke="#b8542b" stroke-dasharray="4 3" stroke-width="1.1" />
      <text x="${W - padR - 2}" y="${(yMeta - 3).toFixed(1)}" text-anchor="end" font-size="7.5" fill="#b8542b" font-family="JetBrains Mono, monospace" font-weight="600">Meta ${META_RESOLUCION_DIAS} d</text>
      ${bars}
    </svg>
  `;
}

/**
 * 4. Equipos críticos con más fallas (Barras horizontales)
 */
function svgEquiposCriticos(equipos: EquipoCriticoFalla[]): string {
  if (!equipos.length) {
    return '<div class="empty-chart">Sin equipos con fallas registradas en el período</div>';
  }

  const top = equipos.slice(0, 5);
  const W = 340;
  const H = 136;
  const padL = 128;
  const padR = 32;
  const padT = 8;
  const barWMax = W - padL - padR;
  const maxVal = Math.max(...top.map((e) => e.cantidadFallas), 1);
  const rowH = 24;

  const rows = top
    .map((e, i) => {
      const y = padT + i * rowH;
      const bw = Math.max((e.cantidadFallas / maxVal) * barWMax, 4);
      const color = i < 2 ? '#b8542b' : '#2d7a7b';
      const nombreCorto = truncar(e.nombre, 21);
      const tipoCorto = truncar(e.tipoEquipo, 22);

      return `
        <g>
          <text x="${padL - 8}" y="${y + 8}" text-anchor="end" font-size="8.2" font-weight="600" fill="#0d2124">${esc(nombreCorto)}</text>
          <text x="${padL - 8}" y="${y + 16.5}" text-anchor="end" font-size="7" fill="#5a7376" font-family="JetBrains Mono, monospace">${esc(tipoCorto)}</text>
          <rect x="${padL}" y="${y + 3}" width="${barWMax}" height="11" rx="2.5" fill="#eef4f4" />
          <rect x="${padL}" y="${y + 3}" width="${bw.toFixed(1)}" height="11" rx="2.5" fill="${color}" />
          <text x="${(padL + bw + 5).toFixed(1)}" y="${y + 11.5}" font-size="8.2" font-weight="700" fill="${color}" font-family="JetBrains Mono, monospace">${e.cantidadFallas}</text>
        </g>
      `;
    })
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg">${rows}</svg>`;
}

/**
 * 5. Análisis de Pareto de fallas más frecuentes (Barras horizontales compactas para página 2)
 */
function svgParetoFallas(fallas: FallaPareto[]): string {
  if (!fallas.length) {
    return '<div class="empty-chart">Sin fallas catalogadas en el período</div>';
  }

  const top = fallas.slice(0, 6);
  const W = 700;
  const H = 122;
  const padL = 175;
  const padR = 95;
  const padT = 6;
  const barWMax = W - padL - padR;
  const maxVal = Math.max(...top.map((f) => f.casos), 1);
  const rowH = 19;

  const rows = top
    .map((f, i) => {
      const y = padT + i * rowH;
      const bw = Math.max((f.casos / maxVal) * barWMax, 5);
      const color = f.esVital ? '#2d7a7b' : '#7b999c';
      const nombre = truncar(f.nombre, 29);

      return `
        <g>
          <text x="${padL - 8}" y="${y + 11.5}" text-anchor="end" font-size="8.2" font-weight="${f.esVital ? '600' : '400'}" fill="#0d2124">${esc(nombre)}</text>
          <rect x="${padL}" y="${y + 3}" width="${barWMax}" height="10.5" rx="2.5" fill="#eef4f4" />
          <rect x="${padL}" y="${y + 3}" width="${bw.toFixed(1)}" height="10.5" rx="2.5" fill="${color}" />
          <text x="${(padL + bw + 6).toFixed(1)}" y="${y + 11.5}" font-size="8" font-weight="700" fill="#0d2124" font-family="JetBrains Mono, monospace">${f.casos} (${fmt(f.porcentaje, 1)}% · acum. ${fmt(f.porcentajeAcumulado, 0)}%)</text>
        </g>
      `;
    })
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg">${rows}</svg>`;
}

/**
 * 6. Carga por técnico: completadas vs. pendientes (Barras horizontales apiladas)
 */
function svgCargaPorTecnico(ranking: DesempenoTecnicoItem[]): string {
  const activos = [...ranking]
    .filter((t) => t.tareasAsignadasPeriodo > 0)
    .sort(
      (a, b) =>
        b.tareasAsignadasPeriodo - a.tareasAsignadasPeriodo ||
        b.tareasCompletadasPeriodo - a.tareasCompletadasPeriodo
    )
    .slice(0, 6);

  if (!activos.length) {
    return '<div class="empty-chart">Sin tareas asignadas a técnicos en el período</div>';
  }

  const W = 340;
  const H = 142;
  const padL = 115;
  const padR = 32;
  const padT = 8;
  const barWMax = W - padL - padR;
  const maxVal = Math.max(...activos.map((t) => t.tareasAsignadasPeriodo), 1);
  const rowH = 21.5;

  const rows = activos
    .map((t, i) => {
      const y = padT + i * rowH;
      const bwComp = (t.tareasCompletadasPeriodo / maxVal) * barWMax;
      const bwPend = (t.tareasEnCursoPeriodo / maxVal) * barWMax;
      const bwTotal = Math.max(bwComp + bwPend, 3);
      const nombreCorto = truncar(t.nombre, 19);

      return `
        <g>
          <text x="${padL - 8}" y="${y + 12}" text-anchor="end" font-size="8.3" font-weight="600" fill="#0d2124">${esc(nombreCorto)}</text>
          <rect x="${padL}" y="${y + 3.5}" width="${barWMax}" height="11" rx="2.5" fill="#eef4f4" />
          ${
            bwComp > 0
              ? `<rect x="${padL}" y="${y + 3.5}" width="${bwComp.toFixed(1)}" height="11" rx="2" fill="#2d7a7b" />`
              : ''
          }
          ${
            bwPend > 0
              ? `<rect x="${(padL + bwComp).toFixed(1)}" y="${y + 3.5}" width="${bwPend.toFixed(1)}" height="11" rx="2" fill="#b8542b" />`
              : ''
          }
          <text x="${(padL + bwTotal + 5).toFixed(1)}" y="${y + 12}" font-size="8.2" font-weight="700" fill="#0d2124" font-family="JetBrains Mono, monospace">${t.tareasAsignadasPeriodo}</text>
        </g>
      `;
    })
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg">${rows}</svg>`;
}

/**
 * 7. Tiempo promedio de ejecución por tipo de tarea (Barras horizontales)
 */
function svgTiempoPorTipoTarea(tareas: MetricaTareaGenerica[], mediaGlobal: number): string {
  if (!tareas.length) {
    return '<div class="empty-chart">Sin tareas con tiempos registrados en el período</div>';
  }

  const top = tareas.slice(0, 6);
  const W = 340;
  const H = 142;
  const padL = 128;
  const padR = 42;
  const padT = 8;
  const barWMax = W - padL - padR;
  const maxVal = Math.max(...top.map((t) => t.horasPromedio), mediaGlobal, 1);
  const rowH = 21.5;

  const rows = top
    .map((t, i) => {
      const y = padT + i * rowH;
      const bw = Math.max((t.horasPromedio / maxVal) * barWMax, 4);
      const superaMedia = mediaGlobal > 0 && t.horasPromedio > mediaGlobal * 1.2;
      const color = superaMedia ? '#b8542b' : '#2d7a7b';
      const nombreCorto = truncar(t.nombre, 21);

      return `
        <g>
          <text x="${padL - 8}" y="${y + 12}" text-anchor="end" font-size="8.1" font-weight="600" fill="#0d2124">${esc(nombreCorto)}</text>
          <rect x="${padL}" y="${y + 3.5}" width="${barWMax}" height="11" rx="2.5" fill="#eef4f4" />
          <rect x="${padL}" y="${y + 3.5}" width="${bw.toFixed(1)}" height="11" rx="2.5" fill="${color}" />
          <text x="${(padL + bw + 5).toFixed(1)}" y="${y + 12}" font-size="8" font-weight="700" fill="${color}" font-family="JetBrains Mono, monospace">${fmt(t.horasPromedio, 1)} h</text>
        </g>
      `;
    })
    .join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="chart-svg">${rows}</svg>`;
}

/**
 * 8. Distribución por especialidad (Donut + leyenda)
 */
function svgDonutEspecialidades(especialidades: EspecialidadCarga[]): string {
  const total = especialidades.reduce((acc, e) => acc + e.cantidadTareas, 0);
  if (!especialidades.length || total === 0) {
    return '<div class="empty-chart">Sin tareas de especialidades en el período</div>';
  }

  const lista =
    especialidades.length <= 4
      ? especialidades
      : [
          ...especialidades.slice(0, 3),
          {
            id: 'otros',
            nombre: 'Otros',
            cantidadTareas: especialidades.slice(3).reduce((a, b) => a + b.cantidadTareas, 0),
            tareasCompletadas: especialidades.slice(3).reduce((a, b) => a + b.tareasCompletadas, 0),
            tareasPendientes: especialidades.slice(3).reduce((a, b) => a + b.tareasPendientes, 0),
            porcentaje: Number(
              especialidades
                .slice(3)
                .reduce((a, b) => a + b.porcentaje, 0)
                .toFixed(1)
            ),
            horasPromedio: 0,
          },
        ];

  const R = 36;
  const C = 2 * Math.PI * R;
  let acum = 0;

  const segmentos = lista
    .map((esp, idx) => {
      const frac = esp.cantidadTareas / total;
      const len = frac * C;
      const offset = -acum * C;
      acum += frac;
      const color =
        esp.id === 'otros'
          ? '#64748b'
          : PALETA_ESPECIALIDADES_PDF[idx % PALETA_ESPECIALIDADES_PDF.length];
      return `<circle cx="48" cy="48" r="${R}" fill="none" stroke="${color}" stroke-width="13" stroke-dasharray="${len.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" transform="rotate(-90 48 48)" />`;
    })
    .join('');

  const itemsLeyenda = lista
    .map((esp, idx) => {
      const color =
        esp.id === 'otros'
          ? '#64748b'
          : PALETA_ESPECIALIDADES_PDF[idx % PALETA_ESPECIALIDADES_PDF.length];
      return `
        <div class="donut-legend-item">
          <div class="donut-legend-top">
            <span class="donut-swatch" style="background:${color};"></span>
            <span class="donut-name">${esc(truncar(esp.nombre, 22))}</span>
            <span class="donut-pct">${fmt(esp.porcentaje, 1)}%</span>
          </div>
          <div class="donut-sub">${fmt(esp.cantidadTareas)} tareas (${fmt(esp.tareasCompletadas)} compl.)</div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="donut-row">
      <svg viewBox="0 0 96 96" class="donut-svg">
        <circle cx="48" cy="48" r="${R}" fill="none" stroke="#e2ecec" stroke-width="13" />
        ${segmentos}
        <text x="48" y="46" text-anchor="middle" font-size="13" font-weight="700" fill="#0d2124" font-family="Space Grotesk, sans-serif">${fmt(total)}</text>
        <text x="48" y="57" text-anchor="middle" font-size="7.5" fill="#5a7376">tareas</text>
      </svg>
      <div class="donut-legend">${itemsLeyenda}</div>
    </div>
  `;
}

/**
 * 9. Técnicos internos vs. Empresas externas (Donut + desglose)
 */
function svgDonutTercerizacion(
  pctTec: number,
  pctExt: number,
  tareasTec: number,
  tareasExt: number
): string {
  const total = tareasTec + tareasExt;
  if (total === 0) {
    return '<div class="empty-chart">Sin asignaciones registradas</div>';
  }

  const R = 36;
  const C = 2 * Math.PI * R;
  const lenTec = (tareasTec / total) * C;
  const lenExt = (tareasExt / total) * C;

  return `
    <div class="donut-row">
      <svg viewBox="0 0 96 96" class="donut-svg">
        <circle cx="48" cy="48" r="${R}" fill="none" stroke="#e2ecec" stroke-width="13" />
        <circle cx="48" cy="48" r="${R}" fill="none" stroke="#2d7a7b" stroke-width="13" stroke-dasharray="${lenTec.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="0" transform="rotate(-90 48 48)" />
        <circle cx="48" cy="48" r="${R}" fill="none" stroke="#b8542b" stroke-width="13" stroke-dasharray="${lenExt.toFixed(2)} ${C.toFixed(2)}" stroke-dashoffset="${(-lenTec).toFixed(2)}" transform="rotate(-90 48 48)" />
        <text x="48" y="46" text-anchor="middle" font-size="13" font-weight="700" fill="#0d2124" font-family="Space Grotesk, sans-serif">${fmt(pctTec, 0)}%</text>
        <text x="48" y="57" text-anchor="middle" font-size="7.5" fill="#5a7376">internos</text>
      </svg>
      <div class="donut-legend">
        <div class="donut-legend-item">
          <div class="donut-legend-top">
            <span class="donut-swatch" style="background:#2d7a7b;"></span>
            <span class="donut-name">Técnicos internos</span>
            <span class="donut-pct">${fmt(pctTec, 1)}%</span>
          </div>
          <div class="donut-sub">${fmt(tareasTec)} tareas asignadas</div>
        </div>
        <div class="donut-legend-item">
          <div class="donut-legend-top">
            <span class="donut-swatch" style="background:#b8542b;"></span>
            <span class="donut-name">Empresas externas</span>
            <span class="donut-pct">${fmt(pctExt, 1)}%</span>
          </div>
          <div class="donut-sub">${fmt(tareasExt)} tareas tercerizadas</div>
        </div>
      </div>
    </div>
  `;
}

// =============================================================
// Construcción de Contenido para VISTA 1: MANTENIMIENTOS Y EQUIPOS
// =============================================================
function construirPaginasMantenimientos(params: {
  datos: DatosAnaliticaProcesados;
  nombreEmpresa: string;
  logoEmpresaUrl: string | null;
  etiquetaPeriodo: string;
  rangoMesesTexto: string;
  filtrosTexto: string;
  fechaStr: string;
  horaStr: string;
  emisor: string;
}): string {
  const {
    datos,
    nombreEmpresa,
    logoEmpresaUrl,
    etiquetaPeriodo,
    rangoMesesTexto,
    filtrosTexto,
    fechaStr,
    horaStr,
    emisor,
  } = params;
  const { resumen, seriesMensuales, equiposCriticos, fallasPareto, alertas } = datos;

  // Diagnóstico ejecutivo para toma de decisiones en Mantenimientos
  const cumpleAtencion =
    resumen.ticketsVinculadosPeriodo === 0 ||
    resumen.promedioAtencionTicketHoras <= META_ATENCION_TICKET_HORAS;
  const cumpleCierre =
    resumen.totalOrFinalizadas === 0 || resumen.promedioResolucionDias <= META_RESOLUCION_DIAS;
  const tasaCierreSaludable = resumen.tasaCierreOR >= 80;

  let claseDiagnostico = 'status-good';
  let etiquetaDiagnostico = 'Operación de Mantenimiento en Meta';
  if (!cumpleAtencion && !cumpleCierre) {
    claseDiagnostico = 'status-warn';
    etiquetaDiagnostico = 'Desvío en Atención de Tickets y Cierre de OR';
  } else if (!cumpleAtencion || !cumpleCierre || !tasaCierreSaludable) {
    claseDiagnostico = 'status-neutral';
    etiquetaDiagnostico = 'Operación Estable con Oportunidades de Mejora';
  }

  const equipoTop = equiposCriticos[0];
  const fallaTop = fallasPareto[0];
  const fallasVitalesCount = fallasPareto.filter((f) => f.esVital).length;

  // Recomendaciones accionables para apoyar la toma de decisiones
  const recFlujo =
    resumen.tasaCierreOR >= 85
      ? `Capacidad de respuesta sólida: se finalizó el ${fmt(resumen.tasaCierreOR, 0)}% de las OR abiertas (${resumen.totalOrFinalizadas} de ${resumen.totalOrCreadas}). Mantener el balance preventivo (${resumen.totalOrPreventivasFinalizadas} OR preventivas cerradas).`
      : `Se cerraron ${resumen.totalOrFinalizadas} de ${resumen.totalOrCreadas} OR abiertas (${fmt(resumen.tasaCierreOR, 0)}%). Se recomienda priorizar el cierre de las ${alertas.orDemoradasMasDe7Dias} órdenes abiertas con más de 7 días de antigüedad.`;

  const recTiempos =
    cumpleAtencion && cumpleCierre
      ? `Los tiempos operativos cumplen las metas: atención de tickets en ${fmt(resumen.promedioAtencionTicketHoras, 1)} h (meta ≤ ${META_ATENCION_TICKET_HORAS} h) y cierre de OR en ${fmt(resumen.promedioResolucionDias, 1)} d (meta ≤ ${META_RESOLUCION_DIAS} d).`
      : `Atención media en ${fmt(resumen.promedioAtencionTicketHoras, 1)} h (meta ≤ ${META_ATENCION_TICKET_HORAS} h) y cierre de OR en ${fmt(resumen.promedioResolucionDias, 1)} d (meta ≤ ${META_RESOLUCION_DIAS} d). Agilizar la conversión de los ${alertas.ticketsSinOR} tickets aún pendientes sin OR.`;

  const recActivos = equipoTop
    ? `El activo "${equipoTop.nombre}" (${equipoTop.tipoEquipo}) concentra ${equipoTop.cantidadFallas} fallas. ${
        fallaTop
          ? `La causa principal es "${fallaTop.nombre}" (${fmt(fallaTop.porcentaje, 1)}% del total; ${fallasVitalesCount} causas explican el 80% de incidentes). Evaluar mantenimiento preventivo focalizado o reemplazo de componentes.`
          : 'Se sugiere inspección técnica preventiva sobre este activo.'
      }`
    : 'No se registran activos con recurrencia crítica de fallas en el período evaluado.';

  const filasMensuales = seriesMensuales
    .map((m) => {
      const tasaMes = m.orCreadas > 0 ? Math.round((m.orFinalizadas / m.orCreadas) * 100) : 0;
      const alertaAtencion = m.tiempoPromedioAtencionTicketHoras > META_ATENCION_TICKET_HORAS;
      const alertaCierre = m.tiempoPromedioResolucionDias > META_RESOLUCION_DIAS;

      return `
        <tr>
          <td class="td-strong">${esc(m.etiquetaMes)}</td>
          <td class="num">${fmt(m.ticketsCreados)}</td>
          <td class="num">${fmt(m.orCreadas)}</td>
          <td class="num td-strong">${fmt(m.orFinalizadas)}</td>
          <td class="num">${m.orCreadas > 0 ? `${tasaMes}%` : '—'}</td>
          <td class="num ${alertaAtencion ? 'warn-text' : ''}">${
        m.ticketsAtendidos > 0 ? `${fmt(m.tiempoPromedioAtencionTicketHoras, 1)} h` : '—'
      }</td>
          <td class="num ${alertaCierre ? 'warn-text' : ''}">${
        m.orFinalizadas > 0 ? `${fmt(m.tiempoPromedioResolucionDias, 1)} d` : '—'
      }</td>
        </tr>
      `;
    })
    .join('');

  return `
    <!-- PÁGINA 1: MANTENIMIENTOS Y EQUIPOS -->
    <section class="page">
      ${renderCabeceraEmpresa({
        nombreEmpresa,
        logoEmpresaUrl,
        subtituloArea: 'Área de Mantenimiento y Confiabilidad de Activos',
        tituloInforme: 'Informe Ejecutivo de Mantenimientos y Equipos',
        etiquetaPeriodo,
        rangoMesesTexto,
        filtrosTexto,
        fechaStr,
        horaStr,
        emisor,
        paginaActual: 1,
        totalPaginas: 2,
        esPortada: true,
      })}

      <!-- Diagnóstico general -->
      <div class="verdict-banner ${claseDiagnostico}">
        <div class="verdict-left">
          <span class="verdict-badge">${esc(etiquetaDiagnostico)}</span>
          <span class="verdict-text">
            En el período analizado se registraron <strong>${fmt(resumen.totalOrCreadas)} OR abiertas</strong> y <strong>${fmt(resumen.totalOrFinalizadas)} OR finalizadas</strong> (${fmt(resumen.totalOrCorrectivasFinalizadas)} correctivas y ${fmt(resumen.totalOrPreventivasFinalizadas)} preventivas), con una tasa de resolución del <strong>${fmt(resumen.tasaCierreOR)}%</strong>.
          </span>
        </div>
      </div>

      <!-- 4 KPIs Principales de la Vista de Mantenimientos -->
      <div class="kpi-grid-4">
        <div class="kpi-card">
          <div class="kpi-label">Tiempo atención tickets</div>
          <div class="kpi-val-row">
            <span class="kpi-val">${
              resumen.ticketsVinculadosPeriodo > 0
                ? fmt(resumen.promedioAtencionTicketHoras, 1)
                : '—'
            }</span>
            <span class="kpi-unit">${
              resumen.ticketsVinculadosPeriodo > 0 ? 'h prom.' : 'sin casos'
            }</span>
          </div>
          <div class="kpi-foot">
            ${renderDeltaKpi(resumen.deltas?.atencionTicket, true)}
            <span class="kpi-sub">Ticket a OR (meta ≤ ${META_ATENCION_TICKET_HORAS} h)</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-label">Tiempo cierre de órdenes</div>
          <div class="kpi-val-row">
            <span class="kpi-val">${
              resumen.totalOrFinalizadas > 0 ? fmt(resumen.promedioResolucionDias, 1) : '—'
            }</span>
            <span class="kpi-unit">${
              resumen.totalOrFinalizadas > 0 ? 'días prom.' : 'sin cierres'
            }</span>
          </div>
          <div class="kpi-foot">
            ${renderDeltaKpi(resumen.deltas?.resolucion, true)}
            <span class="kpi-sub">Alta a fin de OR (meta ≤ ${META_RESOLUCION_DIAS} d)</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-label">Tasa de cierre de OR</div>
          <div class="kpi-val-row">
            <span class="kpi-val">${fmt(resumen.tasaCierreOR)}</span>
            <span class="kpi-unit">% resueltas</span>
          </div>
          <div class="kpi-foot">
            ${renderDeltaKpi(resumen.deltas?.tasaCierreOR, false)}
            <span class="kpi-sub">${fmt(resumen.totalOrFinalizadas)} de ${fmt(resumen.totalOrCreadas)} OR del período</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-label">OR finalizadas</div>
          <div class="kpi-val-row">
            <span class="kpi-val">${fmt(resumen.totalOrFinalizadas)}</span>
            <span class="kpi-unit">órdenes</span>
          </div>
          <div class="kpi-foot">
            ${renderDeltaKpi(resumen.deltas?.orFinalizadas, false)}
            <span class="kpi-sub">${fmt(resumen.totalOrCorrectivasFinalizadas)} corr. · ${fmt(resumen.totalOrPreventivasFinalizadas)} prev.</span>
          </div>
        </div>
      </div>

      <!-- Puntos clave para toma de decisiones -->
      <div class="decision-box">
        <div class="decision-title">Puntos clave y recomendaciones para la toma de decisiones</div>
        <div class="decision-grid">
          <div class="decision-item">
            <span class="decision-tag">1. Flujo y Capacidad</span>
            <p>${esc(recFlujo)}</p>
          </div>
          <div class="decision-item">
            <span class="decision-tag">2. Cumplimiento de SLA</span>
            <p>${esc(recTiempos)}</p>
          </div>
          <div class="decision-item">
            <span class="decision-tag">3. Activos y Causa Raíz</span>
            <p>${esc(recActivos)}</p>
          </div>
        </div>
      </div>

      <!-- Fila de 2 gráficos principales -->
      <div class="charts-grid-2">
        <div class="chart-card">
          <div class="chart-header">
            <div>
              <h3 class="chart-title">Flujo de órdenes: abiertas vs. finalizadas</h3>
              <p class="chart-sub">Evolución mensual de apertura y cierre de órdenes de reparación</p>
            </div>
            <div class="legend-inline">
              <span><i class="dot" style="background:#2d7a7b;"></i>Abiertas</span>
              <span><i class="dot" style="background:#68a39c;"></i>Finalizadas</span>
            </div>
          </div>
          ${svgFlujoOrdenes(seriesMensuales)}
        </div>

        <div class="chart-card">
          <div class="chart-header">
            <div>
              <h3 class="chart-title">Tiempo promedio de atención de tickets</h3>
              <p class="chart-sub">Horas promedio desde la creación del ticket hasta el alta de su OR</p>
            </div>
            <div class="legend-inline">
              <span><i class="dot" style="background:#2d7a7b;"></i>En meta</span>
              <span><i class="dot" style="background:#b8542b;"></i>&gt; ${META_ATENCION_TICKET_HORAS} h</span>
            </div>
          </div>
          ${svgAtencionTicketsMensual(seriesMensuales)}
        </div>
      </div>

      <!-- Estado de Atención Operativa Hoy -->
      <div class="alerts-strip">
        <div class="alert-box ${alertas.ticketsSinOR > 0 ? 'alert-warn' : ''}">
          <span class="alert-num">${fmt(alertas.ticketsSinOR)}</span>
          <span class="alert-lbl">Tickets pendientes sin OR vinculada</span>
        </div>
        <div class="alert-box ${alertas.orDemoradasMasDe7Dias > 0 ? 'alert-warn' : ''}">
          <span class="alert-num">${fmt(alertas.orDemoradasMasDe7Dias)}</span>
          <span class="alert-lbl">OR abiertas hace más de 7 días</span>
        </div>
        <div class="alert-box">
          <span class="alert-num">${fmt(alertas.preventivosProximos7Dias)}</span>
          <span class="alert-lbl">Preventivos en los próximos 7 días</span>
        </div>
        <div class="alert-box">
          <span class="alert-num">${fmt(alertas.equiposGarantiaVencida)}</span>
          <span class="alert-lbl">Equipos con garantía vencida</span>
        </div>
      </div>

      <footer class="footer">
        <span>${esc(nombreEmpresa)} · Informe de Mantenimientos y Equipos</span>
        <span>Generado el ${esc(fechaStr)} a las ${esc(horaStr)} hs</span>
        <span>Página 1 de 2</span>
      </footer>
    </section>

    <!-- PÁGINA 2: MANTENIMIENTOS Y EQUIPOS -->
    <section class="page">
      ${renderCabeceraEmpresa({
        nombreEmpresa,
        logoEmpresaUrl,
        subtituloArea: 'Informe Ejecutivo de Mantenimientos y Equipos',
        tituloInforme: 'Informe Ejecutivo de Mantenimientos y Equipos',
        etiquetaPeriodo,
        rangoMesesTexto,
        filtrosTexto,
        fechaStr,
        horaStr,
        emisor,
        paginaActual: 2,
        totalPaginas: 2,
        esPortada: false,
      })}

      <!-- Fila 1: Tiempo de cierre de OR + Equipos con más fallas -->
      <div class="charts-grid-2">
        <div class="chart-card">
          <div class="chart-header">
            <div>
              <h3 class="chart-title">Tiempo promedio de cierre de OR</h3>
              <p class="chart-sub">Días promedio entre el alta y la finalización de órdenes por mes</p>
            </div>
            <div class="legend-inline">
              <span><i class="dot" style="background:#2d7a7b;"></i>≤ ${META_RESOLUCION_DIAS} d</span>
              <span><i class="dot" style="background:#b8542b;"></i>&gt; ${META_RESOLUCION_DIAS} d</span>
            </div>
          </div>
          ${svgCierreORMensual(seriesMensuales)}
        </div>

        <div class="chart-card">
          <div class="chart-header">
            <div>
              <h3 class="chart-title">Equipos con más fallas</h3>
              <p class="chart-sub">Activos con mayor recurrencia de incidentes en el período</p>
            </div>
          </div>
          ${svgEquiposCriticos(equiposCriticos)}
        </div>
      </div>

      <!-- Fila 2: Pareto de Fallas más frecuentes -->
      <div class="chart-card">
        <div class="chart-header">
          <div>
            <h3 class="chart-title">Fallas más frecuentes (Análisis de Pareto 80/20)</h3>
            <p class="chart-sub">Causas de incidentes ordenadas por incidencia y porcentaje acumulado sobre el total de fallas (${fmt(resumen.totalFallasPeriodo)} registros)</p>
          </div>
          <div class="legend-inline">
            <span><i class="dot" style="background:#2d7a7b;"></i>Causas vitales (80% acum.)</span>
            <span><i class="dot" style="background:#7b999c;"></i>Resto de causas</span>
          </div>
        </div>
        ${svgParetoFallas(fallasPareto)}
      </div>

      <!-- Fila 3: Tabla de evolución mensual detallada -->
      <div class="table-section">
        <div class="table-header-bar">
          <h3 class="chart-title">Desglose mensual de indicadores de mantenimiento</h3>
          <span class="chart-sub">Comparativa mes a mes de demanda, resolución de órdenes y tiempos operativos</span>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>Mes</th>
              <th class="num">Tickets creados</th>
              <th class="num">OR abiertas</th>
              <th class="num">OR finalizadas</th>
              <th class="num">Tasa de cierre</th>
              <th class="num">Atención ticket (meta ≤ ${META_ATENCION_TICKET_HORAS} h)</th>
              <th class="num">Cierre OR (meta ≤ ${META_RESOLUCION_DIAS} d)</th>
            </tr>
          </thead>
          <tbody>
            ${filasMensuales}
          </tbody>
        </table>
      </div>

      <footer class="footer">
        <span>${esc(nombreEmpresa)} · Informe de Mantenimientos y Equipos</span>
        <span>Los valores en terracota indican desvíos respecto a la meta operativa establecida</span>
        <span>Página 2 de 2</span>
      </footer>
    </section>
  `;
}

// =============================================================
// Construcción de Contenido para VISTA 2: DESEMPEÑO DE TÉCNICOS
// =============================================================
function construirPaginasTecnicos(params: {
  datos: DatosAnaliticaProcesados;
  nombreEmpresa: string;
  logoEmpresaUrl: string | null;
  etiquetaPeriodo: string;
  rangoMesesTexto: string;
  filtrosTexto: string;
  fechaStr: string;
  horaStr: string;
  emisor: string;
}): string {
  const {
    datos,
    nombreEmpresa,
    logoEmpresaUrl,
    etiquetaPeriodo,
    rangoMesesTexto,
    filtrosTexto,
    fechaStr,
    horaStr,
    emisor,
  } = params;

  const {
    resumenTecnicos,
    resumenTareas,
    rankingTecnicos,
    tareasMasLentas,
    especialidadesCarga,
    empresasExternasRanking,
  } = datos;

  // Diagnóstico ejecutivo para toma de decisiones en Técnicos
  const cumplimientoAlto = resumenTecnicos.tasaCumplimientoTecnicos >= 80;
  const tercerizacionControlada =
    resumenTecnicos.porcentajeExternasPeriodo < UMBRAL_TERCERIZACION_ALTA;

  let claseDiagnostico = 'status-good';
  let etiquetaDiagnostico = 'Desempeño Técnico y Capacidad Saludables';
  if (!cumplimientoAlto && !tercerizacionControlada) {
    claseDiagnostico = 'status-warn';
    etiquetaDiagnostico = 'Atención: Bajo Cumplimiento y Alta Tercerización';
  } else if (!cumplimientoAlto || !tercerizacionControlada) {
    claseDiagnostico = 'status-neutral';
    etiquetaDiagnostico = 'Capacidad Operativa con Oportunidades de Balanceo';
  }

  const tecnicosActivos = rankingTecnicos.filter((t) => t.tareasAsignadasPeriodo > 0);
  const topTecnico = tecnicosActivos[0];
  const tecnicoMasPendientes = [...tecnicosActivos].sort(
    (a, b) => b.tareasEnCursoPeriodo - a.tareasEnCursoPeriodo
  )[0];
  const tareaMasLenta = tareasMasLentas[0];
  const espPrincipal = especialidadesCarga[0];
  const contratistaTop = empresasExternasRanking[0];

  const recProductividad = topTecnico
    ? `El plantel técnico completó ${resumenTecnicos.tareasCompletadasTecnicosPeriodo} de ${resumenTecnicos.totalTareasTecnicosPeriodo} tareas asignadas (${resumenTecnicos.tasaCumplimientoTecnicos}%). Mayor volumen resuelto: ${topTecnico.nombre} (${topTecnico.tareasCompletadasPeriodo}/${topTecnico.tareasAsignadasPeriodo} tareas, ${topTecnico.tasaCumplimiento}%).`
    : 'No se registran tareas asignadas a técnicos internos para los filtros activos.';

  const recBalanceCarga =
    tecnicoMasPendientes && tecnicoMasPendientes.tareasEnCursoPeriodo > 0
      ? `Existen ${resumenTecnicos.tareasPendientesTecnicosPeriodo} tareas pendientes en el plantel. ${tecnicoMasPendientes.nombre} concentra ${tecnicoMasPendientes.tareasEnCursoPeriodo} pendientes; se sugiere redistribuir nuevas asignaciones hacia técnicos disponibles.`
      : `Sin cuellos de botella de tareas pendientes en el plantel (${resumenTecnicos.tecnicosConActividad} de ${resumenTecnicos.totalTecnicosPlantel} técnicos registraron actividad en el período).`;

  const recTiemposYTercerizacion = `${
    tareaMasLenta
      ? `La tarea con mayor tiempo real es "${tareaMasLenta.nombre}" (${fmt(tareaMasLenta.horasPromedio, 1)} h prom.). `
      : ''
  }${
    resumenTecnicos.porcentajeExternasPeriodo >= UMBRAL_TERCERIZACION_BAJA
      ? `La tercerización alcanza el ${fmt(resumenTecnicos.porcentajeExternasPeriodo, 1)}%${
          contratistaTop ? ` (principal proveedor: ${contratistaTop.nombre})` : ''
        }; evaluar capacitación interna en ${espPrincipal ? espPrincipal.nombre : 'especialidades críticas'}.`
      : `Baja dependencia de contratistas externos (${fmt(resumenTecnicos.porcentajeExternasPeriodo, 1)}%).`
  }`;

  // Tabla completa de técnicos (para Página 2)
  const filasTecnicos = rankingTecnicos
    .slice(0, 14)
    .map((tec, idx) => {
      const claseCumpl =
        tec.tasaCumplimiento >= 90
          ? 'good-text'
          : tec.tasaCumplimiento < 75 && tec.tareasAsignadasPeriodo > 0
          ? 'warn-text'
          : '';
      const espTexto =
        tec.especialidades.length > 0 ? truncar(tec.especialidades.join(', '), 28) : 'General';

      return `
        <tr>
          <td class="num">${idx + 1}</td>
          <td class="td-strong">${esc(tec.nombre)}</td>
          <td class="num">#${tec.legajo}</td>
          <td>${esc(espTexto)}</td>
          <td class="num td-strong">${tec.tareasCompletadasPeriodo} / ${tec.tareasAsignadasPeriodo}</td>
          <td class="num ${tec.tareasEnCursoPeriodo > 2 ? 'warn-text' : ''}">${tec.tareasEnCursoPeriodo}</td>
          <td class="num ${claseCumpl}">${
        tec.tareasAsignadasPeriodo > 0 ? `${tec.tasaCumplimiento}%` : '—'
      }</td>
          <td class="num">${
            tec.horasPromedioTarea > 0 ? `${fmt(tec.horasPromedioTarea, 1)} h` : 's/t'
          }</td>
        </tr>
      `;
    })
    .join('');

  const listaContratistasHtml =
    empresasExternasRanking.length > 0
      ? `
        <div class="sublist-box">
          <div class="sublist-title">Principales empresas externas contratadas en el período</div>
          ${empresasExternasRanking
            .slice(0, 3)
            .map(
              (emp) => `
              <div class="sublist-row">
                <span>${esc(truncar(emp.nombre, 34))}</span>
                <span class="sublist-val">${emp.tareasAsignadas} tareas (${fmt(emp.porcentajeDelTotalExterno, 0)}%)</span>
              </div>
            `
            )
            .join('')}
        </div>
      `
      : '';

  return `
    <!-- PÁGINA 1: DESEMPEÑO DE TÉCNICOS -->
    <section class="page">
      ${renderCabeceraEmpresa({
        nombreEmpresa,
        logoEmpresaUrl,
        subtituloArea: 'Área de Gestión de Personal Técnico y Productividad',
        tituloInforme: 'Informe Ejecutivo de Desempeño de Técnicos',
        etiquetaPeriodo,
        rangoMesesTexto,
        filtrosTexto,
        fechaStr,
        horaStr,
        emisor,
        paginaActual: 1,
        totalPaginas: 2,
        esPortada: true,
      })}

      <!-- Diagnóstico general -->
      <div class="verdict-banner ${claseDiagnostico}">
        <div class="verdict-left">
          <span class="verdict-badge">${esc(etiquetaDiagnostico)}</span>
          <span class="verdict-text">
            Sobre un plantel de <strong>${fmt(resumenTecnicos.totalTecnicosPlantel)} técnicos activos</strong> (${fmt(resumenTecnicos.tecnicosConActividad)} con asignaciones en el período), se completaron <strong>${fmt(resumenTecnicos.tareasCompletadasTecnicosPeriodo)} tareas</strong> con un cumplimiento del <strong>${fmt(resumenTecnicos.tasaCumplimientoTecnicos)}%</strong> y una duración media de <strong>${fmt(resumenTecnicos.promedioHorasTecnicos, 1)} h por tarea</strong>.
          </span>
        </div>
      </div>

      <!-- 4 KPIs Principales de la Vista de Técnicos -->
      <div class="kpi-grid-4">
        <div class="kpi-card">
          <div class="kpi-label">Tareas completadas</div>
          <div class="kpi-val-row">
            <span class="kpi-val">${fmt(resumenTecnicos.tareasCompletadasTecnicosPeriodo)}</span>
            <span class="kpi-unit">tareas</span>
          </div>
          <div class="kpi-foot">
            ${renderDeltaKpi(resumenTecnicos.deltas?.tareasCompletadas, false)}
            <span class="kpi-sub">De ${fmt(resumenTecnicos.totalTareasTecnicosPeriodo)} asignadas a técnicos</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-label">Cumplimiento técnico</div>
          <div class="kpi-val-row">
            <span class="kpi-val">${fmt(resumenTecnicos.tasaCumplimientoTecnicos)}</span>
            <span class="kpi-unit">% completadas</span>
          </div>
          <div class="kpi-foot">
            ${renderDeltaKpi(resumenTecnicos.deltas?.tasaCumplimiento, false)}
            <span class="kpi-sub">${fmt(resumenTecnicos.tareasPendientesTecnicosPeriodo)} tareas pendientes</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-label">Tiempo medio por tarea</div>
          <div class="kpi-val-row">
            <span class="kpi-val">${
              resumenTecnicos.promedioHorasTecnicos > 0
                ? fmt(resumenTecnicos.promedioHorasTecnicos, 1)
                : '—'
            }</span>
            <span class="kpi-unit">${
              resumenTecnicos.promedioHorasTecnicos > 0 ? 'h / tarea' : 'sin tiempos'
            }</span>
          </div>
          <div class="kpi-foot">
            ${renderDeltaKpi(resumenTecnicos.deltas?.promedioHoras, true)}
            <span class="kpi-sub">Duración real de ejecución</span>
          </div>
        </div>

        <div class="kpi-card">
          <div class="kpi-label">Tasa de tercerización</div>
          <div class="kpi-val-row">
            <span class="kpi-val">${fmt(resumenTecnicos.porcentajeExternasPeriodo, 1)}</span>
            <span class="kpi-unit">% externas</span>
          </div>
          <div class="kpi-foot">
            ${renderDeltaKpi(resumenTecnicos.deltas?.tercerizacion, true)}
            <span class="kpi-sub">${fmt(resumenTecnicos.totalTareasExternasPeriodo)} ext. vs. ${fmt(resumenTecnicos.totalTareasTecnicosPeriodo)} int.</span>
          </div>
        </div>
      </div>

      <!-- Puntos clave para toma de decisiones -->
      <div class="decision-box">
        <div class="decision-title">Puntos clave y recomendaciones para la toma de decisiones</div>
        <div class="decision-grid">
          <div class="decision-item">
            <span class="decision-tag">1. Rendimiento del Plantel</span>
            <p>${esc(recProductividad)}</p>
          </div>
          <div class="decision-item">
            <span class="decision-tag">2. Balance de Carga</span>
            <p>${esc(recBalanceCarga)}</p>
          </div>
          <div class="decision-item">
            <span class="decision-tag">3. Tiempos y Tercerización</span>
            <p>${esc(recTiemposYTercerizacion)}</p>
          </div>
        </div>
      </div>

      <!-- Fila de 2 gráficos principales: Carga por técnico + Tiempo por tipo de tarea -->
      <div class="charts-grid-2">
        <div class="chart-card">
          <div class="chart-header">
            <div>
              <h3 class="chart-title">Carga por técnico</h3>
              <p class="chart-sub">Volumen de tareas asignadas: completadas vs. pendientes</p>
            </div>
            <div class="legend-inline">
              <span><i class="dot" style="background:#2d7a7b;"></i>Completadas</span>
              <span><i class="dot" style="background:#b8542b;"></i>Pendientes</span>
            </div>
          </div>
          ${svgCargaPorTecnico(rankingTecnicos)}
        </div>

        <div class="chart-card">
          <div class="chart-header">
            <div>
              <h3 class="chart-title">Tiempo promedio de ejecución por tipo de tarea</h3>
              <p class="chart-sub">Tareas genéricas con mayor demanda de horas reales (media: ${fmt(resumenTareas.tiempoPromedioTareaHoras, 1)} h)</p>
            </div>
            <div class="legend-inline">
              <span><i class="dot" style="background:#2d7a7b;"></i>Normal</span>
              <span><i class="dot" style="background:#b8542b;"></i>Alta duración</span>
            </div>
          </div>
          ${svgTiempoPorTipoTarea(tareasMasLentas, resumenTareas.tiempoPromedioTareaHoras)}
        </div>
      </div>

      <!-- Fila de 2 Donuts: Distribución por especialidad + Técnicos vs Empresas Externas -->
      <div class="charts-grid-2">
        <div class="chart-card">
          <div class="chart-header">
            <div>
              <h3 class="chart-title">Distribución de tareas por especialidad</h3>
              <p class="chart-sub">Proporción de carga técnica según especialidad requerida</p>
            </div>
          </div>
          ${svgDonutEspecialidades(especialidadesCarga)}
        </div>

        <div class="chart-card">
          <div class="chart-header">
            <div>
              <h3 class="chart-title">Técnicos internos vs. empresas externas</h3>
              <p class="chart-sub">Proporción de ejecución con personal propio frente a terceros</p>
            </div>
          </div>
          ${svgDonutTercerizacion(
            resumenTecnicos.porcentajeTecnicosPeriodo,
            resumenTecnicos.porcentajeExternasPeriodo,
            resumenTecnicos.totalTareasTecnicosPeriodo,
            resumenTecnicos.totalTareasExternasPeriodo
          )}
          ${listaContratistasHtml}
        </div>
      </div>

      <footer class="footer">
        <span>${esc(nombreEmpresa)} · Informe de Desempeño de Técnicos</span>
        <span>Generado el ${esc(fechaStr)} a las ${esc(horaStr)} hs</span>
        <span>Página 1 de 2</span>
      </footer>
    </section>

    <!-- PÁGINA 2: DESEMPEÑO DE TÉCNICOS (NOMINA Y RANKING DETALLADO) -->
    <section class="page">
      ${renderCabeceraEmpresa({
        nombreEmpresa,
        logoEmpresaUrl,
        subtituloArea: 'Informe Ejecutivo de Desempeño de Técnicos',
        tituloInforme: 'Informe Ejecutivo de Desempeño de Técnicos',
        etiquetaPeriodo,
        rangoMesesTexto,
        filtrosTexto,
        fechaStr,
        horaStr,
        emisor,
        paginaActual: 2,
        totalPaginas: 2,
        esPortada: false,
      })}

      <!-- Tabla completa de Ranking de Desempeño por Técnico -->
      <div class="table-section">
        <div class="table-header-bar">
          <h3 class="chart-title">Ranking detallado de desempeño por técnico</h3>
          <span class="chart-sub">Evaluación individual de tareas completadas, pendientes, porcentaje de cumplimiento y tiempo promedio por tarea</span>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th class="num">#</th>
              <th>Técnico</th>
              <th class="num">Legajo</th>
              <th>Especialidades</th>
              <th class="num">Completadas / Asignadas</th>
              <th class="num">Pendientes</th>
              <th class="num">Cumplimiento</th>
              <th class="num">Tiempo por tarea</th>
            </tr>
          </thead>
          <tbody>
            ${
              filasTecnicos ||
              '<tr><td colspan="8" style="text-align:center;padding:16px;color:#5a7376;">No hay técnicos registrados para los filtros seleccionados.</td></tr>'
            }
          </tbody>
        </table>
      </div>

      <!-- Resumen por Especialidad Técnica -->
      <div class="table-section">
        <div class="table-header-bar">
          <h3 class="chart-title">Resumen operativo por especialidad técnica</h3>
          <span class="chart-sub">Volumen de tareas, nivel de resolución y duración promedio por área técnica</span>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>Especialidad</th>
              <th class="num">Tareas asignadas</th>
              <th class="num">% del total</th>
              <th class="num">Completadas</th>
              <th class="num">Pendientes</th>
              <th class="num">Tiempo promedio</th>
            </tr>
          </thead>
          <tbody>
            ${
              especialidadesCarga.length > 0
                ? especialidadesCarga
                    .slice(0, 6)
                    .map(
                      (esp) => `
                  <tr>
                    <td class="td-strong">${esc(esp.nombre)}</td>
                    <td class="num">${fmt(esp.cantidadTareas)}</td>
                    <td class="num">${fmt(esp.porcentaje, 1)}%</td>
                    <td class="num td-strong">${fmt(esp.tareasCompletadas)}</td>
                    <td class="num">${fmt(esp.tareasPendientes)}</td>
                    <td class="num">${
                      esp.horasPromedio > 0 ? `${fmt(esp.horasPromedio, 1)} h` : 's/t'
                    }</td>
                  </tr>
                `
                    )
                    .join('')
                : '<tr><td colspan="6" style="text-align:center;padding:12px;color:#5a7376;">Sin datos de especialidades en el período.</td></tr>'
            }
          </tbody>
        </table>
      </div>

      <footer class="footer">
        <span>${esc(nombreEmpresa)} · Informe de Desempeño de Técnicos</span>
        <span>Los indicadores corresponden al período y filtros seleccionados al momento de la exportación</span>
        <span>Página 2 de 2</span>
      </footer>
    </section>
  `;
}

// =============================================================
// Función Principal Exportada
// =============================================================
export function exportarInformeAnaliticaPDF(opciones: OpcionesInformePDF): void {
  const {
    datos,
    vistaActiva,
    periodo,
    rangoPersonalizado,
    nombreUsuario,
    rolUsuario,
    nombreEmpresa,
    logoEmpresaUrl,
    filtrosAplicadosTexto,
  } = opciones;

  const { seriesMensuales } = datos;

  const ahora = new Date();
  const fechaStr = ahora.toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
  const horaStr = ahora.toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const primerMes = seriesMensuales[0]?.etiquetaMes.replace('*', '') || '';
  const ultimoMes =
    seriesMensuales[seriesMensuales.length - 1]?.etiquetaMes.replace('*', '') || '';
  const rangoMesesTexto =
    primerMes && ultimoMes && primerMes !== ultimoMes
      ? `${primerMes} – ${ultimoMes}`
      : primerMes || 'Período actual';

  const etiquetaPeriodo =
    periodo === 'personalizado' && rangoPersonalizado
      ? `${rangoPersonalizado.desde} a ${rangoPersonalizado.hasta}`
      : `Últimos ${periodo} meses`;

  const emisor = nombreUsuario
    ? `${nombreUsuario}${rolUsuario ? ` (${rolUsuario})` : ''}`
    : 'Administración';

  // Nombre y logo de la empresa asignada en el perfil
  const nombreEmpresaFinal =
    nombreEmpresa && nombreEmpresa.trim().length > 0 ? nombreEmpresa.trim() : 'Empresa';
  const logoEmpresaFinal =
    logoEmpresaUrl && logoEmpresaUrl.trim().length > 0 ? logoEmpresaUrl.trim() : null;

  const filtrosTextoFinal =
    filtrosAplicadosTexto && filtrosAplicadosTexto.trim().length > 0
      ? filtrosAplicadosTexto
      : 'Sin filtros adicionales';

  const tituloDocumento =
    vistaActiva === 'tecnicos'
      ? `Informe Desempeño de Técnicos - ${nombreEmpresaFinal} (${etiquetaPeriodo})`
      : `Informe Mantenimientos y Equipos - ${nombreEmpresaFinal} (${etiquetaPeriodo})`;

  const paginasHtml =
    vistaActiva === 'tecnicos'
      ? construirPaginasTecnicos({
          datos,
          nombreEmpresa: nombreEmpresaFinal,
          logoEmpresaUrl: logoEmpresaFinal,
          etiquetaPeriodo,
          rangoMesesTexto,
          filtrosTexto: filtrosTextoFinal,
          fechaStr,
          horaStr,
          emisor,
        })
      : construirPaginasMantenimientos({
          datos,
          nombreEmpresa: nombreEmpresaFinal,
          logoEmpresaUrl: logoEmpresaFinal,
          etiquetaPeriodo,
          rangoMesesTexto,
          filtrosTexto: filtrosTextoFinal,
          fechaStr,
          horaStr,
          emisor,
        });

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${esc(tituloDocumento)}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet">
  <style>
    @page {
      size: A4 portrait;
      margin: 8mm 10mm;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    html, body {
      font-family: 'IBM Plex Sans', -apple-system, BlinkMacSystemFont, sans-serif;
      color: #0d2124;
      background: #e2e8f0;
      font-size: 9pt;
      line-height: 1.35;
    }

    .page {
      width: 190mm;
      height: 277mm;
      margin: 6mm auto;
      padding: 6mm 7mm;
      background: #ffffff;
      box-shadow: 0 6px 24px rgba(13, 33, 36, 0.14);
      border-radius: 4px;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      page-break-after: always;
      break-after: page;
      overflow: hidden;
    }

    .page:last-of-type {
      page-break-after: auto;
      break-after: auto;
    }

    @media print {
      html, body {
        background: #ffffff;
      }
      .page {
        width: 100%;
        height: 279mm;
        margin: 0;
        padding: 2mm 2mm;
        box-shadow: none;
        border-radius: 0;
      }
    }

    /* Cabecera Institucional con Nombre y Logo de Empresa */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      padding-bottom: 8px;
      border-bottom: 2px solid #0d2124;
    }

    .header-compact {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      padding-bottom: 6px;
      border-bottom: 1.5px solid #0d2124;
    }

    .brand-left {
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-width: 0;
      flex: 1;
    }

    .empresa-identidad {
      display: flex;
      align-items: center;
      gap: 10px;
    }

    .empresa-logo {
      max-height: 34px;
      max-width: 110px;
      width: auto;
      height: auto;
      object-fit: contain;
      border-radius: 4px;
      flex-shrink: 0;
    }

    .empresa-textos {
      display: flex;
      flex-direction: column;
    }

    .empresa-nombre {
      font-family: 'Space Grotesk', sans-serif;
      font-size: 13pt;
      font-weight: 700;
      color: #0d2124;
      letter-spacing: -0.2px;
      line-height: 1.1;
    }

    .empresa-nombre-compact {
      font-family: 'Space Grotesk', sans-serif;
      font-size: 10.5pt;
      font-weight: 700;
      color: #0d2124;
      line-height: 1.1;
    }

    .brand-sub {
      font-family: 'JetBrains Mono', monospace;
      font-size: 7pt;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #2d7a7b;
      font-weight: 600;
    }

    .report-title {
      font-family: 'Space Grotesk', sans-serif;
      font-size: 13.5pt;
      font-weight: 700;
      color: #0d2124;
      margin-top: 2px;
    }

    .filters-bar {
      font-size: 7.8pt;
      color: #476265;
    }

    .meta-right {
      text-align: right;
      font-size: 7.5pt;
      color: #476265;
      line-height: 1.45;
      flex-shrink: 0;
    }

    .meta-right strong {
      color: #0d2124;
      font-weight: 600;
    }

    /* Banner de Veredicto Ejecutivo */
    .verdict-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 7px 11px;
      border-radius: 5px;
      border-left: 4px solid #2d7a7b;
      background: #f2f8f8;
    }

    .verdict-banner.status-good {
      border-left-color: #1f7a5c;
      background: #eef8f4;
    }

    .verdict-banner.status-neutral {
      border-left-color: #2d7a7b;
      background: #f1f7f7;
    }

    .verdict-banner.status-warn {
      border-left-color: #b8542b;
      background: #fdf4f0;
    }

    .verdict-left {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .verdict-badge {
      font-family: 'JetBrains Mono', monospace;
      font-size: 7.2pt;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #2d7a7b;
    }

    .status-warn .verdict-badge {
      color: #b8542b;
    }

    .status-good .verdict-badge {
      color: #1f7a5c;
    }

    .verdict-text {
      font-size: 8.2pt;
      color: #1e3538;
    }

    /* 4 KPIs Principales */
    .kpi-grid-4 {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
    }

    .kpi-card {
      border: 1px solid #d0e0e1;
      border-radius: 5px;
      padding: 7px 9px;
      background: #ffffff;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 3px;
    }

    .kpi-label {
      font-family: 'JetBrains Mono', monospace;
      font-size: 6.8pt;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: #526c6f;
      font-weight: 600;
    }

    .kpi-val-row {
      display: flex;
      align-items: baseline;
      gap: 4px;
    }

    .kpi-val {
      font-family: 'Space Grotesk', sans-serif;
      font-size: 16pt;
      font-weight: 700;
      color: #0d2124;
      line-height: 1.05;
    }

    .kpi-unit {
      font-size: 7.5pt;
      color: #526c6f;
    }

    .kpi-foot {
      display: flex;
      flex-direction: column;
      gap: 2px;
      padding-top: 4px;
      border-top: 1px solid #e6efef;
    }

    .kpi-delta {
      font-family: 'JetBrains Mono', monospace;
      font-size: 6.8pt;
      font-weight: 600;
    }

    .kpi-delta.good {
      color: #1f7a5c;
    }

    .kpi-delta.warn {
      color: #b8542b;
    }

    .kpi-delta.neutral {
      color: #5a7376;
    }

    .kpi-sub {
      font-size: 6.8pt;
      color: #5a7376;
    }

    /* Caja de Soporte a la Toma de Decisiones */
    .decision-box {
      border: 1px solid #c5d8d9;
      border-radius: 5px;
      padding: 7px 10px;
      background: #f8fbfb;
    }

    .decision-title {
      font-family: 'JetBrains Mono', monospace;
      font-size: 7.2pt;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #0d2124;
      font-weight: 700;
      margin-bottom: 5px;
    }

    .decision-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
    }

    .decision-item {
      background: #ffffff;
      border: 1px solid #dce8e9;
      border-radius: 4px;
      padding: 6px 8px;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }

    .decision-tag {
      font-family: 'JetBrains Mono', monospace;
      font-size: 6.8pt;
      font-weight: 700;
      color: #2d7a7b;
      text-transform: uppercase;
    }

    .decision-item p {
      font-size: 7.4pt;
      color: #243b3e;
      line-height: 1.32;
    }

    /* Grillas de Gráficos */
    .charts-grid-2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 9px;
    }

    .chart-card {
      border: 1px solid #d0e0e1;
      border-radius: 5px;
      padding: 8px 10px;
      background: #ffffff;
      display: flex;
      flex-direction: column;
      gap: 5px;
    }

    .chart-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 6px;
      padding-bottom: 4px;
      border-bottom: 1px solid #e6efef;
    }

    .chart-title {
      font-family: 'Space Grotesk', sans-serif;
      font-size: 9.2pt;
      font-weight: 700;
      color: #0d2124;
    }

    .chart-sub {
      font-size: 7pt;
      color: #5a7376;
    }

    .legend-inline {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 6.8pt;
      color: #476265;
      white-space: nowrap;
      flex-shrink: 0;
    }

    .legend-inline span {
      display: inline-flex;
      align-items: center;
      gap: 3px;
    }

    .dot {
      width: 7px;
      height: 7px;
      border-radius: 2px;
      display: inline-block;
    }

    .chart-svg {
      width: 100%;
      height: auto;
      display: block;
    }

    .empty-chart {
      height: 100px;
      display: flex;
      align-items: center;
      justify-content: center;
      color: #64748b;
      font-size: 8pt;
      background: #f8fafc;
      border-radius: 4px;
    }

    /* Donuts */
    .donut-row {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 2px 0;
    }

    .donut-svg {
      width: 90px;
      height: 90px;
      flex-shrink: 0;
    }

    .donut-legend {
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 5px;
      min-width: 0;
    }

    .donut-legend-item {
      display: flex;
      flex-direction: column;
      gap: 1px;
    }

    .donut-legend-top {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: 7.6pt;
    }

    .donut-swatch {
      width: 8px;
      height: 8px;
      border-radius: 2px;
      flex-shrink: 0;
    }

    .donut-name {
      flex: 1;
      font-weight: 600;
      color: #0d2124;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .donut-pct {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      color: #0d2124;
    }

    .donut-sub {
      font-size: 6.7pt;
      color: #5a7376;
      padding-left: 13px;
    }

    .sublist-box {
      margin-top: 3px;
      padding-top: 4px;
      border-top: 1px solid #e6efef;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .sublist-title {
      font-family: 'JetBrains Mono', monospace;
      font-size: 6.5pt;
      text-transform: uppercase;
      color: #5a7376;
      font-weight: 600;
    }

    .sublist-row {
      display: flex;
      justify-content: space-between;
      font-size: 7.2pt;
      color: #1e3538;
    }

    .sublist-val {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 600;
      color: #2d7a7b;
    }

    /* Tira de Alertas Operativas */
    .alerts-strip {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 8px;
    }

    .alert-box {
      border: 1px solid #d0e0e1;
      border-radius: 5px;
      padding: 6px 8px;
      background: #f8fbfb;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .alert-box.alert-warn {
      border-color: #e4b5a2;
      background: #fdf5f2;
    }

    .alert-num {
      font-family: 'Space Grotesk', sans-serif;
      font-size: 13pt;
      font-weight: 700;
      color: #2d7a7b;
    }

    .alert-box.alert-warn .alert-num {
      color: #b8542b;
    }

    .alert-lbl {
      font-size: 7.1pt;
      color: #243b3e;
      line-height: 1.25;
    }

    /* Tablas de Datos */
    .table-section {
      border: 1px solid #d0e0e1;
      border-radius: 5px;
      padding: 7px 10px;
      background: #ffffff;
    }

    .table-header-bar {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 5px;
      padding-bottom: 4px;
      border-bottom: 1px solid #e6efef;
    }

    .data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 7.6pt;
    }

    .data-table th {
      text-align: left;
      padding: 4.5px 6px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 6.7pt;
      text-transform: uppercase;
      color: #526c6f;
      border-bottom: 1.5px solid #c5d8d9;
      background: #f6fafa;
    }

    .data-table td {
      padding: 4.5px 6px;
      border-bottom: 1px solid #e8f0f0;
      color: #1e3538;
    }

    .data-table tr:last-child td {
      border-bottom: none;
    }

    .data-table .num {
      text-align: right;
      font-family: 'JetBrains Mono', monospace;
      font-variant-numeric: tabular-nums;
    }

    .td-strong {
      font-weight: 600;
      color: #0d2124;
    }

    .warn-text {
      color: #b8542b;
      font-weight: 700;
    }

    .data-table td.warn-text {
      color: #b8542b;
      font-weight: 700;
    }

    .data-table td.good-text {
      color: #1f7a5c;
      font-weight: 700;
    }

    .good-text {
      color: #1f7a5c;
      font-weight: 700;
    }

    /* Pie de Página */
    .footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-top: 5px;
      border-top: 1px solid #d0e0e1;
      font-family: 'JetBrains Mono', monospace;
      font-size: 6.8pt;
      color: #5a7376;
    }
  </style>
</head>
<body>
  ${paginasHtml}
  <script>
    window.addEventListener('load', function () {
      var imgs = Array.prototype.slice.call(document.images || []);
      var pendientes = imgs.filter(function (img) { return !img.complete; });
      if (pendientes.length === 0) {
        setTimeout(function () { window.print(); }, 250);
        return;
      }
      var listos = 0;
      var disparado = false;
      function verificar() {
        listos++;
        if (!disparado && listos >= pendientes.length) {
          disparado = true;
          setTimeout(function () { window.print(); }, 200);
        }
      }
      pendientes.forEach(function (img) {
        img.addEventListener('load', verificar);
        img.addEventListener('error', verificar);
      });
      setTimeout(function () {
        if (!disparado) {
          disparado = true;
          window.print();
        }
      }, 1500);
    });
  </script>
</body>
</html>`;

  const ventana = window.open('', '_blank', 'width=1024,height=840');
  if (!ventana) {
    return;
  }
  ventana.document.open();
  ventana.document.write(html);
  ventana.document.close();
}
