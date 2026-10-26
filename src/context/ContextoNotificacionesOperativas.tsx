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

interface ContextoNotificacionesOperativasValores {
  alertas: AlertaOperativa[];
  cantidadAlertas: number;
  estaCargando: boolean;
  descartarAlerta: (id: string) => void;
  descartarTodas: () => void;
  recargarAlertas: () => Promise<void>;
}

const ContextoNotificacionesOperativas = createContext<
  ContextoNotificacionesOperativasValores | undefined
>(undefined);

const PREFIJO_STORAGE = 'prisma_alertas_descartadas';

const obtenerClaveStorage = (rol?: string, legajo?: number | string): string => {
  return `${PREFIJO_STORAGE}_${rol || 'anon'}_${legajo || '0'}`;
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
  const lineas = textoCompleto.trim().split('\n').filter(Boolean);
  const ultima = lineas[lineas.length - 1] || '';
  // Si tiene el formato [DD/MM HH:mm] Motivo, quitamos la fecha para brevedad en la tarjeta
  const match = ultima.match(/^\[.*?\]\s*(.*)$/);
  return match && match[1] ? match[1].trim() : ultima.trim();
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
  const [estaCargando, setEstaCargando] = useState<boolean>(false);
  const descartadasRef = useRef<Set<string>>(new Set<string>());

  const claveStorage = obtenerClaveStorage(usuario?.rol, usuario?.legajo);

  // Sincronizar descartadas en memoria al cambiar de usuario
  useEffect(() => {
    if (usuario) {
      descartadasRef.current = obtenerDescartadasDesdeStorage(claveStorage);
    } else {
      descartadasRef.current = new Set<string>();
      setAlertas([]);
    }
  }, [usuario?.idAuth, usuario?.rol, usuario?.legajo, claveStorage]);

  const cargarAlertas = useCallback(async () => {
    if (!usuario) {
      setAlertas([]);
      return;
    }

    setEstaCargando(true);
    const descartadas = descartadasRef.current;
    const listaResultante: AlertaOperativa[] = [];

    try {
      // 1. Rol Administrador: OR en Revisión (estado 5) y Tareas suspendidas (estado 2)
      if (usuario.rol === 'Administrador') {
        const [resORs, resTareas] = await Promise.all([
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
            .eq('OR_activo', true)
            .order('OR_ID', { ascending: false }),
          supabaseCliente
            .from('Linea_Tarea')
            .select(`
              OR_ID,
              LINTAR_NRO,
              LINTAR_motivo_suspension,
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
        ]);

        if (resORs.error) {
          console.error('Error al consultar ORs en revisión:', resORs.error);
        }
        if (resTareas.error) {
          console.error('Error al consultar tareas suspendidas:', resTareas.error);
        }

        if (resORs.data) {
          interface FilaORRevision {
            OR_ID: number;
            OR_descripcion?: string | null;
            Equipo?: { EQP_nombre?: string } | { EQP_nombre?: string }[] | null;
            Linea_Tarea?: { LINTAR_fecha_hr_fin_real?: string | null }[] | null;
          }
          for (const item of resORs.data as FilaORRevision[]) {
            const tareas = Array.isArray(item.Linea_Tarea) ? item.Linea_Tarea : [];
            const hashRev = generarHashSimple(
              tareas.map((t) => t?.LINTAR_fecha_hr_fin_real || '').join('_') || 'rev_base'
            );
            const idAlerta = `or_rev_${item.OR_ID}_${hashRev}`;
            if (!descartadas.has(idAlerta)) {
              const nombreEq = Array.isArray(item.Equipo)
                ? item.Equipo[0]?.EQP_nombre
                : item.Equipo?.EQP_nombre;
              listaResultante.push({
                id: idAlerta,
                tipo: 'or_revision',
                titulo: `OR #${item.OR_ID} lista para revisión`,
                mensaje: nombreEq
                  ? `Tareas finalizadas en ${nombreEq}. Requiere tu visto bueno.`
                  : 'Todas las tareas fueron completadas. Requiere tu visto bueno.',
                subtexto: item.OR_descripcion || undefined,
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

              listaResultante.push({
                id: idAlerta,
                tipo: 'tarea_suspendida',
                titulo: `Tarea suspendida en OR #${item.OR_ID}`,
                mensaje: `"${nombreTar}" fue suspendida${nombreTec ? ` por ${nombreTec}` : ''}.`,
                subtexto: motivoLimpio ? `Motivo: ${motivoLimpio}` : undefined,
                entidadTipo: 'or',
                entidadId: item.OR_ID,
                orId: item.OR_ID,
                lintarNro: String(item.LINTAR_NRO),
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
                listaResultante.push({
                  id: idAlerta,
                  tipo: 'tarea_reabierta',
                  titulo: `Tarea reabierta en OR #${item.OR_ID}`,
                  mensaje: `"${nombreTar}" fue reabierta por el administrador.`,
                  subtexto: motivoLimpio ? `Motivo: ${motivoLimpio}` : undefined,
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
                listaResultante.push({
                  id: idAlerta,
                  tipo: 'tarea_asignada',
                  titulo: `Nueva tarea en OR #${item.OR_ID}`,
                  mensaje: `Se te ha asignado la tarea "${nombreTar}".`,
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

      // 3. Rol Usuario Autorizado: Tickets aceptados (1 con OR) y Tickets denegados (3 con motivo)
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
            )
          `)
          .eq('USRAUT_LEG', legajoUsr)
          .eq('TCK_activo', true)
          .in('TCK_estado', [1, 3])
          .order('TCK_ID', { ascending: false });

        if (ticketsData) {
          interface FilaTicket {
            TCK_ID: number;
            TCK_estado: number;
            OR_ID?: number | null;
            TCK_motivo_desestimacion?: string | null;
            Equipo?: { EQP_nombre?: string } | { EQP_nombre?: string }[] | null;
          }

          for (const item of ticketsData as FilaTicket[]) {
            const nombreEq = Array.isArray(item.Equipo)
              ? item.Equipo[0]?.EQP_nombre
              : item.Equipo?.EQP_nombre || 'Equipo';

            if (item.TCK_estado === 1 && item.OR_ID) {
              const idAlerta = `ticket_acep_${item.TCK_ID}_${item.OR_ID}`;
              if (!descartadas.has(idAlerta)) {
                listaResultante.push({
                  id: idAlerta,
                  tipo: 'ticket_aceptado',
                  titulo: `Ticket #${item.TCK_ID} aceptado`,
                  mensaje: `Tu solicitud para "${nombreEq}" fue aceptada (OR #${item.OR_ID}).`,
                  entidadTipo: 'ticket',
                  entidadId: item.TCK_ID,
                  ticketId: item.TCK_ID,
                });
              }
            } else if (item.TCK_estado === 3 && item.TCK_motivo_desestimacion) {
              const idAlerta = `ticket_dene_${item.TCK_ID}`;
              if (!descartadas.has(idAlerta)) {
                listaResultante.push({
                  id: idAlerta,
                  tipo: 'ticket_denegado',
                  titulo: `Ticket #${item.TCK_ID} denegado`,
                  mensaje: `Tu ticket para "${nombreEq}" fue desestimado.`,
                  subtexto: `Motivo: ${item.TCK_motivo_desestimacion}`,
                  entidadTipo: 'ticket',
                  entidadId: item.TCK_ID,
                  ticketId: item.TCK_ID,
                });
              }
            }
          }
        }
      }

      setAlertas(listaResultante);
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

  // Descarta una alerta puntual al hacer clic en ella
  const descartarAlerta = useCallback(
    (id: string) => {
      descartadasRef.current.add(id);
      guardarDescartadasEnStorage(claveStorage, descartadasRef.current);
      setAlertas((prev) => prev.filter((a) => a.id !== id));
    },
    [claveStorage]
  );

  // Descarta todas las alertas actualmente visibles
  const descartarTodas = useCallback(() => {
    alertas.forEach((a) => descartadasRef.current.add(a.id));
    guardarDescartadasEnStorage(claveStorage, descartadasRef.current);
    setAlertas([]);
  }, [alertas, claveStorage]);

  return (
    <ContextoNotificacionesOperativas.Provider
      value={{
        alertas,
        cantidadAlertas: alertas.length,
        estaCargando,
        descartarAlerta,
        descartarTodas,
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
