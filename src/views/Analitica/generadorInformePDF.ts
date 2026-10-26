import { META_RESOLUCION_DIAS, UMBRAL_TERCERIZACION_ALTA, UMBRAL_TERCERIZACION_BAJA } from './calculosAnalitica';
import {
  AlertasAtencion,
  DatosAnaliticaProcesados,
  EquipoCriticoFalla,
  EspecialidadCarga,
  FallaPareto,
  MesAnalitica,
  PeriodoMeses,
  RangoFechaPersonalizado,
  ResumenPeriodo,
} from './tiposAnalitica';

export interface OpcionesInformePDF {
  datos: DatosAnaliticaProcesados;
  periodo: PeriodoMeses;
  rangoPersonalizado?: RangoFechaPersonalizado | null;
  nombreUsuario?: string;
  rolUsuario?: string;
  fechaEmision?: Date;
}

type Tono = 'ok' | 'aviso' | 'alerta' | 'info' | 'neutro';

interface Insignia {
  texto: string;
  tono: Tono;
}

interface Grafico {
  titulo: string; // HTML seguro
  svg: string;
  nota?: string; // HTML seguro
}

interface Hallazgo {
  titulo: string;
  texto: string; // HTML seguro
  tono: Tono;
}

const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
const MESES_LARGOS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

// Límites de maquetación: garantizan que nada desborde la hoja A4
const MAX_FILAS_TABLA = 12;
const MAX_FILAS_PARETO = 7;
const UMBRAL_CAMBIO_RELEVANTE = 20; // % de variación vs. período anterior para destacarlo

// -------------------------------------------------------------
// Utilidades de formato
// -------------------------------------------------------------

function esc(texto: string | number): string {
  return String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function num(valor: number, decimales = 0): string {
  return Number(valor || 0).toLocaleString('es-AR', {
    minimumFractionDigits: decimales,
    maximumFractionDigits: decimales,
  });
}

function porcentaje(parte: number, total: number): number {
  return total > 0 ? Math.round((parte / total) * 100) : 0;
}

function plural(cantidad: number, singular: string, pluralTexto: string): string {
  return cantidad === 1 ? singular : pluralTexto;
}

function truncar(texto: string, maximo: number): string {
  const limpio = (texto || '').trim();
  return limpio.length > maximo ? `${limpio.slice(0, maximo - 1).trimEnd()}…` : limpio;
}

function coord(valor: number): string {
  return valor.toFixed(1);
}

function partesClave(claveMes: string): { anio: number; mes: number } {
  const [anio, mes] = claveMes.split('-').map(Number);
  return { anio, mes };
}

function mesLargo(m: MesAnalitica): string {
  const { anio, mes } = partesClave(m.claveMes);
  return `${MESES_LARGOS[mes - 1]} ${anio}`;
}

function mesCorto(m: MesAnalitica, mostrarAnioEnEnero: boolean): string {
  const { anio, mes } = partesClave(m.claveMes);
  const sufijoAnio = mostrarAnioEnEnero && mes === 1 ? ` ${String(anio).slice(2)}` : '';
  return `${MESES_CORTOS[mes - 1]}${sufijoAnio}${m.esParcial ? '*' : ''}`;
}

function formatearFechaISO(fechaIso: string): string {
  const [anio, mes, dia] = fechaIso.slice(0, 10).split('-');
  return `${dia}/${mes}/${anio}`;
}

function describirPeriodo(
  periodo: PeriodoMeses,
  series: MesAnalitica[],
  rango?: RangoFechaPersonalizado | null
): string {
  if (periodo === 'personalizado' && rango?.desde && rango?.hasta) {
    return `${formatearFechaISO(rango.desde)} al ${formatearFechaISO(rango.hasta)}`;
  }
  const encabezado = typeof periodo === 'number' ? `Últimos ${periodo} meses` : 'Período personalizado';
  const primero = series[0];
  const ultimo = series[series.length - 1];
  if (!primero || !ultimo) return encabezado;
  const a = partesClave(primero.claveMes);
  const b = partesClave(ultimo.claveMes);
  const desde = a.anio === b.anio ? MESES_LARGOS[a.mes - 1] : `${MESES_LARGOS[a.mes - 1]} ${a.anio}`;
  const hasta = `${MESES_LARGOS[b.mes - 1].toLowerCase()} ${b.anio}`;
  return `${encabezado} (${desde} a ${hasta})`;
}

// Escala de eje con valores redondos (1, 2, 2.5, 5, 10...) para las líneas guía
function escalaEje(maximo: number, divisiones: number, soloEnteros: boolean): { paso: number; tope: number } {
  const crudo = Math.max(maximo, soloEnteros ? divisiones : 0.3) / divisiones;
  const magnitud = 10 ** Math.floor(Math.log10(crudo));
  const factores = soloEnteros ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10];
  let paso = (factores.find((f) => f * magnitud >= crudo) ?? 10) * magnitud;
  if (soloEnteros) paso = Math.max(1, Math.ceil(paso));
  return { paso, tope: paso * divisiones };
}

function insigniaVariacion(delta: number | null | undefined, mejorSiBaja: boolean | null): Insignia | null {
  if (delta === null || delta === undefined || !Number.isFinite(delta)) return null;
  if (Math.abs(delta) < 1) return { texto: 'Sin cambios vs. anterior', tono: 'neutro' };
  const sube = delta > 0;
  const tono: Tono = mejorSiBaja === null ? 'neutro' : sube !== mejorSiBaja ? 'ok' : 'alerta';
  const flechaArriba = mejorSiBaja === null ? sube : tono === 'ok';
  const magnitud = Math.abs(delta);
  return {
    texto: `${flechaArriba ? '▲' : '▼'} ${num(magnitud, magnitud < 10 ? 1 : 0)}% vs. anterior`,
    tono,
  };
}

function bloqueVacio(mensaje: string): string {
  return `<div class="vacio">${esc(mensaje)}</div>`;
}

function lineasGuia(
  x0: number,
  x1: number,
  yBase: number,
  yTope: number,
  paso: number,
  divisiones: number,
  sufijo: string
): string {
  let salida = '';
  for (let i = 0; i <= divisiones; i++) {
    const valor = paso * i;
    const y = yBase - ((yBase - yTope) * i) / divisiones;
    const etiqueta = `${num(valor, Number.isInteger(valor) ? 0 : 1)}${sufijo}`;
    salida += `<line x1="${x0}" x2="${x1}" y1="${coord(y)}" y2="${coord(y)}" class="${i === 0 ? 'eje' : 'guia'}"/>`;
    salida += `<text x="${x0 - 5}" y="${coord(y + 2.5)}" class="tick" text-anchor="end">${etiqueta}</text>`;
  }
  return salida;
}

// -------------------------------------------------------------
// Gráficos
// -------------------------------------------------------------

