// Generador de Informes Ejecutivos de Analítica en PDF (A4 - 2 páginas por vista)
// Basado en el diseño ejecutivo clean de docs/informes-analitica.html
// e incorpora la identidad de la empresa (nombre y logo si está cargado; si no tiene logo, muestra solo el nombre).

import {
  DatosAnaliticaProcesados,
  PeriodoMeses,
  RangoFechaPersonalizado,
  VistaActivaAnalitica,
} from "./tiposAnalitica";
import {
  META_RESOLUCION_DIAS,
  META_ATENCION_TICKET_HORAS,
} from "./calculosAnalitica";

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
  "#2a7f7b",
  "#c4552d",
  "#2f6fd0",
  "#d99a1e",
  "#7b4bc9",
  "#5f7a7c",
];

function esc(texto: string | number | null | undefined): string {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function fmt(valor: number, decimales = 0): string {
  return Number(valor || 0).toLocaleString("es-AR", {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

// =============================================================
// Componentes y Gráficos Visuales (HTML/CSS matching mock)
// =============================================================

function renderCabecera1(params: {
  nombreEmpresa: string;
  logoEmpresaUrl: string | null;
  titulo: string;
  periodoTexto: string;
  rangoMeses: string;
  filtrosTexto: string;
  fechaStr: string;
}): string {
  const {
    nombreEmpresa,
    logoEmpresaUrl,
    titulo,
    periodoTexto,
    rangoMeses,
    filtrosTexto,
    fechaStr,
  } = params;

  const logoHtml = logoEmpresaUrl
    ? `<div class="lo"><img src="${esc(logoEmpresaUrl)}" alt="${esc(nombreEmpresa)}" crossorigin="anonymous" /></div>`
    : "";

  return `
    <div class="hd">
      <div>
        <div class="id">
          ${logoHtml}
          <div>
            <b>${esc(nombreEmpresa)}</b>
          </div>
        </div>
        <h1>${esc(titulo)}</h1>
        <p>Período: <b>${esc(periodoTexto)}</b> (${esc(rangoMeses)}) · ${esc(filtrosTexto)}</p>
      </div>
      <div class="r">
        <small>${esc(fechaStr)}</small>
      </div>
    </div>
  `;
}

function renderCabecera2(params: {
  nombreEmpresa: string;
  titulo: string;
  periodoTexto: string;
  rangoMeses: string;
}): string {
  const { nombreEmpresa, titulo, periodoTexto, rangoMeses } = params;
  return `
    <div class="hd2">
      <div><b>${esc(nombreEmpresa)}</b> · ${esc(titulo)} · continuación</div>
      <div>Período: ${esc(periodoTexto)} (${esc(rangoMeses)})</div>
    </div>
  `;
}

function renderPie(
  nombreEmpresa: string,
  nombreInforme: string,
  pagina: number,
): string {
  return `
    <div class="ft">
      <span>${esc(nombreEmpresa)} · ${esc(nombreInforme)}</span>
      <span>Página ${pagina} de 2</span>
    </div>
  `;
}

function renderKpiCard(
  label: string,
  valor: string,
  unidad: string,
  chipText: string,
  chipClass = "",
): string {
  return `
    <div class="kpi">
      <div class="kl">${esc(label)}</div>
      <div class="kv">${esc(valor)}<small>${esc(unidad)}</small></div>
      <span class="chip ${chipClass}">${esc(chipText)}</span>
    </div>
  `;
}

function renderCard(
  titulo: string,
  subtitulo: string,
  contenido: string,
  claseExtra = "",
): string {
  return `
    <div class="ch ${claseExtra}">
      <h3>${esc(titulo)}</h3>
      <p>${esc(subtitulo)}</p>
      ${contenido}
    </div>
  `;
}

interface ColumnaBarraVertical {
  valores: number[];
  color: (val: number) => string;
}

function renderBarrasVerticales(
  etiquetas: string[],
  columnas: ColumnaBarraVertical[],
  opciones: {
    max?: number;
    meta?: number;
    metaLabel?: string;
    formatearValor?: (val: number) => string;
    ocultarValor?: boolean;
  } = {},
): string {
  if (!etiquetas.length) {
    return '<div class="nt" style="padding:20px 0;text-align:center">Sin datos en el período</div>';
  }

  const maxVal =
    opciones.max ||
    Math.max(...columnas.flatMap((c) => c.valores), opciones.meta || 0, 1);

  const columnasHtml = etiquetas
    .map((etiqueta, i) => {
      const barras = columnas
        .map((c) => {
          const val = c.valores[i] || 0;
          const h = (val / maxVal) * 100;
          const bg = c.color(val);
          const txt =
            opciones.ocultarValor || !val
              ? ""
              : `<u>${opciones.formatearValor ? opciones.formatearValor(val) : val}</u>`;
          return `<i style="height:${Math.max(h, 1.5).toFixed(1)}%;background:${bg}">${txt}</i>`;
        })
        .join("");

      return `
        <div class="vc">
          ${barras}
          <span>${esc(etiqueta)}</span>
        </div>
      `;
    })
    .join("");

  const metaHtml = opciones.meta
    ? `<div class="mt" style="bottom:${((opciones.meta / maxVal) * 100).toFixed(1)}%">${esc(opciones.metaLabel || "")}</div>`
    : "";

  return `
    <div class="vb">
      ${columnasHtml}
      ${metaHtml}
    </div>
  `;
}

function renderBarrasHorizontales(
  filas: [nombre: string, subtexto: string, valor: number, color?: string][],
  formatearValor: (val: number) => string = (v) => String(v),
): string {
  if (!filas.length) {
    return '<div class="nt" style="padding:16px 0;text-align:center">Sin datos en el período</div>';
  }

  const maxVal = Math.max(...filas.map((r) => r[2]), 1);

  const filasHtml = filas
    .map((r) => {
      const w = Math.max((r[2] / maxVal) * 100, 2);
      const bg = r[3] || "var(--teal)";
      return `
        <div class="hr">
          <div>${esc(r[0])}${r[1] ? `<em>${esc(r[1])}</em>` : ""}</div>
          <div class="tr"><i style="width:${w.toFixed(1)}%;background:${bg}"></i></div>
          <b>${esc(formatearValor(r[2]))}</b>
        </div>
      `;
    })
    .join("");

  return `<div class="hb">${filasHtml}</div>`;
}

function renderDonut(
  partes: [nombre: string, valor: number, color: string][],
  centroTexto: string,
  centroSub: string,
): string {
  const total = partes.reduce((acc, p) => acc + p[1], 0);
  if (!partes.length || total === 0) {
    return '<div class="nt" style="padding:16px 0;text-align:center">Sin datos en el período</div>';
  }

  let acum = 0;
  const gradient = partes
    .map((p) => {
      const start = acum;
      acum += (p[1] / total) * 100;
      return `${p[2]} ${start.toFixed(2)}% ${acum.toFixed(2)}%`;
    })
    .join(", ");

  const leyenda = partes
    .map((p) => {
      const pct = (p[1] / total) * 100;
      return `
        <div>
          <span><i style="background:${p[2]}"></i>${esc(p[0])}</span>
          <b>${fmt(pct, 1)}%</b>
        </div>
      `;
    })
    .join("");

  return `
    <div class="dn">
      <div class="dc" style="background:conic-gradient(${gradient})">
        <div><span>${esc(centroTexto)}<small>${esc(centroSub)}</small></span></div>
      </div>
      <div class="dl">${leyenda}</div>
    </div>
  `;
}

// =============================================================
// REPORTE 1: MANTENIMIENTOS Y EQUIPOS (2 Páginas A4)
// =============================================================

function construirInformeMantenimientos(params: {
  datos: DatosAnaliticaProcesados;
  nombreEmpresa: string;
  logoEmpresaUrl: string | null;
  periodoTexto: string;
  rangoMeses: string;
  filtrosTexto: string;
  fechaStr: string;
}): string {
  const {
    datos,
    nombreEmpresa,
    logoEmpresaUrl,
    periodoTexto,
    rangoMeses,
    filtrosTexto,
    fechaStr,
  } = params;

  const { resumen, seriesMensuales, equiposCriticos, fallasPareto, alertas } =
    datos;

  // Diagnóstico
  const cumpleAtencion =
    resumen.ticketsVinculadosPeriodo === 0 ||
    resumen.promedioAtencionTicketHoras <= META_ATENCION_TICKET_HORAS;
  const cumpleCierre =
    resumen.totalOrFinalizadas === 0 ||
    resumen.promedioResolucionDias <= META_RESOLUCION_DIAS;
  const operacionOk = cumpleAtencion && cumpleCierre;

  // Chips KPI 1 y 2
  const chipAtencion =
    resumen.ticketsVinculadosPeriodo === 0
      ? "Sin datos"
      : cumpleAtencion
        ? `Meta ≤ ${META_ATENCION_TICKET_HORAS} h · cumple`
        : `Meta ≤ ${META_ATENCION_TICKET_HORAS} h · desvío`;
  const claseAtencion =
    cumpleAtencion && resumen.ticketsVinculadosPeriodo > 0
      ? "g"
      : !cumpleAtencion
        ? "w"
        : "";

  const chipCierre =
    resumen.totalOrFinalizadas === 0
      ? "Sin cierres"
      : cumpleCierre
        ? `Meta ≤ ${META_RESOLUCION_DIAS} d · cumple`
        : `Meta ≤ ${META_RESOLUCION_DIAS} d · desvío`;
  const claseCierre =
    cumpleCierre && resumen.totalOrFinalizadas > 0
      ? "g"
      : !cumpleCierre
        ? "w"
        : "";

  // Gráfico 1: Flujo de órdenes
  const etiquetasMeses = seriesMensuales.map((m) => m.etiquetaMes);
  const abiertasValores = seriesMensuales.map((m) => m.orCreadas);
  const finalizadasValores = seriesMensuales.map((m) => m.orFinalizadas);

  const graficoFlujoHtml =
    renderBarrasVerticales(
      etiquetasMeses,
      [
        { valores: abiertasValores, color: () => "var(--teal)" },
        { valores: finalizadasValores, color: () => "var(--t2)" },
      ],
      {
        formatearValor: (v) => String(v),
      },
    ) +
    `<div class="lg"><span><i style="background:var(--teal)"></i>Abiertas</span><span><i style="background:var(--t2)"></i>Finalizadas</span></div>`;

  // Gráfico 2: Tiempo de atención de tickets
  const atencionValores = seriesMensuales.map(
    (m) => m.tiempoPromedioAtencionTicketHoras,
  );
  const maxAtencion = Math.max(
    ...atencionValores,
    META_ATENCION_TICKET_HORAS + 4,
    1,
  );
  const graficoAtencionHtml = renderBarrasVerticales(
    etiquetasMeses,
    [
      {
        valores: atencionValores,
        color: (v) =>
          v > META_ATENCION_TICKET_HORAS ? "var(--warn)" : "var(--teal)",
      },
    ],
    {
      max: maxAtencion,
      meta: META_ATENCION_TICKET_HORAS,
      metaLabel: `Meta ${META_ATENCION_TICKET_HORAS} h`,
      formatearValor: (v) => `${fmt(v, 1)} h`,
    },
  );

  // Gráfico 3: Tiempo de cierre de OR
  const cierreValores = seriesMensuales.map(
    (m) => m.tiempoPromedioResolucionDias,
  );
  const maxCierre = Math.max(...cierreValores, META_RESOLUCION_DIAS + 2, 1);
  const graficoCierreHtml = renderBarrasVerticales(
    etiquetasMeses,
    [
      {
        valores: cierreValores,
        color: (v) =>
          v > META_RESOLUCION_DIAS ? "var(--warn)" : "var(--teal)",
      },
    ],
    {
      max: maxCierre,
      meta: META_RESOLUCION_DIAS,
      metaLabel: `Meta ${META_RESOLUCION_DIAS} d`,
      formatearValor: (v) => `${fmt(v, 1)} d`,
    },
  );

  // Gráfico 4: Equipos con más fallas
  const topEquipos = equiposCriticos.slice(0, 6);
  const sumFallasTop6 = topEquipos.reduce(
    (acc, e) => acc + e.cantidadFallas,
    0,
  );
  const pctFallasTop6 =
    resumen.totalFallasPeriodo > 0
      ? fmt((sumFallasTop6 / resumen.totalFallasPeriodo) * 100, 1)
      : "0";

  const filasEquipos: [string, string, number, string][] = topEquipos.map(
    (e, idx) => [
      e.nombre,
      e.tipoEquipo,
      e.cantidadFallas,
      idx === 0 ? "var(--warn)" : "var(--teal)",
    ],
  );
  const graficoEquiposHtml =
    renderBarrasHorizontales(filasEquipos, (v) => String(v)) +
    (topEquipos.length > 0
      ? `<p class="nt" style="margin-top:9px">Estos ${topEquipos.length} equipos suman ${sumFallasTop6} de las ${resumen.totalFallasPeriodo} fallas (${pctFallasTop6} %).</p>`
      : "");

  // Gráfico 5: Fallas más frecuentes (Pareto)
  const topFallas = fallasPareto.slice(0, 6);
  const filasFallas: [string, string, number, string][] = topFallas.map((f) => [
    f.nombre,
    `${fmt(f.porcentaje, 1)} % del total`,
    f.casos,
    f.esVital ? "var(--warn)" : "var(--teal)",
  ]);
  const graficoFallasHtml = renderBarrasHorizontales(filasFallas, (v) =>
    String(v),
  );

  // Tabla mensual
  const filasMensuales = seriesMensuales
    .map((m) => {
      const alertaAtencion =
        m.ticketsAtendidos > 0 &&
        m.tiempoPromedioAtencionTicketHoras > META_ATENCION_TICKET_HORAS;
      const alertaCierre =
        m.orFinalizadas > 0 &&
        m.tiempoPromedioResolucionDias > META_RESOLUCION_DIAS;
      return `
        <tr>
          <td>${esc(m.etiquetaMes)}</td>
          <td class="n">${m.ticketsCreados}</td>
          <td class="n">${m.orCreadas}</td>
          <td class="n">${m.orFinalizadas}</td>
          <td class="n" style="color:${alertaAtencion ? "var(--warn)" : "inherit"}">${
            m.ticketsAtendidos > 0
              ? `${fmt(m.tiempoPromedioAtencionTicketHoras, 1)} h`
              : "—"
          }</td>
          <td class="n" style="color:${alertaCierre ? "var(--warn)" : "inherit"}">${
            m.orFinalizadas > 0
              ? `${fmt(m.tiempoPromedioResolucionDias, 1)} d`
              : "—"
          }</td>
        </tr>
      `;
    })
    .join("");

  return `
    <!-- PÁGINA 1: MANTENIMIENTOS Y EQUIPOS -->
    <section class="pg">
      ${renderCabecera1({
        nombreEmpresa,
        logoEmpresaUrl,
        titulo: "Informe ejecutivo de mantenimientos y equipos",
        periodoTexto,
        rangoMeses,
        filtrosTexto,
        fechaStr,
      })}

      <div class="ok ${operacionOk ? "" : "warn"}">
        Se abrieron ${resumen.totalOrCreadas} OR y se finalizaron ${resumen.totalOrFinalizadas} (${
          resumen.totalOrCorrectivasFinalizadas
        } correctivas, ${resumen.totalOrPreventivasFinalizadas} preventivas). ${
          operacionOk
            ? "Los dos tiempos de servicio cumplen su meta."
            : `Tasa de resolución del ${fmt(resumen.tasaCierreOR)}%.`
        }
      </div>

      <div class="k4">
        ${renderKpiCard(
          "Atención de tickets",
          resumen.ticketsVinculadosPeriodo > 0
            ? fmt(resumen.promedioAtencionTicketHoras, 1)
            : "—",
          resumen.ticketsVinculadosPeriodo > 0 ? "h prom." : "",
          chipAtencion,
          claseAtencion,
        )}
        ${renderKpiCard(
          "Cierre de órdenes",
          resumen.totalOrFinalizadas > 0
            ? fmt(resumen.promedioResolucionDias, 1)
            : "—",
          resumen.totalOrFinalizadas > 0 ? "días prom." : "",
          chipCierre,
          claseCierre,
        )}
        ${renderKpiCard(
          "Tasa de cierre de OR",
          `${fmt(resumen.tasaCierreOR)}%`,
          `(${resumen.totalOrFinalizadas} de ${resumen.totalOrCreadas})`,
          chipCierre,
          claseCierre,
        )}
        ${renderKpiCard(
          "Tickets atendidos",
          `${fmt(resumen.tasaTicketsAtendidos)}%`,
          `(${resumen.ticketsAtendidosPeriodo} de ${resumen.totalTicketsCreados})`,
          "En el período",
        )}
      </div>

      ${renderCard(
        "Flujo de órdenes: creadas vs. finalizadas",
        "Órdenes de trabajo abiertas y cerradas en cada mes del período",
        graficoFlujoHtml,
      )}

      <div class="g2">
        ${renderCard(
          "Tiempo de atención de tickets",
          `Horas desde la creación del ticket hasta el alta de su OR (meta ≤ ${META_ATENCION_TICKET_HORAS} h)`,
          graficoAtencionHtml,
        )}
        ${renderCard(
          "Tiempo de resolución de órdenes",
          `Días promedio desde el alta hasta la finalización de la OR (meta ≤ ${META_RESOLUCION_DIAS} d)`,
          graficoCierreHtml,
        )}
      </div>

      <div class="st">
        <div class="${alertas.ticketsSinOR > 0 ? "w" : ""}">
          <b>${alertas.ticketsSinOR}</b>Tickets pendientes sin OR vinculada
        </div>
        <div>
          <b>${alertas.preventivosProximos7Dias}</b>Preventivos en los próximos 7 días
        </div>
        <div>
          <b>${alertas.equiposGarantiaVencida}</b>Equipos con garantía vencida
        </div>
        <div class="${alertas.orPreventivasPendientes > 0 ? "w" : ""}">
          <b>${alertas.orPreventivasPendientes}</b>OR preventivas pendientes
        </div>
        <div class="${alertas.orEnRevision > 0 ? "w" : ""}">
          <b>${alertas.orEnRevision}</b>OR en revisión
        </div>
        <div class="${alertas.orPrioridadAltaAbiertas > 0 ? "w" : ""}">
          <b>${alertas.orPrioridadAltaAbiertas}</b>OR abiertas con prioridad alta
        </div>
      </div>

      ${renderPie(nombreEmpresa, "Informe de mantenimientos y equipos", 1)}
    </section>

    <!-- PÁGINA 2: MANTENIMIENTOS Y EQUIPOS -->
    <section class="pg">
      ${renderCabecera2({
        nombreEmpresa,
        titulo: "Informe de mantenimientos y equipos",
        periodoTexto,
        rangoMeses,
      })}

      <div class="g2">
        ${renderCard(
          "Equipos con más fallas",
          "Activos con más incidentes en el período",
          graficoEquiposHtml,
        )}
        ${renderCard(
          "Fallas más frecuentes (Pareto)",
          `Causas raíz de los ${resumen.totalFallasPeriodo} incidentes registrados en el período`,
          graficoFallasHtml,
        )}
      </div>

      ${renderCard(
        "Desglose mensual de actividad",
        "Los tickets no equivalen a las OR: una orden de reparación puede agrupar múltiples tickets.",
        `<table>
          <thead>
            <tr>
              <th>Mes</th>
              <th class="n">Tickets creados</th>
              <th class="n">OR abiertas</th>
              <th class="n">OR finalizadas</th>
              <th class="n">Atención (meta ≤ ${META_ATENCION_TICKET_HORAS} h)</th>
              <th class="n">Cierre (meta ≤ ${META_RESOLUCION_DIAS} d)</th>
            </tr>
          </thead>
          <tbody>
            ${filasMensuales || '<tr><td colspan="6" class="nt" style="text-align:center">Sin datos de actividad en el período</td></tr>'}
          </tbody>
        </table>
        <p class="nt" style="margin:8px 0 0">* Los valores en terracota indican desvíos respecto de las metas operativas.</p>`,
      )}

      ${renderPie(nombreEmpresa, "Informe de mantenimientos y equipos", 2)}
    </section>
  `;
}

// =============================================================
// REPORTE 2: DESEMPEÑO DE TÉCNICOS (2 Páginas A4)
// =============================================================

function construirInformeTecnicos(params: {
  datos: DatosAnaliticaProcesados;
  nombreEmpresa: string;
  logoEmpresaUrl: string | null;
  periodoTexto: string;
  rangoMeses: string;
  filtrosTexto: string;
  fechaStr: string;
}): string {
  const {
    datos,
    nombreEmpresa,
    logoEmpresaUrl,
    periodoTexto,
    rangoMeses,
    filtrosTexto,
    fechaStr,
  } = params;

  const {
    resumenTecnicos,
    resumenTareas,
    rankingTecnicos,
    tareasMasLentas,
    especialidadesCarga,
  } = datos;

  const cumplimientoAlto = resumenTecnicos.tasaCumplimientoTecnicos >= 80;

  // Gráfico 1: Carga por técnico (Horizontal stacked bars)
  const tecnicosCarga = [...rankingTecnicos]
    .filter((t) => t.tareasAsignadasPeriodo > 0)
    .sort((a, b) => b.tareasAsignadasPeriodo - a.tareasAsignadasPeriodo)
    .slice(0, 6);

  const maxCarga = Math.max(
    ...tecnicosCarga.map((t) => t.tareasAsignadasPeriodo),
    1,
  );
  const filasCargaHtml = tecnicosCarga
    .map((t) => {
      const wComp = (t.tareasCompletadasPeriodo / maxCarga) * 100;
      const wPend = (t.tareasEnCursoPeriodo / maxCarga) * 100;
      return `
        <div class="hr">
          <div>${esc(t.nombre)}</div>
          <div class="tr" style="display:flex">
            <i style="width:${wComp.toFixed(1)}%;background:var(--teal);border-radius:${
              wPend > 0 ? "4px 0 0 4px" : "4px"
            }"></i>
            ${
              wPend > 0
                ? `<i style="width:${wPend.toFixed(1)}%;background:var(--warn);border-radius:${
                    wComp > 0 ? "0 4px 4px 0" : "4px"
                  }"></i>`
                : ""
            }
          </div>
          <b>${t.tareasAsignadasPeriodo}</b>
        </div>
      `;
    })
    .join("");

  const graficoCargaHtml =
    filasCargaHtml.length > 0
      ? `<div class="hb">${filasCargaHtml}</div>
         <div class="lg" style="margin-top:10px">
           <span><i style="background:var(--teal)"></i>Completadas</span>
           <span><i style="background:var(--warn)"></i>Pendientes</span>
         </div>`
      : '<div class="nt" style="padding:16px 0;text-align:center">Sin tareas asignadas a técnicos en el período</div>';

  // Gráfico 2: Tiempo por tipo de tarea
  const mediaGeneralTarea = resumenTareas.tiempoPromedioTareaHoras;
  const filasTareasLentas: [string, string, number, string][] = tareasMasLentas
    .slice(0, 6)
    .map((t) => [
      t.nombre,
      "",
      t.horasPromedio,
      mediaGeneralTarea > 0 && t.horasPromedio > mediaGeneralTarea * 1.2
        ? "var(--warn)"
        : "var(--teal)",
    ]);
  const graficoTareasHtml = renderBarrasHorizontales(
    filasTareasLentas,
    (v) => `${fmt(v, 1)} h`,
  );

  // Gráfico 3: Donut Especialidades
  const totalTareasEsp = especialidadesCarga.reduce(
    (acc, e) => acc + e.cantidadTareas,
    0,
  );
  const partesEsp: [string, number, string][] = especialidadesCarga.map(
    (e, idx) => [
      e.nombre,
      e.cantidadTareas,
      PALETA_ESPECIALIDADES_PDF[idx % PALETA_ESPECIALIDADES_PDF.length],
    ],
  );
  const graficoDonutEspHtml = renderDonut(
    partesEsp,
    String(totalTareasEsp),
    "tareas",
  );

  // Gráfico 4: Donut Tercerización
  const partesEjec: [string, number, string][] = [
    [
      "Técnicos internos",
      resumenTecnicos.totalTareasTecnicosPeriodo,
      "var(--teal)",
    ],
    [
      "Empresas externas",
      resumenTecnicos.totalTareasExternasPeriodo || 0.0001,
      "var(--warn)",
    ],
  ];
  const graficoDonutTercHtml = renderDonut(
    partesEjec,
    `${fmt(resumenTecnicos.porcentajeTecnicosPeriodo, 0)}%`,
    "internos",
  );

  // Tabla Página 2: Ranking de técnicos
  const filasRankingTec = rankingTecnicos
    .slice(0, 10)
    .map((t, i) => {
      const espChips =
        t.especialidades.length > 0
          ? t.especialidades
              .map((s) => `<span class="sp">${esc(s)}</span>`)
              .join("")
          : '<span class="sp">General</span>';
      const c = t.tareasAsignadasPeriodo > 0 ? t.tasaCumplimiento : null;
      const chipClass =
        c !== null && c >= 90 ? "g" : c !== null && c < 80 ? "w" : "";
      return `
        <tr>
          <td>${i + 1}</td>
          <td><b>${esc(t.nombre)}</b><br><span class="nt">Legajo #${t.legajo}</span></td>
          <td>${espChips}</td>
          <td class="n">${t.horasPromedioTarea > 0 ? `${fmt(t.horasPromedioTarea, 1)} h` : "Sin tiempos"}</td>
          <td class="n">${t.conteoTareasConDemoraInicio > 0 ? `${fmt(t.horasPromedioDemoraInicio, 1)} h` : "—"}</td>
          <td class="n">${c !== null ? `<span class="chip ${chipClass}">${c}%</span>` : "—"}</td>
          <td class="n">${t.tareasCompletadasPeriodo} / ${t.tareasAsignadasPeriodo}</td>
          <td class="n">${t.tareasEnCursoPeriodo}</td>
        </tr>
      `;
    })
    .join("");

  // Tabla Página 2: Resumen por especialidad
  const filasEspResumen = especialidadesCarga
    .slice(0, 6)
    .map((e, idx) => {
      const color =
        PALETA_ESPECIALIDADES_PDF[idx % PALETA_ESPECIALIDADES_PDF.length];
      const pct =
        totalTareasEsp > 0
          ? fmt((e.cantidadTareas / totalTareasEsp) * 100, 1)
          : "0";
      return `
        <tr>
          <td><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${color};margin-right:7px"></i>${esc(
            e.nombre,
          )}</td>
          <td class="n">${e.cantidadTareas}</td>
          <td class="n">${pct}%</td>
          <td class="n">${e.tareasCompletadas}</td>
          <td class="n">${e.tareasPendientes}</td>
          <td class="n">${e.horasPromedio > 0 ? `${fmt(e.horasPromedio, 1)} h` : "—"}</td>
        </tr>
      `;
    })
    .join("");

  return `
    <!-- PÁGINA 1: DESEMPEÑO DE TÉCNICOS -->
    <section class="pg">
      ${renderCabecera1({
        nombreEmpresa,
        logoEmpresaUrl,
        titulo: "Informe ejecutivo de desempeño de técnicos",
        periodoTexto,
        rangoMeses,
        filtrosTexto,
        fechaStr,
      })}

      <div class="ok ${cumplimientoAlto ? "" : "warn"}">
        De ${resumenTecnicos.totalTecnicosPlantel} técnicos activos, ${
          resumenTecnicos.tecnicosConActividad
        } tuvieron asignaciones. Se completaron ${resumenTecnicos.tareasCompletadasTecnicosPeriodo} de ${
          resumenTecnicos.totalTareasTecnicosPeriodo
        } tareas (${resumenTecnicos.tasaCumplimientoTecnicos}%).
      </div>

      <div class="k4">
        ${renderKpiCard(
          "Tiempo por tarea",
          resumenTecnicos.promedioHorasTecnicos > 0
            ? fmt(resumenTecnicos.promedioHorasTecnicos, 1)
            : "—",
          resumenTecnicos.promedioHorasTecnicos > 0 ? "h / tarea" : "",
          "Media general",
        )}
        ${renderKpiCard(
          "Tareas suspendidas",
          fmt(resumenTecnicos.tareasSuspendidasTecnicosPeriodo),
          "tareas",
          "Con suspensiones",
        )}
        ${renderKpiCard(
          "Tercerización",
          fmt(resumenTecnicos.porcentajeExternasPeriodo, 1),
          "% externas",
          `${resumenTecnicos.totalTareasExternasPeriodo} tareas a externos`,
        )}
        ${renderKpiCard(
          "Cumplimiento",
          `${resumenTecnicos.tasaCumplimientoTecnicos}%`,
          `(${resumenTecnicos.tareasCompletadasTecnicosPeriodo} de ${resumenTecnicos.totalTareasTecnicosPeriodo})`,
          cumplimientoAlto ? "g" : "w",
        )}
      </div>

      <div class="g2">
        ${renderCard("Carga por técnico", "Tareas asignadas: completadas y pendientes", graficoCargaHtml)}
        ${renderCard(
          "Tiempo por tarea genérica",
          `Horas reales promedio · media general ${fmt(mediaGeneralTarea, 1)} h`,
          graficoTareasHtml,
        )}
      </div>

      <div class="g2">
        ${renderCard(
          "Distribución por especialidad",
          `${totalTareasEsp} tareas asignadas`,
          graficoDonutEspHtml,
        )}
        ${renderCard(
          "Técnicos internos vs. empresas externas",
          "Quién ejecutó las tareas del período",
          graficoDonutTercHtml,
        )}
      </div>

      ${renderPie(nombreEmpresa, "Informe de desempeño de técnicos", 1)}
    </section>

    <!-- PÁGINA 2: DESEMPEÑO DE TÉCNICOS -->
    <section class="pg">
      ${renderCabecera2({
        nombreEmpresa,
        titulo: "Informe de desempeño de técnicos",
        periodoTexto,
        rangoMeses,
      })}

      ${renderCard(
        "Ranking de desempeño por técnico (Top 10)",
        "Completadas, pendientes, cumplimiento y tiempo por tarea · Hasta 10 técnicos",
        `<table>
          <thead>
            <tr>
              <th>#</th>
              <th>Técnico</th>
              <th>Especialidades</th>
              <th class="n">Tiempo por tarea</th>
              <th class="n">Demora en inicio</th>
              <th class="n">Cumplimiento</th>
              <th class="n">Completadas / asignadas</th>
              <th class="n">Pendientes</th>
            </tr>
          </thead>
          <tbody>
            ${filasRankingTec || '<tr><td colspan="8" class="nt" style="text-align:center">Sin datos de técnicos</td></tr>'}
          </tbody>
        </table>
        ${
          rankingTecnicos.length > 10
            ? `<div style="font-size:10.5px;color:var(--mut);margin-top:6px;text-align:right;">Mostrando los 10 primeros de ${rankingTecnicos.length} técnicos</div>`
            : ""
        }`,
      )}

      ${renderCard(
        "Resumen por especialidad",
        "Volumen, resolución y duración promedio por área técnica",
        `<table>
          <thead>
            <tr>
              <th>Especialidad</th>
              <th class="n">Asignadas</th>
              <th class="n">% del total</th>
              <th class="n">Completadas</th>
              <th class="n">Pendientes</th>
              <th class="n">Tiempo promedio</th>
            </tr>
          </thead>
          <tbody>
            ${filasEspResumen || '<tr><td colspan="6" class="nt" style="text-align:center">Sin datos de especialidades</td></tr>'}
          </tbody>
        </table>`,
      )}

      ${renderPie(nombreEmpresa, "Informe de desempeño de técnicos", 2)}
    </section>
  `;
}

// =============================================================
// FUNCIÓN PRINCIPAL EXPORTADA
// =============================================================

export function exportarInformeAnaliticaPDF(
  opciones: OpcionesInformePDF,
): void {
  const {
    datos,
    vistaActiva,
    periodo,
    rangoPersonalizado,
    nombreEmpresa,
    logoEmpresaUrl,
    filtrosAplicadosTexto,
  } = opciones;

  const { seriesMensuales } = datos;

  const ahora = new Date();
  const fechaStr = ahora.toLocaleDateString("es-AR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });

  const primerMes = seriesMensuales[0]?.etiquetaMes.replace("*", "") || "";
  const ultimoMes =
    seriesMensuales[seriesMensuales.length - 1]?.etiquetaMes.replace("*", "") ||
    "";
  const rangoMesesTexto =
    primerMes && ultimoMes && primerMes !== ultimoMes
      ? `${primerMes} – ${ultimoMes}`
      : primerMes || "Período actual";

  const periodoTexto =
    periodo === "personalizado" && rangoPersonalizado
      ? `${rangoPersonalizado.desde} a ${rangoPersonalizado.hasta}`
      : periodo === 1
        ? "Último mes"
        : `Últimos ${periodo} meses`;

  const nombreEmpresaFinal =
    nombreEmpresa && nombreEmpresa.trim().length > 0
      ? nombreEmpresa.trim()
      : "Empresa";
  const logoEmpresaFinal =
    logoEmpresaUrl && logoEmpresaUrl.trim().length > 0
      ? logoEmpresaUrl.trim()
      : null;

  const filtrosTextoFinal =
    filtrosAplicadosTexto && filtrosAplicadosTexto.trim().length > 0
      ? filtrosAplicadosTexto
      : "Sin filtros adicionales";

  const tituloDocumento =
    vistaActiva === "tecnicos"
      ? `Informe Desempeño de Técnicos - ${nombreEmpresaFinal} (${periodoTexto})`
      : `Informe Mantenimientos y Equipos - ${nombreEmpresaFinal} (${periodoTexto})`;

  const paginasHtml =
    vistaActiva === "tecnicos"
      ? construirInformeTecnicos({
          datos,
          nombreEmpresa: nombreEmpresaFinal,
          logoEmpresaUrl: logoEmpresaFinal,
          periodoTexto,
          rangoMeses: rangoMesesTexto,
          filtrosTexto: filtrosTextoFinal,
          fechaStr,
        })
      : construirInformeMantenimientos({
          datos,
          nombreEmpresa: nombreEmpresaFinal,
          logoEmpresaUrl: logoEmpresaFinal,
          periodoTexto,
          rangoMeses: rangoMesesTexto,
          filtrosTexto: filtrosTextoFinal,
          fechaStr,
        });

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${esc(tituloDocumento)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;500;600&display=swap" rel="stylesheet">
  <style>
    :root {
      --ink: #10282b;
      --mut: #5f7a7c;
      --teal: #2a7f7b;
      --t2: #8cc5c0;
      --warn: #c4552d;
      --ok: #2f8f5b;
      --line: #d6e4e3;
      --wash: #eef6f5;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    @page {
      size: A4;
      margin: 0;
    }
    body {
      background: #cdd8d7;
      color: var(--ink);
      font: 11px/1.4 Poppins, system-ui, sans-serif;
    }
    .pg {
      width: 210mm;
      height: 297mm;
      margin: 14px auto;
      background: #fff;
      padding: 11mm 12mm 18mm;
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
      gap: 11px;
      box-shadow: 0 4px 18px rgba(0, 0, 0, 0.12);
    }
    .hd {
      background: linear-gradient(120deg, #0c282c, #1d5c5b);
      color: #fff;
      border-radius: 10px;
      padding: 15px 18px;
      display: flex;
      justify-content: space-between;
      gap: 14px;
    }
    .hd b {
      font-size: 15px;
      font-weight: 600;
    }
    .hd h1 {
      font-size: 19px;
      font-weight: 600;
      margin: 10px 0 3px;
      line-height: 1.2;
    }
    .hd p b {
      font-size: inherit;
      font-weight: 600;
      color: #fff;
    }
    .hd .r small {
      white-space: nowrap;
    }
    .hd p, .hd small {
      color: #b8d6d3;
      font-size: 10px;
    }
    .hd .r {
      text-align: right;
      line-height: 1.6;
    }
    .lo {
      width: 38px;
      height: 38px;
      border-radius: 8px;
      background: #fff;
      flex: none;
      display: flex;
      align-items: center;
      justify-content: center;
      overflow: hidden;
      padding: 2px;
    }
    .lo img {
      max-width: 100%;
      max-height: 100%;
      object-fit: contain;
    }
    .id {
      display: flex;
      gap: 11px;
      align-items: center;
    }
    .ls {
      list-style: none;
      display: grid;
      gap: 7px;
      padding: 0;
    }
    .ls li {
      padding-left: 14px;
      position: relative;
      font-size: 10.5px;
    }
    .ls li:before {
      content: "";
      position: absolute;
      left: 0;
      top: 5px;
      width: 6px;
      height: 6px;
      border-radius: 2px;
      background: var(--teal);
    }
    .hd2 {
      display: flex;
      justify-content: space-between;
      border-bottom: 2px solid var(--ink);
      padding-bottom: 8px;
      font-size: 10px;
      color: var(--mut);
    }
    .hd2 b {
      color: var(--ink);
      font-size: 12px;
    }
    .ok {
      background: var(--wash);
      border-left: 4px solid var(--ok);
      border-radius: 6px;
      padding: 10px 14px;
      font-size: 11.5px;
    }
    .ok.warn {
      background: #fdf3ee;
      border-left-color: var(--warn);
    }
    .ok b {
      color: var(--ok);
    }
    .ok.warn b {
      color: var(--warn);
    }
    .k4 {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 9px;
    }
    .kpi {
      border: 1px solid var(--line);
      border-top: 3px solid var(--teal);
      border-radius: 8px;
      padding: 10px 11px;
    }
    .kl {
      font-size: 10px;
      color: var(--mut);
    }
    .kv {
      font-size: 24px;
      font-weight: 600;
      line-height: 1.15;
      margin: 2px 0 6px;
    }
    .kv small {
      font-size: 11px;
      font-weight: 400;
      color: var(--mut);
      margin-left: 3px;
    }
    .chip {
      display: inline-block;
      font-size: 9.5px;
      padding: 1px 8px;
      border-radius: 20px;
      background: var(--wash);
      color: var(--mut);
    }
    .chip.g {
      background: #e2f3ea;
      color: var(--ok);
    }
    .chip.w {
      background: #fbe9e2;
      color: var(--warn);
    }
    .pts {
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 11px 12px;
    }
    .pts > b {
      font-size: 11.5px;
    }
    .p3 {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 9px;
      margin-top: 8px;
    }
    .p3 div {
      border-left: 3px solid var(--teal);
      background: var(--wash);
      border-radius: 0 6px 6px 0;
      padding: 8px 10px;
      font-size: 10.5px;
    }
    .p3 b {
      display: block;
      margin-bottom: 2px;
      font-size: 11px;
    }
    .g2 {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 9px;
    }
    .ch {
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 11px 12px;
      min-width: 0;
    }
    .ch h3 {
      font-size: 12px;
      font-weight: 600;
    }
    .ch p {
      font-size: 10px;
      color: var(--mut);
      margin: 1px 0 10px;
    }
    .vb {
      position: relative;
      height: 104px;
      display: flex;
      align-items: flex-end;
      gap: 6px;
      border-bottom: 1px solid var(--line);
      margin-bottom: 18px;
    }
    .vc {
      flex: 1;
      height: 100%;
      display: flex;
      align-items: flex-end;
      justify-content: center;
      gap: 3px;
      position: relative;
    }
    .vc i {
      width: 34%;
      max-width: 16px;
      border-radius: 3px 3px 0 0;
      position: relative;
      min-height: 1px;
    }
    .vc u {
      position: absolute;
      top: -12px;
      left: 50%;
      transform: translateX(-50%);
      font-size: 8.5px;
      text-decoration: none;
      color: var(--mut);
    }
    .vc span {
      position: absolute;
      bottom: -15px;
      font-size: 9px;
      color: var(--mut);
    }
    .mt {
      position: absolute;
      left: 0;
      right: 0;
      border-top: 1px dashed var(--warn);
      font-size: 9px;
      color: var(--warn);
      text-align: right;
      line-height: 1;
    }
    .lg {
      display: flex;
      gap: 12px;
      font-size: 9.5px;
      color: var(--mut);
      margin-top: -6px;
      margin-bottom: 2px;
    }
    .lg i {
      display: inline-block;
      width: 8px;
      height: 8px;
      border-radius: 2px;
      margin-right: 4px;
    }
    .hb {
      display: grid;
      gap: 8px;
    }
    .hr {
      display: grid;
      grid-template-columns: 34% 1fr 34px;
      gap: 8px;
      align-items: center;
      font-size: 10.5px;
    }
    .hr em {
      display: block;
      font-style: normal;
      font-size: 9px;
      color: var(--mut);
    }
    .tr {
      height: 8px;
      background: var(--wash);
      border-radius: 4px;
      overflow: hidden;
    }
    .tr i {
      display: block;
      height: 100%;
      border-radius: 4px;
    }
    .hr b {
      text-align: right;
      font-weight: 500;
    }
    .st {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 9px;
    }
    .st div {
      display: flex;
      gap: 9px;
      align-items: center;
      border: 1px solid var(--line);
      border-radius: 8px;
      padding: 9px 10px;
      font-size: 10px;
      line-height: 1.25;
    }
    .st b {
      font-size: 19px;
      color: var(--teal);
    }
    .st .w {
      border-color: #e8b9a6;
      background: #fdf3ee;
    }
    .st .w b {
      color: var(--warn);
    }
    table {
      width: 100%;
      border-collapse: collapse;
    }
    th {
      background: var(--wash);
      color: var(--mut);
      font-weight: 500;
      font-size: 9.5px;
      text-align: left;
      padding: 7px 8px;
      border-bottom: 2px solid var(--teal);
    }
    td {
      padding: 7px 8px;
      border-bottom: 1px solid var(--line);
      font-size: 10.5px;
    }
    td.n, th.n {
      text-align: right;
      font-variant-numeric: tabular-nums;
    }
    .sp {
      display: inline-block;
      background: var(--wash);
      color: var(--mut);
      font-size: 9px;
      padding: 1px 7px;
      border-radius: 10px;
      margin: 1px 2px 1px 0;
    }
    .dn {
      display: flex;
      gap: 14px;
      align-items: center;
    }
    .dc {
      width: 92px;
      height: 92px;
      border-radius: 50%;
      display: grid;
      place-items: center;
      flex: none;
    }
    .dc div {
      width: 60px;
      height: 60px;
      border-radius: 50%;
      background: #fff;
      display: grid;
      place-items: center;
      text-align: center;
      font-weight: 600;
      font-size: 14px;
      line-height: 1.1;
    }
    .dc small {
      display: block;
      font-size: 8.5px;
      font-weight: 400;
      color: var(--mut);
    }
    .dl {
      flex: 1;
      display: grid;
      gap: 6px;
      font-size: 10px;
    }
    .dl div {
      display: flex;
      justify-content: space-between;
      gap: 6px;
    }
    .dl i {
      display: inline-block;
      width: 8px;
      height: 8px;
      border-radius: 2px;
      margin-right: 6px;
    }
    .nt {
      font-size: 9.5px;
      color: var(--mut);
    }
    .ft {
      position: absolute;
      left: 12mm;
      right: 12mm;
      bottom: 8mm;
      border-top: 1px solid var(--line);
      padding-top: 6px;
      display: flex;
      justify-content: space-between;
      gap: 12px;
      font-size: 9px;
      color: var(--mut);
    }
    @media print {
      body {
        background: #fff;
      }
      .pg {
        margin: 0;
        box-shadow: none;
        break-after: page;
      }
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

  const ventana = window.open("", "_blank", "width=1024,height=840");
  if (!ventana) {
    return;
  }
  ventana.document.open();
  ventana.document.write(html);
  ventana.document.close();
}
