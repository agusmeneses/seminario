import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import { supabaseCliente } from '../lib/supabaseCliente';
import { useAutenticacion } from './ContextoAutenticacion';
import { AlertaOperativa } from '../types/notificacionOperativa';
import { ordenarMotivosDescendente } from '../lib/formatoMotivos';

interface ContextoNotificacionesOperativasValores {
  alertas: AlertaOperativa[];
  cantidadAlertas: number;
  cantidadNoLeidas: number;
  estaCargando: boolean;
  descartarAlerta: (id: string) => void;
  descartarTodas: () => void;
  marcarTodasComoVistas: () => void;
  marcarAlertasVisualesComoLeidas: () => void;
  recargarAlertas: () => Promise<void>;
}

const ContextoNotificacionesOperativas = createContext<
  ContextoNotificacionesOperativasValores | undefined
>(undefined);

const PREFIJO_STORAGE = 'prisma_alertas_descartadas';
const PREFIJO_VISTAS_STORAGE = 'prisma_alertas_vistas';

const obtenerClaveStorage = (rol?: string, legajo?: number | string): string => {
  return `${PREFIJO_STORAGE}_${rol || 'anon'}_${legajo || '0'}`;
};

const obtenerClaveVistasStorage = (rol?: string, legajo?: number | string): string => {
  return `${PREFIJO_VISTAS_STORAGE}_${rol || 'anon'}_${legajo || '0'}`;
};

const obtenerDescartadasDesdeStorage = (clave: string): Set<string> => {
  try {
    const raw = localStorage.getItem(clave);
    if (!raw) return new Set<string>();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set<string>(parsed.map(String));
    }
  } catch {
    // Si falla el parseo, se inicia vacío
  }
  return new Set<string>();
};

const guardarDescartadasEnStorage = (clave: string, conjunto: Set<string>): void => {
  try {
    localStorage.setItem(clave, JSON.stringify(Array.from(conjunto)));
  } catch {
    // Manejo silencioso en caso de cupo de almacenamiento local
  }
};

const extraerUltimoMotivo = (textoCompleto?: string | null): string => {
  if (!textoCompleto) return '';
  const ordenado = ordenarMotivosDescendente(textoCompleto);
  const primeraEntrada = ordenado.split('\n')[0] || '';
  // Si tiene el formato [DD/MM HH:mm] Motivo, quitamos la fecha para brevedad en la tarjeta
  const match = primeraEntrada.match(/^\[.*?\]\s*(.*)$/);
  return match && match[1] ? match[1].trim() : primeraEntrada.trim();
};

const parsearFechaDeTexto = (texto?: string | null): string | null => {
  if (!texto) return null;
  const ordenado = ordenarMotivosDescendente(texto);
  const primeraEntrada = ordenado.split('\n')[0] || '';
  const match = primeraEntrada.match(/\[(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\s+(.*?)\]/);
  if (!match) return null;

  const dia = parseInt(match[1], 10);
  const mes = parseInt(match[2], 10) - 1;
  const anio = match[3] ? parseInt(match[3], 10) : new Date().getFullYear();
  const parteHora = match[4].trim();

  let horas = 0;
  let minutos = 0;
  const esPM = /p\.?\s*m\.?/i.test(parteHora);
  const esAM = /a\.?\s*m\.?/i.test(parteHora);
  const horaLimpia = parteHora.replace(/[^\d:]/g, '');
  const [hStr, mStr] = horaLimpia.split(':');
  horas = parseInt(hStr || '0', 10);
  minutos = parseInt(mStr || '0', 10);
  if (esPM && horas < 12) horas += 12;
  if (esAM && horas === 12) horas = 0;

  const fecha = new Date(anio, mes, dia, horas, minutos);
  return isNaN(fecha.getTime()) ? null : fecha.toISOString();
};

const generarHashSimple = (str: string): string => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
};