function graficoDemanda(series: MesAnalitica[], resumen: ResumenPeriodo): Grafico {
  const tickets = resumen.totalTicketsCreados;
  const ordenes = resumen.totalOrFinalizadas;

  let titulo: string;
  if (tickets === 0 && ordenes === 0) {
    titulo = 'Sin tickets ni OR finalizadas en el período';
  } else if (tickets > ordenes) {
    const brecha = tickets - ordenes;
    titulo = `Ingresaron ${brecha} ${plural(brecha, 'ticket', 'tickets')} más que las OR finalizadas`;
  } else if (ordenes > tickets) {
    titulo = `Se finalizaron ${ordenes - tickets} OR más que los tickets recibidos`;
  } else {
    titulo = 'Tickets recibidos y OR finalizadas en equilibrio';
  }

  if (series.length === 0 || (tickets === 0 && ordenes === 0)) {
    return { titulo, svg: bloqueVacio('No se registraron tickets ni cierres de OR en el período.') };
  }

  const ancho = 340;
  const alto = 146;
  const x0 = 28;
  const x1 = 336;
  const yTope = 30;
  const yBase = 122;
  const divisiones = 3;
  const maximo = Math.max(...series.map((m) => Math.max(m.ticketsCreados, m.orFinalizadas)));
  const { paso, tope } = escalaEje(maximo, divisiones, true);
  const escalaY = (v: number): number => yBase - (v / tope) * (yBase - yTope);

  const cantidad = series.length;
  const ranura = (x1 - x0) / cantidad;
  const anchoBarra = Math.min(ranura * 0.32, 26);
  const separacion = Math.min(3, ranura * 0.06);
  const fuenteValor = anchoBarra >= 13 ? 9 : anchoBarra >= 7.5 ? 7 : 0;
  const fuenteMes = ranura >= 20 ? 7.6 : 6.6;
  const saltoEtiqueta = ranura < 15 ? 2 : 1;
  const variosAnios = new Set(series.map((m) => m.claveMes.slice(0, 4))).size > 1;

  let barras = '';
  series.forEach((m, i) => {
    const centro = x0 + ranura * i + ranura / 2;
    const xTickets = centro - separacion / 2 - anchoBarra;
    const xOrdenes = centro + separacion / 2;
    [
      { valor: m.ticketsCreados, x: xTickets, relleno: 'url(#gDemanda)' },
      { valor: m.orFinalizadas, x: xOrdenes, relleno: '#d9693f' },
    ].forEach(({ valor, x, relleno }) => {
      const yValor = escalaY(valor);
      const altoBarra = valor > 0 ? Math.max(yBase - yValor, 1.5) : 0;
      if (altoBarra > 0) {
        barras += `<rect x="${coord(x)}" y="${coord(yBase - altoBarra)}" width="${coord(anchoBarra)}" height="${coord(altoBarra)}" rx="2" fill="${relleno}"/>`;
      }
      if (fuenteValor > 0) {
        barras += `<text x="${coord(x + anchoBarra / 2)}" y="${coord(yBase - altoBarra - 3)}" class="valor${valor === 0 ? ' cero' : ''}" font-size="${fuenteValor}" text-anchor="middle">${valor}</text>`;
      }
    });
    const mostrarEtiqueta = (cantidad - 1 - i) % saltoEtiqueta === 0;
    if (mostrarEtiqueta) {
      barras += `<text x="${coord(centro)}" y="${yBase + 12}" class="mes" font-size="${fuenteMes}" text-anchor="middle">${esc(mesCorto(m, variosAnios))}</text>`;
    }
  });

  const svg = `
    <svg viewBox="0 0 ${ancho} ${alto}" width="100%" role="img" aria-label="Tickets recibidos y OR finalizadas por mes">
      <defs>
        <linearGradient id="gDemanda" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="#3cc3bd"/><stop offset="1" stop-color="#1f7a76"/>
        </linearGradient>
      </defs>
      <rect x="${x0}" y="4" width="8" height="8" rx="2" fill="#1f7a76"/>
      <text x="${x0 + 12}" y="11" class="leyenda">Tickets recibidos</text>
      <rect x="${x0 + 92}" y="4" width="8" height="8" rx="2" fill="#d9693f"/>
      <text x="${x0 + 104}" y="11" class="leyenda">OR finalizadas</text>
      ${lineasGuia(x0, x1, yBase, yTope, paso, divisiones, '')}
      ${barras}
    </svg>`;

  // Nota: mes con la mayor brecha positiva (solo si hay más de un mes con actividad)
  let nota: string | undefined;
  const mesesActivos = series.filter((m) => m.ticketsCreados > 0 || m.orFinalizadas > 0);
  if (mesesActivos.length > 1) {
    const peor = mesesActivos.reduce((a, b) =>
      b.ticketsCreados - b.orFinalizadas > a.ticketsCreados - a.orFinalizadas ? b : a
    );
    const brechaPeor = peor.ticketsCreados - peor.orFinalizadas;
    if (brechaPeor > 0) {
      nota = `Mayor brecha: ${esc(mesLargo(peor))}, con ${peor.ticketsCreados} ${plural(peor.ticketsCreados, 'ticket', 'tickets')} y ${peor.orFinalizadas} OR finalizadas.`;
    }
  }

  return { titulo, svg, nota };
}

function graficoResolucion(series: MesAnalitica[], resumen: ResumenPeriodo): Grafico {
  const ordenes = resumen.totalOrFinalizadas;
  const promedio = resumen.promedioResolucionDias;

  if (ordenes === 0) {
    return {
      titulo: 'Sin OR finalizadas: no hay tiempos de resolución para medir',
      svg: bloqueVacio('No se finalizaron órdenes de reparación en el período.'),
    };
  }

  const dentroMeta = promedio <= META_RESOLUCION_DIAS;
  const titulo = `Promedio de ${num(promedio, 1)} días, ${dentroMeta ? 'dentro de' : 'por encima de'} la meta de ${META_RESOLUCION_DIAS}`;

  const ancho = 340;
  const alto = 146;
  const x0 = 30;
  const x1 = 300;
  const yTope = 22;
  const yBase = 122;
  const divisiones = 3;
  const conDatos = series.filter((m) => m.orFinalizadas > 0);
  const maximo = Math.max(META_RESOLUCION_DIAS, ...conDatos.map((m) => m.tiempoPromedioResolucionDias)) * 1.12;
  const { paso, tope } = escalaEje(maximo, divisiones, false);
  const escalaY = (v: number): number => yBase - (v / tope) * (yBase - yTope);

  const cantidad = series.length || 1;
  const ranura = (x1 - x0) / cantidad;
  const anchoBarra = Math.min(ranura * 0.5, 40);
  const fuenteValor = anchoBarra >= 16 ? 9 : anchoBarra >= 9 ? 7 : 0;
  const fuenteMes = ranura >= 20 ? 7.6 : 6.6;
  const saltoEtiqueta = ranura < 15 ? 2 : 1;
  const variosAnios = new Set(series.map((m) => m.claveMes.slice(0, 4))).size > 1;
  const yMeta = escalaY(META_RESOLUCION_DIAS);

  let barras = '';
  series.forEach((m, i) => {
    const centro = x0 + ranura * i + ranura / 2;
    if (m.orFinalizadas > 0) {
      const dias = m.tiempoPromedioResolucionDias;
      const altoBarra = Math.max(yBase - escalaY(dias), 1.5);
      const relleno = dias > META_RESOLUCION_DIAS ? '#d9693f' : 'url(#gResolucion)';
      barras += `<rect x="${coord(centro - anchoBarra / 2)}" y="${coord(yBase - altoBarra)}" width="${coord(anchoBarra)}" height="${coord(altoBarra)}" rx="2" fill="${relleno}"/>`;
      if (fuenteValor > 0) {
        const texto = cantidad > 8 ? num(dias, 1) : `${num(dias, 1)} d`;
        barras += `<text x="${coord(centro)}" y="${coord(yBase - altoBarra - 3)}" class="valor" font-size="${fuenteValor}" text-anchor="middle">${texto}</text>`;
      }
    } else if (fuenteValor > 0) {
      barras += `<text x="${coord(centro)}" y="${yBase - 3}" class="valor cero" font-size="6.5" text-anchor="middle">s/d</text>`;
    }
    const mostrarEtiqueta = (cantidad - 1 - i) % saltoEtiqueta === 0;
    if (mostrarEtiqueta) {
      barras += `<text x="${coord(centro)}" y="${yBase + 12}" class="mes" font-size="${fuenteMes}" text-anchor="middle">${esc(mesCorto(m, variosAnios))}</text>`;
    }
  });

  const svg = `
    <svg viewBox="0 0 ${ancho} ${alto}" width="100%" role="img" aria-label="Tiempo promedio de resolución de OR por mes">
      <defs>
        <linearGradient id="gResolucion" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="#3cc3bd"/><stop offset="1" stop-color="#1f7a76"/>
        </linearGradient>
      </defs>
      ${lineasGuia(x0, x1, yBase, yTope, paso, divisiones, ' d')}
      ${barras}
      <line x1="${x0}" x2="${x1}" y1="${coord(yMeta)}" y2="${coord(yMeta)}" class="meta"/>
      <text x="${x1 + 5}" y="${coord(yMeta + 2.5)}" class="meta-texto">Meta ${META_RESOLUCION_DIAS} d</text>
    </svg>`;

  let nota: string | undefined;
  if (conDatos.length > 1) {
    const peor = conDatos.reduce((a, b) => (b.tiempoPromedioResolucionDias > a.tiempoPromedioResolucionDias ? b : a));
    const fueraDeMeta = conDatos.filter((m) => m.tiempoPromedioResolucionDias > META_RESOLUCION_DIAS).length;
    const partes = [`Mes más lento: ${esc(mesLargo(peor))} (${num(peor.tiempoPromedioResolucionDias, 1)} días)`];
    partes.push(
      fueraDeMeta > 0
        ? `${fueraDeMeta} ${plural(fueraDeMeta, 'mes', 'meses')} fuera de meta`
        : 'todos los meses dentro de la meta'
    );
    nota = `${partes.join(' · ')}.`;
  }

  return { titulo, svg, nota };
}

