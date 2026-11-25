import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Ticket as IconoTicket, RotateCcw, Camera, Monitor, FileText, Plus, Info, X, Trash2, AlertCircle, ChevronDown, Layers, ScanBarcode, Search, SlidersHorizontal, Download, Inbox } from 'lucide-react';
import { ListaGenerica } from '../../../components/Listado/ListaGenerica';
import { TarjetaTicket } from '../../../components/TarjetaTicket';
import { TarjetaTicketMovil } from './TarjetaTicketMovil';
import { DetalleTicketSheetMovil } from './DetalleTicketSheetMovil';
import { DetalleEquipoSheetMovil } from './DetalleEquipoSheetMovil';
import { FiltrosTicketSheetMovil } from './FiltrosTicketSheetMovil';
import { NuevoTicketSheetMovil } from './NuevoTicketSheetMovil';
import { useEsMovil } from '../../../hooks/useEsMovil';
import { BarraFiltros, OpcionOrden } from '../../../components/BarraFiltros';
import { BotonAccion } from '../../../components/BotonAccion';
import { CuboAnimado } from '../../../components/CuboAnimado';
import { Modal } from '../../../components/Modal';
import { ModalFiltros } from '../../../components/ModalFiltros';
import { EscanerCodigo } from '../../../components/EscanerCodigo';
import { ModalDetallesEquipo } from '../../Inventario/ModalDetallesEquipo';
import { GrupoFiltro, ValoresFiltro, contarFiltros, coincideRangoFecha } from '../../../lib/utilsFiltros';
import { useFiltrosSesion } from '../../../lib/cacheFiltrosSesion';
import estilosVista from './VistaTickets.module.css';
import estilosModal from '../../../components/ModalFormulario.module.css';
import { useNotificacion } from '../../../context/ContextoNotificacion';
import { useAutenticacion } from '../../../context/ContextoAutenticacion';
import { supabaseCliente } from '../../../lib/supabaseCliente';
import { coincideBusqueda } from '../../../lib/utilsBusqueda';
import { FormularioTicket, EquipoOpcionTicket, UbicacionOpcionTicket } from './FormularioTicket';
import { FormularioOR, EquipoOpcion, TecnicoOpcion, EmpresaExternaOpcion, TareaGenericaOpcion, FallaGenericaOpcion } from '../OR/FormularioOR';
import type { FormularioNuevoTicket, Ticket, EstadoTicket } from '../../../types/ticket';
import { MAPA_ESTADO_TICKET } from '../../../types/ticket';
import type { TicketTabla, LineaTicketTabla, EvidenciaTicketTabla, UbicacionTabla, EdificioTabla, EquipoTabla, TipoEquipoTabla, ProveedorTabla } from '../../../types/database';
import type { Equipo } from '../../../types/equipo';
import type { TipoEquipo } from '../../../types/tipoEquipo';
import type { Proveedor } from '../../../types/proveedor';
import type { Ubicacion } from '../../../types/ubicacion';
import type { FormularioOR as DatosFormularioOR, EstadoOR, PrioridadOR, EstadoLineaTarea } from '../../../types/or';
import { MAPA_ESTADO_OR } from '../../../types/or';
import { vincularTicketsAOR } from '../../../lib/propagacionTickets';
import { subirEvidencias } from '../../../lib/evidencias';
import { VisorImagen } from '../../../components/VisorImagen';
import { appYaInstalada, consumirPedidoInstalacion } from '../../../lib/pwaInstalacion';

interface UbicacionConEdificioBD extends UbicacionTabla {
  Edificio?: { ED_nombre: string } | { ED_nombre: string }[] | null;
}

interface FilaEquipoConTipo {
  EQP_ID: number;
  EQP_nombre: string;
  EQP_modelo: string | null;
  EQP_estado?: number | null;
  UBI_ID: number;
  Tipo_Equipo: { TEQ_nombre: string } | { TEQ_nombre: string }[] | null;
}

const extraerNombreTipoEquipo = (tipo: FilaEquipoConTipo['Tipo_Equipo']): string => {
  if (!tipo) return 'Equipo';
  if (Array.isArray(tipo)) return tipo[0]?.TEQ_nombre || 'Equipo';
  return tipo.TEQ_nombre || 'Equipo';
};

interface PropiedadesVistaTickets {
  modo: 'usuario' | 'admin';
}

const filtrosInicialesTickets: ValoresFiltro = {
  estado: ['0', '1'], // Por defecto no muestra "Resueltos" ('2') ni "Anulados" ('3')
};

const OPCIONES_ORDEN_TICKETS: OpcionOrden[] = [
  { id: 'fecha_desc', etiqueta: 'Fecha (Más recientes)' },
  { id: 'fecha_asc', etiqueta: 'Fecha (Más antiguos)' },
  { id: 'id_desc', etiqueta: 'ID (Mayor a menor)' },
  { id: 'id_asc', etiqueta: 'ID (Menor a mayor)' },
  { id: 'nombre_asc', etiqueta: 'Equipo (A - Z)' },
  { id: 'nombre_desc', etiqueta: 'Equipo (Z - A)' },
];