export const ProveedorNotificacionesOperativas: React.FC<{
  children: React.ReactNode;
}> = ({ children }) => {
  const { usuario } = useAutenticacion();
  const [alertas, setAlertas] = useState<AlertaOperativa[]>([]);
  const [cantidadNoLeidas, setCantidadNoLeidas] = useState<number>(0);
  const [estaCargando, setEstaCargando] = useState<boolean>(false);
  const descartadasRef = useRef<Set<string>>(new Set<string>());
  const vistasRef = useRef<Set<string>>(new Set<string>());
  const menuAbiertoRef = useRef<boolean>(false);
  const alertasRef = useRef<AlertaOperativa[]>([]);

  const claveStorage = obtenerClaveStorage(usuario?.rol, usuario?.legajo);
  const claveVistasStorage = obtenerClaveVistasStorage(usuario?.rol, usuario?.legajo);

  // Sincronizar descartadas y vistas en memoria al cambiar de usuario
  useEffect(() => {
    if (usuario) {
      descartadasRef.current = obtenerDescartadasDesdeStorage(claveStorage);
      vistasRef.current = obtenerDescartadasDesdeStorage(claveVistasStorage);
    } else {
      descartadasRef.current = new Set<string>();
      vistasRef.current = new Set<string>();
      setAlertas([]);
      alertasRef.current = [];
      setCantidadNoLeidas(0);
    }
  }, [usuario?.idAuth, usuario?.rol, usuario?.legajo, claveStorage, claveVistasStorage]);

  const cargarAlertas = useCallback(async () => {
    if (!usuario) {
      setAlertas([]);
      return;
    }

    setEstaCargando(true);
    const descartadas = descartadasRef.current;
    const listaResultante: AlertaOperativa[] = [];

    try {
      // 1. Rol Administrador: OR en Revisión (5), Tareas suspendidas (2) y Nuevos tickets (0)
      if (usuario.rol === 'Administrador') {
        const [resORs, resTareas, resTickets] = await Promise.all([
          supabaseCliente
            .from('OR')
            .select(`
              OR_ID,
              OR_descripcion,
              OR_fecha_alta,
              Equipo:EQUIPO_ID (
                EQP_nombre
              ),
              Linea_Tarea (
                LINTAR_fecha_hr_fin_real
              )
            `)
            .eq('OR_estado', 5)
            .order('OR_ID', { ascending: false }),
          supabaseCliente
            .from('Linea_Tarea')
            .select(`
              OR_ID,
              LINTAR_NRO,
              LINTAR_motivo_suspension,
              fecha_hr_ult_susp,
              Tarea_Generica (
                TAR_nombre
              ),
              Tecnico (
                TEC_nya
              )
            `)
            .eq('LINTAR_estado', 2)
            .eq('LINTAR_activo', true)
            .order('OR_ID', { ascending: false }),
          supabaseCliente
            .from('Ticket')
            .select(`
              TCK_ID,
              TCK_fecha_Hora_creado,
              Equipo:EQP_ID (
                EQP_nombre
              ),
              Usuario_Autorizado (
                USRAUT_nya
              ),
              Linea_Ticket (
                LT_descripcion,
                LT_activo
              )
            `)
            .eq('TCK_estado', 0)
            .eq('TCK_activo', true)
            .order('TCK_ID', { ascending: false }),
        ]);

        if (resORs.error) {
          console.error('Error al consultar ORs en revisión:', resORs.error);
        }
        if (resTareas.error) {
          console.error('Error al consultar tareas suspendidas:', resTareas.error);
        }
        if (resTickets.error) {
          console.error('Error al consultar nuevos tickets:', resTickets.error);
        }

        if (resORs.data) {
          interface FilaORRevision {
            OR_ID: number;
            OR_descripcion?: string | null;
            OR_fecha_alta?: string | null;
            Equipo?: { EQP_nombre?: string } | { EQP_nombre?: string }[] | null;
            Linea_Tarea?: { LINTAR_fecha_hr_fin_real?: string | null }[] | null;
          }
          for (const item of resORs.data as FilaORRevision[]) {
            const tareas = Array.isArray(item.Linea_Tarea) ? item.Linea_Tarea : [];
            const ultimaFechaFin = tareas.reduce<string | undefined>((max, t) => {
              if (!t?.LINTAR_fecha_hr_fin_real) return max;
              if (!max || t.LINTAR_fecha_hr_fin_real > max) return t.LINTAR_fecha_hr_fin_real;
              return max;
            }, undefined);
            const fechaRef = ultimaFechaFin || item.OR_fecha_alta;

            const hashRev = generarHashSimple(
              tareas.map((t) => t?.LINTAR_fecha_hr_fin_real || '').join('_') || 'rev_base'
            );
            const idAlerta = `or_rev_${item.OR_ID}_${hashRev}`;
            if (!descartadas.has(idAlerta)) {
              const nombreEq = Array.isArray(item.Equipo)
                ? item.Equipo[0]?.EQP_nombre
                : item.Equipo?.EQP_nombre;
              const textoBase = nombreEq
                ? `Tareas finalizadas en ${nombreEq}. Requiere tu visto bueno.`
                : 'Todas las tareas fueron completadas. Requiere tu visto bueno.';
              const descripcionAdicional = item.OR_descripcion
                ? `\n${item.OR_descripcion}`
                : '';

              listaResultante.push({
                id: idAlerta,
                tipo: 'or_revision',
                titulo: `OR #${item.OR_ID} lista para revisión`,
                mensaje: `${textoBase}${descripcionAdicional}`,
                fechaReferencia: fechaRef || undefined,
                entidadTipo: 'or',
                entidadId: item.OR_ID,
                orId: item.OR_ID,
              });
            }
          }
        }

        if (resTareas.data) {
          interface FilaTareaSuspendida {
            OR_ID: number;
            LINTAR_NRO: string | number;
            LINTAR_motivo_suspension?: string | null;
            fecha_hr_ult_susp?: string | null;
            Tarea_Generica?: { TAR_nombre?: string } | { TAR_nombre?: string }[] | null;
            Tecnico?: { TEC_nya?: string } | { TEC_nya?: string }[] | null;
          }
          for (const item of resTareas.data as FilaTareaSuspendida[]) {
            const hashMotivo = generarHashSimple(item.LINTAR_motivo_suspension || 'susp');
            const idAlerta = `tarea_susp_${item.OR_ID}_${item.LINTAR_NRO}_${hashMotivo}`;
            if (!descartadas.has(idAlerta)) {
              const nombreTar = Array.isArray(item.Tarea_Generica)
                ? item.Tarea_Generica[0]?.TAR_nombre
                : item.Tarea_Generica?.TAR_nombre || 'Tarea';
              const nombreTec = Array.isArray(item.Tecnico)
                ? item.Tecnico[0]?.TEC_nya
                : item.Tecnico?.TEC_nya;
              const motivoLimpio = extraerUltimoMotivo(item.LINTAR_motivo_suspension);
              const detalleMotivo = motivoLimpio ? `\nMotivo: ${motivoLimpio}` : '';
              const fechaSusp = parsearFechaDeTexto(item.LINTAR_motivo_suspension) || item.fecha_hr_ult_susp || (typeof item.LINTAR_NRO === 'string' ? item.LINTAR_NRO : undefined);

              listaResultante.push({
                id: idAlerta,
                tipo: 'tarea_suspendida',
                titulo: `Tarea suspendida en OR #${item.OR_ID}`,
                mensaje: `"${nombreTar}" fue suspendida${nombreTec ? ` por ${nombreTec}` : ''}.${detalleMotivo}`,
                fechaReferencia: fechaSusp,
                entidadTipo: 'or',
                entidadId: item.OR_ID,
                orId: item.OR_ID,
                lintarNro: String(item.LINTAR_NRO),
              });
            }
          }
        }

        if (resTickets.data) {
          interface FilaTicketNuevo {
            TCK_ID: number;
            TCK_fecha_Hora_creado?: string;
            Equipo?: { EQP_nombre?: string } | { EQP_nombre?: string }[] | null;
            Usuario_Autorizado?: { USRAUT_nya?: string } | { USRAUT_nya?: string }[] | null;
            Linea_Ticket?: { LT_descripcion?: string; LT_activo?: boolean }[] | null;
          }

          for (const item of resTickets.data as FilaTicketNuevo[]) {
            const idAlerta = `ticket_nuevo_${item.TCK_ID}`;
            if (!descartadas.has(idAlerta)) {
              const nombreEq = Array.isArray(item.Equipo)
                ? item.Equipo[0]?.EQP_nombre
                : item.Equipo?.EQP_nombre || 'Equipo';
              const reportero = Array.isArray(item.Usuario_Autorizado)
                ? item.Usuario_Autorizado[0]?.USRAUT_nya
                : item.Usuario_Autorizado?.USRAUT_nya;

              const lineasActivas = (item.Linea_Ticket || []).filter(
                (l) => l.LT_activo !== false && l.LT_descripcion
              );
              const primeraDescripcion = lineasActivas[0]?.LT_descripcion;
              const detalleFalla = primeraDescripcion ? `\n${primeraDescripcion}` : '';

              listaResultante.push({
                id: idAlerta,
                tipo: 'ticket_creado',
                titulo: `Nuevo ticket #${item.TCK_ID}`,
                mensaje: `${
                  reportero
                    ? `${reportero} reportó un ticket en ${nombreEq}.`
                    : `Se reportó un nuevo ticket en ${nombreEq}.`
                }${detalleFalla}`,
                fechaReferencia: item.TCK_fecha_Hora_creado,
                entidadTipo: 'ticket',
                entidadId: item.TCK_ID,
                ticketId: item.TCK_ID,
              });
            }
          }
        }
      }

      // 2. Rol Técnico: Tareas asignadas pendientes (0) y Tareas reabiertas (con motivo de reapertura)
      if (usuario.rol === 'Técnico') {
        const legajoTec = Number(usuario.legajo);
        const { data: tareasData } = await supabaseCliente
          .from('Linea_Tarea')
          .select(`
            OR_ID,
            LINTAR_NRO,
            LINTAR_estado,
            LINTAR_motivo_reapertura,
            OR:OR_ID (
              OR_fecha_fin,
              OR_fecha_alta
            ),
            Tarea_Generica (
              TAR_nombre
            )
          `)
          .eq('TEC_LEG', legajoTec)
          .eq('LINTAR_activo', true)
          .order('OR_ID', { ascending: false });

        if (tareasData) {
          interface FilaTareaTecnico {
            OR_ID: number;
            LINTAR_NRO: string | number;
            LINTAR_estado: number;
            LINTAR_motivo_reapertura?: string | null;
            OR?: { OR_fecha_fin?: string | null; OR_fecha_alta?: string | null } | { OR_fecha_fin?: string | null; OR_fecha_alta?: string | null }[] | null;
            Tarea_Generica?: { TAR_nombre?: string } | { TAR_nombre?: string }[] | null;
          }

          for (const item of tareasData as FilaTareaTecnico[]) {
            const nombreTar = Array.isArray(item.Tarea_Generica)
              ? item.Tarea_Generica[0]?.TAR_nombre
              : item.Tarea_Generica?.TAR_nombre || 'Tarea';

            // Alerta de Tarea Reabierta
            if (
              item.LINTAR_motivo_reapertura &&
              (item.LINTAR_estado === 0 || item.LINTAR_estado === 1)
            ) {
              const hashReap = generarHashSimple(item.LINTAR_motivo_reapertura || 'reap');
              const idAlerta = `tarea_reab_${item.OR_ID}_${item.LINTAR_NRO}_${hashReap}`;
              if (!descartadas.has(idAlerta)) {
                const motivoLimpio = extraerUltimoMotivo(item.LINTAR_motivo_reapertura);
                const detalleMotivo = motivoLimpio ? `\nMotivo: ${motivoLimpio}` : '';
                const fechaReap = parsearFechaDeTexto(item.LINTAR_motivo_reapertura);
                listaResultante.push({
                  id: idAlerta,
                  tipo: 'tarea_reabierta',
                  titulo: `Tarea reabierta en OR #${item.OR_ID}`,
                  mensaje: `"${nombreTar}" fue reabierta por el administrador.${detalleMotivo}`,
                  fechaReferencia: fechaReap || undefined,
                  entidadTipo: 'tarea',
                  entidadId: `${item.OR_ID}_${item.LINTAR_NRO}`,
                  orId: item.OR_ID,
                  lintarNro: String(item.LINTAR_NRO),
                });
              }
            } else if (item.LINTAR_estado === 0 && !item.LINTAR_motivo_reapertura) {
              // Alerta de Nueva Tarea asignada
              const idAlerta = `tarea_asig_${item.OR_ID}_${item.LINTAR_NRO}`;
              if (!descartadas.has(idAlerta)) {
                const orObj = Array.isArray(item.OR) ? item.OR[0] : item.OR;
                const lintarStr = String(item.LINTAR_NRO || '');
                const esIsoValido = lintarStr.includes('-') && !isNaN(Date.parse(lintarStr));
                const fechaReferencia = esIsoValido ? lintarStr : (orObj?.OR_fecha_alta || undefined);

                listaResultante.push({
                  id: idAlerta,
                  tipo: 'tarea_asignada',
                  titulo: `Nueva tarea en OR #${item.OR_ID}`,
                  mensaje: `Se te ha asignado la tarea "${nombreTar}".`,
                  fechaReferencia,
                  entidadTipo: 'tarea',
                  entidadId: `${item.OR_ID}_${item.LINTAR_NRO}`,
                  orId: item.OR_ID,
                  lintarNro: String(item.LINTAR_NRO),
                });
              }
            } else if (item.LINTAR_estado === 4) {
              // Alerta de Tarea Cancelada
              const idAlerta = `tarea_canc_${item.OR_ID}_${item.LINTAR_NRO}`;
              if (!descartadas.has(idAlerta)) {
                const orObj = Array.isArray(item.OR) ? item.OR[0] : item.OR;
                const fechaFin = orObj?.OR_fecha_fin || undefined;
                listaResultante.push({
                  id: idAlerta,
                  tipo: 'tarea_cancelada',
                  titulo: `Tarea cancelada en OR #${item.OR_ID}`,
                  mensaje: `La tarea "${nombreTar}" fue cancelada.`,
                  fechaReferencia: fechaFin,
                  entidadTipo: 'tarea',
                  entidadId: `${item.OR_ID}_${item.LINTAR_NRO}`,
                  orId: item.OR_ID,
                  lintarNro: String(item.LINTAR_NRO),
                });
              }
            }
          }
        }
      }

      // 3. Rol Usuario Autorizado: Tickets aceptados (1 con OR), resueltos (2 con OR) y Tickets denegados (3 con motivo)
      if (usuario.rol === 'Usuario autorizado') {
        const legajoUsr = Number(usuario.legajo);
        const { data: ticketsData } = await supabaseCliente
          .from('Ticket')
          .select(`
            TCK_ID,
            TCK_estado,
            OR_ID,
            TCK_motivo_desestimacion,
            TCK_fecha_Hora_creado,
            Equipo:EQP_ID (
              EQP_nombre
            ),
            OrdenReparacion:OR_ID (
              OR_fecha_alta,
              OR_fecha_fin
            )
          `)
          .eq('USRAUT_LEG', legajoUsr)
          .in('TCK_estado', [1, 2, 3])
          .order('TCK_ID', { ascending: false });

        if (ticketsData) {
          interface FilaTicket {
            TCK_ID: number;
            TCK_estado: number;
            OR_ID?: number | null;
            TCK_motivo_desestimacion?: string | null;
            TCK_fecha_Hora_creado?: string | null;
            Equipo?: { EQP_nombre?: string } | { EQP_nombre?: string }[] | null;
            OrdenReparacion?: { OR_fecha_alta?: string | null; OR_fecha_fin?: string | null } | { OR_fecha_alta?: string | null; OR_fecha_fin?: string | null }[] | null;
          }

          for (const item of ticketsData as FilaTicket[]) {
            const nombreEq = Array.isArray(item.Equipo)
              ? item.Equipo[0]?.EQP_nombre
              : item.Equipo?.EQP_nombre || 'Equipo';

            if (item.TCK_estado === 1 && item.OR_ID) {
              const idAlerta = `ticket_acep_${item.TCK_ID}_${item.OR_ID}`;
              if (!descartadas.has(idAlerta)) {
                const fechaOr = Array.isArray(item.OrdenReparacion)
                  ? item.OrdenReparacion[0]?.OR_fecha_alta
                  : item.OrdenReparacion?.OR_fecha_alta;
                const fechaRef = fechaOr || item.TCK_fecha_Hora_creado || undefined;

                listaResultante.push({
                  id: idAlerta,
                  tipo: 'ticket_aceptado',
                  titulo: `Ticket #${item.TCK_ID} aceptado`,
                  mensaje: `Tu solicitud para "${nombreEq}" fue aceptada (OR #${item.OR_ID}).`,
                  fechaReferencia: fechaRef,
                  entidadTipo: 'ticket',
                  entidadId: item.TCK_ID,
                  ticketId: item.TCK_ID,
                });
              }
            } else if (item.TCK_estado === 2 && item.OR_ID) {
              const idAlerta = `ticket_res_${item.TCK_ID}_${item.OR_ID}`;
              if (!descartadas.has(idAlerta)) {
                const fechaFin = Array.isArray(item.OrdenReparacion)
                  ? item.OrdenReparacion[0]?.OR_fecha_fin
                  : item.OrdenReparacion?.OR_fecha_fin;
                const fechaRef = fechaFin || item.TCK_fecha_Hora_creado || undefined;

                listaResultante.push({
                  id: idAlerta,
                  tipo: 'ticket_resuelto',
                  titulo: `Ticket #${item.TCK_ID} resuelto`,
                  mensaje: `La reparación de "${nombreEq}" fue completada y la orden finalizó con éxito.`,
                  fechaReferencia: fechaRef,
                  entidadTipo: 'ticket',
                  entidadId: item.TCK_ID,
                  ticketId: item.TCK_ID,
                });
              }
            } else if (item.TCK_estado === 3 && item.TCK_motivo_desestimacion) {
              const idAlerta = `ticket_dene_${item.TCK_ID}`;
              if (!descartadas.has(idAlerta)) {
                const fechaMotivo = parsearFechaDeTexto(item.TCK_motivo_desestimacion);
                const fechaRef = fechaMotivo || item.TCK_fecha_Hora_creado || undefined;

                listaResultante.push({
                  id: idAlerta,
                  tipo: 'ticket_denegado',
                  titulo: `Ticket #${item.TCK_ID} denegado`,
                  mensaje: `Tu ticket para "${nombreEq}" fue desestimado.\nMotivo: ${item.TCK_motivo_desestimacion}`,
                  fechaReferencia: fechaRef,
                  entidadTipo: 'ticket',
                  entidadId: item.TCK_ID,
                  ticketId: item.TCK_ID,
                });
              }
            }
          }
        }
      }

// Ordenar cronológicamente descendente (la notificación más reciente arriba de todo)
      listaResultante.sort((a, b) => {
        const tiempoA = a.fechaReferencia ? new Date(a.fechaReferencia).getTime() : 0;
        const tiempoB = b.fechaReferencia ? new Date(b.fechaReferencia).getTime() : 0;
        return tiempoB - tiempoA;
      });

      const alertasConEstado = listaResultante.map((alerta) => {
        const yaEraNueva = alertasRef.current.find((a) => a.id === alerta.id)?.esNueva;
        const esNueva = yaEraNueva ?? !vistasRef.current.has(alerta.id);
        return {
          ...alerta,
          esNueva,
        };
      });

      setAlertas(alertasConEstado);
      alertasRef.current = alertasConEstado;
      const noLeidas = alertasConEstado.filter((a) => a.esNueva).length;
      if (!menuAbiertoRef.current) {
        setCantidadNoLeidas(noLeidas);
      }
    } catch (err: unknown) {
      console.error('Error al cargar alertas operativas:', err);
    } finally {
      setEstaCargando(false);
    }
  }, [usuario]);

  // Carga inicial y listeners de sincronización
  useEffect(() => {
    cargarAlertas();

    const canalRealtime = supabaseCliente
      .channel('prisma_alertas_operativas_canal')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'OR' }, () => {
        cargarAlertas();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Linea_Tarea' }, () => {
        cargarAlertas();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Ticket' }, () => {
        cargarAlertas();
      })
      .subscribe();

    const manejarRecarga = () => {
      cargarAlertas();
    };

    window.addEventListener('prisma:recargar-alertas', manejarRecarga);
    window.addEventListener('focus', manejarRecarga);

    // Consulta periódica preventiva para garantizar sincronización entre navegadores
    const intervaloPolling = setInterval(() => {
      cargarAlertas();
    }, 8000);

    return () => {
      clearInterval(intervaloPolling);
      supabaseCliente.removeChannel(canalRealtime);
      window.removeEventListener('prisma:recargar-alertas', manejarRecarga);
      window.removeEventListener('focus', manejarRecarga);
    };
  }, [cargarAlertas]);

  // Limpia el resaltado visual de "nueva" en las alertas visibles y las persiste en vistas (al cerrar el menú)
  const marcarAlertasVisualesComoLeidas = useCallback(() => {
    menuAbiertoRef.current = false;
    setAlertas((actuales) => {
      actuales.forEach((a) => vistasRef.current.add(a.id));
      guardarDescartadasEnStorage(claveVistasStorage, vistasRef.current);
      const actualizadas = actuales.map((a) => (a.esNueva ? { ...a, esNueva: false } : a));
      alertasRef.current = actualizadas;
      return actualizadas;
    });
    setCantidadNoLeidas(0);
  }, [claveVistasStorage]);

  // Marca las alertas como vistas a nivel de badge de la campana (al abrir el menú)
  const marcarTodasComoVistas = useCallback(() => {
    menuAbiertoRef.current = true;
    setCantidadNoLeidas(0);
  }, []);

  // Descarta una alerta puntual al hacer clic en ella (desaparece de la lista)
  const descartarAlerta = useCallback(
    (id: string) => {
      descartadasRef.current.add(id);
      vistasRef.current.add(id);
      guardarDescartadasEnStorage(claveStorage, descartadasRef.current);
      guardarDescartadasEnStorage(claveVistasStorage, vistasRef.current);
      setAlertas((prev) => {
        const restantes = prev.filter((a) => a.id !== id);
        alertasRef.current = restantes;
        const noLeidasRestantes = restantes.filter((a) => a.esNueva).length;
        if (!menuAbiertoRef.current) {
          setCantidadNoLeidas(noLeidasRestantes);
        }
        return restantes;
      });
    },
    [claveStorage, claveVistasStorage]
  );

  // Descarta todas las alertas actualmente visibles
  const descartarTodas = useCallback(() => {
    alertasRef.current.forEach((a) => {
      descartadasRef.current.add(a.id);
      vistasRef.current.add(a.id);
    });
    guardarDescartadasEnStorage(claveStorage, descartadasRef.current);
    guardarDescartadasEnStorage(claveVistasStorage, vistasRef.current);
    setAlertas([]);
    alertasRef.current = [];
    setCantidadNoLeidas(0);
  }, [claveStorage, claveVistasStorage]);

  return (
    <ContextoNotificacionesOperativas.Provider
      value={{
        alertas,
        cantidadAlertas: alertas.length,
        cantidadNoLeidas,
        estaCargando,
        descartarAlerta,
        descartarTodas,
        marcarTodasComoVistas,
        marcarAlertasVisualesComoLeidas,
        recargarAlertas: cargarAlertas,
      }}
    >
      {children}
    </ContextoNotificacionesOperativas.Provider>
  );
};

export const useNotificacionesOperativas = () => {
  const contexto = useContext(ContextoNotificacionesOperativas);
  if (!contexto) {
    throw new Error(
      'useNotificacionesOperativas debe ser usado dentro de un ProveedorNotificacionesOperativas'
    );
  }
  return contexto;
};