function graficoEquipos(equipos: EquipoCriticoFalla[], totalFallas: number): Grafico {
  if (equipos.length === 0 || totalFallas === 0) {
    return {
      titulo: 'Sin fallas registradas en equipos',
      svg: bloqueVacio('No se registraron fallas asociadas a equipos en el período.'),
    };
  }

  const primero = equipos[0];
  const segundo = equipos[1];
  const pctPrimero = porcentaje(primero.cantidadFallas, totalFallas);
  const relacion = segundo && segundo.cantidadFallas > 0 ? primero.cantidadFallas / segundo.cantidadFallas : null;
  const nombrePrimero = esc(truncar(primero.nombre, 30));

  let titulo: string;
  if (relacion !== null && relacion >= 2) {
    const veces = Math.round(relacion * 10) / 10;
    titulo = `${nombrePrimero} acumula ${num(veces, Number.isInteger(veces) ? 0 : 1)} veces las fallas del segundo equipo`;
  } else if (pctPrimero >= 30) {
    titulo = `${nombrePrimero} concentra el ${pctPrimero}% de las fallas`;
  } else {
    titulo = 'Ningún equipo supera el 30% de las fallas del período';
  }
  const destacarPrimero = pctPrimero >= 30 || (relacion !== null && relacion >= 2);

  const altoFila = 24;
  const xBarra = 116;
  const anchoMaximo = 168;
  const maximo = primero.cantidadFallas;
  let filas = '';
  equipos.forEach((eq, i) => {
    const y = 4 + i * altoFila;
    const anchoBarra = Math.max((eq.cantidadFallas / maximo) * anchoMaximo, 3);
    const relleno = i === 0 && destacarPrimero ? '#d9693f' : '#1f7a76';
    filas += `<text x="${xBarra - 7}" y="${y + 11}" class="categoria" text-anchor="end">${esc(truncar(eq.nombre, 22))}</text>`;
    filas += `<rect x="${xBarra}" y="${y}" width="${coord(anchoBarra)}" height="15" rx="2" fill="${relleno}"/>`;
    filas += `<text x="${coord(xBarra + anchoBarra + 6)}" y="${y + 11}" class="valor" font-size="9">${eq.cantidadFallas}<tspan class="valor-sec"> · ${porcentaje(eq.cantidadFallas, totalFallas)}%</tspan></text>`;
  });

  const alto = 4 + equipos.length * altoFila;
  const svg = `<svg viewBox="0 0 340 ${alto}" width="100%" role="img" aria-label="Equipos con más fallas">${filas}</svg>`;

  const sumaMostrada = equipos.reduce((acc, e) => acc + e.cantidadFallas, 0);
  const nota =
    sumaMostrada < totalFallas
      ? `Se muestran los ${equipos.length} equipos con más fallas: ${porcentaje(sumaMostrada, totalFallas)}% de las ${totalFallas} registradas.`
      : `${totalFallas} ${plural(totalFallas, 'falla registrada', 'fallas registradas')} en ${equipos.length} ${plural(equipos.length, 'equipo', 'equipos')}.`;

  return { titulo, svg, nota };
}

function graficoPareto(fallas: FallaPareto[]): Grafico {
  const total = fallas.reduce((acc, f) => acc + f.casos, 0);
  if (fallas.length === 0 || total === 0) {
    return {
      titulo: 'Sin fallas catalogadas en el período',
      svg: bloqueVacio('No se catalogaron fallas en las OR del período.'),
    };
  }

  const vitales = fallas.filter((f) => f.esVital);
  const corte = vitales.length > 0 ? vitales[vitales.length - 1].porcentajeAcumulado : 100;
  const titulo =
    fallas.length === 1
      ? `Un único tipo de falla registrado: ${esc(truncar(fallas[0].nombre, 40))}`
      : `${vitales.length} de ${fallas.length} tipos de falla explican el ${Math.round(corte)}% de los casos`;

  interface FilaPareto {
    nombre: string;
    casos: number;
    acumulado: number;
    vital: boolean;
    agrupada: boolean;
  }
  let filasDatos: FilaPareto[] = fallas.map((f) => ({
    nombre: f.nombre,
    casos: f.casos,
    acumulado: f.porcentajeAcumulado,
    vital: f.esVital,
    agrupada: false,
  }));
  if (filasDatos.length > MAX_FILAS_PARETO) {
    const visibles = filasDatos.slice(0, MAX_FILAS_PARETO - 1);
    const resto = filasDatos.slice(MAX_FILAS_PARETO - 1);
    visibles.push({
      nombre: `Otras (${resto.length} tipos)`,
      casos: resto.reduce((acc, f) => acc + f.casos, 0),
      acumulado: 100,
      vital: false,
      agrupada: true,
    });
    filasDatos = visibles;
  }

  const xBarra = 106;
  const anchoMaximo = 160;
  const paso = 20;
  const yInicio = 16;
  const maximo = Math.max(...filasDatos.map((f) => f.casos), 1);
  let filas = `
    <text x="${xBarra}" y="8" class="tick">CASOS</text>
    <text x="336" y="8" class="tick" text-anchor="end">% ACUM.</text>`;
  filasDatos.forEach((f, i) => {
    const y = yInicio + i * paso;
    const anchoBarra = Math.max((f.casos / maximo) * anchoMaximo, 3);
    const relleno = f.vital ? 'url(#gPareto)' : f.agrupada ? '#d3e1df' : '#a9c4c2';
    filas += `<text x="${xBarra - 6}" y="${y + 9}" class="categoria" text-anchor="end">${esc(truncar(f.nombre, 21))}</text>`;
    filas += `<rect x="${xBarra}" y="${y}" width="${coord(anchoBarra)}" height="12" rx="2" fill="${relleno}"/>`;
    filas += `<text x="${coord(xBarra + anchoBarra + 5)}" y="${y + 9}" class="valor" font-size="9">${f.casos}</text>`;
    filas += `<text x="336" y="${y + 9}" class="acumulado${f.vital ? ' vital' : ''}" text-anchor="end">${num(f.acumulado, 0)}%</text>`;
  });
  const yLeyenda = yInicio + filasDatos.length * paso + 6;
  filas += `<rect x="${xBarra}" y="${yLeyenda - 7}" width="8" height="8" rx="2" fill="#1f7a76"/>`;
  filas += `<text x="${xBarra + 12}" y="${yLeyenda}" class="leyenda">Causas que suman hasta el 80% de los casos</text>`;

  const svg = `
    <svg viewBox="0 0 340 ${yLeyenda + 5}" width="100%" role="img" aria-label="Pareto de fallas">
      <defs>
        <linearGradient id="gPareto" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stop-color="#1f7a76"/><stop offset="1" stop-color="#3cc3bd"/>
        </linearGradient>
      </defs>
      ${filas}
    </svg>`;

  return {
    titulo,
    svg,
    nota: `${total} ${plural(total, 'falla catalogada', 'fallas catalogadas')} en ${fallas.length} ${plural(fallas.length, 'tipo', 'tipos')}.`,
  };
}

