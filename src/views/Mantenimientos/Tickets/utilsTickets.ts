import { Monitor, Laptop, Router, Server, Printer, LucideIcon } from 'lucide-react';

/**
 * Retorna una cadena de tiempo relativo en español (ej. "hace 5 min", "hace 2 h", "hace 3 d").
 */
export function tiempoRelativo(iso: string): string {
  if (!iso) return '—';
  const ahora = new Date();
  const fecha = new Date(iso);
  const diffMs = ahora.getTime() - fecha.getTime();
  const min = Math.round(diffMs / 60000);
  if (min < 1) return 'ahora';
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} h`;
  const d = Math.round(h / 24);
  if (d < 30) return `hace ${d} d`;
  return fecha.toLocaleDateString('es-AR');
}

/**
 * Retorna fecha y hora legible (ej. "25/10/2026 · 14:30").
 */
export function fechaHoraFormato(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.toLocaleDateString('es-AR')} · ${d.toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

/**
 * Rellena números con ceros a la izquierda (ej. 49 -> "049").
 */
export function padNumeroTicket(n: number, longitud = 3): string {
  return String(n).padStart(longitud, '0');
}

/**
 * Devuelve el componente icono adecuado según el nombre del tipo de equipo.
 */
export function obtenerIconoTipoEquipo(tipoNombre?: string): LucideIcon {
  const t = (tipoNombre || '').toLowerCase();
  if (t.includes('notebook') || t.includes('laptop')) return Laptop;
  if (t.includes('red') || t.includes('router') || t.includes('switch')) return Router;
  if (t.includes('servidor') || t.includes('server')) return Server;
  if (t.includes('impres') || t.includes('printer')) return Printer;
  return Monitor;
}

export interface IdentificableEquipo {
  id: number;
  nombre: string;
  codigo?: string | null;
}

/**
 * Busca un equipo a partir de un valor escaneado (código de barras, QR, ID con ceros, URL o JSON).
 */
export function buscarEquipoPorCodigo<T extends IdentificableEquipo>(
  codigoEscaneado: string,
  equipos: T[]
): T | undefined {
  const texto = codigoEscaneado.trim();
  if (!texto) return undefined;

  const textoLower = texto.toLowerCase();

  // 1. Coincidencia directa por código exacto o ID exacto como string
  let encontrado = equipos.find(
    (eq) =>
      (eq.codigo && eq.codigo.trim().toLowerCase() === textoLower) ||
      String(eq.id) === texto
  );
  if (encontrado) return encontrado;

  // 2. Coincidencia con relleno de ceros (ej. código "001", "042" de las etiquetas de inventario)
  encontrado = equipos.find((eq) => String(eq.id).padStart(3, '0') === texto);
  if (encontrado) return encontrado;

  // 3. Si el texto leído es JSON (ej. { "id": 1 } o { "codigo": "..." })
  if (texto.startsWith('{') && texto.endsWith('}')) {
    try {
      const parsed = JSON.parse(texto) as Record<string, unknown>;
      const idJson = parsed.id ?? parsed.eqpId ?? parsed.EQP_ID;
      const codJson = parsed.codigo ?? parsed.EQP_codigo;
      if (idJson !== undefined && idJson !== null) {
        encontrado = equipos.find((eq) => eq.id === Number(idJson));
        if (encontrado) return encontrado;
      }
      if (codJson && typeof codJson === 'string') {
        const codNormalizado = codJson.trim().toLowerCase();
        encontrado = equipos.find(
          (eq) => eq.codigo && eq.codigo.trim().toLowerCase() === codNormalizado
        );
        if (encontrado) return encontrado;
      }
    } catch {
      // Ignorar fallo de parseo JSON
    }
  }

  // 4. Si el texto leído es una URL (ej. https://.../equipos/5 o ...?id=5 o ...?equipo=5)
  if (texto.includes('://') || texto.startsWith('/')) {
    try {
      const url = new URL(
        texto,
        typeof window !== 'undefined' ? window.location.origin : 'http://localhost'
      );
      const paramId =
        url.searchParams.get('id') ||
        url.searchParams.get('equipo') ||
        url.searchParams.get('eqpId') ||
        url.searchParams.get('eqp_id');
      const paramCod = url.searchParams.get('codigo');

      if (paramId) {
        const num = Number(paramId);
        if (!isNaN(num)) {
          encontrado = equipos.find((eq) => eq.id === num);
          if (encontrado) return encontrado;
        }
      }
      if (paramCod) {
        const codNormalizado = paramCod.trim().toLowerCase();
        encontrado = equipos.find(
          (eq) => eq.codigo && eq.codigo.trim().toLowerCase() === codNormalizado
        );
        if (encontrado) return encontrado;
      }
      const partesRuta = url.pathname.split('/').filter(Boolean);
      const ultimoSegmento = partesRuta[partesRuta.length - 1];
      if (ultimoSegmento && /^\d+$/.test(ultimoSegmento)) {
        const num = Number(ultimoSegmento);
        encontrado = equipos.find((eq) => eq.id === num);
        if (encontrado) return encontrado;
      }
    } catch {
      // Ignorar fallo de parsing URL
    }
  }

  // 5. Extracción de dígitos numéricos para etiquetas legibles (ej. "EQP #001", "EQP-012", "#5")
  const soloNumeros = texto.replace(/\D/g, '');
  if (soloNumeros) {
    const numId = parseInt(soloNumeros, 10);
    if (!isNaN(numId)) {
      encontrado = equipos.find((eq) => eq.id === numId);
      if (encontrado) return encontrado;
    }
  }

  // 6. Coincidencia por nombre exacto
  encontrado = equipos.find((eq) => eq.nombre.trim().toLowerCase() === textoLower);
  if (encontrado) return encontrado;

  return undefined;
}
