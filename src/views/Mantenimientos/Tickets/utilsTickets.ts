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