function graficoCapacidad(resumen: ResumenPeriodo, especialidades: EspecialidadCarga[]): Grafico {
  const total = resumen.totalTareas;
  if (total === 0) {
    return {
      titulo: 'Sin tareas activas a la fecha de emisión',
      svg: bloqueVacio('No hay tareas abiertas ni en proceso.'),
    };
  }

  const externas = resumen.totalTareasExternas;
  const propias = resumen.totalTareasTecnicos;
  const pctExternas = resumen.porcentajeExternas;
  const pctPropias = resumen.porcentajeTecnicos;

  let titulo: string;
  if (externas === 0) {
    titulo = 'Todas las tareas activas están asignadas a técnicos propios';
  } else if (propias === 0) {
    titulo = 'Todas las tareas activas dependen de empresas externas';
  } else if (pctExternas >= UMBRAL_TERCERIZACION_ALTA) {
    titulo = `El ${num(pctExternas, 1)}% de las tareas activas depende de empresas externas`;
  } else if (pctExternas >= UMBRAL_TERCERIZACION_BAJA) {
    titulo = `Dependencia moderada de externos: ${num(pctExternas, 1)}% de las tareas activas`;
  } else {
    titulo = `Los técnicos propios cubren el ${num(pctPropias, 1)}% de las tareas activas`;
  }

  // Dona
  const cx = 70;
  const cy = 66;
  const radio = 42;
  const circunferencia = 2 * Math.PI * radio;
  const arcoExternas = (pctExternas / 100) * circunferencia;
  const arcoDona =
    externas > 0
      ? `<circle cx="${cx}" cy="${cy}" r="${radio}" fill="none" stroke="#d9693f" stroke-width="16" stroke-dasharray="${coord(arcoExternas)} ${coord(circunferencia)}" transform="rotate(-90 ${cx} ${cy})"/>`
      : '';

  // Especialidades
  const xEsp = 322;
  const anchoMaximo = 240;
  const hayExcedente = especialidades.length > 4;
  const visibles = especialidades.slice(0, hayExcedente ? 3 : 4);
  const maximo = Math.max(...visibles.map((e) => e.cantidadTareas), 1);
  let filasEsp = '';
  if (propias === 0 || visibles.length === 0) {
    filasEsp = `<text x="${xEsp}" y="60" class="leyenda">Sin tareas asignadas a técnicos propios.</text>`;
  } else {
    visibles.forEach((esp, i) => {
      const y = 36 + i * 24;
      const anchoBarra = Math.max((esp.cantidadTareas / maximo) * anchoMaximo, 3);
      filasEsp += `<text x="${xEsp}" y="${y}" class="categoria">${esc(truncar(esp.nombre, 48))}</text>`;
      filasEsp += `<rect x="${xEsp}" y="${y + 5}" width="${coord(anchoBarra)}" height="7" rx="3.5" fill="url(#gCapacidad)"/>`;
      filasEsp += `<text x="${coord(xEsp + anchoBarra + 7)}" y="${y + 11.5}" class="valor" font-size="9">${esp.cantidadTareas}<tspan class="valor-sec"> · ${num(esp.porcentaje, 1)}%</tspan></text>`;
    });
    if (hayExcedente) {
      const resto = especialidades.slice(3);
      const tareasResto = resto.reduce((acc, e) => acc + e.cantidadTareas, 0);
      filasEsp += `<text x="${xEsp}" y="112" class="leyenda">+ ${resto.length} ${plural(resto.length, 'especialidad', 'especialidades')} con ${tareasResto} ${plural(tareasResto, 'tarea', 'tareas')}</text>`;
    }
  }

  const svg = `
    <svg viewBox="0 0 700 132" width="100%" role="img" aria-label="Tareas activas por ejecutor y especialidad">
      <defs>
        <linearGradient id="gCapacidad" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stop-color="#1f7a76"/><stop offset="1" stop-color="#3cc3bd"/>
        </linearGradient>
      </defs>
      <circle cx="${cx}" cy="${cy}" r="${radio}" fill="none" stroke="#1f7a76" stroke-width="16"/>
      ${arcoDona}
      <text x="${cx}" y="${cy + 3}" class="dona-valor" text-anchor="middle">${num(pctExternas, pctExternas % 1 === 0 ? 0 : 1)}%</text>
      <text x="${cx}" y="${cy + 15}" class="tick" text-anchor="middle">EXTERNAS</text>

      <rect x="136" y="42" width="9" height="9" rx="2" fill="#1f7a76"/>
      <text x="151" y="50" class="leyenda-fuerte">Técnicos propios</text>
      <text x="151" y="62" class="leyenda">${propias} ${plural(propias, 'tarea', 'tareas')} · ${num(pctPropias, 1)}%</text>
      <rect x="136" y="78" width="9" height="9" rx="2" fill="#d9693f"/>
      <text x="151" y="86" class="leyenda-fuerte">Empresas externas</text>
      <text x="151" y="98" class="leyenda">${externas} ${plural(externas, 'tarea', 'tareas')} · ${num(pctExternas, 1)}%</text>

      <line x1="300" x2="300" y1="12" y2="120" class="eje"/>
      <text x="${xEsp}" y="16" class="leyenda-fuerte">Técnicos propios por especialidad</text>
      ${filasEsp}
    </svg>`;

  return { titulo, svg };
}

// -------------------------------------------------------------
// Hallazgos (solo se generan cuando los datos los sustentan)
// -------------------------------------------------------------

