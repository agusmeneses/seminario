import { DatosAnaliticaProcesados, PeriodoMeses, RangoFechaPersonalizado } from './tiposAnalitica';

interface OpcionesInformePDF {
  datos: DatosAnaliticaProcesados;
  periodo: PeriodoMeses;
  rangoPersonalizado?: RangoFechaPersonalizado | null;
  nombreUsuario?: string;
  rolUsuario?: string;
}

function formatearNumero(valor: number, decimales = 0): string {
  return Number(valor || 0).toLocaleString('es-AR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

export function exportarInformeAnaliticaPDF({
  datos,
  periodo,
  rangoPersonalizado,
  nombreUsuario = 'Administrador',
  rolUsuario = 'Administrador',
}: OpcionesInformePDF): void {
  const { resumen, seriesMensuales, equiposCriticos, fallasPareto, especialidadesCarga, alertas } = datos;

  const fechaEmision = new Date().toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  const mesInicio = seriesMensuales[0]?.etiquetaMes || '';
  const mesFin = seriesMensuales[seriesMensuales.length - 1]?.etiquetaMes || '';
  const rangoPeriodo = periodo === 'personalizado' && rangoPersonalizado
    ? `Personalizado (${rangoPersonalizado.desde} al ${rangoPersonalizado.hasta})`
    : `${periodo} meses (${mesInicio} - ${mesFin})`;

  // Máximos para escalar las barras proporcionales en las tablas
  const maxFallasEquipo = Math.max(...equiposCriticos.map((e) => e.cantidadFallas), 1);
  const maxTareasEsp = Math.max(...especialidadesCarga.map((e) => e.cantidadTareas), 1);

  // Totales de la serie mensual para la fila de consolidación
  const totalTicketsPeriodo = seriesMensuales.reduce((acc, m) => acc + m.ticketsCreados, 0);
  const totalOrPeriodo = seriesMensuales.reduce((acc, m) => acc + m.orFinalizadas, 0);
  const totalTecPeriodo = seriesMensuales.reduce((acc, m) => acc + m.tareasTecnicosInternos, 0);
  const totalExtPeriodo = seriesMensuales.reduce((acc, m) => acc + m.tareasEmpresasExternas, 0);
  const cumplimientoGlobal = totalTicketsPeriodo > 0 ? Math.min(Math.round((totalOrPeriodo / totalTicketsPeriodo) * 100), 100) : (totalOrPeriodo > 0 ? 100 : 0);

  const contenidoHTML = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Informe Ejecutivo de Analítica y Mantenimiento · PRISMA</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600;700&display=swap');
    @import url('https://api.fontshare.com/v2/css?f[]=chillax@500,600,700&display=swap');

    @page {
      size: A4 portrait;
      margin: 8mm 11mm 10mm 11mm;
    }

    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: 'Poppins', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      color: #0e2225;
      background: radial-gradient(circle at 50% 0%, #0d2224 0%, #070e10 100%);
      line-height: 1.4;
      font-size: 10px;
      -webkit-font-smoothing: antialiased;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      min-height: 100vh;
    }

    /* Barra de herramientas flotante en pantalla (no se imprime) */
    .barra-herramientas {
      position: sticky;
      top: 0;
      z-index: 999;
      background: #060b0d;
      color: #ffffff;
      padding: 10px 28px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
      border-bottom: 1px solid #1b383c;
    }
    .barra-herramientas-info {
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 12px;
      font-weight: 500;
      color: #d1e2e3;
    }
    .badge-preview {
      background: rgba(60, 194, 194, 0.15);
      color: #3cc2c2;
      border: 1px solid rgba(60, 194, 194, 0.35);
      padding: 3px 9px;
      border-radius: 12px;
      font-size: 10.5px;
      font-weight: 600;
      letter-spacing: 0.6px;
      text-transform: uppercase;
    }
    .barra-herramientas-botones {
      display: flex;
      gap: 10px;
    }
    .btn-print {
      display: inline-flex;
      align-items: center;
      gap: 8px;
      background: linear-gradient(135deg, #1b5455, #2d7a7b);
      color: #ffffff;
      border: 1px solid #3cc2c2;
      padding: 7px 18px;
      border-radius: 20px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      box-shadow: 0 2px 10px rgba(60, 194, 194, 0.25);
      transition: all 0.2s ease;
      font-family: 'Poppins', sans-serif;
    }
    .btn-print:hover {
      background: linear-gradient(135deg, #206263, #368e8f);
      transform: translateY(-1px);
      box-shadow: 0 4px 14px rgba(60, 194, 194, 0.35);
    }
    .btn-close {
      background: rgba(255, 255, 255, 0.08);
      color: #d1e2e3;
      border: 1px solid rgba(255, 255, 255, 0.16);
      padding: 7px 16px;
      border-radius: 20px;
      font-size: 12px;
      cursor: pointer;
      font-family: 'Poppins', sans-serif;
      transition: background 0.2s ease;
    }
    .btn-close:hover {
      background: rgba(255, 255, 255, 0.15);
      color: #ffffff;
    }

    /* Hoja A4 en pantalla */
    .contenedor-a4 {
      max-width: 210mm;
      margin: 20px auto 30px auto;
      background: #ffffff;
      padding: 12mm 14mm 14mm 14mm;
      box-shadow: 0 16px 48px rgba(0, 0, 0, 0.45), 0 0 0 1px rgba(45, 122, 122, 0.25);
      border-radius: 8px;
    }

    /* Franja superior decorativa institucional */
    .franja-top {
      height: 3.5px;
      background: linear-gradient(90deg, #1b5455 0%, #2d7a7b 50%, #3cc2c2 100%);
      border-radius: 2px;
      margin-bottom: 12px;
    }

    /* Header formal con branding Prisma */
    .header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 11px;
      border-bottom: 1px solid #e2ebeb;
      margin-bottom: 12px;
    }
    .header-branding {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .logo-cubo {
      width: 40px;
      height: 40px;
      flex-shrink: 0;
      filter: drop-shadow(0 2px 4px rgba(27, 84, 85, 0.18));
    }
    .header-titulos h1 {
      font-family: 'Chillax', 'Poppins', sans-serif;
      font-size: 20px;
      font-weight: 700;
      color: #091e20;
      letter-spacing: 1.5px;
      line-height: 1.1;
    }
    .header-titulos p {
      font-size: 9px;
      font-weight: 600;
      color: #2d7a7b;
      letter-spacing: 0.8px;
      text-transform: uppercase;
      margin-top: 2px;
    }
    .header-meta {
      background: #f7fafb;
      border: 1px solid #e1ecec;
      border-radius: 6px;
      padding: 6px 10px;
      text-align: right;
      font-size: 9px;
      color: #556c6f;
      line-height: 1.45;
    }
    .header-meta strong {
      color: #0e2225;
      font-weight: 600;
    }
    .header-meta-row {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 6px;
    }
    .header-badge-periodo {
      display: inline-block;
      margin-top: 3px;
      background: #eaf5f5;
      color: #1b5455;
      padding: 1.5px 8px;
      border-radius: 4px;
      font-weight: 600;
      font-size: 9px;
      border: 1px solid #cae4e4;
      font-family: 'JetBrains Mono', monospace;
    }

    /* Tarjetas KPI Ejecutivas (Clean Minimalist Cards) */
    .grid-kpis {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 7px;
      margin-bottom: 13px;
    }
    .card-kpi {
      background: #ffffff;
      border: 1px solid #e2ebeb;
      border-radius: 6px;
      padding: 8px 9px;
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      box-shadow: 0 1px 3px rgba(11, 23, 25, 0.03);
    }
    .card-kpi::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      height: 2.5px;
      background: #2d7a7b;
    }
    .card-kpi.kpi-destacado::before {
      background: #3cc2c2;
    }
    .card-kpi.kpi-alerta::before {
      background: #c56238;
    }
    .kpi-label {
      font-size: 8.5px;
      text-transform: uppercase;
      font-weight: 600;
      color: #5a7376;
      letter-spacing: 0.5px;
      margin-bottom: 3px;
    }
    .kpi-valor-row {
      display: flex;
      align-items: baseline;
      gap: 4px;
    }
    .kpi-valor {
      font-family: 'JetBrains Mono', monospace;
      font-size: 19px;
      font-weight: 700;
      color: #091e20;
      letter-spacing: -0.5px;
      line-height: 1.1;
    }
    .kpi-unidad {
      font-size: 8.5px;
      font-weight: 500;
      color: #5a7376;
    }
    .kpi-meta-badge {
      margin-top: 4px;
      font-size: 8px;
      color: #5a7376;
      font-family: 'JetBrains Mono', monospace;
      display: flex;
      align-items: center;
      gap: 3px;
    }
    .kpi-meta-badge.ok {
      color: #166550;
      font-weight: 600;
    }
    .kpi-meta-badge.alerta {
      color: #b34a1b;
      font-weight: 600;
    }

    /* Estructura de Secciones */
    .seccion {
      margin-bottom: 12px;
      page-break-inside: avoid;
    }
    .seccion-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 5px;
      padding-bottom: 3px;
      border-bottom: 1px solid #edf3f3;
    }
    .seccion-titulo {
      font-family: 'Chillax', 'Poppins', sans-serif;
      font-size: 11px;
      font-weight: 600;
      color: #091e20;
      letter-spacing: 0.5px;
      display: flex;
      align-items: center;
      gap: 6px;
      text-transform: uppercase;
    }
    .seccion-indicador {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 14px;
      height: 14px;
      background: #eaf5f5;
      color: #1b5455;
      border: 1px solid #cae4e4;
      border-radius: 3px;
      font-family: 'JetBrains Mono', monospace;
      font-size: 8.5px;
      font-weight: 700;
    }
    .seccion-subtitulo {
      font-size: 8.5px;
      color: #5a7376;
      font-weight: 500;
    }

    /* Tablas Clean Swiss Design */
    .tabla-card {
      background: #ffffff;
      border: 1px solid #e1ecec;
      border-radius: 6px;
      overflow: hidden;
      box-shadow: 0 1px 3px rgba(11, 23, 25, 0.02);
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9px;
    }
    th {
      background: #f4f8f8;
      color: #1b5455;
      font-weight: 600;
      text-align: left;
      padding: 5px 8px;
      font-size: 8.5px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      border-bottom: 1px solid #dbe6e6;
    }
    td {
      padding: 5px 8px;
      border-bottom: 1px solid #eef3f3;
      color: #1a2f32;
    }
    tr:last-child td {
      border-bottom: none;
    }
    tr:nth-child(even) td {
      background: #fafdfd;
    }
    tr.fila-total td {
      background: #edf5f5;
      font-weight: 600;
      border-top: 1.5px solid #cae4e4;
      border-bottom: none;
      color: #091e20;
    }
    .num {
      text-align: right;
      font-family: 'JetBrains Mono', monospace;
      font-weight: 500;
    }
    .txt-secundario {
      color: #5a7376;
      font-size: 8px;
    }

    /* Micro-barras visuales de progreso en celdas (Spark-Bars) */
    .barra-progreso-celda {
      display: flex;
      align-items: center;
      gap: 5px;
      width: 100%;
    }
    .barra-track {
      flex: 1;
      height: 4px;
      background: #e4eeee;
      border-radius: 2px;
      overflow: hidden;
      min-width: 28px;
    }
    .barra-fill {
      height: 100%;
      border-radius: 2px;
      background: linear-gradient(90deg, #1b5455, #3cc2c2);
    }
    .barra-fill-alerta {
      background: linear-gradient(90deg, #c56238, #d8815a);
    }
    .barra-fill-neutral {
      background: #8ba3a6;
    }

    /* Badges de Estado y Clasificación */
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 1px 5px;
      border-radius: 3px;
      font-size: 8px;
      font-weight: 600;
      letter-spacing: 0.3px;
      text-transform: uppercase;
    }
    .badge-vital {
      background: #eaf8f8;
      color: #146363;
      border: 1px solid #bce6e6;
    }
    .badge-trivial {
      background: #f4f6f7;
      color: #61777a;
      border: 1px solid #e0e6e7;
    }
    .badge-critico {
      background: #fdf2ed;
      color: #b34a1b;
      border: 1px solid #f8cdba;
    }
    .badge-atencion {
      background: #fff9e6;
      color: #8f6400;
      border: 1px solid #fae69e;
    }

    /* Grids de dos columnas */
    .grid-2col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 9px;
      page-break-inside: avoid;
    }

    /* Tarjetas de Diagnóstico y Plan de Acción (2x2) */
    .grid-recomendaciones {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 7px;
    }
    .card-recomendacion {
      background: #ffffff;
      border: 1px solid #e1ecec;
      border-left: 3.5px solid #1b5455;
      border-radius: 4px;
      padding: 7px 9px;
      box-shadow: 0 1px 3px rgba(11, 23, 25, 0.02);
    }
    .card-recomendacion.critico {
      border-left-color: #c56238;
      background: #fefdfc;
    }
    .rec-header {
      display: flex;
      align-items: center;
      gap: 5px;
      font-size: 9px;
      font-weight: 600;
      color: #091e20;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin-bottom: 2px;
    }
    .rec-icono {
      display: inline-flex;
      color: #2d7a7b;
    }
    .card-recomendacion.critico .rec-icono {
      color: #c56238;
    }
    .rec-texto {
      font-size: 8.5px;
      color: #2d4245;
      line-height: 1.35;
    }
    .rec-accion {
      margin-top: 4px;
      padding-top: 3px;
      border-top: 1px dashed #e2ebeb;
      font-size: 8.5px;
      font-weight: 600;
      color: #1b5455;
      display: flex;
      align-items: baseline;
      gap: 4px;
    }
    .card-recomendacion.critico .rec-accion {
      color: #b34a1b;
    }

    /* Alertas operativas pills */
    .alertas-fila {
      display: flex;
      gap: 7px;
      margin-top: 7px;
      flex-wrap: wrap;
    }
    .alerta-pill {
      background: #ffffff;
      border: 1px solid #e1ecec;
      padding: 3px 7px;
      border-radius: 4px;
      font-size: 8.5px;
      display: flex;
      align-items: center;
      gap: 5px;
      color: #1e3336;
      box-shadow: 0 1px 2px rgba(11, 23, 25, 0.02);
    }
    .alerta-pill-num {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      background: #091e20;
      color: #ffffff;
      padding: 1px 5px;
      border-radius: 3px;
      font-size: 8px;
    }
    .alerta-pill-num.alerta {
      background: #c56238;
    }

    /* Footer institucional */
    .footer {
      border-top: 1px solid #e1ecec;
      margin-top: 11px;
      padding-top: 7px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 8px;
      color: #5a7376;
    }
    .footer-marca {
      font-family: 'Chillax', 'Poppins', sans-serif;
      font-weight: 700;
      color: #1b5455;
      letter-spacing: 0.8px;
    }

    /* Modo de Impresión Limpio */
    @media print {
      body {
        background: #ffffff !important;
        font-size: 9.5px;
      }
      .barra-herramientas {
        display: none !important;
      }
      .contenedor-a4 {
        max-width: 100% !important;
        margin: 0 !important;
        padding: 0 !important;
        box-shadow: none !important;
        border: none !important;
        border-radius: 0 !important;
      }
    }
  </style>
</head>
<body>
  <!-- Barra de control en pantalla -->
  <div class="barra-herramientas no-imprimir">
    <div class="barra-herramientas-info">
      <span class="badge-preview">VISTA PREVIA DE INFORME</span>
      <span>PRISMA · Panel Ejecutivo de Analítica y Rendimiento de Mantenimiento</span>
    </div>
    <div class="barra-herramientas-botones">
      <button class="btn-close" onclick="window.close()">Cerrar</button>
      <button class="btn-print" onclick="window.print()">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <polyline points="6 9 6 2 18 2 18 9"></polyline>
          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"></path>
          <rect x="6" y="14" width="12" height="8"></rect>
        </svg>
        Guardar como PDF / Imprimir
      </button>
    </div>
  </div>

  <div class="contenedor-a4">
    <!-- Franja superior de marca -->
    <div class="franja-top"></div>

    <!-- Encabezado Institucional -->
    <header class="header">
      <div class="header-branding">
        <!-- Isotipo SVG Isométrico de Prisma -->
        <svg class="logo-cubo" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
          <polygon points="32,4 58,19 32,34 6,19" fill="#3cc2c2" />
          <polygon points="6,19 32,34 32,60 6,45" fill="#1b5455" />
          <polygon points="32,34 58,19 58,45 32,60" fill="#2d7a7b" />
          <line x1="32" y1="4" x2="32" y2="34" stroke="#ffffff" stroke-width="1.2" stroke-opacity="0.4" />
        </svg>
        <div class="header-titulos">
          <h1>PRISMA</h1>
          <p>Informe Ejecutivo de Analítica y Rendimiento Operativo</p>
        </div>
      </div>
      <div class="header-meta">
        <div class="header-meta-row">
          <span>Fecha de emisión:</span>
          <strong>${fechaEmision}</strong>
        </div>
        <div class="header-meta-row">
          <span>Auditor / Responsable:</span>
          <strong>${nombreUsuario}</strong> (${rolUsuario})
        </div>
        <div class="header-badge-periodo">Período: ${rangoPeriodo}</div>
      </div>
    </header>

    <!-- 1. KPIs Ejecutivos Principales -->
    <div class="grid-kpis">
      <div class="card-kpi ${resumen.promedioResolucionDias <= 5 ? 'kpi-destacado' : 'kpi-alerta'}">
        <div class="kpi-label">Resolución OR</div>
        <div class="kpi-valor-row">
          <span class="kpi-valor">${formatearNumero(resumen.promedioResolucionDias, 1)}</span>
          <span class="kpi-unidad">días</span>
        </div>
        <div class="kpi-meta-badge ${resumen.promedioResolucionDias <= 5 ? 'ok' : 'alerta'}">
          Meta ≤ 5 d ${resumen.promedioResolucionDias <= 5 ? '✓ En objetivo' : '▲ Desvío'}
        </div>
      </div>

      <div class="card-kpi">
        <div class="kpi-label">Ejecución Tareas</div>
        <div class="kpi-valor-row">
          <span class="kpi-valor">${formatearNumero(resumen.promedioEjecucionHoras, 1)}</span>
          <span class="kpi-unidad">h / tarea</span>
        </div>
        <div class="kpi-meta-badge">
          Técnicos propios (horas reales)
        </div>
      </div>

      <div class="card-kpi kpi-destacado">
        <div class="kpi-label">OR Finalizadas</div>
        <div class="kpi-valor-row">
          <span class="kpi-valor">${formatearNumero(resumen.totalOrFinalizadas)}</span>
          <span class="kpi-unidad">órdenes</span>
        </div>
        <div class="kpi-meta-badge ok">
          Productividad cerrada
        </div>
      </div>

      <div class="card-kpi">
        <div class="kpi-label">Demanda Tickets</div>
        <div class="kpi-valor-row">
          <span class="kpi-valor">${formatearNumero(resumen.totalTicketsCreados)}</span>
          <span class="kpi-unidad">tickets</span>
        </div>
        <div class="kpi-meta-badge">
          Solicitudes recibidas
        </div>
      </div>

      <div class="card-kpi ${resumen.cierreVsDemanda >= 100 ? 'kpi-destacado' : ''}">
        <div class="kpi-label">Cierre vs Demanda</div>
        <div class="kpi-valor-row">
          <span class="kpi-valor">${formatearNumero(resumen.cierreVsDemanda)}%</span>
        </div>
        <div class="kpi-meta-badge ${resumen.cierreVsDemanda >= 100 ? 'ok' : ''}">
          ${resumen.cierreVsDemanda >= 100 ? 'Capacidad supera demanda' : 'Acumulación de pendientes'}
        </div>
      </div>
    </div>

    <!-- 2. Demanda y Productividad Mensual con Micro-Barras y Fila Consolidada -->
    <div class="seccion">
      <div class="seccion-header">
        <h2 class="seccion-titulo">
          <span class="seccion-indicador">01</span>
          Demanda y Productividad Operativa Mensual
        </h2>
        <span class="seccion-subtitulo">Volumen mensual, resolución efectiva y tercerización</span>
      </div>
      <div class="tabla-card">
        <table>
          <thead>
            <tr>
              <th>Mes</th>
              <th class="num">Tickets</th>
              <th class="num">OR Cerradas</th>
              <th>Cumplimiento Cierre</th>
              <th class="num">Resol. Prom.</th>
              <th class="num">Tareas Téc.</th>
              <th class="num">Tareas Ext.</th>
              <th class="num">% Ext.</th>
            </tr>
          </thead>
          <tbody>
            ${seriesMensuales
              .map((m) => {
                const ratio = m.ticketsCreados > 0 ? Math.min(Math.round((m.orFinalizadas / m.ticketsCreados) * 100), 100) : (m.orFinalizadas > 0 ? 100 : 0);
                return `
              <tr>
                <td><strong>${m.etiquetaMes}</strong></td>
                <td class="num">${m.ticketsCreados}</td>
                <td class="num"><strong>${m.orFinalizadas}</strong></td>
                <td>
                  <div class="barra-progreso-celda">
                    <div class="barra-track">
                      <div class="barra-fill" style="width: ${ratio}%;"></div>
                    </div>
                    <span class="num" style="min-width: 28px;">${ratio}%</span>
                  </div>
                </td>
                <td class="num">${m.tiempoPromedioResolucionDias > 0 ? `${formatearNumero(m.tiempoPromedioResolucionDias, 1)} d` : '—'}</td>
                <td class="num">${m.tareasTecnicosInternos}</td>
                <td class="num">${m.tareasEmpresasExternas}</td>
                <td class="num"><span class="txt-secundario">${formatearNumero(m.porcentajeExternas, 0)}%</span></td>
              </tr>
            `;
              })
              .join('')}
            <!-- Fila Consolidada del Período -->
            <tr class="fila-total">
              <td>Total / Promedio</td>
              <td class="num">${totalTicketsPeriodo}</td>
              <td class="num">${totalOrPeriodo}</td>
              <td>
                <div class="barra-progreso-celda">
                  <div class="barra-track">
                    <div class="barra-fill" style="width: ${cumplimientoGlobal}%;"></div>
                  </div>
                  <span class="num" style="min-width: 28px;">${cumplimientoGlobal}%</span>
                </div>
              </td>
              <td class="num">${resumen.promedioResolucionDias > 0 ? `${formatearNumero(resumen.promedioResolucionDias, 1)} d` : '—'}</td>
              <td class="num">${totalTecPeriodo}</td>
              <td class="num">${totalExtPeriodo}</td>
              <td class="num"><span class="txt-secundario">${formatearNumero(resumen.porcentajeExternas, 0)}%</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 3. Activos Críticos y Pareto de Fallas (Grid 2 Columnas) -->
    <div class="grid-2col seccion">
      <!-- Columna Izquierda: Activos Críticos -->
      <div>
        <div class="seccion-header">
          <h2 class="seccion-titulo">
            <span class="seccion-indicador">02</span>
            Activos Críticos (Mayor Falla)
          </h2>
          <span class="seccion-subtitulo">Foco de confiabilidad</span>
        </div>
        <div class="tabla-card">
          <table>
            <thead>
              <tr>
                <th>Equipo</th>
                <th>Tipo</th>
                <th style="min-width: 75px;">Fallas</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              ${
                equiposCriticos.length === 0
                  ? '<tr><td colspan="4" style="text-align: center; color: #718096; padding: 12px;">Sin fallas registradas en el período</td></tr>'
                  : equiposCriticos
                      .map((e, idx) => {
                        const pctBarra = Math.round((e.cantidadFallas / maxFallasEquipo) * 100);
                        return `
                  <tr>
                    <td><strong>${e.nombre}</strong></td>
                    <td class="txt-secundario">${e.tipoEquipo}</td>
                    <td>
                      <div class="barra-progreso-celda">
                        <div class="barra-track">
                          <div class="barra-fill ${idx < 2 ? 'barra-fill-alerta' : ''}" style="width: ${pctBarra}%;"></div>
                        </div>
                        <span class="num">${e.cantidadFallas}</span>
                      </div>
                    </td>
                    <td>
                      <span class="badge ${idx < 2 ? 'badge-critico' : 'badge-trivial'}">
                        ${idx < 2 ? 'Inspección' : 'Control'}
                      </span>
                    </td>
                  </tr>
                `;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>

      <!-- Columna Derecha: Pareto de Fallas -->
      <div>
        <div class="seccion-header">
          <h2 class="seccion-titulo">
            <span class="seccion-indicador">03</span>
            Pareto de Fallas (80/20)
          </h2>
          <span class="seccion-subtitulo">Mitigación preventiva</span>
        </div>
        <div class="tabla-card">
          <table>
            <thead>
              <tr>
                <th>Falla</th>
                <th class="num">Casos</th>
                <th style="min-width: 70px;">% Acum.</th>
                <th>Impacto</th>
              </tr>
            </thead>
            <tbody>
              ${
                fallasPareto.length === 0
                  ? '<tr><td colspan="4" style="text-align: center; color: #718096; padding: 12px;">Sin fallas catalogadas en el período</td></tr>'
                  : fallasPareto
                      .slice(0, 6)
                      .map((f) => {
                        return `
                  <tr>
                    <td><strong>${f.nombre}</strong></td>
                    <td class="num">${f.casos}</td>
                    <td>
                      <div class="barra-progreso-celda">
                        <div class="barra-track">
                          <div class="barra-fill ${f.esVital ? '' : 'barra-fill-neutral'}" style="width: ${Math.min(f.porcentajeAcumulado, 100)}%;"></div>
                        </div>
                        <span class="num" style="min-width: 30px;">${formatearNumero(f.porcentajeAcumulado, 0)}%</span>
                      </div>
                    </td>
                    <td>
                      <span class="badge ${f.esVital ? 'badge-vital' : 'badge-trivial'}">
                        ${f.esVital ? 'Vital 80%' : 'Trivial'}
                      </span>
                    </td>
                  </tr>
                `;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- 4. Cuadrilla vs Tercerización y Distribución de Especialidades -->
    <div class="grid-2col seccion">
      <!-- Tercerización -->
      <div>
        <div class="seccion-header">
          <h2 class="seccion-titulo">
            <span class="seccion-indicador">04</span>
            Tercerización Operativa
          </h2>
          <span class="seccion-subtitulo">Tareas pendientes: Internos vs. Tercerizados</span>
        </div>
        <div class="tabla-card">
          <table>
            <thead>
              <tr>
                <th>Modalidad</th>
                <th class="num">Pendientes</th>
                <th>Proporción</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td><strong>Técnicos Propios</strong></td>
                <td class="num"><strong>${formatearNumero(resumen.totalTareasTecnicos)}</strong></td>
                <td>
                  <div class="barra-progreso-celda">
                    <div class="barra-track">
                      <div class="barra-fill" style="width: ${resumen.porcentajeTecnicos}%;"></div>
                    </div>
                    <span class="num">${formatearNumero(resumen.porcentajeTecnicos, 1)}%</span>
                  </div>
                </td>
                <td><span class="badge badge-vital">Interno</span></td>
              </tr>
              <tr>
                <td><strong>Empresas Externas</strong></td>
                <td class="num"><strong>${formatearNumero(resumen.totalTareasExternas)}</strong></td>
                <td>
                  <div class="barra-progreso-celda">
                    <div class="barra-track">
                      <div class="barra-fill ${resumen.porcentajeExternas > 25 ? 'barra-fill-alerta' : 'barra-fill-neutral'}" style="width: ${resumen.porcentajeExternas}%;"></div>
                    </div>
                    <span class="num">${formatearNumero(resumen.porcentajeExternas, 1)}%</span>
                  </div>
                </td>
                <td><span class="badge ${resumen.porcentajeExternas > 25 ? 'badge-atencion' : 'badge-trivial'}">${resumen.porcentajeExternas > 25 ? 'Dependencia' : 'Equilibrado'}</span></td>
              </tr>
              <tr class="fila-total">
                <td>Total Tareas Pendientes</td>
                <td class="num">${formatearNumero(resumen.totalTareas)}</td>
                <td colspan="2"><span class="txt-secundario">100% tareas en curso o por iniciar</span></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      <!-- Especialidades de Técnicos Propios -->
      <div>
        <div class="seccion-header">
          <h2 class="seccion-titulo">
            <span class="seccion-indicador">05</span>
            Especialidades (Técnicos Propios)
          </h2>
          <span class="seccion-subtitulo">Distribución interna instalada</span>
        </div>
        <div class="tabla-card">
          <table>
            <thead>
              <tr>
                <th>Especialidad</th>
                <th class="num">Tareas</th>
                <th>Distribución</th>
              </tr>
            </thead>
            <tbody>
              ${
                especialidadesCarga.length === 0
                  ? '<tr><td colspan="3" style="text-align: center; color: #718096; padding: 12px;">Sin tareas de técnicos propios en el período</td></tr>'
                  : especialidadesCarga
                      .slice(0, 5)
                      .map((esp) => {
                        const pctBarra = Math.round((esp.cantidadTareas / maxTareasEsp) * 100);
                        return `
                  <tr>
                    <td><strong>${esp.nombre}</strong></td>
                    <td class="num">${formatearNumero(esp.cantidadTareas)}</td>
                    <td>
                      <div class="barra-progreso-celda">
                        <div class="barra-track">
                          <div class="barra-fill" style="width: ${pctBarra}%;"></div>
                        </div>
                        <span class="num" style="min-width: 32px;">${formatearNumero(esp.porcentaje, 1)}%</span>
                      </div>
                    </td>
                  </tr>
                `;
                      })
                      .join('')
              }
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- 5. Diagnóstico Ejecutivo y Plan de Acción Estratégico (2x2) -->
    <div class="seccion">
      <div class="seccion-header">
        <h2 class="seccion-titulo">
          <span class="seccion-indicador">06</span>
          Diagnóstico y Plan de Acción Estratégico
        </h2>
        <span class="seccion-subtitulo">Recomendaciones prioritarias para la toma de decisiones</span>
      </div>
      <div class="grid-recomendaciones">
        <!-- 1. Activos Críticos -->
        <div class="card-recomendacion ${equiposCriticos.length > 0 && equiposCriticos[0].cantidadFallas >= 3 ? 'critico' : ''}">
          <div class="rec-header">
            <span class="rec-icono">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="2" y="2" width="20" height="8" rx="2" ry="2"></rect>
                <rect x="2" y="14" width="20" height="8" rx="2" ry="2"></rect>
                <line x1="6" y1="6" x2="6.01" y2="6"></line>
                <line x1="6" y1="18" x2="6.01" y2="18"></line>
              </svg>
            </span>
            <span>Activos Críticos & Confiabilidad</span>
          </div>
          <p class="rec-texto">
            ${
              equiposCriticos.length > 0
                ? `El activo <strong>${equiposCriticos[0].nombre}</strong> encabeza los incidentes con <strong>${equiposCriticos[0].cantidadFallas} fallas</strong> registradas en el período evaluado.`
                : 'No se detecta concentración anómala de averías en activos individuales.'
            }
          </p>
          <div class="rec-accion">
            <span>➜</span> ${equiposCriticos.length > 0 ? 'Programar parada técnica y evaluar costo-beneficio de reemplazo.' : 'Mantener monitoreo periódico regular.'}
          </div>
        </div>

        <!-- 2. Pareto de Fallas -->
        <div class="card-recomendacion">
          <div class="rec-header">
            <span class="rec-icono">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <circle cx="12" cy="12" r="6"></circle>
                <circle cx="12" cy="12" r="2"></circle>
              </svg>
            </span>
            <span>Foco Preventivo (Regla 80/20)</span>
          </div>
          <p class="rec-texto">
            ${
              fallasPareto.filter((f) => f.esVital).length > 0
                ? `Las fallas <strong>${fallasPareto.filter((f) => f.esVital).map((f) => f.nombre).join(', ')}</strong> componen el 80% de los incidentes correctivos.`
                : 'La distribución de causas raíz es homogénea sin concentración crítica.'
            }
          </p>
          <div class="rec-accion">
            <span>➜</span> Estandarizar tareas preventivas específicas para mitigar las fallas vitales identificadas.
          </div>
        </div>

        <!-- 3. Tercerización -->
        <div class="card-recomendacion ${resumen.porcentajeExternas > 25 ? 'critico' : ''}">
          <div class="rec-header">
            <span class="rec-icono">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"></path>
                <circle cx="9" cy="7" r="4"></circle>
                <path d="M23 21v-2a4 4 0 0 0-3-3.87"></path>
                <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
              </svg>
            </span>
            <span>Capacidad y Tercerización (${formatearNumero(resumen.porcentajeExternas, 1)}%)</span>
          </div>
          <p class="rec-texto">
            ${
              resumen.porcentajeExternas > 25
                ? 'El nivel de derivación a proveedores externos supera el 25% del total de tareas, incrementando los costos operativos variables.'
                : 'La relación entre técnicos internos y proveedores externos se mantiene en parámetros eficientes de balance.'
            }
          </p>
          <div class="rec-accion">
            <span>➜</span> ${resumen.porcentajeExternas > 25 ? 'Evaluar incorporación de cuadrilla en las especialidades con mayor volumen derivado.' : 'Mantener los acuerdos y contratos vigentes sin modificaciones.'}
          </div>
        </div>

        <!-- 4. Backlog y Plazos Operativos -->
        <div class="card-recomendacion ${alertas.orDemoradasMasDe7Dias > 0 ? 'critico' : ''}">
          <div class="rec-header">
            <span class="rec-icono">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
              </svg>
            </span>
            <span>Backlog y Plazos Operativos</span>
          </div>
          <p class="rec-texto">
            Se contabilizan <strong>${alertas.ticketsSinOR} tickets</strong> pendientes de vinculación a OR y <strong>${alertas.orDemoradasMasDe7Dias} órdenes</strong> abiertas con más de 7 días de demora.
          </p>
          <div class="rec-accion">
            <span>➜</span> Priorizar asignación inmediata a órdenes demoradas para reducir backlog.
          </div>
        </div>
      </div>

      <!-- Resumen de Alertas Operativas -->
      <div class="alertas-fila">
        <div class="alerta-pill">
          <span class="alerta-pill-num ${alertas.ticketsSinOR > 0 ? 'alerta' : ''}">${alertas.ticketsSinOR}</span>
          <span>Tickets sin OR asignada</span>
        </div>
        <div class="alerta-pill">
          <span class="alerta-pill-num ${alertas.orDemoradasMasDe7Dias > 0 ? 'alerta' : ''}">${alertas.orDemoradasMasDe7Dias}</span>
          <span>OR demoradas (> 7 días)</span>
        </div>
        <div class="alerta-pill">
          <span class="alerta-pill-num">${alertas.preventivosProximos7Dias}</span>
          <span>Preventivos en 7 días</span>
        </div>
        <div class="alerta-pill">
          <span class="alerta-pill-num ${alertas.equiposGarantiaVencida > 0 ? 'alerta' : ''}">${alertas.equiposGarantiaVencida}</span>
          <span>Garantías vencidas</span>
        </div>
      </div>
    </div>

    <!-- Pie Oficial -->
    <footer class="footer">
      <div>
        <span class="footer-marca">PRISMA</span> · Plataforma Integral de Mantenimiento · Confidencial
      </div>
      <div>
        Documento oficial generado para auditoría y comités directivos de operaciones
      </div>
    </footer>
  </div>
</body>
</html>
`;

  // Abrir ventana dedicada para previsualización e impresión
  const ventanaImpresion = window.open('', '_blank', 'width=1100,height=920');
  if (ventanaImpresion) {
    ventanaImpresion.document.open();
    ventanaImpresion.document.write(contenidoHTML);
    ventanaImpresion.document.close();
  } else {
    // Si la ventana emergente fue bloqueada por el navegador, usar un iframe seguro
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const docIframe = iframe.contentWindow?.document;
    if (docIframe) {
      docIframe.open();
      docIframe.write(contenidoHTML);
      docIframe.close();
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 2000);
      }, 500);
    }
  }
}