export const VistaTickets: React.FC<PropiedadesVistaTickets> = ({ modo }) => {
  const { mostrarNotificacion } = useNotificacion();
  const { usuario } = useAutenticacion();
  const esMovil = useEsMovil();

  const [listaTickets, setListaTickets] = useState<Ticket[]>([]);
  const listaTicketsRef = useRef<Ticket[]>([]);
  listaTicketsRef.current = listaTickets;
  const [listaEquipos, setListaEquipos] = useState<EquipoOpcionTicket[]>([]);
  const [listaEdificios, setListaEdificios] = useState<{ id: number; nombre: string }[]>([]);
  const [listaUbicaciones, setListaUbicaciones] = useState<UbicacionOpcionTicket[]>([]);
  const [mapaCuitReporteros, setMapaCuitReporteros] = useState<Map<number, number>>(new Map());
  const [fotoAmpliada, setFotoAmpliada] = useState<string | null>(null);
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [mensajeError, setMensajeError] = useState<string | null>(null);
  const [terminoBusqueda, setTerminoBusqueda] = useFiltrosSesion<string>('filtro_tickets_busqueda', '');
  const [valoresFiltros, setValoresFiltros] = useFiltrosSesion<ValoresFiltro>('filtro_tickets_valores', { ...filtrosInicialesTickets });
  const [criterioOrden, setCriterioOrden] = useFiltrosSesion<string>('filtro_tickets_orden', 'fecha_desc');
  const [modalFiltrosAbierto, setModalFiltrosAbierto] = useState<boolean>(false);
  const [gruposColapsadosTickets, setGruposColapsadosTickets] = useState<Set<string>>(new Set());

  const alternarColapsoGrupoTicket = (nombreTipo: string) => {
    setGruposColapsadosTickets((prev) => {
      const nuevo = new Set(prev);
      if (nuevo.has(nombreTipo)) nuevo.delete(nombreTipo);
      else nuevo.add(nombreTipo);
      return nuevo;
    });
  };

  // HU-43: el filtro de Equipo es solo para admin (en Mis tickets no aparece)
  const gruposFiltros = useMemo<GrupoFiltro[]>(
    () => [
      {
        id: "estado",
        etiqueta: "Estado",
        tipo: "select",
        opciones: [
          { valor: "0", etiqueta: "Abierto" },
          { valor: "1", etiqueta: "En curso" },
          { valor: "2", etiqueta: "Resuelto" },
          { valor: "3", etiqueta: "Anulado" },
        ],
      },
      ...(modo === 'admin'
        ? [
            {
              id: "equipo",
              etiqueta: "Equipo",
              tipo: "select" as const,
              opciones: listaEquipos.map((eq) => ({
                valor: String(eq.id),
                etiqueta: eq.nombre,
              })),
            },
          ]
        : []),
      {
        id: "periodo",
        etiqueta: "Período",
        tipo: "rangoFecha",
        placeholder: "Período",
      },
    ],
    [listaEquipos, modo]
  );

  const [modalCrearAbierto, setModalCrearAbierto] = useState<boolean>(false);
  const [equipoSeleccionadoParaTicket, setEquipoSeleccionadoParaTicket] = useState<number | null>(null);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [ticketDetalle, setTicketDetalle] = useState<Ticket | null>(null);
  const [estadoOrVinculada, setEstadoOrVinculada] = useState<string | null>(null);
  const [ticketAAnular, setTicketAAnular] = useState<Ticket | null>(null);
  const [estaAnulando, setEstaAnulando] = useState<boolean>(false);

  // Estados específicos de la vista móvil de Usuario Autorizado
  const [tabMovil, setTabMovil] = useState<'activos' | 'resueltos' | 'todos'>('activos');
  const [bannerInstalarVisible, setBannerInstalarVisible] = useState<boolean>(true);
  const [modalFiltrosMovilAbierto, setModalFiltrosMovilAbierto] = useState<boolean>(false);
  const [ticketDetalleMovil, setTicketDetalleMovil] = useState<Ticket | null>(null);
  const [filtrosMovilEstados, setFiltrosMovilEstados] = useState<string[]>(['0', '1']);
  const [filtrosMovilPeriodo, setFiltrosMovilPeriodo] = useState<string[]>([]);

  // Escáner de equipo desde la barra de herramientas para usuario autorizado
  const [escanerEquipoBarraAbierto, setEscanerEquipoBarraAbierto] = useState<boolean>(false);
  const [equipoDetalleEscaneado, setEquipoDetalleEscaneado] = useState<Equipo | null>(null);
  const [modalEquipoDetalleAbierto, setModalEquipoDetalleAbierto] = useState<boolean>(false);
  const [tiposEquipoDetalle, setTiposEquipoDetalle] = useState<TipoEquipo[]>([]);
  const [proveedoresDetalle, setProveedoresDetalle] = useState<Proveedor[]>([]);
  const [ubicacionesDetalle, setUbicacionesDetalle] = useState<Ubicacion[]>([]);

  // Selección múltiple solo en modo admin para crear OR (se activa con el botón especial)
  const [idsSeleccionados, setIdsSeleccionados] = useState<Set<number>>(new Set());
  const [modoSeleccion, setModoSeleccion] = useState<boolean>(false);
  const [ticketsParaOR, setTicketsParaOR] = useState<Ticket[]>([]);
  const [modalORAbierto, setModalORAbierto] = useState<boolean>(false);

  const listaEquiposHabilitados = useMemo(() => {
    return listaEquipos.filter((eq) => eq.estado !== 2 && eq.estado !== 3);
  }, [listaEquipos]);
  const [estaCreandoOR, setEstaCreandoOR] = useState<boolean>(false);
  const [equiposOR, setEquiposOR] = useState<EquipoOpcion[]>([]);
  const [tecnicosOR, setTecnicosOR] = useState<TecnicoOpcion[]>([]);
  const [empresasOR, setEmpresasOR] = useState<EmpresaExternaOpcion[]>([]);
  const [tareasOR, setTareasOR] = useState<TareaGenericaOpcion[]>([]);
  const [fallasOR, setFallasOR] = useState<FallaGenericaOpcion[]>([]);
  const [mapaOrCorrectivaActiva, setMapaOrCorrectivaActiva] = useState<Map<number, number>>(new Map());

  const esAdmin = modo === 'admin';
  const esCargaInicialRef = useRef<boolean>(true);

  const cargarTickets = useCallback(async (silencioso = false) => {
    const esCargaInicial = esCargaInicialRef.current;
    if (!silencioso && esCargaInicial) {
      setEstaCargando(true);
      setMensajeError(null);
    }
    try {
      let consulta = supabaseCliente
        .from('Ticket')
        .select('*, Linea_Ticket(LT_nro_linea, LT_fechaHora, LT_descripcion, LT_activo)')
        .order('TCK_ID', { ascending: false });

      // Usuario solo ve los suyos; admin ve todos
      if (!esAdmin && usuario?.legajo !== undefined) {
        consulta = consulta.eq('USRAUT_LEG', Number(usuario.legajo));
      }

      const [resTickets, resEquipos, resUsuarios, resUbis, resEdificios, resEvidencias, resOrCorrectivasActivas] = await Promise.all([
        consulta,
        supabaseCliente.from('Equipo').select('EQP_ID, EQP_nombre, EQP_modelo, EQP_estado, UBI_ID, Tipo_Equipo(TEQ_nombre)').eq('EQP_activo', true),
        supabaseCliente.from('Usuario_Autorizado').select('USRAUT_LEG, USRAUT_nya, EMP_CUIT, url_foto'),
        supabaseCliente.from('Ubicacion').select('UBI_ID, UBI_piso, UBI_oficina, ED_ID').eq('UBI_activo', true),
        supabaseCliente.from('Edificio').select('ED_ID, ED_nombre, ED_direccion').eq('ED_activo', true),
        supabaseCliente.from('Evidencia_Ticket').select('EVT_ID, TCK_ID, EVT_url').eq('EVT_activo', true),
        supabaseCliente
          .from('OR')
          .select('OR_ID, EQUIPO_ID')
          .is('PLMNTPR_ID', null)
          .in('OR_estado', [0, 2, 4, 5]),
      ]);

      if (resTickets.error) throw new Error(resTickets.error.message);
      if (resEvidencias.error) throw new Error(resEvidencias.error.message);

      const nuevoMapaOrCorrectiva = new Map<number, number>();
      ((resOrCorrectivasActivas.data as { OR_ID: number; EQUIPO_ID: number }[]) || []).forEach((o) => {
        if (o.EQUIPO_ID !== null && o.EQUIPO_ID !== undefined && !nuevoMapaOrCorrectiva.has(Number(o.EQUIPO_ID))) {
          nuevoMapaOrCorrectiva.set(Number(o.EQUIPO_ID), Number(o.OR_ID));
        }
      });
      setMapaOrCorrectivaActiva(nuevoMapaOrCorrectiva);

      const mapaEdificios = new Map<number, { nombre: string; direccion: string }>();
      ((resEdificios.data as EdificioTabla[]) || []).forEach((ed) =>
        mapaEdificios.set(ed.ED_ID, { nombre: ed.ED_nombre, direccion: ed.ED_direccion })
      );
      setListaEdificios(
        ((resEdificios.data as EdificioTabla[]) || []).map((ed) => ({ id: ed.ED_ID, nombre: ed.ED_nombre }))
      );

      const mapaUbis = new Map<number, { descripcion: string; edificioId: number }>();
      ((resUbis.data as UbicacionTabla[]) || []).forEach((u) =>
        mapaUbis.set(u.UBI_ID, { descripcion: `Piso ${u.UBI_piso} - Of ${u.UBI_oficina}`, edificioId: u.ED_ID })
      );
      setListaUbicaciones(
        ((resUbis.data as UbicacionTabla[]) || []).map((u) => ({
          id: u.UBI_ID,
          descripcion: `Piso ${u.UBI_piso} - Of ${u.UBI_oficina}`,
          edificioId: u.ED_ID,
          piso: u.UBI_piso,
          oficina: u.UBI_oficina,
        }))
      );

      const mapaEquipos = new Map<number, FilaEquipoConTipo>();
      ((resEquipos.data as unknown as FilaEquipoConTipo[]) || []).forEach((eq) => mapaEquipos.set(eq.EQP_ID, eq));
      setListaEquipos(
        ((resEquipos.data as unknown as FilaEquipoConTipo[]) || []).map((eq) => {
          const ubi = mapaUbis.get(eq.UBI_ID);
          const ed = ubi ? mapaEdificios.get(ubi.edificioId) : undefined;
          return {
            id: eq.EQP_ID,
            nombre: eq.EQP_nombre,
            tipoNombre: extraerNombreTipoEquipo(eq.Tipo_Equipo),
            ubiId: eq.UBI_ID,
            ubiDescripcion: ubi?.descripcion || `Ubicación #${eq.UBI_ID}`,
            edificioId: ubi?.edificioId ?? null,
            edificioNombre: ed?.nombre || '—',
            modelo: eq.EQP_modelo,
            estado: eq.EQP_estado ?? 0,
          };
        })
      );

      const mapaUsuarios = new Map<number, string>();
      const mapaCuitUsuarios = new Map<number, number>();
      const mapaFotosUsuarios = new Map<number, string | null>();
      ((resUsuarios.data as { USRAUT_LEG: number; USRAUT_nya: string; EMP_CUIT: number; url_foto?: string | null }[]) || []).forEach((u) => {
        mapaUsuarios.set(u.USRAUT_LEG, u.USRAUT_nya);
        mapaCuitUsuarios.set(u.USRAUT_LEG, u.EMP_CUIT);
        mapaFotosUsuarios.set(u.USRAUT_LEG, u.url_foto ?? null);
      });
      setMapaCuitReporteros(mapaCuitUsuarios);

      const mapaEvidencias = new Map<number, { id: number; tckId: number; url: string }[]>();
      ((resEvidencias.data as EvidenciaTicketTabla[]) || []).forEach((ev) => {
        const lista = mapaEvidencias.get(ev.TCK_ID) || [];
        lista.push({ id: ev.EVT_ID, tckId: ev.TCK_ID, url: ev.EVT_url });
        mapaEvidencias.set(ev.TCK_ID, lista);
      });

      const mapeados: Ticket[] = ((resTickets.data as (TicketTabla & { Linea_Ticket: LineaTicketTabla[] })[]) || []).map(
        (reg) => {
          const eq = mapaEquipos.get(reg.EQP_ID);
          const ubi = eq ? mapaUbis.get(eq.UBI_ID) : undefined;
          const ed = ubi ? mapaEdificios.get(ubi.edificioId) : undefined;
          return {
            id: reg.TCK_ID,
            eqpId: reg.EQP_ID,
            eqpNombre: eq?.EQP_nombre || `Equipo #${reg.EQP_ID}`,
            eqpTipoNombre: eq ? extraerNombreTipoEquipo(eq.Tipo_Equipo) : 'Equipo',
            ubiDescripcion: ubi?.descripcion || '—',
            edificioNombre: ed?.nombre || '—',
            edificioDireccion: ed?.direccion || '',
            usrautLeg: reg.USRAUT_LEG,
            usrautNombre: mapaUsuarios.get(reg.USRAUT_LEG) || `Legajo ${reg.USRAUT_LEG}`,
            usrautFoto: mapaFotosUsuarios.get(reg.USRAUT_LEG) ?? null,
            empCuit: reg.EMP_CUIT,
            fechaCreado: reg.TCK_fecha_Hora_creado,
            estado: reg.TCK_estado as EstadoTicket,
            activo: reg.TCK_activo,
            orId: (reg as TicketTabla).OR_ID ?? null,
            lineas: (reg.Linea_Ticket || [])
              .filter((l) => l.LT_activo)
              .map((l) => ({
                nroLinea: l.LT_nro_linea,
                tckId: l.TCK_ID,
                descripcion: l.LT_descripcion,
                fechaHora: l.LT_fechaHora,
                activo: l.LT_activo,
              })),
            evidencias: (mapaEvidencias.get(reg.TCK_ID) || []).map((ev) => ({
              id: ev.id,
              tckId: ev.tckId,
              url: ev.url,
              activo: true,
            })),
            motivoDesestimacion: reg.TCK_motivo_desestimacion ?? null,
          };
        }
      );
      setListaTickets(mapeados);
      esCargaInicialRef.current = false;

      // Mantener sincronizado el detalle abierto (móvil y modal desktop)
      setTicketDetalleMovil((prev) => {
        if (!prev) return null;
        const actualizado = mapeados.find((t) => t.id === prev.id);
        return actualizado || prev;
      });
      setTicketDetalle((prev) => {
        if (!prev) return null;
        const actualizado = mapeados.find((t) => t.id === prev.id);
        return actualizado || prev;
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Error al cargar tickets.';
      console.error(msg);
      if (!silencioso) {
        setMensajeError(msg);
      }
    } finally {
      if (!silencioso) {
        setEstaCargando(false);
      }
    }
  }, [esAdmin, usuario?.legajo]);

  useEffect(() => {
    // 1. Carga inicial: muestra el cubo animado al montar la vista
    cargarTickets(false);

    // 2. Suscripción a WebSockets en tiempo real con debounce para evitar ráfagas
    let timerDebounce: NodeJS.Timeout | null = null;
    const recargarDebounced = () => {
      if (timerDebounce) clearTimeout(timerDebounce);
      timerDebounce = setTimeout(() => {
        cargarTickets(true);
      }, 300);
    };

    const canalTickets = supabaseCliente
      .channel('prisma_tickets_vista_canal')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'Ticket' }, () => {
        recargarDebounced();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'OR' }, () => {
        recargarDebounced();
      })
      .subscribe();

    const manejarRecargaSilenciosa = () => {
      recargarDebounced();
    };

    const manejarAbrirTicket = (e: Event) => {
      const eventoCustom = e as CustomEvent<{ ticketId?: number }>;
      const idObjetivo = eventoCustom.detail?.ticketId
        ? String(eventoCustom.detail.ticketId)
        : sessionStorage.getItem('prisma_ticket_abrir');
      if (idObjetivo) {
        const enc = listaTicketsRef.current.find((t) => String(t.id) === idObjetivo);
        if (enc) {
          setTicketDetalle(enc);
          sessionStorage.removeItem('prisma_ticket_abrir');
        } else {
          recargarDebounced();
        }
      }
    };

    window.addEventListener('prisma:recargar-tickets', manejarRecargaSilenciosa);
    window.addEventListener('prisma:abrir-ticket', manejarAbrirTicket);
    window.addEventListener('focus', manejarRecargaSilenciosa);

    return () => {
      if (timerDebounce) clearTimeout(timerDebounce);
      supabaseCliente.removeChannel(canalTickets);
      window.removeEventListener('prisma:recargar-tickets', manejarRecargaSilenciosa);
      window.removeEventListener('prisma:abrir-ticket', manejarAbrirTicket);
      window.removeEventListener('focus', manejarRecargaSilenciosa);
    };
  }, [cargarTickets]);

  // Sincronización en tiempo real mediante Supabase Realtime (WebSocket)
  useEffect(() => {
    const canal = supabaseCliente
      .channel('tickets-realtime-canal')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'Ticket',
        },
        (payload) => {
          // Si es un UPDATE en la tabla Ticket, actualizamos inmediatamente el estado en memoria
          if (payload.eventType === 'UPDATE' && payload.new) {
            const nuevaFila = payload.new as {
              TCK_ID: number;
              TCK_estado: number;
              OR_ID?: number | null;
              TCK_activo?: boolean;
            };

            setListaTickets((prev) =>
              prev.map((t) =>
                t.id === nuevaFila.TCK_ID
                  ? {
                      ...t,
                      estado: nuevaFila.TCK_estado as EstadoTicket,
                      orId: nuevaFila.OR_ID !== undefined ? nuevaFila.OR_ID : t.orId,
                      activo: nuevaFila.TCK_activo !== undefined ? nuevaFila.TCK_activo : t.activo,
                    }
                  : t
              )
            );

            setTicketDetalleMovil((prev) => {
              if (prev && prev.id === nuevaFila.TCK_ID) {
                return {
                  ...prev,
                  estado: nuevaFila.TCK_estado as EstadoTicket,
                  orId: nuevaFila.OR_ID !== undefined ? nuevaFila.OR_ID : prev.orId,
                  activo: nuevaFila.TCK_activo !== undefined ? nuevaFila.TCK_activo : prev.activo,
                };
              }
              return prev;
            });

            setTicketDetalle((prev) => {
              if (prev && prev.id === nuevaFila.TCK_ID) {
                return {
                  ...prev,
                  estado: nuevaFila.TCK_estado as EstadoTicket,
                  orId: nuevaFila.OR_ID !== undefined ? nuevaFila.OR_ID : prev.orId,
                  activo: nuevaFila.TCK_activo !== undefined ? nuevaFila.TCK_activo : prev.activo,
                };
              }
              return prev;
            });
          }

          // Refresco complementario silencioso para asegurar consistencia en evidencias, líneas u orId
          cargarTickets(true);
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'OR',
        },
        () => {
          // Si cambia una OR, refrescamos silenciosamente para actualizar estado de la OR vinculada
          cargarTickets(true);
        }
      )
      .subscribe();

    return () => {
      supabaseCliente.removeChannel(canal);
    };
  }, [cargarTickets]);

  // Sincronización inteligente de muy bajo consumo:
  // Solo se activa si hay tickets abiertos o en curso (estados 0 o 1) y con la pestaña visible
  useEffect(() => {
    const hayTicketsPendientes = listaTickets.some(
      (t) => t.activo && (t.estado === 0 || t.estado === 1)
    );

    if (!hayTicketsPendientes) return;

    let ultimaConsulta = Date.now();

    const intervalo = setInterval(() => {
      if (document.visibilityState === 'visible') {
        ultimaConsulta = Date.now();
        cargarTickets(true);
      }
    }, 20000); // 20 segundos

    const alCambiarVisibilidad = () => {
      if (document.visibilityState === 'visible' && Date.now() - ultimaConsulta > 8000) {
        ultimaConsulta = Date.now();
        cargarTickets(true);
      }
    };

    document.addEventListener('visibilitychange', alCambiarVisibilidad);

    return () => {
      clearInterval(intervalo);
      document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    };
  }, [listaTickets, cargarTickets]);

  // Pie móvil: el botón central abre el alta de ticket
  useEffect(() => {
    if (sessionStorage.getItem('prisma_nuevo_ticket_pendiente') === '1') {
      sessionStorage.removeItem('prisma_nuevo_ticket_pendiente');
      setModalCrearAbierto(true);
    }
    const abrirAlta = () => setModalCrearAbierto(true);
    window.addEventListener('prisma:nuevo-ticket', abrirAlta);
    return () => window.removeEventListener('prisma:nuevo-ticket', abrirAlta);
  }, []);

  // Abrir automáticamente ticket si proviene de una notificación
  useEffect(() => {
    const idTicketPendiente = sessionStorage.getItem('prisma_ticket_abrir');
    if (idTicketPendiente && listaTickets.length > 0) {
      const encontrado = listaTickets.find((t) => String(t.id) === idTicketPendiente);
      if (encontrado) {
        setTicketDetalle(encontrado);
        sessionStorage.removeItem('prisma_ticket_abrir');
      }
    }
  }, [listaTickets]);

  // HU-45: al abrir el detalle, trae el estado actual de la OR vinculada (trazabilidad)
  useEffect(() => {
    let cancelado = false;
    setEstadoOrVinculada(null);
    const idOR = ticketDetalle?.orId || ticketDetalleMovil?.orId;
    if (!idOR) return;
    supabaseCliente
      .from('OR')
      .select('OR_estado')
      .eq('OR_ID', idOR)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelado) return;
        const estado = (data as { OR_estado: EstadoOR } | null)?.OR_estado;
        setEstadoOrVinculada(
          estado === undefined || estado === null ? null : MAPA_ESTADO_OR[estado] || null
        );
      });
    return () => {
      cancelado = true;
    };
  }, [ticketDetalle?.id, ticketDetalle?.orId, ticketDetalleMovil?.id, ticketDetalleMovil?.orId]);


  const ordenarTickets = useCallback((lista: Ticket[], criterio: string): Ticket[] => {
    const copia = [...lista];
    switch (criterio) {
      case 'fecha_asc':
        copia.sort((a, b) => new Date(a.fechaCreado).getTime() - new Date(b.fechaCreado).getTime());
        break;
      case 'fecha_desc':
        copia.sort((a, b) => new Date(b.fechaCreado).getTime() - new Date(a.fechaCreado).getTime());
        break;
      case 'id_asc':
        copia.sort((a, b) => a.id - b.id);
        break;
      case 'id_desc':
        copia.sort((a, b) => b.id - a.id);
        break;
      case 'nombre_asc':
        copia.sort((a, b) => (a.eqpNombre || '').localeCompare(b.eqpNombre || ''));
        break;
      case 'nombre_desc':
        copia.sort((a, b) => (b.eqpNombre || '').localeCompare(a.eqpNombre || ''));
        break;
      default:
        break;
    }
    return copia;
  }, []);

  const ticketsFiltrados = useMemo(() => {
    const filtrados = listaTickets.filter((t) => {
      // En modo selección para nueva OR, SOLO mostrar tickets Abiertos (estado 0)
      if (modoSeleccion && t.estado !== 0) {
        return false;
      }

      // Filtrar por estado si no está en modo selección
      if (!modoSeleccion) {
        const pEstado = valoresFiltros.estado;
        if (pEstado && pEstado.length > 0) {
          if (!pEstado.includes(String(t.estado))) return false;
        }
      }

      // HU-43: filtrar por equipo
      const pEquipo = valoresFiltros.equipo;
      if (pEquipo && pEquipo.length > 0) {
        if (!pEquipo.includes(String(t.eqpId))) return false;
      }

      // Filtrar por rango de fecha / período
      if (!coincideRangoFecha(t.fechaCreado, valoresFiltros.periodo)) {
        return false;
      }

      return coincideBusqueda([t.id, String(t.id).padStart(3, '0'), t.eqpNombre], terminoBusqueda);
    });

    return ordenarTickets(filtrados, criterioOrden);
  }, [listaTickets, valoresFiltros, terminoBusqueda, modoSeleccion, criterioOrden, ordenarTickets]);

  // Conteos y filtrado específico para vista móvil de Usuario Autorizado
  const conteoActivos = useMemo(
    () => listaTickets.filter((t) => t.estado === 0 || t.estado === 1).length,
    [listaTickets]
  );
  const conteoResueltos = useMemo(
    () => listaTickets.filter((t) => t.estado === 2).length,
    [listaTickets]
  );
  const conteoTodos = listaTickets.length;

  const tienePeriodoMovil = Boolean(filtrosMovilPeriodo[0] || filtrosMovilPeriodo[1]);
  const esEstadoDefaultMovil =
    filtrosMovilEstados.length === 2 &&
    filtrosMovilEstados.includes('0') &&
    filtrosMovilEstados.includes('1');
  const cantFiltrosActivosMovil =
    (!esEstadoDefaultMovil ? 1 : 0) + (tienePeriodoMovil ? 1 : 0);

  const seleccionarTabMovil = (nuevaTab: 'activos' | 'resueltos' | 'todos') => {
    setTabMovil(nuevaTab);
    if (nuevaTab === 'activos') {
      setFiltrosMovilEstados(['0', '1']);
    } else if (nuevaTab === 'resueltos') {
      setFiltrosMovilEstados(['2']);
    } else {
      setFiltrosMovilEstados([]);
    }
  };

  const ticketsFiltradosMovil = useMemo(() => {
    const base = listaTickets.filter((t) => {
      if (filtrosMovilEstados.length > 0 && !filtrosMovilEstados.includes(String(t.estado))) {
        return false;
      }

      if (!coincideRangoFecha(t.fechaCreado, filtrosMovilPeriodo)) {
        return false;
      }

      return coincideBusqueda(
        [t.id, String(t.id).padStart(3, '0'), t.eqpNombre, t.eqpTipoNombre, ...t.lineas.map((l) => l.descripcion)],
        terminoBusqueda
      );
    });

    return ordenarTickets(base, criterioOrden);
  }, [listaTickets, terminoBusqueda, filtrosMovilEstados, filtrosMovilPeriodo, criterioOrden, ordenarTickets]);

  const primerNombre = usuario?.nombre ? usuario.nombre.split(' ')[0] : 'Usuario';

  // Agrupamiento de tickets por tipo de equipo para modo selección de OR
  const gruposTicketsPorTipo = useMemo(() => {
    const mapa = new Map<string, Ticket[]>();
    ticketsFiltrados.forEach((t) => {
      const tipo = t.eqpTipoNombre || 'Otros equipos';
      if (!mapa.has(tipo)) {
        mapa.set(tipo, []);
      }
      mapa.get(tipo)!.push(t);
    });
    return Array.from(mapa.entries()).map(([tipoNombre, tickets]) => ({
      tipoNombre,
      tickets,
    }));
  }, [ticketsFiltrados]);


  // HU-42: solo el Usuario autorizado registra tickets
  const esUsuarioAutorizado = usuario?.rol === 'Usuario autorizado';

  // HU-42: registrar ticket con líneas
  const manejarGuardarTicket = async (datos: FormularioNuevoTicket) => {
    if (!usuario) {
      mostrarNotificacion('No hay usuario autenticado.', 'error');
      return;
    }
    if (usuario.rol !== 'Administrador' && usuario.rol !== 'Usuario autorizado') {
      mostrarNotificacion('Solo un Usuario autorizado o un Administrador puede registrar tickets.', 'error');
      return;
    }
    const esAdminCreador = usuario.rol === 'Administrador';
    if (esAdminCreador && !datos.usrautLeg) {
      mostrarNotificacion('Selecciona el usuario autorizado que reporta.', 'error');
      return;
    }
    const equipoObjetivo = listaEquipos.find((eq) => eq.id === Number(datos.eqpId));
    if (equipoObjetivo && (equipoObjetivo.estado === 2 || equipoObjetivo.estado === 3)) {
      const textoEstado = equipoObjetivo.estado === 2 ? 'fuera de servicio' : 'retirado';
      mostrarNotificacion(`No se pueden levantar tickets sobre un equipo ${textoEstado}.`, 'error');
      return;
    }
    setEstaGuardando(true);
    try {
      const { data: equipoBD, error: errEquipoBD } = await supabaseCliente
        .from('Equipo')
        .select('EQP_estado, EQP_activo')
        .eq('EQP_ID', Number(datos.eqpId))
        .single();

      if (errEquipoBD || !equipoBD || !equipoBD.EQP_activo || equipoBD.EQP_estado === 2 || equipoBD.EQP_estado === 3) {
        mostrarNotificacion(
          equipoBD?.EQP_estado === 2
            ? 'No se puede crear un ticket para un equipo fuera de servicio.'
            : equipoBD?.EQP_estado === 3
            ? 'No se puede crear un ticket para un equipo retirado.'
            : 'El equipo seleccionado no se encuentra operativo o fue inhabilitado.',
          'error'
        );
        setEstaGuardando(false);
        return;
      }

      const legajoReportero = esAdminCreador ? Number(datos.usrautLeg) : Number(usuario.legajo);
      const cuitReportero = esAdminCreador
        ? (mapaCuitReporteros.get(legajoReportero) ?? usuario.cuitEmpresa)
        : usuario.cuitEmpresa;
      const nuevoTicket = {
        USRAUT_LEG: legajoReportero,
        EQP_ID: Number(datos.eqpId),
        EMP_CUIT: cuitReportero,
        TCK_fecha_Hora_creado: new Date().toISOString(),
        TCK_estado: 0,
        TCK_activo: true,
      };
      const { data: creado, error: errTicket } = await supabaseCliente.from('Ticket').insert([nuevoTicket]).select();
      if (errTicket) {
        console.error('Error al registrar ticket:', errTicket);
        const detalle = errTicket.message || '';
        if (errTicket.code === '23503' || detalle.includes('foreign key') || detalle.includes('Ticket')) {
          throw new Error(
            `El legajo ${nuevoTicket.USRAUT_LEG} no existe en Usuario_Autorizado o el equipo/empresa no es válido.`
          );
        }
        throw new Error(`Error al registrar ticket: ${detalle}`);
      }
      if (!creado || creado.length === 0) throw new Error('No se pudo confirmar el ticket.');

      const idNuevo = (creado[0] as TicketTabla).TCK_ID;
      const lineas = datos.lineas.map((l) => ({
        TCK_ID: idNuevo,
        LT_descripcion: l.descripcion.trim(),
        LT_activo: true,
      }));
      const { error: errLineas } = await supabaseCliente.from('Linea_Ticket').insert(lineas);
      if (errLineas) {
        // Revierte cabecera huérfana para no dejar basura
        await supabaseCliente.from('Ticket').delete().eq('TCK_ID', idNuevo);
        throw new Error(`Error al guardar el detalle: ${errLineas.message}`);
      }
      // Capturas: se suben después de creado el ticket (suplementarias, no bloquean)
      let avisoFotos = '';
      if (datos.fotos.length > 0) {
        try {
          const urls = await subirEvidencias(idNuevo, datos.fotos);
          const filas = urls.map((url) => ({ TCK_ID: idNuevo, EVT_url: url, EVT_activo: true }));
          const { error: errEv } = await supabaseCliente.from('Evidencia_Ticket').insert(filas);
          if (errEv) throw new Error(errEv.message);
        } catch (errFotos: unknown) {
          avisoFotos = ` Pero hubo un problema con las capturas: ${errFotos instanceof Error ? errFotos.message : 'error al subir'}`;
        }
      }
      await cargarTickets();
      window.dispatchEvent(new CustomEvent('prisma:recargar-alertas'));
      setModalCrearAbierto(false);
      mostrarNotificacion(
        `Se registró el ticket #${idNuevo} con éxito${avisoFotos}`,
        avisoFotos ? 'error' : 'exito'
      );
    } catch (err: unknown) {
      mostrarNotificacion(err instanceof Error ? err.message : 'Error al guardar.', 'error');
    } finally {
      setEstaGuardando(false);
    }
  };

  // HU-83: Solicitud de anulación de ticket con validación de OR asociada (Escenario 3)
  const solicitarAnularTicket = async (ticket: Ticket) => {
    // Escenario 3: Si el ticket tiene OR creada (con estado distinto a Cancelada) -> error de anulación interrumpida
    if (ticket.orId) {
      try {
        const { data: orData, error: orError } = await supabaseCliente
          .from('OR')
          .select('OR_ID, OR_estado')
          .eq('OR_ID', ticket.orId)
          .maybeSingle();

        if (!orError && orData && orData.OR_estado !== 3) {
          mostrarNotificacion(
            'Error de anulación interrumpida: no es posible anular un ticket vinculado a una orden de reparación activa.',
            'error'
          );
          return;
        }
      } catch (errCheck: unknown) {
        console.error('Error al verificar estado de la OR asociada:', errCheck);
      }
    } else if (ticket.estado === 1) {
      // Si el ticket está En curso (1) y no tiene orId directo (unión por equipo)
      try {
        const { data: orData, error: orError } = await supabaseCliente
          .from('OR')
          .select('OR_ID, OR_estado')
          .eq('EQUIPO_ID', ticket.eqpId)
          .neq('OR_estado', 3)
          .maybeSingle();

        if (!orError && orData) {
          mostrarNotificacion(
            'Error de anulación interrumpida: no es posible anular un ticket vinculado a una orden de reparación activa.',
            'error'
          );
          return;
        }
      } catch (errCheck: unknown) {
        console.error('Error al verificar estado de la OR asociada:', errCheck);
      }
    }

    if (ticket.estado === 1) {
      mostrarNotificacion('No se puede anular un ticket que ya está en curso.', 'error');
      return;
    }

    if (ticket.estado === 3) {
      mostrarNotificacion('El ticket ya se encuentra anulado.', 'info');
      return;
    }

    setTicketAAnular(ticket);
  };

  const confirmarAnular = async (motivo: string) => {
    if (!ticketAAnular) return;
    if (ticketAAnular.estado === 1) {
      mostrarNotificacion('No se puede anular un ticket que ya está en curso.', 'error');
      setTicketAAnular(null);
      window.dispatchEvent(new CustomEvent('prisma:recargar-alertas'));
      window.dispatchEvent(new CustomEvent('prisma:recargar-tickets'));
      return;
    }
    if (ticketAAnular.estado === 3) {
      mostrarNotificacion('El ticket ya se encuentra anulado.', 'info');
      setTicketAAnular(null);
      return;
    }

    setEstaAnulando(true);
    const idTicket = ticketAAnular.id;
    const estadoPrevio = ticketAAnular.estado;

    try {
      const { error } = await supabaseCliente
        .from('Ticket')
        .update({ TCK_estado: 3, TCK_activo: false, TCK_motivo_desestimacion: motivo })
        .eq('TCK_ID', idTicket);

      if (error) throw new Error(error.message);

      setListaTickets((prev) =>
        prev.map((t) =>
          t.id === idTicket
            ? { ...t, estado: 3 as EstadoTicket, activo: false, motivoDesestimacion: motivo }
            : t
        )
      );

      if (ticketDetalle && ticketDetalle.id === idTicket) {
        setTicketDetalle((prev) =>
          prev
            ? { ...prev, estado: 3 as EstadoTicket, activo: false, motivoDesestimacion: motivo }
            : null
        );
      }
      if (ticketDetalleMovil && ticketDetalleMovil.id === idTicket) {
        setTicketDetalleMovil((prev) => (prev ? { ...prev, estado: 3 as EstadoTicket, activo: false } : null));
      }

      setTicketAAnular(null);

      mostrarNotificacion(`Se anuló el ticket #${idTicket}`, 'exito', {
        textoBoton: 'Deshacer cambios',
        varianteBoton: 'cancelar',
        iconoBoton: <RotateCcw size={13} />,
        duracionMs: 10000,
        alHacerClicBoton: async () => {
          try {
            await supabaseCliente
              .from('Ticket')
              .update({ TCK_estado: estadoPrevio, TCK_activo: true, TCK_motivo_desestimacion: null })
              .eq('TCK_ID', idTicket);

            setListaTickets((prev) =>
              prev.map((t) =>
                t.id === idTicket
                  ? { ...t, estado: estadoPrevio, activo: true, motivoDesestimacion: null }
                  : t
              )
            );

            if (ticketDetalle && ticketDetalle.id === idTicket) {
              setTicketDetalle((prev) =>
                prev
                  ? { ...prev, estado: estadoPrevio, activo: true, motivoDesestimacion: null }
                  : null
              );
            }
            if (ticketDetalleMovil && ticketDetalleMovil.id === idTicket) {
              setTicketDetalleMovil((prev) => (prev ? { ...prev, estado: estadoPrevio, activo: true } : null));
            }

            mostrarNotificacion(`Se restauró el ticket #${idTicket} con éxito`, 'exito');
          } catch (errRestaurar: unknown) {
            mostrarNotificacion(
              errRestaurar instanceof Error ? errRestaurar.message : 'Error al restaurar el ticket.',
              'error'
            );
          }
        },
      });
    } catch (err: unknown) {
      mostrarNotificacion(err instanceof Error ? err.message : 'Error al anular.', 'error');
      setTicketAAnular(null);
    } finally {
      setEstaAnulando(false);
    }
  };

  // Manejador para el escáner de equipo situado al lado del botón de ordenar (vista de usuario autorizado)
  const manejarEscanearEquipoBarra = async (codigo: string) => {
    setEscanerEquipoBarraAbierto(false);
    const texto = codigo.trim();
    if (!texto) return;

    let numId: number = NaN;

    if (texto.startsWith('{') && texto.endsWith('}')) {
      try {
        const parsed = JSON.parse(texto) as Record<string, unknown>;
        const idJson = parsed.id ?? parsed.eqpId ?? parsed.EQP_ID;
        if (idJson !== undefined && idJson !== null) numId = Number(idJson);
      } catch {
        // Ignorar fallo de parseo JSON
      }
    } else if (texto.includes('://') || texto.startsWith('/')) {
      try {
        const url = new URL(texto, window.location.origin);
        const pId =
          url.searchParams.get('id') ||
          url.searchParams.get('equipo') ||
          url.searchParams.get('eqpId') ||
          url.searchParams.get('eqp_id');
        if (pId) numId = Number(pId);
        const partesRuta = url.pathname.split('/').filter(Boolean);
        const ultimo = partesRuta[partesRuta.length - 1];
        if (ultimo && /^\d+$/.test(ultimo)) numId = Number(ultimo);
      } catch {
        // Ignorar fallo de parsing URL
      }
    }

    if (isNaN(numId)) {
      const soloNumeros = texto.replace(/\D/g, '');
      numId = soloNumeros ? parseInt(soloNumeros, 10) : NaN;
    }

    try {
      let consulta = supabaseCliente.from('Equipo').select('*');
      if (!isNaN(numId)) {
        consulta = consulta.eq('EQP_ID', numId);
      } else {
        consulta = consulta.ilike('EQP_nombre', texto);
      }

      const { data: equipoData, error: errEquipo } = await consulta.maybeSingle();

      if (errEquipo) throw new Error(errEquipo.message);
      if (!equipoData) {
        mostrarNotificacion(`No se encontró ningún equipo con ID "${texto}".`, 'info');
        return;
      }

      const eqData = equipoData as EquipoTabla;
      const equipoMapeado: Equipo = {
        id: eqData.EQP_ID,
        ubiId: eqData.UBI_ID,
        teqId: eqData.TEQ_ID,
        provCuit: eqData.PROV_CUIT,
        nombre: eqData.EQP_nombre,
        modelo: eqData.EQP_modelo,
        marca: eqData.EQP_marca || '',
        prioridad: eqData.EQP_prioridad,
        estado: eqData.EQP_estado,
        tipoGarantia: eqData.EQP_tipo_garantia,
        fechaCompra: eqData.EQP_fecha_compra,
        fechaVencGarantia: eqData.EQP_fecha_venc_garantia || '',
        activo: eqData.EQP_activo ?? true,
      };

      if (tiposEquipoDetalle.length === 0 || proveedoresDetalle.length === 0 || ubicacionesDetalle.length === 0) {
        const [resTipos, resProv, resUbi] = await Promise.all([
          supabaseCliente
            .from('Tipo_Equipo')
            .select('TEQ_ID, TEQ_nombre, TEQ_icono, TEQ_descripcion')
            .eq('TEQ_activo', true),
          supabaseCliente
            .from('Proveedor')
            .select('PROV_CUIT, PROV_nombre, PROV_correo, PROV_telefono, PROV_direccion')
            .eq('PROV_activo', true),
          supabaseCliente
            .from('Ubicacion')
            .select('UBI_ID, UBI_piso, UBI_oficina, ED_ID, Edificio(ED_nombre)')
            .eq('UBI_activo', true),
        ]);

        if (resTipos.data) {
          setTiposEquipoDetalle(
            (resTipos.data as TipoEquipoTabla[]).map((t) => ({
              id: t.TEQ_ID,
              nombre: t.TEQ_nombre,
              descripcion: t.TEQ_descripcion || '',
              icono: t.TEQ_icono || undefined,
            }))
          );
        }
        if (resProv.data) {
          setProveedoresDetalle(
            (resProv.data as ProveedorTabla[]).map((p) => ({
              cuit: p.PROV_CUIT,
              nombre: p.PROV_nombre,
              correo: p.PROV_correo,
              telefono: p.PROV_telefono || '',
              direccion: p.PROV_direccion || '',
            }))
          );
        }
        if (resUbi.data) {
          setUbicacionesDetalle(
            (resUbi.data as UbicacionConEdificioBD[]).map((u) => {
              const edificioNombre = Array.isArray(u.Edificio)
                ? u.Edificio[0]?.ED_nombre
                : u.Edificio?.ED_nombre;
              return {
                id: u.UBI_ID,
                piso: u.UBI_piso,
                oficina: u.UBI_oficina,
                idEdificio: u.ED_ID,
                nombreEdificio: edificioNombre || undefined,
              };
            })
          );
        }
      }

      setEquipoDetalleEscaneado(equipoMapeado);
      setModalEquipoDetalleAbierto(true);
    } catch (err: unknown) {
      mostrarNotificacion(
        err instanceof Error ? err.message : 'Error al buscar el equipo escaneado.',
        'error'
      );
    }
  };

  const manejarLevantarTicketParaEquipo = (equipo: Equipo) => {
    if (equipo.activo === false || equipo.estado === 2 || equipo.estado === 3) {
      mostrarNotificacion(
        equipo.estado === 2
          ? 'El equipo se encuentra fuera de servicio y no admite nuevos tickets.'
          : equipo.estado === 3
          ? 'El equipo se encuentra retirado y no admite nuevos tickets.'
          : 'El equipo no se encuentra activo y no admite nuevos tickets.',
        'error'
      );
      return;
    }
    setModalEquipoDetalleAbierto(false);
    setEquipoSeleccionadoParaTicket(equipo.id);
    setModalCrearAbierto(true);
  };



  const ticketsSeleccionados = useMemo(
    () => listaTickets.filter((t) => idsSeleccionados.has(t.id)),
    [listaTickets, idsSeleccionados]
  );

  const equipoSeleccionadoId = useMemo(
    () => (ticketsSeleccionados.length > 0 ? ticketsSeleccionados[0].eqpId : null),
    [ticketsSeleccionados]
  );

  const alternarSeleccion = (id: number) => {
    const tck = listaTickets.find((t) => t.id === id);
    if (!tck || tck.estado !== 0) return;

    if (idsSeleccionados.has(id)) {
      setIdsSeleccionados((prev) => {
        const copia = new Set(prev);
        copia.delete(id);
        return copia;
      });
      return;
    }

    const idOrActiva = mapaOrCorrectivaActiva.get(tck.eqpId);
    if (idOrActiva !== undefined) {
      mostrarNotificacion(
        `No se puede crear otra OR: el equipo ya tiene una OR de mantenimiento correctivo activa (#${String(idOrActiva).padStart(3, '0')}).`,
        'error'
      );
      return;
    }

    if (equipoSeleccionadoId !== null && tck.eqpId !== equipoSeleccionadoId) {
      mostrarNotificacion('Solo podés seleccionar tickets del mismo equipo.', 'error');
      return;
    }

    setIdsSeleccionados((prev) => {
      const copia = new Set(prev);
      copia.add(id);
      return copia;
    });
  };

  const validarTicketsParaOR = (lista: Ticket[]): { ok: boolean; motivo: string } => {
    if (lista.length === 0) return { ok: false, motivo: 'Selecciona al menos un ticket.' };
    if (lista.some((t) => t.estado !== 0)) {
      return { ok: false, motivo: 'Solo tickets en Abierta y sin OR.' };
    }
    const equipos = new Set(lista.map((t) => t.eqpId));
    if (equipos.size > 1) {
      return { ok: false, motivo: 'Deben ser del mismo equipo.' };
    }
    const idOrActiva = mapaOrCorrectivaActiva.get(lista[0].eqpId);
    if (idOrActiva !== undefined) {
      return {
        ok: false,
        motivo: `El equipo ya tiene una OR de mantenimiento correctivo activa (#${String(idOrActiva).padStart(3, '0')}).`,
      };
    }
    return { ok: true, motivo: '' };
  };

  const puedeCrearOR = useMemo(
    () => validarTicketsParaOR(ticketsSeleccionados),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ticketsSeleccionados, mapaOrCorrectivaActiva]
  );

  const salirModoSeleccion = () => {
    setIdsSeleccionados(new Set());
    setModoSeleccion(false);
  };

  const abrirCrearOR = async (lista: Ticket[] = ticketsSeleccionados) => {
    const validacion = validarTicketsParaOR(lista);
    if (!validacion.ok) {
      mostrarNotificacion(validacion.motivo, 'error');
      return;
    }
    const equipoId = lista[0].eqpId;

    // Verificar si el equipo ya tiene una OR correctiva activa
    const { data: orActiva } = await supabaseCliente
      .from('OR')
      .select('OR_ID')
      .eq('EQUIPO_ID', equipoId)
      .is('PLMNTPR_ID', null)
      .in('OR_estado', [0, 2, 4, 5])
      .limit(1)
      .maybeSingle();

    if (orActiva) {
      mostrarNotificacion(
        `El equipo ya tiene la OR correctiva #${String(orActiva.OR_ID).padStart(3, '0')} activa. Edita esa orden para agregar nuevas tareas o fallas.`,
        'error'
      );
      await cargarTickets(true);
      return;
    }

    // Carga auxiliares para FormularioOR (mismo patrón que VistaOR)
    try {
      const [resTec, resTar, resEmp, resFallas] = await Promise.all([
        supabaseCliente.from('Tecnico').select('TEC_LEG, TEC_nya, EMP_CUIT, TEC_estaDisponible, Especialidades_Tecnicos(ESP_ID), url_foto').eq('TEC_activo', true),
        supabaseCliente.from('Tarea_Generica').select('TAR_ID, TAR_nombre, ESP_ID, Especialidad(ESP_nombre)').eq('TAR_activo', true),
        supabaseCliente.from('Empresa_Externa').select('EMPEX_CUIT, EMPEX_nombre, Especialidades_EmpresaExterna(ESP_ID)').eq('EMPEX_activo', true),
        supabaseCliente.from('Falla').select('FA_ID, FA_nombre, FA_descripcion').eq('FA_activo', true).order('FA_nombre', { ascending: true }),
      ]);
      setEquiposOR(
        listaEquipos.map((e) => ({ id: e.id, nombre: e.nombre }))
      );
      setTecnicosOR(
        ((resTec.data as { TEC_LEG: number; TEC_nya: string; EMP_CUIT: number; TEC_estaDisponible?: boolean | null; url_foto?: string | null; Especialidades_Tecnicos?: { ESP_ID: number }[] }[]) || []).map(
          (t) => ({
            legajo: t.TEC_LEG,
            nombre: t.TEC_nya,
            cuitEmpresa: t.EMP_CUIT,
            especialidades: (t.Especialidades_Tecnicos || []).map((x) => x.ESP_ID),
            estaDisponible: t.TEC_estaDisponible ?? true,
            urlFoto: t.url_foto ?? null,
          })
        )
      );
      setTareasOR(
        ((resTar.data as { TAR_ID: number; TAR_nombre: string; ESP_ID: number; Especialidad?: { ESP_nombre: string } | { ESP_nombre: string }[] }[]) || []).map((t) => {
          const esp = Array.isArray(t.Especialidad) ? t.Especialidad[0] : t.Especialidad;
          return {
            id: t.TAR_ID,
            nombre: t.TAR_nombre,
            especialidadId: t.ESP_ID,
            especialidadNombre: esp?.ESP_nombre,
          };
        })
      );
      setFallasOR(
        ((resFallas.data as { FA_ID: number; FA_nombre: string; FA_descripcion: string }[]) || []).map((f) => ({
          id: f.FA_ID,
          nombre: f.FA_nombre,
          descripcion: f.FA_descripcion,
        }))
      );
      setEmpresasOR(
        ((resEmp.data as { EMPEX_CUIT: number; EMPEX_nombre: string; Especialidades_EmpresaExterna?: { ESP_ID: number }[] }[]) || []).map(
          (e) => ({
            cuit: e.EMPEX_CUIT,
            nombre: e.EMPEX_nombre,
            especialidades: (e.Especialidades_EmpresaExterna || []).map((x) => x.ESP_ID),
          })
        )
      );
      setTicketsParaOR(lista);
      setModalORAbierto(true);
    } catch (err: unknown) {
      mostrarNotificacion(err instanceof Error ? err.message : 'Error al preparar OR.', 'error');
    }
  };

  // Desde el detalle: crea la OR solo con ese ticket
  const crearORdesdeDetalle = (ticket: Ticket) => {
    setTicketDetalle(null);
    abrirCrearOR([ticket]);
  };

  // Crea la OR y vincula los tickets (N tickets -> 1 OR) + los pasa a En curso (HU-44 parcial)
  const manejarGuardarORdesdeTickets = async (datos: DatosFormularioOR) => {
    const equipoId = ticketsParaOR[0]?.eqpId;
    if (!equipoId) return;
    setEstaCreandoOR(true);
    try {
      // Verificar nuevamente si el equipo ya tiene una OR correctiva activa
      const { data: orActiva, error: errVerifOR } = await supabaseCliente
        .from('OR')
        .select('OR_ID')
        .eq('EQUIPO_ID', equipoId)
        .is('PLMNTPR_ID', null)
        .in('OR_estado', [0, 2, 4, 5])
        .limit(1)
        .maybeSingle();

      if (errVerifOR) throw new Error(`Error al verificar órdenes activas del equipo: ${errVerifOR.message}`);

      if (orActiva) {
        mostrarNotificacion(
          `El equipo ya tiene la OR correctiva #${String(orActiva.OR_ID).padStart(3, '0')} activa. Edita esa orden para agregar nuevas tareas o fallas.`,
          'error'
        );
        setEstaCreandoOR(false);
        return;
      }

      const nuevaOR = {
        EQUIPO_ID: equipoId,
        OR_descripcion: datos.descripcion.trim(),
        OR_prioridad: Number(datos.prioridad) as PrioridadOR,
        OR_estado: 0 as EstadoOR,
        OR_fecha_alta: new Date().toISOString(),
        OR_fecha_fin: null,
        PLMNTPR_ID: null,
      };
      const { data: creada, error: errOR } = await supabaseCliente.from('OR').insert([nuevaOR]).select();
      if (errOR) throw new Error(`Error al crear OR: ${errOR.message}`);
      if (!creada || creada.length === 0) throw new Error('No se confirmó la OR.');
      const idOR = (creada[0] as { OR_ID: number }).OR_ID;

      if (datos.tareas && datos.tareas.length > 0) {
        const lineas = datos.tareas.map((t, idx) => ({
          OR_ID: idOR,
          LINTAR_NRO: new Date(Date.now() + idx * 1000).toISOString(),
          TAR_ID: Number(t.tar_id),
          TEC_LEG: t.tec_leg ? Number(t.tec_leg) : null,
          EMPEX_CUIT: t.empex_cuit ? Number(t.empex_cuit) : null,
          EMP_CUIT: usuario?.cuitEmpresa ?? 20429945284,
          LINTAR_estado: (t.estado ?? 0) as EstadoLineaTarea,
          LINTAR_activo: true,
        }));
        const { error: errT } = await supabaseCliente.from('Linea_Tarea').insert(lineas);
        if (errT) throw new Error(`OR creada pero fallaron tareas: ${errT.message}`);
      }

      // Si se especificaron fallas, insertarlas en FallaOR
      if (datos.fallas && datos.fallas.length > 0) {
        const fallasUnicas = Array.from(
          new Map(datos.fallas.map((f) => [Number(f.fa_id), f])).values()
        );
        const filasFallas = fallasUnicas.map((f) => {
          const fg = fallasOR.find((item) => String(item.id) === String(f.fa_id));
          return {
            OR_ID: idOR,
            FA_ID: Number(f.fa_id),
            detalle_falla: f.detalle_falla || fg?.descripcion || fg?.nombre || 'Falla reportada',
            FAOR_activo: true,
          };
        });
        const { error: errFallas } = await supabaseCliente.from('FallaOR').insert(filasFallas);
        if (errFallas) throw new Error(`OR creada pero fallaron fallas: ${errFallas.message}`);
      }

      const resVinc = await vincularTicketsAOR(ticketsParaOR.map((t) => t.id), idOR, equipoId);
      await cargarTickets();
      window.dispatchEvent(new CustomEvent('prisma:recargar-alertas'));
      window.dispatchEvent(new CustomEvent('prisma:recargar-tickets'));
      setIdsSeleccionados(new Set());
      setTicketsParaOR([]);
      setModoSeleccion(false);
      setModalORAbierto(false);
      mostrarNotificacion(
        `Se creó la OR #${idOR} y se marcaron ${resVinc.vinculados} ticket(s) En curso${resVinc.modo === 'equipo' ? ' (modo por equipo: falta migración OR_ID)' : ''}`,
        'exito'
      );
    } catch (err: unknown) {
      mostrarNotificacion(err instanceof Error ? err.message : 'Error al crear OR.', 'error');
    } finally {
      setEstaCreandoOR(false);
    }
  };

  const descripcionInicialOR = useMemo(() => {
    if (ticketsParaOR.length === 0) return '';
    return ticketsParaOR
      .map((t) => {
        const descripciones = t.lineas
          .map((l) => l.descripcion.trim())
          .filter(Boolean);
        if (descripciones.length <= 1) {
          return `Ticket #${t.id}: ${descripciones[0] || 'Sin descripción'}`;
        }
        return `Ticket #${t.id}:\n${descripciones.map((d) => `- ${d}`).join('\n')}`;
      })
      .join('\n')
      .slice(0, 1000);
  }, [ticketsParaOR]);

  const valoresInicialesOR = useMemo(() => {
    if (ticketsParaOR.length === 0) return null;
    return {
      eqp_id: String(ticketsParaOR[0].eqpId),
      eqp_nombre: ticketsParaOR[0].eqpNombre,
      descripcion: descripcionInicialOR,
      prioridad: 1 as PrioridadOR,
      fallas: [],
      tareas: [],
    };
  }, [ticketsParaOR, descripcionInicialOR]);


  return (
    <>
      <div className={`${estilosVista.contenedorVista} ${modo === 'usuario' ? estilosVista.vistaUsuarioContainer : ''}`}>
        {/* Contenedor Escritorio: se oculta en móviles para usuario autorizado mediante media query */}
        <div className={estilosVista.vistaEscritorio}>
          <BarraFiltros
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={setTerminoBusqueda}
            placeholderBusqueda="Buscar por nombre de equipo o número de ticket..."
            tooltipAgregar="Nuevo ticket"
            alHacerClicAgregar={esUsuarioAutorizado ? () => setModalCrearAbierto(true) : undefined}
            alHacerClicFiltrar={() => setModalFiltrosAbierto((prev) => !prev)}
            tooltipFiltrar="Filtrar tickets"
            cantidadFiltrosAplicados={contarFiltros(gruposFiltros, valoresFiltros)}
            estaFiltrosAbierto={modalFiltrosAbierto}
            opcionesOrden={OPCIONES_ORDEN_TICKETS}
            ordenActivo={criterioOrden}
            alCambiarOrden={setCriterioOrden}
            tooltipOrdenar="Ordenar tickets"
            accionesIzquierda={
              modo === 'usuario' ? (
                <BotonAccion
                  type="button"
                  onClick={() => setEscanerEquipoBarraAbierto(true)}
                  aria-label="Escanear equipo"
                  title="Escanear equipo para consultar detalles y órdenes en curso"
                  variante="cancelar"
                  icono={<ScanBarcode size={17} strokeWidth={1.5} />}
                />
              ) : undefined
            }
            accionesDerecha={
              esAdmin && (
                !modoSeleccion ? (
                  <BotonAccion
                    variante="confirmar"
                    icono={<Plus size={14} />}
                    posicionIcono="derecha"
                    texto="Nueva Orden de Reparación"
                    onClick={() => setModoSeleccion(true)}
                    title="Seleccionar tickets abiertos del mismo equipo para crear una nueva Orden de Reparación"
                  />
                ) : (
                  <div className={estilosVista.grupoAccionesSeleccion}>
                    <span className={estilosVista.contadorSeleccion}>
                      {ticketsSeleccionados.length} seleccionado{ticketsSeleccionados.length === 1 ? '' : 's'}
                    </span>
                    <BotonAccion
                      variante="cancelar"
                      texto="Cancelar"
                      onClick={salirModoSeleccion}
                      title="Cancelar la selección y volver"
                    />
                    <BotonAccion
                      variante="confirmar"
                      texto="Crear Orden"
                      onClick={() => abrirCrearOR()}
                      disabled={!puedeCrearOR.ok}
                      title={
                        puedeCrearOR.ok
                          ? 'Crear Orden de Reparación con los tickets seleccionados'
                          : (puedeCrearOR.motivo || 'Selecciona al menos un ticket')
                      }
                    />
                  </div>
                )
              )
            }
          />

          <ModalFiltros
            estaAbierto={modalFiltrosAbierto}
            grupos={gruposFiltros}
            valores={valoresFiltros}
            valoresIniciales={filtrosInicialesTickets}
            alCerrar={() => setModalFiltrosAbierto(false)}
            alAplicar={setValoresFiltros}
            opcionesOrden={OPCIONES_ORDEN_TICKETS}
            ordenActivo={criterioOrden}
            ordenInicial={OPCIONES_ORDEN_TICKETS[0]?.id}
            alCambiarOrden={setCriterioOrden}
          />

          {modoSeleccion && esAdmin && (
            <div className={estilosVista.avisoModoSeleccion}>
              <Info size={16} className={estilosVista.avisoModoSeleccionIcono} />
              <span>
                Seleccione los tickets que desea asociar a la Orden. Solo se pueden seleccionar tickets levantados sobre el mismo equipo.
              </span>
            </div>
          )}

          <ListaGenerica
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={() => {
              esCargaInicialRef.current = true;
              cargarTickets(false);
            }}
            estaVacio={ticketsFiltrados.length === 0}
            mensajeVacio="No hay tickets"
            iconoVacio={<IconoTicket size={32} />}
            variante="transparente"
          >
            {modoSeleccion && esAdmin ? (
              <div className={estilosVista.listaGruposTickets}>
                {gruposTicketsPorTipo.map((grupo) => {
                  const estaColapsado = gruposColapsadosTickets.has(grupo.tipoNombre);
                  return (
                    <div key={grupo.tipoNombre} className={estilosVista.seccionGrupoTicket}>
                      <button
                        type="button"
                        className={estilosVista.cabeceraGrupoTicket}
                        onClick={() => alternarColapsoGrupoTicket(grupo.tipoNombre)}
                        aria-expanded={!estaColapsado}
                        title={estaColapsado ? `Expandir ${grupo.tipoNombre}` : `Colapsar ${grupo.tipoNombre}`}
                      >
                        <div className={estilosVista.iconoGrupoWrapper}>
                          <Layers size={13} strokeWidth={2} />
                        </div>
                        <span className={estilosVista.tituloGrupoTicket}>{grupo.tipoNombre}</span>
                        <span className={estilosVista.conteoGrupoTicket}>
                          {grupo.tickets.length} ticket{grupo.tickets.length !== 1 ? 's' : ''}
                        </span>
                        <div className={estilosVista.lineaSeparadoraGrupo} />
                        <ChevronDown
                          size={16}
                          className={`${estilosVista.chevronIcono} ${
                            estaColapsado ? estilosVista.chevronColapsado : ''
                          }`}
                        />
                      </button>

                      {!estaColapsado && (
                        <div className={estilosVista.listaTickets}>
                          {grupo.tickets.map((ticket) => {
                            const idOrCorrectivaActiva = mapaOrCorrectivaActiva.get(ticket.eqpId) ?? null;
                            const otroEquipoSeleccionado =
                              equipoSeleccionadoId !== null && ticket.eqpId !== equipoSeleccionadoId;
                            return (
                              <TarjetaTicket
                                key={ticket.id}
                                ticket={ticket}
                                esAdmin={esAdmin}
                                alEliminar={(t) => solicitarAnularTicket(t)}
                                alCrearOR={(t) => abrirCrearOR([t])}
                                alHacerClic={(t) => setTicketDetalle(t)}
                                modoSeleccion={modoSeleccion && esAdmin}
                                estaSeleccionado={idsSeleccionados.has(ticket.id)}
                                orCorrectivaActivaId={idOrCorrectivaActiva}
                                deshabilitadoSeleccion={
                                  modoSeleccion &&
                                  esAdmin &&
                                  (Boolean(idOrCorrectivaActiva) || otroEquipoSeleccionado)
                                }
                                motivoDeshabilitarSeleccion={
                                  idOrCorrectivaActiva
                                    ? `El equipo ya tiene una OR de mantenimiento correctivo activa (#${String(idOrCorrectivaActiva).padStart(3, '0')})`
                                    : undefined
                                }
                                alAlternarSeleccion={alternarSeleccion}
                                motivoDeshabilitarEliminar={undefined}
                              />
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className={estilosVista.listaTickets}>
                {ticketsFiltrados.map((ticket) => {
                  const idOrCorrectivaActiva = mapaOrCorrectivaActiva.get(ticket.eqpId) ?? null;
                  const otroEquipoSeleccionado =
                    equipoSeleccionadoId !== null && ticket.eqpId !== equipoSeleccionadoId;
                  return (
                    <TarjetaTicket
                      key={ticket.id}
                      ticket={ticket}
                      esAdmin={esAdmin}
                      alEliminar={(t) => solicitarAnularTicket(t)}
                      alCrearOR={(t) => abrirCrearOR([t])}
                      alHacerClic={(t) => setTicketDetalle(t)}
                      modoSeleccion={modoSeleccion && esAdmin}
                      estaSeleccionado={idsSeleccionados.has(ticket.id)}
                      orCorrectivaActivaId={idOrCorrectivaActiva}
                      deshabilitadoSeleccion={
                        modoSeleccion &&
                        esAdmin &&
                        (Boolean(idOrCorrectivaActiva) || otroEquipoSeleccionado)
                      }
                      motivoDeshabilitarSeleccion={
                        idOrCorrectivaActiva
                          ? `El equipo ya tiene una OR de mantenimiento correctivo activa (#${String(idOrCorrectivaActiva).padStart(3, '0')})`
                          : undefined
                      }
                      alAlternarSeleccion={alternarSeleccion}
                      motivoDeshabilitarEliminar={undefined}
                    />
                  );
                })}
              </div>
            )}
          </ListaGenerica>
        </div>

        {/* Contenedor Móvil: activo en pantallas pequeñas para usuario autorizado */}
        {modo === 'usuario' && (
          <div className={estilosVista.vistaMovil}>
            {/* Saludo */}
            <section className={estilosVista.seccionSaludoMovil}>
              <div className={estilosVista.kickerSaludo}>MIS TICKETS</div>
              <h1 className={estilosVista.tituloSaludo}>Hola, {primerNombre}</h1>
            </section>

            {/* Banner descartable de PWA si no está instalada */}
            {bannerInstalarVisible && !appYaInstalada() && (
              <div className={estilosVista.bannerInstalarMovil}>
                <Download size={18} color="var(--color-primario-brillante, #4fa89f)" />
                <span className={estilosVista.bannerTexto}>
                  Instalá Prisma para abrirla como una app.
                </span>
                <button
                  type="button"
                  className={estilosVista.botonInstalarBanner}
                  onClick={async () => {
                    const pedido = consumirPedidoInstalacion();
                    if (pedido) {
                      await pedido.prompt();
                      await pedido.userChoice;
                    }
                  }}
                >
                  Instalar
                </button>
                <button
                  type="button"
                  className={estilosVista.botonCerrarBanner}
                  onClick={() => setBannerInstalarVisible(false)}
                  aria-label="Descartar aviso de instalación"
                >
                  <X size={15} />
                </button>
              </div>
            )}

            {/* Barra de búsqueda + Escáner de equipo + Botón de filtros */}
            <div className={estilosVista.barraHerramientasMovil}>
              <div className={estilosVista.envoltorioBusquedaMovil}>
                <Search size={16} color="var(--color-texto-atenuado)" />
                <input
                  type="text"
                  value={terminoBusqueda}
                  onChange={(e) => setTerminoBusqueda(e.target.value)}
                  placeholder="Buscar equipo o falla..."
                  className={estilosVista.inputBusquedaMovil}
                />
              </div>
              <BotonAccion
                type="button"
                onClick={() => setEscanerEquipoBarraAbierto(true)}
                title="Escanear código de barras o QR de equipo"
                aria-label="Escanear equipo"
                variante="cancelar"
                icono={<ScanBarcode size={17} strokeWidth={1.5} />}
              />
              <div className={estilosVista.contenedorFiltrarMovil}>
                <BotonAccion
                  type="button"
                  onClick={() => setModalFiltrosMovilAbierto(true)}
                  title="Filtros y orden"
                  aria-label="Abrir filtros"
                  variante={modalFiltrosMovilAbierto ? 'confirmar' : 'cancelar'}
                  icono={<SlidersHorizontal size={17} strokeWidth={1.5} />}
                />
                {cantFiltrosActivosMovil > 0 && (
                  <span className={estilosVista.badgeFiltrosActivosMovil}>
                    {cantFiltrosActivosMovil}
                  </span>
                )}
              </div>
            </div>

            {/* Selector de pestañas segmentadas */}
            <div className={estilosVista.selectorPestanasMovil} role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={tabMovil === 'activos'}
                className={`${estilosVista.botonPestanaMovil} ${
                  tabMovil === 'activos' ? estilosVista.botonPestanaMovilActivo : ''
                }`}
                onClick={() => seleccionarTabMovil('activos')}
              >
                <span>Activos</span>
                <span className={estilosVista.conteoPestanaMovil}>{conteoActivos}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tabMovil === 'resueltos'}
                className={`${estilosVista.botonPestanaMovil} ${
                  tabMovil === 'resueltos' ? estilosVista.botonPestanaMovilActivo : ''
                }`}
                onClick={() => seleccionarTabMovil('resueltos')}
              >
                <span>Resueltos</span>
                <span className={estilosVista.conteoPestanaMovil}>{conteoResueltos}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tabMovil === 'todos'}
                className={`${estilosVista.botonPestanaMovil} ${
                  tabMovil === 'todos' ? estilosVista.botonPestanaMovilActivo : ''
                }`}
                onClick={() => seleccionarTabMovil('todos')}
              >
                <span>Todos</span>
                <span className={estilosVista.conteoPestanaMovil}>{conteoTodos}</span>
              </button>
            </div>

            {/* Listado de tickets móvil con talón y stepper */}
            <div className={estilosVista.listaTicketsMovil}>
              {estaCargando ? (
                <div className={estilosVista.estadoCargaMovil}>
                  <CuboAnimado size={40} modo="cargando" />
                  <span>Cargando tickets...</span>
                </div>
              ) : mensajeError ? (
                <div className={estilosVista.estadoVacioMovil}>
                  <div className={estilosVista.iconoVacioMovilWrapper}>
                    <AlertCircle size={24} />
                  </div>
                  <div className={estilosVista.tituloVacioMovil}>
                    No pudimos cargar tus tickets
                  </div>
                  <div className={estilosVista.subtituloVacioMovil}>
                    {mensajeError}
                  </div>
                  <div className={estilosVista.accionErrorMovil}>
                    <BotonAccion
                      variante="cancelar"
                      texto="Reintentar"
                      onClick={() => {
                        esCargaInicialRef.current = true;
                        cargarTickets(false);
                      }}
                    />
                  </div>
                </div>
              ) : ticketsFiltradosMovil.length > 0 ? (
                ticketsFiltradosMovil.map((t) => (
                  <TarjetaTicketMovil
                    key={t.id}
                    ticket={t}
                    alHacerClic={(tck) => setTicketDetalleMovil(tck)}
                  />
                ))
              ) : (
                <div className={estilosVista.estadoVacioMovil}>
                  <div className={estilosVista.iconoVacioMovilWrapper}>
                    <Inbox size={24} />
                  </div>
                  <div className={estilosVista.tituloVacioMovil}>
                    {terminoBusqueda || cantFiltrosActivosMovil > 0
                      ? 'Sin resultados'
                      : tabMovil === 'resueltos'
                      ? 'Todavía no hay resueltos'
                      : 'Todo en orden'}
                  </div>
                  <div className={estilosVista.subtituloVacioMovil}>
                    {terminoBusqueda || cantFiltrosActivosMovil > 0
                      ? 'Probá con otra búsqueda o limpiá los filtros.'
                      : 'Si algo falla en tu equipo, reportalo con el botón +.'}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

      {esMovil && modo === 'usuario' ? (
        <NuevoTicketSheetMovil
          estaAbierto={modalCrearAbierto}
          estaGuardando={estaGuardando}
          alCerrar={() => {
            setModalCrearAbierto(false);
            setEquipoSeleccionadoParaTicket(null);
          }}
          alGuardar={async (datos) => {
            await manejarGuardarTicket(datos);
            setEquipoSeleccionadoParaTicket(null);
          }}
          equipos={listaEquiposHabilitados}
          equipoFijoId={equipoSeleccionadoParaTicket}
        />
      ) : (
        <FormularioTicket
          estaAbierto={modalCrearAbierto}
          estaGuardando={estaGuardando}
          alCerrar={() => {
            setModalCrearAbierto(false);
            setEquipoSeleccionadoParaTicket(null);
          }}
          alGuardar={async (datos) => {
            await manejarGuardarTicket(datos);
            setEquipoSeleccionadoParaTicket(null);
          }}
          equipos={listaEquiposHabilitados}
          edificios={listaEdificios}
          ubicaciones={listaUbicaciones}
          equipoFijoId={equipoSeleccionadoParaTicket}
          modoUsuario={modo === 'usuario'}
        />
      )}

      <Modal
        estaAbierto={ticketDetalle !== null}
        alCerrar={() => setTicketDetalle(null)}
        ariaLabelledby="tituloDetalleTicket"
        anchoMaximo="680px"
        className={estilosVista.contenedorModalDetalle}
      >
        {ticketDetalle && (
          <>
            {/* Header del ticket */}
            <div className={estilosVista.ticketHeader}>
              <div className={estilosVista.ticketNumberBlock}>
                <div className={estilosVista.ticketNumberLabel}>TICKET N.º</div>
                <div className={estilosVista.ticketNumberValue}>{String(ticketDetalle.id).padStart(3, "0")}</div>
              </div>
              <div className={estilosVista.ticketDivider} />
              <div className={estilosVista.ticketInfo}>
                <div className={estilosVista.ticketType}>
                  <Monitor size={12} strokeWidth={2} />
                  {ticketDetalle.eqpTipoNombre.toUpperCase()}
                </div>
                <h2 className={estilosVista.ticketTitle} id="tituloDetalleTicket">
                  {ticketDetalle.eqpNombre}
                </h2>
                <div className={estilosVista.filaAutorHeader}>
                  <span className={estilosVista.etiquetaAutorInline}>REPORTADO POR:</span>
                  <span className={estilosVista.valorAutorInline} title={ticketDetalle.usrautNombre}>
                    {ticketDetalle.usrautNombre}
                  </span>
                </div>
              </div>

              <div className={estilosVista.columnaDerechaHeader}>
                <button
                  type="button"
                  className={estilosVista.botonCerrarHeader}
                  onClick={() => setTicketDetalle(null)}
                  title="Cerrar"
                  aria-label="Cerrar modal"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className={estilosVista.modalBody}>
              {/* Estado del ticket */}
              <div className={estilosVista.filaBadgesCuerpo}>
                <div
                  className={`${estilosVista.badgeStatus} ${estilosVista.badgeEstado}`}
                  data-estado={ticketDetalle.estado}
                >
                  {MAPA_ESTADO_TICKET[ticketDetalle.estado]}
                </div>
              </div>

              {/* Descripción */}
              <div className={estilosVista.seccionDescripcionFila}>
                <div className={estilosVista.columnaDescripcion}>
                  <div className={estilosVista.sectionHeader}>
                    <FileText size={12} /> DESCRIPCIÓN DE LA FALLA
                  </div>
                  <p className={estilosVista.descriptionText}>
                    {ticketDetalle.lineas.length > 0
                      ? ticketDetalle.lineas.map((l) => l.descripcion).join(' / ')
                      : 'Sin descripción proporcionada.'}
                  </p>
                </div>
              </div>

              {/* Meta grid de 4 columnas (Orden vinculada, Ubicación, Fecha alta, Fecha fin) */}
              <div className={estilosVista.metaGridTicket}>
                <div className={`${estilosVista.metaItem} ${estilosVista.metaCeldaOrden}`}>
                  <div className={estilosVista.metaLabel}>ORDEN VINCULADA</div>
                  <div className={`${estilosVista.metaValue} ${ticketDetalle.orId ? estilosVista.metaValueMono : ''}`}>
                    {ticketDetalle.orId ? `#${ticketDetalle.orId}${estadoOrVinculada ? ` · ${estadoOrVinculada}` : ''}` : 'Ninguna'}
                  </div>
                </div>
                <div className={`${estilosVista.metaItem} ${estilosVista.metaCeldaEstadoMovil}`}>
                  <div className={estilosVista.metaLabel}>ESTADO</div>
                  <div className={estilosVista.metaValorBadge}>
                    <div
                      className={`${estilosVista.badgeStatus} ${estilosVista.badgeEstado}`}
                      data-estado={ticketDetalle.estado}
                    >
                      {MAPA_ESTADO_TICKET[ticketDetalle.estado]}
                    </div>
                  </div>
                </div>
                <div className={`${estilosVista.metaItem} ${estilosVista.metaCeldaUbicacion}`}>
                  <div className={estilosVista.metaLabel}>UBICACIÓN</div>
                  <div className={estilosVista.metaValue}>
                    {ticketDetalle.edificioNombre} — {ticketDetalle.ubiDescripcion}
                  </div>
                </div>
                <div className={`${estilosVista.metaItem} ${estilosVista.metaCeldaFechaAlta}`}>
                  <div className={estilosVista.metaLabel}>FECHA ALTA</div>
                  <div className={`${estilosVista.metaValue} ${estilosVista.metaValueMono}`}>
                    {new Date(ticketDetalle.fechaCreado).toLocaleDateString("es-AR")}
                  </div>
                </div>
                <div className={`${estilosVista.metaItem} ${estilosVista.metaCeldaFechaFin}`}>
                  <div className={estilosVista.metaLabel}>FECHA FIN</div>
                  <div className={`${estilosVista.metaValue} ${ticketDetalle.estado === 2 || ticketDetalle.estado === 3 ? '' : estilosVista.metaValueFaint}`}>
                    {ticketDetalle.estado === 2 ? 'Resuelto' : ticketDetalle.estado === 3 ? 'Anulado' : 'En curso'}
                  </div>
                </div>
              </div>

              {/* Capturas (solo lectura en modal de detalle) */}
              <div>
                <div className={`${estilosVista.sectionHeader} ${estilosVista.seccionCapturas}`}>
                  <Camera size={12} /> CAPTURAS ({ticketDetalle.evidencias.length})
                </div>

                <div className={estilosVista.contenedorGaleriaCapturas}>
                  {ticketDetalle.evidencias.length > 0 ? (
                    <div className={estilosVista.galeriaFotos}>
                      {ticketDetalle.evidencias.map((ev) => (
                        <div key={ev.id} className={estilosVista.marcoFoto}>
                          <img
                            src={ev.url}
                            alt={`Captura del ticket #${ticketDetalle.id}`}
                            className={estilosVista.miniaturaFoto}
                            onClick={() => setFotoAmpliada(ev.url)}
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className={estilosVista.textoSinCapturas}>
                      No se adjuntaron capturas.
                    </div>
                  )}
                </div>
              </div>

              {/* Razón de desestimación (si el ticket fue anulado o tiene motivo) */}
              {(ticketDetalle.estado === 3 || Boolean(ticketDetalle.motivoDesestimacion)) && (
                <div className={estilosVista.seccionDescripcionFila}>
                  <div className={estilosVista.columnaDescripcion}>
                    <div className={estilosVista.sectionHeader}>
                      <AlertCircle size={12} /> RAZÓN DE DESESTIMACIÓN
                    </div>
                    <div className={estilosVista.tarjetaMotivoLectura}>
                      <p className={estilosVista.descriptionText}>
                        {ticketDetalle.motivoDesestimacion || 'El ticket fue anulado sin un motivo registrado.'}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer — se oculta si no tiene botones de acción para mostrar */}
            {Boolean(
              (esAdmin && modoSeleccion) ||
              (ticketDetalle.estado === 0 && (esAdmin || (usuario?.legajo === ticketDetalle.usrautLeg || !ticketDetalle.usrautLeg))) ||
              (esAdmin && ticketDetalle.estado === 0 && !modoSeleccion)
            ) && (
              <div className={estilosVista.modalFooter}>
                {esAdmin && modoSeleccion ? (
                  <label className={estilosVista.opcionSeleccionDetalleFooter}>
                    <input
                      type="checkbox"
                      className={estilosModal.checkboxPersonalizado}
                      checked={idsSeleccionados.has(ticketDetalle.id)}
                      onChange={() => alternarSeleccion(ticketDetalle.id)}
                      disabled={
                        ticketDetalle.estado !== 0 ||
                        mapaOrCorrectivaActiva.has(ticketDetalle.eqpId) ||
                        (equipoSeleccionadoId !== null && ticketDetalle.eqpId !== equipoSeleccionadoId)
                      }
                    />
                    Seleccionar para Orden de Reparación
                  </label>
                ) : <div />}

                <div className={estilosVista.grupoAccionesFooter}>
                  {ticketDetalle.estado === 0 && (esAdmin || (usuario?.legajo === ticketDetalle.usrautLeg || !ticketDetalle.usrautLeg)) && (
                    <BotonAccion
                      variante="peligro"
                      type="button"
                      texto="Anular Ticket"
                      icono={<Trash2 size={14} />}
                      posicionIcono="derecha"
                      onClick={() => {
                        setTicketDetalle(null);
                        solicitarAnularTicket(ticketDetalle);
                      }}
                      title="Anular este ticket"
                    />
                  )}
                  {esAdmin && ticketDetalle.estado === 0 && !modoSeleccion && (
                    <BotonAccion
                      variante="confirmar"
                      type="button"
                      texto="Crear Orden"
                      icono={<Plus size={14} />}
                      posicionIcono="derecha"
                      disabled={mapaOrCorrectivaActiva.has(ticketDetalle.eqpId)}
                      onClick={() => crearORdesdeDetalle(ticketDetalle)}
                      title={
                        mapaOrCorrectivaActiva.has(ticketDetalle.eqpId)
                          ? `No se puede crear otra OR: el equipo ya tiene una OR de mantenimiento correctivo activa (#${String(mapaOrCorrectivaActiva.get(ticketDetalle.eqpId)).padStart(3, '0')})`
                          : 'Crear Orden de Reparación con este ticket'
                      }
                    />
                  )}
                </div>
              </div>
            )}
          </>
        )}
      </Modal>

      {/* Escáner de código para consulta rápida de equipo desde la barra de herramientas */}
      <EscanerCodigo
        estaAbierto={escanerEquipoBarraAbierto}
        alCerrar={() => setEscanerEquipoBarraAbierto(false)}
        alDetectar={manejarEscanearEquipoBarra}
        alCargaManual={() => setEscanerEquipoBarraAbierto(false)}
      />

      {/* Modal de detalles de equipo al escanear desde la vista de usuario autorizado */}
      {esMovil ? (
        <DetalleEquipoSheetMovil
          estaAbierto={modalEquipoDetalleAbierto}
          equipo={equipoDetalleEscaneado}
          tipoEquipo={tiposEquipoDetalle.find((t) => t.id === equipoDetalleEscaneado?.teqId)}
          ubicacion={ubicacionesDetalle.find((u) => u.id === equipoDetalleEscaneado?.ubiId)}
          alCerrar={() => {
            setModalEquipoDetalleAbierto(false);
            setEquipoDetalleEscaneado(null);
          }}
          alCrearTicket={manejarLevantarTicketParaEquipo}
        />
      ) : (
        <ModalDetallesEquipo
          estaAbierto={modalEquipoDetalleAbierto}
          equipo={equipoDetalleEscaneado}
          tiposEquipo={tiposEquipoDetalle}
          proveedores={proveedoresDetalle}
          ubicaciones={ubicacionesDetalle}
          alCerrar={() => {
            setModalEquipoDetalleAbierto(false);
            setEquipoDetalleEscaneado(null);
          }}
          modoUsuarioAutorizado={true}
          alLevantarTicket={manejarLevantarTicketParaEquipo}
        />
      )}

      <FormularioTicket
        estaAbierto={ticketAAnular !== null}
        alCerrar={() => setTicketAAnular(null)}
        ticket={ticketAAnular}
        modoDesestimacion={true}
        alConfirmarDesestimacion={confirmarAnular}
        estaGuardando={estaAnulando}
        titulo={
          ticketAAnular
            ? `Anular Ticket #${String(ticketAAnular.id).padStart(3, '0')}`
            : 'Anular Ticket'
        }
        textoBotonConfirmar="Anular Ticket"
        equipos={listaEquipos}
        edificios={listaEdificios}
        ubicaciones={listaUbicaciones}
      />

      {esAdmin && (
        <FormularioOR
          estaAbierto={modalORAbierto}
          alCerrar={() => setModalORAbierto(false)}
          alGuardar={manejarGuardarORdesdeTickets}
          estaGuardando={estaCreandoOR}
          equipos={equiposOR}
          tecnicos={tecnicosOR}
          empresasExternas={empresasOR}
          tareasGenericas={tareasOR}
          fallasGenericas={fallasOR}
          valoresIniciales={valoresInicialesOR}
          equipoBloqueado={true}
        />
      )}
      {/* Sheets específicos para móvil (usuario autorizado) */}
      {ticketDetalleMovil && (
        <DetalleTicketSheetMovil
          ticket={ticketDetalleMovil}
          alCerrar={() => setTicketDetalleMovil(null)}
          alAnular={(tck) => solicitarAnularTicket(tck)}
          alAmpliarFoto={(url) => setFotoAmpliada(url)}
          estadoOrVinculada={estadoOrVinculada}
        />
      )}

      {modalFiltrosMovilAbierto && (
        <FiltrosTicketSheetMovil
          estadosSeleccionados={filtrosMovilEstados}
          periodoSeleccionado={filtrosMovilPeriodo}
          ordenSeleccionado={criterioOrden}
          alCerrar={() => setModalFiltrosMovilAbierto(false)}
          alAplicar={(estados, periodo, orden) => {
            setFiltrosMovilEstados(estados);
            setFiltrosMovilPeriodo(periodo);
            setCriterioOrden(orden);
            if (estados.length === 2 && estados.includes('0') && estados.includes('1')) {
              setTabMovil('activos');
            } else if (estados.length === 1 && estados[0] === '2') {
              setTabMovil('resueltos');
            } else {
              setTabMovil('todos');
            }
          }}
        />
      )}

      <VisorImagen url={fotoAmpliada} alCerrar={() => setFotoAmpliada(null)} />
      </div>
    </>
  );
};

export default VistaTickets;