function construirHallazgos(datos: DatosAnaliticaProcesados, totalFallas: number): Hallazgo[] {
  const { resumen, equiposCriticos, fallasPareto, especialidadesCarga } = datos;
  const hallazgos: Hallazgo[] = [];

  // 1. Concentración de fallas por equipo
  const primero = equiposCriticos[0];
  if (primero && totalFallas > 0) {
    const pct = porcentaje(primero.cantidadFallas, totalFallas);
    const segundo = equiposCriticos[1];
    const continuacion = segundo
      ? `; le sigue ${esc(truncar(segundo.nombre, 30))} con ${segundo.cantidadFallas}.`
      : '.';
    hallazgos.push({
      titulo:
        pct >= 40 ? 'Un equipo concentra las fallas' : pct >= 25 ? 'Equipo con fallas recurrentes' : 'Fallas distribuidas entre equipos',
      tono: pct >= 40 ? 'alerta' : pct >= 25 ? 'aviso' : 'neutro',
      texto: `${esc(truncar(primero.nombre, 34))} registra ${primero.cantidadFallas} de las ${totalFallas} fallas del período (${pct}%)${continuacion}`,
    });
  }

  // 2. Causas de falla (Pareto)
  if (fallasPareto.length >= 2) {
    const vitales = fallasPareto.filter((f) => f.esVital);
    const corte = vitales.length > 0 ? Math.round(vitales[vitales.length - 1].porcentajeAcumulado) : 100;
    const concentradas = vitales.length / fallasPareto.length <= 0.4;
    const principales = fallasPareto
      .slice(0, 3)
      .map((f) => `${esc(truncar(f.nombre, 26))} (${f.casos})`);
    const listado =
      principales.length > 1
        ? `${principales.slice(0, -1).join(', ')} y ${principales[principales.length - 1]}`
        : principales[0];
    hallazgos.push({
      titulo: concentradas ? 'Pocas causas explican la mayoría de las fallas' : 'Causas de falla dispersas',
      tono: concentradas ? 'aviso' : 'neutro',
      texto: `${vitales.length} de ${fallasPareto.length} tipos suman el ${corte}% de los casos. Principales: ${listado}.`,
    });
  }

  // 3. Tercerización de tareas pendientes
  if (resumen.totalTareas > 0) {
    const pctExt = resumen.porcentajeExternas;
    const topEsp = especialidadesCarga[0];
    const detalleEsp =
      topEsp && resumen.totalTareasTecnicos > 0
        ? ` En técnicos propios, ${esc(truncar(topEsp.nombre, 34))} lidera con el ${num(topEsp.porcentaje, 1)}% de la carga.`
        : '';
    hallazgos.push({
      titulo:
        pctExt >= UMBRAL_TERCERIZACION_ALTA
          ? 'Alta dependencia de empresas externas'
          : pctExt >= UMBRAL_TERCERIZACION_BAJA
          ? 'Dependencia moderada de empresas externas'
          : 'La carga recae en técnicos propios',
      tono: pctExt >= UMBRAL_TERCERIZACION_ALTA ? 'alerta' : pctExt >= UMBRAL_TERCERIZACION_BAJA ? 'aviso' : 'ok',
      texto: `${resumen.totalTareasExternas} de ${resumen.totalTareas} tareas activas (${num(pctExt, 1)}%) están asignadas a empresas externas.${detalleEsp}`,
    });
  }

  // 4. Variación de la demanda vs. período anterior
  const deltaTickets = resumen.deltas?.tickets;
  if (deltaTickets !== null && deltaTickets !== undefined && Math.abs(deltaTickets) >= UMBRAL_CAMBIO_RELEVANTE) {
    const sube = deltaTickets > 0;
    hallazgos.push({
      titulo: sube ? 'Demanda en aumento' : 'Demanda en descenso',
      tono: sube ? 'aviso' : 'ok',
      texto: `Los tickets recibidos ${sube ? 'crecieron' : 'bajaron'} un ${num(Math.abs(deltaTickets), 0)}% frente al período anterior (${resumen.totalTicketsCreados} en total).`,
    });
  }

  // 5. Variación del tiempo de resolución vs. período anterior
  const deltaResol = resumen.deltas?.resolucion;
  if (
    resumen.totalOrFinalizadas > 0 &&
    deltaResol !== null &&
    deltaResol !== undefined &&
    Math.abs(deltaResol) >= UMBRAL_CAMBIO_RELEVANTE
  ) {
    const sube = deltaResol > 0;
    hallazgos.push({
      titulo: sube ? 'Resolución más lenta' : 'Resolución más rápida',
      tono: sube ? 'alerta' : 'ok',
      texto: `El tiempo promedio de resolución ${sube ? 'subió' : 'bajó'} un ${num(Math.abs(deltaResol), 0)}% frente al período anterior y se ubica en ${num(resumen.promedioResolucionDias, 1)} días.`,
    });
  }

  return hallazgos.slice(0, 4);
}

// -------------------------------------------------------------
// Bloques HTML
// -------------------------------------------------------------

function tarjetaGrafico(etiqueta: string, grafico: Grafico, claseExtra = ''): string {
  return `
    <section class="cb ${claseExtra}">
      <div class="lab">${esc(etiqueta)}</div>
      <h3>${grafico.titulo}</h3>
      ${grafico.svg}
      ${grafico.nota ? `<p class="nota">${grafico.nota}</p>` : ''}
    </section>`;
}

interface DefinicionKpi {
  etiqueta: string;
  valor: string;
  unidad: string;
  insignia: Insignia | null;
  detalle: string;
}

function bloqueKpi(kpi: DefinicionKpi): string {
  const insignia = kpi.insignia
    ? `<div class="ks" data-tono="${kpi.insignia.tono}"><i></i>${esc(kpi.insignia.texto)}</div>`
    : '<div class="ks"></div>';
  return `
    <div class="kpi">
      <div class="kl">${esc(kpi.etiqueta)}</div>
      <div class="kv">${kpi.valor}${kpi.unidad ? `<small>${esc(kpi.unidad)}</small>` : ''}</div>
      ${insignia}
      <div class="kd">${esc(kpi.detalle)}</div>
    </div>`;
}

function construirKpis(resumen: ResumenPeriodo, series: MesAnalitica[]): string {
  const ordenes = resumen.totalOrFinalizadas;
  const tickets = resumen.totalTicketsCreados;
  const correctivas = series.reduce((acc, m) => acc + m.orCorrectivasFinalizadas, 0);
  const preventivas = series.reduce((acc, m) => acc + m.orPreventivasFinalizadas, 0);
  const deltas = resumen.deltas;

  let insigniaCierre: Insignia;
  if (tickets === 0) {
    insigniaCierre = { texto: 'Sin tickets en el período', tono: 'neutro' };
  } else if (resumen.cierreVsDemanda >= 90) {
    insigniaCierre = { texto: 'Cubre la demanda', tono: 'ok' };
  } else if (resumen.cierreVsDemanda >= 60) {
    insigniaCierre = { texto: 'Cierre parcial', tono: 'aviso' };
  } else {
    insigniaCierre = { texto: 'Acumula pendientes', tono: 'alerta' };
  }

  const kpis: DefinicionKpi[] = [
    {
      etiqueta: 'Resolución de OR',
      valor: ordenes > 0 ? num(resumen.promedioResolucionDias, 1) : '—',
      unidad: ordenes > 0 ? 'días' : '',
      insignia:
        ordenes === 0
          ? { texto: 'Sin OR finalizadas', tono: 'neutro' }
          : resumen.promedioResolucionDias <= META_RESOLUCION_DIAS
          ? { texto: 'Dentro de la meta', tono: 'ok' }
          : { texto: 'Fuera de la meta', tono: 'alerta' },
      detalle: `Meta: ${META_RESOLUCION_DIAS} días o menos`,
    },
    {
      etiqueta: 'Ejecución de tareas',
      valor: resumen.promedioEjecucionHoras > 0 ? num(resumen.promedioEjecucionHoras, 1) : '—',
      unidad: resumen.promedioEjecucionHoras > 0 ? 'h / tarea' : '',
      insignia: resumen.promedioEjecucionHoras > 0 ? insigniaVariacion(deltas?.ejecucion, true) : null,
      detalle: resumen.promedioEjecucionHoras > 0 ? 'Técnicos propios, horas reales' : 'Sin tiempos registrados',
    },
    {
      etiqueta: 'OR finalizadas',
      valor: num(ordenes),
      unidad: plural(ordenes, 'orden', 'órdenes'),
      insignia: insigniaVariacion(deltas?.orFinalizadas, false),
      detalle: `${correctivas} ${plural(correctivas, 'correctiva', 'correctivas')} · ${preventivas} ${plural(preventivas, 'preventiva', 'preventivas')}`,
    },
    {
      etiqueta: 'Tickets recibidos',
      valor: num(tickets),
      unidad: plural(tickets, 'ticket', 'tickets'),
      insignia: insigniaVariacion(deltas?.tickets, null),
      detalle: 'Solicitudes del período',
    },
    {
      etiqueta: 'Cierre vs. demanda',
      valor: tickets > 0 ? num(resumen.cierreVsDemanda) : '—',
      unidad: tickets > 0 ? '%' : '',
      insignia: insigniaCierre,
      detalle: `${ordenes} OR / ${tickets} ${plural(tickets, 'ticket', 'tickets')}`,
    },
  ];

  return kpis.map(bloqueKpi).join('');
}

