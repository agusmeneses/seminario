// Captura temprana del pedido de instalación PWA.
// Se registra a nivel módulo (apenas carga el JS) para no perder el evento
// beforeinstallprompt si el navegador lo dispara antes de montar los componentes.

export interface PedidoInstalacion extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

let pedidoPendiente: PedidoInstalacion | null = null;
const oyentes = new Set<() => void>();

function avisar() {
  oyentes.forEach((fn) => {
    try {
      fn();
    } catch {
      // Un oyente roto no bloquea a los demás
    }
  });
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    pedidoPendiente = e as PedidoInstalacion;
    avisar();
  });
  window.addEventListener('appinstalled', () => {
    pedidoPendiente = null;
    avisar();
  });
}

export function obtenerPedidoInstalacion(): PedidoInstalacion | null {
  return pedidoPendiente;
}

export function consumirPedidoInstalacion(): PedidoInstalacion | null {
  const pedido = pedidoPendiente;
  pedidoPendiente = null;
  return pedido;
}

export function suscribirPedidoInstalacion(fn: () => void): () => void {
  oyentes.add(fn);
  return () => {
    oyentes.delete(fn);
  };
}

export function esIOS(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export function appYaInstalada(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(display-mode: standalone)').matches;
}