function construirVeredicto(resumen: ResumenPeriodo, alertas: AlertasAtencion): string {
  const tickets = resumen.totalTicketsCreados;
  const ordenes = resumen.totalOrFinalizadas;
  if (tickets === 0 && ordenes === 0) {
    return 'No se registraron tickets ni cierres de órdenes de reparación en el período analizado.';
  }
  const frases: string[] = [];
  const cierre = tickets > 0 ? ` (${num(resumen.cierreVsDemanda)}% de cierre)` : '';
  frases.push(
    `Se recibieron <b>${tickets} ${plural(tickets, 'ticket', 'tickets')}</b> y se finalizaron <b>${ordenes} ${plural(ordenes, 'orden de reparación', 'órdenes de reparación')}</b>${cierre}.`
  );
  if (ordenes > 0) {
    frases.push(`Resolución promedio: <b>${num(resumen.promedioResolucionDias, 1)} días</b>.`);
  }
  if (alertas.orDemoradasMasDe7Dias > 0) {
    const n = alertas.orDemoradasMasDe7Dias;
    frases.push(`<b>${n} ${plural(n, 'OR sigue', 'OR siguen')}</b> abiertas hace más de 7 días.`);
  }
  return frases.join(' ');
}

function bloquePendientes(alertas: AlertasAtencion): string {
  const items: { valor: number; texto: string; tono: Tono }[] = [
    {
      valor: alertas.ticketsSinOR,
      texto: alertas.ticketsSinOR === 1 ? 'ticket pendiente sin OR vinculada' : 'tickets pendientes sin OR vinculada',
      tono: alertas.ticketsSinOR > 0 ? 'aviso' : 'neutro',
    },
    {
      valor: alertas.orDemoradasMasDe7Dias,
      texto: alertas.orDemoradasMasDe7Dias === 1 ? 'OR abierta hace más de 7 días' : 'OR abiertas hace más de 7 días',
      tono: alertas.orDemoradasMasDe7Dias > 0 ? 'alerta' : 'neutro',
    },
    {
      valor: alertas.preventivosProximos7Dias,
      texto: alertas.preventivosProximos7Dias === 1 ? 'preventivo en los próximos 7 días' : 'preventivos en los próximos 7 días',
      tono: alertas.preventivosProximos7Dias > 0 ? 'info' : 'neutro',
    },
    {
      valor: alertas.equiposGarantiaVencida,
      texto: alertas.equiposGarantiaVencida === 1 ? 'equipo con garantía vencida' : 'equipos con garantía vencida',
      tono: alertas.equiposGarantiaVencida > 0 ? 'aviso' : 'neutro',
    },
  ];
  return items
    .map((it) => `<div><b data-tono="${it.tono}">${it.valor}</b><span>${esc(it.texto)}</span></div>`)
    .join('');
}

function construirTabla(series: MesAnalitica[], resumen: ResumenPeriodo, fechaCorta: string): { tabla: string; notaPie: string } {
  const activos = series.filter(
    (m) => m.ticketsCreados > 0 || m.orFinalizadas > 0 || m.tareasTecnicosInternos > 0 || m.tareasEmpresasExternas > 0
  );
  const visibles = activos.slice(-MAX_FILAS_TABLA);
  const totalPropias = series.reduce((acc, m) => acc + m.tareasTecnicosInternos, 0);
  const totalExternas = series.reduce((acc, m) => acc + m.tareasEmpresasExternas, 0);

  const filas =
    visibles.length > 0
      ? visibles
          .map(
            (m) => `
        <tr>
          <td class="mes">${esc(mesLargo(m))}${m.esParcial ? '*' : ''}</td>
          <td class="n">${m.ticketsCreados}</td>
          <td class="n">${m.orFinalizadas}</td>
          <td class="n">${m.ticketsCreados > 0 ? `${num(m.cierreVsDemandaPorcentaje)}%` : '—'}</td>
          <td class="n">${m.orFinalizadas > 0 ? `${num(m.tiempoPromedioResolucionDias, 1)} d` : '—'}</td>
          <td class="n">${m.tareasTecnicosInternos}</td>
          <td class="n">${m.tareasEmpresasExternas}</td>
        </tr>`
          )
          .join('')
      : '<tr><td class="sin-datos" colspan="7">Sin actividad registrada en el período.</td></tr>';

  const tabla = `
    <table>
      <thead>
        <tr>
          <th>Mes</th>
          <th class="n">Tickets</th>
          <th class="n">OR finalizadas</th>
          <th class="n">Cierre</th>
          <th class="n">Resolución prom.</th>
          <th class="n">Tareas fin. propias</th>
          <th class="n">Tareas fin. externas</th>
        </tr>
      </thead>
      <tbody>
        ${filas}
        <tr class="tot">
          <td class="mes">Total del período</td>
          <td class="n">${resumen.totalTicketsCreados}</td>
          <td class="n">${resumen.totalOrFinalizadas}</td>
          <td class="n">${resumen.totalTicketsCreados > 0 ? `${num(resumen.cierreVsDemanda)}%` : '—'}</td>
          <td class="n">${resumen.totalOrFinalizadas > 0 ? `${num(resumen.promedioResolucionDias, 1)} d` : '—'}</td>
          <td class="n">${totalPropias}</td>
          <td class="n">${totalExternas}</td>
        </tr>
      </tbody>
    </table>`;

  const notas: string[] = [];
  if (series.some((m) => m.esParcial)) notas.push(`* Mes en curso, datos al ${fechaCorta}.`);
  if (activos.length > visibles.length) {
    notas.push(`Se muestran los últimos ${visibles.length} meses con actividad; el total incluye todo el período.`);
  }
  const inactivos = series.length - activos.length;
  if (inactivos > 0 && activos.length > 0) {
    notas.push(`${inactivos} ${plural(inactivos, 'mes sin actividad no se muestra', 'meses sin actividad no se muestran')}.`);
  }

  return { tabla, notaPie: notas.join(' ') };
}

// -------------------------------------------------------------
// Construcción del documento
// -------------------------------------------------------------

const ISOTIPO = (tamano: number): string => `
  <svg width="${tamano}" height="${tamano}" viewBox="0 0 30 30" aria-hidden="true">
    <polygon points="15,2 27,9 15,16 3,9" fill="#3cc3bd"/>
    <polygon points="3,9 15,16 15,29 3,22" fill="#1f7a76"/>
    <polygon points="27,9 15,16 15,29 27,22" fill="#14585a"/>
  </svg>`;

const ESTILOS_INFORME = `
  @page { size: A4; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { background: #0a1c1d; }
  body {
    font-family: 'Plus Jakarta Sans', 'Segoe UI', sans-serif;
    color: #112f2f;
    font-size: 8.8pt;
    line-height: 1.45;
    -webkit-font-smoothing: antialiased;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  /* Barra de vista previa (solo pantalla) */
  .barra {
    position: sticky; top: 0; z-index: 10;
    display: flex; justify-content: space-between; align-items: center;
    padding: 10px 24px;
    background: #061516; border-bottom: 1px solid #143538;
    color: #fff;
  }
  .barra-marca { display: flex; align-items: center; gap: 10px; }
  .barra-marca strong { font-family: 'Outfit', sans-serif; font-weight: 500; font-size: 15pt; letter-spacing: .05em; }
  .barra-marca span { font-size: 8pt; color: #9fc3c1; }
  .barra-acciones { display: flex; gap: 8px; }
  .barra button {
    font-family: 'Outfit', sans-serif; font-size: 9.5pt; font-weight: 600;
    padding: 7px 16px; border-radius: 6px; cursor: pointer;
  }
  .btn-pdf { background: #3cc3bd; color: #061516; border: 1px solid #3cc3bd; }
  .btn-pdf:hover { background: #5fd8d2; }
  .btn-cerrar { background: transparent; color: #9fc3c1; border: 1px solid #1f7a76; }
  .btn-cerrar:hover { color: #fff; border-color: #3cc3bd; }

  .page {
    width: 210mm; height: 297mm;
    margin: 16px auto;
    position: relative; overflow: hidden;
    background: #fff;
    box-shadow: 0 10px 30px rgba(0, 0, 0, .45);
    page-break-after: always; break-after: page;
  }
  .page:last-of-type { page-break-after: auto; break-after: auto; }

  /* Portada */
  .hero {
    height: 86mm; padding: 11mm 14mm 0;
    position: relative; overflow: hidden; color: #fff;
    background:
      radial-gradient(150mm 80mm at 88% -12%, rgba(60, 195, 189, .30), transparent 62%),
      linear-gradient(165deg, #0b2b2c, #061516 70%);
  }
  .hero .marca-agua { position: absolute; right: -18mm; top: 12mm; opacity: .09; }
  .top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10mm; position: relative; }
  .brand { display: flex; align-items: center; gap: 9px; flex: none; }
  .brand span { font-family: 'Outfit', sans-serif; font-weight: 500; font-size: 19pt; letter-spacing: .06em; line-height: 1; }
  .meta { display: grid; grid-template-columns: auto auto; column-gap: 8px; row-gap: 1px; font-size: 7.4pt; line-height: 1.6; color: #9fc3c1; text-align: right; }
  .meta b { color: #fff; font-weight: 500; text-align: left; }
  .kicker { margin-top: 8mm; font-size: 8.6pt; color: #3cc3bd; font-weight: 600; letter-spacing: .02em; position: relative; }
  h1 { font-family: 'Outfit', sans-serif; font-weight: 600; font-size: 30pt; line-height: 1.05; margin: 2mm 0 4mm; position: relative; }
  .verdict { font-size: 11pt; line-height: 1.5; max-width: 160mm; color: #e3f1f0; position: relative; }
  .verdict b { font-weight: 700; color: #fff; }

  .kpis {
    margin: -14mm 14mm 0; position: relative;
    display: grid; grid-template-columns: repeat(5, 1fr);
    background: #fff; border-radius: 9px;
    box-shadow: 0 6px 22px rgba(6, 21, 22, .16);
  }
  .kpi { padding: 10px 11px 9px; border-right: 1px solid #e3eceb; min-width: 0; }
  .kpi:last-child { border-right: 0; }
  .kl { font-family: 'JetBrains Mono', monospace; font-size: 6pt; letter-spacing: .07em; text-transform: uppercase; color: #587272; font-weight: 500; height: 7mm; }
  .kv { font-family: 'Outfit', sans-serif; font-weight: 600; font-size: 21pt; line-height: 1; white-space: nowrap; }
  .kv small { font-family: 'Plus Jakarta Sans', sans-serif; font-size: 7.6pt; color: #587272; font-weight: 500; margin-left: 4px; }
  .ks { display: flex; align-items: center; gap: 5px; margin-top: 6px; height: 4.2mm; font-size: 7.3pt; font-weight: 700; white-space: nowrap; }
  .ks i { width: 7px; height: 7px; border-radius: 50%; background: currentColor; flex: none; }
  .kd { font-size: 7pt; color: #587272; margin-top: 2px; line-height: 1.35; }

  [data-tono="ok"] { color: #2a9d63; }
  [data-tono="aviso"] { color: #c27c0e; }
  [data-tono="alerta"] { color: #d6483e; }
  [data-tono="info"] { color: #1f7a76; }
  [data-tono="neutro"] { color: #6b8584; }

  .sec { padding: 0 14mm; }
  .sh { display: flex; align-items: baseline; justify-content: space-between; margin: 6mm 0 2.5mm; }
  .sh h2 { font-family: 'Outfit', sans-serif; font-weight: 600; font-size: 13.5pt; }
  .sh span { font-size: 7.6pt; color: #587272; }

  .finds { display: grid; grid-template-columns: 1fr 1fr; gap: 4mm 9mm; }
  .find { border-top: 2px solid #1f7a76; padding-top: 2.2mm; color: #112f2f; }
  .find[data-tono="alerta"] { border-top-color: #d6483e; }
  .find[data-tono="aviso"] { border-top-color: #e0a030; }
  .find[data-tono="ok"] { border-top-color: #2a9d63; }
  .find[data-tono="neutro"] { border-top-color: #9db7b5; }
  .find h3 { font-family: 'Outfit', sans-serif; font-weight: 600; font-size: 10.4pt; line-height: 1.2; margin-bottom: 1mm; }
  .find p { font-size: 8.3pt; line-height: 1.45; }
  .sin-hallazgos { font-size: 8.3pt; color: #587272; }

  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 5mm; padding: 6mm 14mm 0; }
  .cb { background: #f1f7f6; border-radius: 8px; padding: 10px 12px 9px; min-width: 0; }
  .cb.wide { grid-column: 1 / -1; }
  .lab { font-size: 7pt; color: #587272; margin-bottom: 2px; text-transform: uppercase; letter-spacing: .04em; font-weight: 600; }
  .cb h3 { font-family: 'Outfit', sans-serif; font-weight: 600; font-size: 10.2pt; line-height: 1.25; margin-bottom: 6px; min-height: 9mm; }
  .cb.wide h3 { min-height: 0; }
  .cb svg { display: block; overflow: visible; }
  .nota { font-size: 7.6pt; line-height: 1.4; color: #3b5757; border-top: 1px solid #d3e1df; margin-top: 7px; padding-top: 5px; }
  .vacio {
    height: 30mm; display: flex; align-items: center; justify-content: center; text-align: center;
    padding: 0 6mm; font-size: 8pt; color: #587272;
    border: 1px dashed #c4d7d5; border-radius: 6px; background: #fff;
  }

  svg text { font-family: 'Plus Jakarta Sans', sans-serif; fill: #112f2f; }
  svg .eje { stroke: #c4d7d5; stroke-width: .7; }
  svg .guia { stroke: #c4d7d5; stroke-width: .7; stroke-dasharray: 2 3; }
  svg .tick { font-family: 'JetBrains Mono', monospace; font-size: 6.6px; fill: #587272; letter-spacing: .03em; }
  svg .mes { fill: #112f2f; }
  svg .valor { font-family: 'Outfit', sans-serif; font-weight: 600; fill: #112f2f; paint-order: stroke; stroke: #f1f7f6; stroke-width: 2.5px; stroke-linejoin: round; }
  svg .valor.cero { fill: #8aa3a2; font-weight: 500; }
  svg .valor-sec { font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 500; fill: #587272; }
  svg .categoria { font-size: 8px; fill: #112f2f; }
  svg .leyenda { font-size: 7.4px; fill: #587272; }
  svg .leyenda-fuerte { font-size: 8.4px; font-weight: 700; fill: #112f2f; }
  svg .meta { stroke: #d9693f; stroke-width: 1; stroke-dasharray: 4 3; }
  svg .meta-texto { font-size: 7px; font-weight: 700; fill: #d9693f; }
  svg .acumulado { font-family: 'JetBrains Mono', monospace; font-size: 7.4px; fill: #8aa3a2; }
  svg .acumulado.vital { fill: #1f7a76; font-weight: 600; }
  svg .dona-valor { font-family: 'Outfit', sans-serif; font-weight: 600; font-size: 15px; fill: #112f2f; }

  .att {
    margin: 0 14mm; padding: 3.6mm 0;
    display: grid; grid-template-columns: repeat(4, 1fr);
    background: linear-gradient(165deg, #0b2b2c, #061516);
    border-radius: 8px; color: #fff;
  }
  .att div { padding: 0 5mm; border-right: 1px solid rgba(255, 255, 255, .14); }
  .att div:last-child { border-right: 0; }
  .att b { display: block; font-family: 'Outfit', sans-serif; font-weight: 600; font-size: 20pt; line-height: 1; }
  .att span { display: block; margin-top: 3px; font-size: 7.3pt; line-height: 1.3; color: #b9d6d4; }
  .att b[data-tono="aviso"] { color: #ffc24a; }
  .att b[data-tono="alerta"] { color: #ff8a63; }
  .att b[data-tono="info"] { color: #3cc3bd; }
  .att b[data-tono="neutro"] { color: #5f8583; }

  .ft {
    position: absolute; left: 14mm; right: 14mm; bottom: 7mm;
    display: flex; justify-content: space-between; gap: 6mm;
    padding-top: 6px; border-top: 1px solid #d8e5e4;
    font-size: 6.6pt; color: #587272;
  }

  /* Página de detalle */
  .h2band {
    height: 28mm; padding: 9mm 14mm 0; color: #fff; position: relative; overflow: hidden;
    background:
      radial-gradient(120mm 60mm at 92% -30%, rgba(60, 195, 189, .28), transparent 62%),
      linear-gradient(165deg, #0b2b2c, #061516 70%);
  }
  .h2band h1 { font-size: 18pt; margin: 0; }
  .h2band .brand span { font-size: 12pt; }
  .h2band .sub { font-size: 8pt; color: #9fc3c1; margin-top: 1.2mm; }

  table { width: 100%; border-collapse: collapse; font-size: 8pt; }
  th {
    font-family: 'JetBrains Mono', monospace; font-weight: 500; font-size: 6pt;
    letter-spacing: .05em; text-transform: uppercase; color: #587272;
    text-align: left; padding: 4px 6px; border-bottom: 2px solid #112f2f;
  }
  td { height: 6.8mm; padding: 0 6px; border-bottom: 1px solid #e0eae9; vertical-align: middle; }
  td.n, th.n { text-align: right; font-variant-numeric: tabular-nums; }
  td.mes { font-weight: 600; white-space: nowrap; }
  td.sin-datos { text-align: center; color: #587272; height: 12mm; }
  tr.tot td { font-weight: 700; border-top: 1px solid #112f2f; border-bottom: 2px solid #112f2f; }
  .pie-tabla { font-size: 7pt; color: #587272; margin-top: 2mm; }

  @media print {
    html, body { background: #fff; }
    .barra { display: none; }
    .page { margin: 0; box-shadow: none; }
  }
`;

export function construirHTMLInformeAnalitica({
  datos,
  periodo,
  rangoPersonalizado,
  nombreUsuario,
  rolUsuario,
  fechaEmision = new Date(),
}: OpcionesInformePDF): string {
  const { resumen, seriesMensuales, equiposCriticos, fallasPareto, especialidadesCarga, alertas } = datos;

  const fechaCorta = fechaEmision.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
  const hora = fechaEmision.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit' });
  const fechaArchivo = `${fechaEmision.getFullYear()}-${String(fechaEmision.getMonth() + 1).padStart(2, '0')}-${String(fechaEmision.getDate()).padStart(2, '0')}`;
  const textoPeriodo = describirPeriodo(periodo, seriesMensuales, rangoPersonalizado);
  const responsable = nombreUsuario
    ? `${nombreUsuario}${rolUsuario && rolUsuario !== nombreUsuario ? ` (${rolUsuario})` : ''}`
    : rolUsuario || 'Administrador';

  // Total real de fallas del período (todas, no solo el top de equipos)
  const totalFallas = fallasPareto.reduce((acc, f) => acc + f.casos, 0);

  const gDemanda = graficoDemanda(seriesMensuales, resumen);
  const gResolucion = graficoResolucion(seriesMensuales, resumen);
  const gEquipos = graficoEquipos(equiposCriticos, totalFallas);
  const gPareto = graficoPareto(fallasPareto);
  const gCapacidad = graficoCapacidad(resumen, especialidadesCarga);
  const hallazgos = construirHallazgos(datos, totalFallas);
  const { tabla, notaPie } = construirTabla(seriesMensuales, resumen, fechaCorta);
  const hayMesParcial = seriesMensuales.some((m) => m.esParcial);

  const bloqueHallazgos =
    hallazgos.length > 0
      ? `<div class="finds">${hallazgos
          .map((h) => `<div class="find" data-tono="${h.tono}"><h3>${esc(h.titulo)}</h3><p>${h.texto}</p></div>`)
          .join('')}</div>`
      : '<p class="sin-hallazgos">No hay datos suficientes en el período para destacar puntos clave.</p>';

  const pie = (pagina: number, extra: string): string => `
    <footer class="ft">
      <span>PRISMA · Plataforma Integral de Mantenimiento · Documento confidencial</span>
      <span>${extra}Página ${pagina} de 2</span>
    </footer>`;

  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <title>Informe de mantenimiento PRISMA ${fechaArchivo}</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&family=JetBrains+Mono:wght@500;600&display=swap" rel="stylesheet">
  <style>${ESTILOS_INFORME}</style>
</head>
<body>
  <div class="barra">
    <div class="barra-marca">
      ${ISOTIPO(22)}
      <strong>prisma</strong>
      <span>Vista previa del informe · 2 páginas A4</span>
    </div>
    <div class="barra-acciones">
      <button type="button" class="btn-pdf" onclick="window.print()">Guardar como PDF</button>
      <button type="button" class="btn-cerrar" onclick="window.close()">Cerrar</button>
    </div>
  </div>

  <main class="page">
    <header class="hero">
      <div class="marca-agua">${ISOTIPO(250)}</div>
      <div class="top">
        <div class="brand">${ISOTIPO(30)}<span>prisma</span></div>
        <div class="meta">
          <span>Emitido</span><b>${fechaCorta} · ${hora}</b>
          <span>Responsable</span><b>${esc(responsable)}</b>
          <span>Período</span><b>${esc(textoPeriodo)}</b>
        </div>
      </div>
      <div class="kicker">Informe de gestión y rendimiento operativo</div>
      <h1>Informe de mantenimiento</h1>
      <p class="verdict">${construirVeredicto(resumen, alertas)}</p>
    </header>

    <div class="kpis">${construirKpis(resumen, seriesMensuales)}</div>

    <section class="sec">
      <div class="sh"><h2>Puntos clave del período</h2></div>
      ${bloqueHallazgos}
    </section>

    <div class="grid">
      ${tarjetaGrafico('Tickets recibidos y OR finalizadas por mes', gDemanda)}
      ${tarjetaGrafico('Tiempo promedio de resolución de OR', gResolucion)}
    </div>

    <section class="sec">
      <div class="sh"><h2>Pendientes</h2><span>A la fecha de emisión</span></div>
    </section>
    <div class="att">${bloquePendientes(alertas)}</div>

    ${pie(1, hayMesParcial ? `* Mes en curso, datos al ${fechaCorta} · ` : '')}
  </main>

  <main class="page">
    <header class="h2band">
      <div class="top">
        <div>
          <h1>Equipos, fallas y capacidad</h1>
          <div class="sub">${esc(textoPeriodo)}</div>
        </div>
        <div class="brand">${ISOTIPO(22)}<span>prisma</span></div>
      </div>
    </header>

    <div class="grid">
      ${tarjetaGrafico('Equipos con más fallas', gEquipos)}
      ${tarjetaGrafico('Fallas más frecuentes', gPareto)}
      ${tarjetaGrafico('Tareas activas por ejecutor y especialidad · a la fecha de emisión', gCapacidad, 'wide')}
    </div>

    <section class="sec">
      <div class="sh"><h2>Detalle mensual</h2><span>Meses con actividad registrada</span></div>
      ${tabla}
      ${notaPie ? `<p class="pie-tabla">${esc(notaPie)}</p>` : ''}
    </section>

    ${pie(2, '')}
  </main>
</body>
</html>`;
}

export function exportarInformeAnaliticaPDF(opciones: OpcionesInformePDF): void {
  const contenidoHTML = construirHTMLInformeAnalitica(opciones);

  const ventana = window.open('', '_blank', 'width=1120,height=940');
  if (ventana) {
    ventana.document.open();
    ventana.document.write(contenidoHTML);
    ventana.document.close();
    ventana.focus();
    return;
  }

  // Ventana emergente bloqueada: imprimir desde un iframe oculto cuando las fuentes estén listas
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
  docIframe.write(contenidoHTML);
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
