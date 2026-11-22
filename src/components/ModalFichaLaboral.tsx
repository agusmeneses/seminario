import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Mail,
  Phone,
  Wrench,
  Building2,
  Briefcase,
  ClipboardList,
  CheckCircle2,
  Clock,
  AlertTriangle,
  UserCheck,
  Shield,
  ChevronDown,
  Check,
  RotateCcw,
  Pencil,
  Trash2,
  ZoomIn,
  Hash,
} from 'lucide-react';
import { Modal } from './Modal';
import { VisorImagen } from './VisorImagen';
import { Avatar, obtenerIniciales } from './Avatar';
import { BotonAccion } from './BotonAccion';
import { TarjetaHistorialOREquipo } from './TarjetaHistorialOREquipo';
import {
  TarjetaHistorialTicketUsuario,
  HistorialTicketItem,
} from './TarjetaHistorialTicketUsuario';
import { Usuario } from '../types/usuario';
import { EmpresaExterna } from '../types/empresaExterna';
import {
  OR,
  EstadoOR,
  PrioridadOR,
} from '../types/or';
import { EstadoTicket } from '../types/ticket';
import { supabaseCliente } from '../lib/supabaseCliente';
import estilos from './ModalFichaLaboral.module.css';

export type TipoFicha = 'tecnico' | 'empresa' | 'autorizado' | 'administrador';

export interface PropiedadesModalFichaLaboral {
  estaAbierto: boolean;
  alCerrar: () => void;
  tipo: TipoFicha;
  tecnico?: Usuario | null;
  empresa?: EmpresaExterna | null;
  autorizado?: Usuario | null;
  usuario?: Usuario | null;
  alEditar?: (entidad: Usuario | EmpresaExterna) => void;
  alInhabilitar?: (entidad: Usuario | EmpresaExterna) => void;
  alRestaurar?: (entidad: Usuario | EmpresaExterna) => void;
  alNavegarAOR?: (orId: string) => void;
  alNavegarATicket?: (ticketId: number) => void;
}


interface RegistroLineaTicketBD {
  LT_nro_linea: number;
  LT_descripcion?: string | null;
  LT_activo?: boolean | null;
}

interface RegistroTicketBD {
  TCK_ID: number;
  EQP_ID: number;
  USRAUT_LEG: number;
  TCK_fecha_Hora_creado: string;
  TCK_estado?: number | null;
  TCK_activo?: boolean | null;
  OR_ID?: number | null;
  Linea_Ticket?: RegistroLineaTicketBD[];
}

interface RegistroORQueryBD {
  OR_ID: number;
  PLMNTPR_ID?: number | null;
  EQUIPO_ID: number;
  OR_descripcion?: string | null;
  OR_estado?: number | null;
  OR_prioridad?: number | null;
  OR_fecha_alta?: string | null;
  OR_fecha_fin?: string | null;
  OR_fecha_programada?: string | null;
  ADM_LEG?: number | null;
  EMP_CUIT?: number | null;
  Admin?: {
    ADM_LEG: number;
    ADM_nya: string;
  } | null;
  Linea_Tarea?: OR['Linea_Tarea'];
  FallaOR?: OR['FallaOR'];
}

interface RegistroEquipoBD {
  EQP_ID: number;
  EQP_nombre: string;
}


const OPCIONES_FILTRO_OR = [
  { valor: 'todos', etiqueta: 'Todas' },
  { valor: 'abiertas', etiqueta: 'Abiertas' },
  { valor: 'cerradas', etiqueta: 'Cerradas' },
  { valor: 'suspendidas', etiqueta: 'Suspendidas' },
  { valor: 'canceladas', etiqueta: 'Canceladas' },
];

const OPCIONES_FILTRO_TICKET = [
  { valor: 'todos', etiqueta: 'Todos' },
  { valor: '0', etiqueta: 'Abiertos' },
  { valor: '1', etiqueta: 'En curso' },
  { valor: '2', etiqueta: 'Resueltos' },
  { valor: '3', etiqueta: 'Anulados' },
];


export const ModalFichaLaboral: React.FC<PropiedadesModalFichaLaboral> = ({
  estaAbierto,
  alCerrar,
  tipo,
  tecnico,
  empresa,
  autorizado,
  usuario,
  alEditar,
  alInhabilitar,
  alRestaurar,
  alNavegarAOR,
  alNavegarATicket,
}) => {
  const [historialOR, setHistorialOR] = useState<OR[]>([]);
  const [orsDesplegadas, setOrsDesplegadas] = useState<Set<string>>(new Set());
  const [historialTickets, setHistorialTickets] = useState<HistorialTicketItem[]>([]);
  const [ticketsDesplegados, setTicketsDesplegados] = useState<Set<number>>(new Set());
  const [estaCargando, setEstaCargando] = useState<boolean>(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [fotoAmpliada, setFotoAmpliada] = useState<string | null>(null);

  const alternarDespliegueTicket = (tckId: number) => {
    setTicketsDesplegados((prev) => {
      const nuevo = new Set(prev);
      if (nuevo.has(tckId)) {
        nuevo.delete(tckId);
      } else {
        nuevo.add(tckId);
      }
      return nuevo;
    });
  };

  // Estados de filtrado local para el historial
  const [filtroOR, setFiltroOR] = useState<string>('todos');
  const [filtroTicket, setFiltroTicket] = useState<string>('todos');
  const [menuFiltroAbierto, setMenuFiltroAbierto] = useState<boolean>(false);
  const menuFiltroRef = useRef<HTMLDivElement>(null);

  const alternarDespliegueOR = (orId: string) => {
    setOrsDesplegadas((prev) => {
      const nuevo = new Set(prev);
      if (nuevo.has(orId)) {
        nuevo.delete(orId);
      } else {
        nuevo.add(orId);
      }
      return nuevo;
    });
  };

  // Manejo de clic exterior para el dropdown del filtro
  useEffect(() => {
    if (!menuFiltroAbierto) return;
    const manejarClickFuera = (e: MouseEvent) => {
      if (menuFiltroRef.current && !menuFiltroRef.current.contains(e.target as Node)) {
        setMenuFiltroAbierto(false);
      }
    };
    document.addEventListener('mousedown', manejarClickFuera);
    return () => document.removeEventListener('mousedown', manejarClickFuera);
  }, [menuFiltroAbierto]);

  // Manejo de tecla Escape
  useEffect(() => {
    if (!estaAbierto) return;
    const manejarTeclaEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (fotoAmpliada) {
          setFotoAmpliada(null);
        } else {
          alCerrar();
        }
      }
    };
    window.addEventListener('keydown', manejarTeclaEscape);
    return () => window.removeEventListener('keydown', manejarTeclaEscape);
  }, [estaAbierto, alCerrar, fotoAmpliada]);

  // Normalizar datos de la entidad activa (Técnico, Empresa Externa, Autorizado o Administrador)
  const datosEntidad = useMemo(() => {
    const uTecnico = tecnico || (tipo === 'tecnico' ? usuario : null);
    if (tipo === 'tecnico' && uTecnico) {
      return {
        nombre: uTecnico.nombre,
        idNumerico: Number(uTecnico.legajo),
        identificadorEtiqueta: 'Legajo N.º',
        identificadorValor: uTecnico.legajo,
        correo: uTecnico.correo,
        telefono: uTecnico.telefono && uTecnico.telefono !== 'Sin teléfono' ? uTecnico.telefono : '',
        activo: uTecnico.activo ?? true,
        estaDisponible: uTecnico.estaDisponible,
        especialidades: uTecnico.especialidades || [],
        urlFoto: uTecnico.urlFoto ?? null,
        tipoAvatar: 'tecnico' as const,
        subtituloTipo: 'Técnico',
      };
    }

    const uAutorizado = autorizado || (tipo === 'autorizado' ? usuario : null);
    if (tipo === 'autorizado' && uAutorizado) {
      return {
        nombre: uAutorizado.nombre,
        idNumerico: Number(uAutorizado.legajo),
        identificadorEtiqueta: 'Legajo N.º',
        identificadorValor: uAutorizado.legajo,
        correo: uAutorizado.correo,
        telefono: uAutorizado.telefono && uAutorizado.telefono !== 'Sin teléfono' ? uAutorizado.telefono : '',
        activo: uAutorizado.activo ?? true,
        estaDisponible: undefined,
        especialidades: [],
        urlFoto: uAutorizado.urlFoto ?? null,
        tipoAvatar: 'autorizado' as const,
        subtituloTipo: 'Usuario autorizado',
      };
    }

    const uAdmin = tipo === 'administrador' ? usuario : null;
    if (tipo === 'administrador' && uAdmin) {
      return {
        nombre: uAdmin.nombre,
        idNumerico: Number(uAdmin.legajo),
        identificadorEtiqueta: 'Legajo N.º',
        identificadorValor: uAdmin.legajo,
        correo: uAdmin.correo,
        telefono: uAdmin.telefono && uAdmin.telefono !== 'Sin teléfono' ? uAdmin.telefono : '',
        activo: uAdmin.activo ?? true,
        estaDisponible: undefined,
        especialidades: [],
        urlFoto: uAdmin.urlFoto ?? null,
        tipoAvatar: 'administrador' as const,
        subtituloTipo: 'Administrador',
      };
    }

    if (tipo === 'empresa' && empresa) {
      return {
        nombre: empresa.nombre,
        idNumerico: Number(empresa.cuit),
        identificadorEtiqueta: 'CUIT',
        identificadorValor: String(empresa.cuit),
        correo: empresa.correo,
        telefono: empresa.telefono && empresa.telefono !== 'Sin teléfono' ? empresa.telefono : '',
        activo: empresa.activo ?? true,
        estaDisponible: undefined,
        especialidades: empresa.especialidades || [],
        urlFoto: null,
        tipoAvatar: 'empresa' as const,
        subtituloTipo: 'Empresa externa',
      };
    }

    return null;
  }, [tipo, tecnico, empresa, autorizado, usuario]);

  // Entidad original para delegar callbacks de edición, inhabilitación y restauración
  const entidadOriginal = useMemo(() => {
    if (tipo === 'tecnico') return tecnico || usuario || null;
    if (tipo === 'autorizado') return autorizado || usuario || null;
    if (tipo === 'administrador') return usuario || null;
    if (tipo === 'empresa') return empresa || null;
    return null;
  }, [tipo, tecnico, autorizado, usuario, empresa]);

  // Cargar historial de órdenes (para técnicos, empresas y administradores) o tickets (para autorizado)
  useEffect(() => {
    if (!estaAbierto || !datosEntidad) {
      setHistorialOR([]);
      setOrsDesplegadas(new Set());
      setHistorialTickets([]);
      setTicketsDesplegados(new Set());
      setFiltroOR('todos');
      setFiltroTicket('todos');
      setMenuFiltroAbierto(false);
      return;
    }

    setFiltroOR('todos');
    setFiltroTicket('todos');
    setOrsDesplegadas(new Set());
    setTicketsDesplegados(new Set());
    setMenuFiltroAbierto(false);

    let cancelado = false;

    const cargarDatos = async () => {
      setEstaCargando(true);
      setErrorCarga(null);

      try {
        if (tipo === 'autorizado') {
          // --- CONSULTA PARA USUARIOS AUTORIZADOS: TICKETS REPORTADOS ---
          const { data: ticketsData, error: errorTickets } = await supabaseCliente
            .from('Ticket')
            .select(`
              TCK_ID,
              EQP_ID,
              USRAUT_LEG,
              TCK_fecha_Hora_creado,
              TCK_estado,
              TCK_activo,
              OR_ID,
              Linea_Ticket (
                LT_nro_linea,
                LT_descripcion,
                LT_activo
              )
            `)
            .eq('USRAUT_LEG', datosEntidad.idNumerico)
            .order('TCK_ID', { ascending: false });

          if (errorTickets) throw new Error(errorTickets.message);

          const registrosTickets = (ticketsData as unknown as RegistroTicketBD[]) || [];

          if (registrosTickets.length === 0) {
            if (!cancelado) {
              setHistorialTickets([]);
              setEstaCargando(false);
            }
            return;
          }

          // Obtener nombres de equipos asociados
          const eqpIds = Array.from(
            new Set(registrosTickets.map((t) => t.EQP_ID))
          ).filter((id): id is number => typeof id === 'number' && id > 0);

          const mapaEquipos = new Map<number, { nombre: string }>();
          if (eqpIds.length > 0) {
            const { data: equiposData } = await supabaseCliente
              .from('Equipo')
              .select('EQP_ID, EQP_nombre')
              .in('EQP_ID', eqpIds);

            ((equiposData as unknown as RegistroEquipoBD[]) || []).forEach((eq) => {
              mapaEquipos.set(eq.EQP_ID, {
                nombre: eq.EQP_nombre,
              });
            });
          }

          const resultadoTickets: HistorialTicketItem[] = registrosTickets.map(
            (t) => {
              const eqInfo = mapaEquipos.get(t.EQP_ID);
              const lineasActivas = (t.Linea_Ticket || []).filter(
                (l) => l.LT_activo !== false
              );
              const lineasMapeadas = lineasActivas
                .map((l) => ({
                  nro: l.LT_nro_linea,
                  descripcion: l.LT_descripcion || '',
                }))
                .filter((l) => l.descripcion.trim().length > 0);

              const descripcionFalla =
                lineasMapeadas.length > 0
                  ? lineasMapeadas
                      .map((l) => l.descripcion.trim().replace(/\.+$/, ''))
                      .join('. ') + '.'
                  : 'Sin descripción';

              return {
                id: t.TCK_ID,
                eqpId: t.EQP_ID,
                eqpNombre: eqInfo?.nombre || `Equipo #${t.EQP_ID}`,
                fechaCreado: t.TCK_fecha_Hora_creado,
                estado: (t.TCK_estado ?? 0) as EstadoTicket,
                activo: t.TCK_activo ?? true,
                orId: t.OR_ID ?? null,
                descripcion: descripcionFalla,
                lineas: lineasMapeadas,
              };
            }
          );

          if (!cancelado) {
            setHistorialTickets(resultadoTickets);
          }
        } else {
          // --- CONSULTA PARA TÉCNICOS, EMPRESAS Y ADMINISTRADORES: ÓRDENES DE REPARACIÓN ---
          let idsOR: number[] = [];

          if (tipo === 'tecnico' || tipo === 'empresa') {
            const columnaFiltro = tipo === 'tecnico' ? 'TEC_LEG' : 'EMPEX_CUIT';
            const { data: lineas, error: errorLineas } = await supabaseCliente
              .from('Linea_Tarea')
              .select('OR_ID')
              .eq(columnaFiltro, datosEntidad.idNumerico)
              .eq('LINTAR_activo', true);

            if (errorLineas) throw new Error(errorLineas.message);

            idsOR = Array.from(
              new Set(((lineas || []) as { OR_ID: number }[]).map((l) => l.OR_ID))
            ).filter((id): id is number => typeof id === 'number');
          } else if (tipo === 'administrador') {
            const { data: ordenesAdmin, error: errorAdmin } = await supabaseCliente
              .from('OR')
              .select('OR_ID')
              .eq('ADM_LEG', datosEntidad.idNumerico);

            if (errorAdmin) throw new Error(errorAdmin.message);

            idsOR = Array.from(
              new Set(((ordenesAdmin || []) as { OR_ID: number }[]).map((o) => o.OR_ID))
            ).filter((id): id is number => typeof id === 'number');
          }

          if (idsOR.length === 0) {
            if (!cancelado) {
              setHistorialOR([]);
              setEstaCargando(false);
            }
            return;
          }

          // Cargar las órdenes de reparación con todas sus tareas y fallas
          const { data: ordenesData, error: errorOR } = await supabaseCliente
            .from('OR')
            .select(`
              OR_ID,
              PLMNTPR_ID,
              EQUIPO_ID,
              OR_descripcion,
              OR_estado,
              OR_prioridad,
              OR_fecha_alta,
              OR_fecha_fin,
              OR_fecha_programada,
              ADM_LEG,
              EMP_CUIT,
              Admin (
                ADM_LEG,
                ADM_nya
              ),
              Linea_Tarea (
                LINTAR_NRO,
                LINTAR_estado,
                LINTAR_activo,
                LINTAR_fecha_hr_ini_real,
                LINTAR_fecha_hr_fin_real,
                LINTAR_motivo_suspension,
                LINTAR_motivo_reapertura,
                TAR_ID,
                TEC_LEG,
                EMPEX_CUIT,
                Tecnico (
                  TEC_nya
                ),
                Empresa_Externa (
                  EMPEX_nombre
                ),
                Tarea_Generica (
                  TAR_ID,
                  TAR_nombre,
                  ESP_ID,
                  Especialidad (
                    ESP_ID,
                    ESP_nombre,
                    ESP_icono
                  )
                )
              ),
              FallaOR (
                FA_ID,
                detalle_falla,
                FAOR_activo,
                Falla (
                  FA_ID,
                  FA_nombre,
                  FA_descripcion
                )
              )
            `)
            .in('OR_ID', idsOR)
            .order('OR_ID', { ascending: false });

          if (errorOR) throw new Error(errorOR.message);

          const registrosOR = (ordenesData as unknown as RegistroORQueryBD[]) || [];

          // Obtener nombres y tipos de equipos asociados
          const equipoIds = Array.from(
            new Set(registrosOR.map((o) => o.EQUIPO_ID))
          ).filter((id): id is number => typeof id === 'number' && id > 0);

          const mapaEquipos = new Map<number, { nombre: string; tipo: string }>();
          if (equipoIds.length > 0) {
            const { data: equiposData } = await supabaseCliente
              .from('Equipo')
              .select('EQP_ID, EQP_nombre, Tipo_Equipo(TEQ_nombre)')
              .in('EQP_ID', equipoIds);

            const registrosEquipos = (equiposData as unknown as {
              EQP_ID: number;
              EQP_nombre: string;
              Tipo_Equipo?: { TEQ_nombre: string } | { TEQ_nombre: string }[] | null;
            }[]) || [];

            registrosEquipos.forEach((eq) => {
              const tipoNombre = Array.isArray(eq.Tipo_Equipo)
                ? eq.Tipo_Equipo[0]?.TEQ_nombre
                : eq.Tipo_Equipo?.TEQ_nombre;
              mapaEquipos.set(eq.EQP_ID, {
                nombre: eq.EQP_nombre,
                tipo: tipoNombre || 'General',
              });
            });
          }

          const resultadoMapeado: OR[] = registrosOR.map((item) => {
            const eq = mapaEquipos.get(item.EQUIPO_ID);
            return {
              or_id: String(item.OR_ID),
              plmn_id: item.PLMNTPR_ID ? String(item.PLMNTPR_ID) : '',
              eqp_id: String(item.EQUIPO_ID),
              eqp_nombre: eq?.nombre || `Equipo #${item.EQUIPO_ID}`,
              eqp_tipo_nombre: eq?.tipo || 'General',
              descripcion: item.OR_descripcion || '',
              estado: (item.OR_estado ?? 0) as EstadoOR,
              prioridad: (item.OR_prioridad ?? 1) as PrioridadOR,
              fecha_alta: item.OR_fecha_alta || '',
              fecha_programada: item.OR_fecha_programada || null,
              fecha_fin: item.OR_fecha_fin || null,
              activo: true,
              adm_leg: item.ADM_LEG,
              admin_nya: item.Admin?.ADM_nya || null,
              emp_cuit: item.EMP_CUIT,
              Admin: item.Admin,
              Linea_Tarea: item.Linea_Tarea,
              FallaOR: item.FallaOR,
            };
          });

          if (!cancelado) {
            setHistorialOR(resultadoMapeado);
          }
        }
      } catch (err: unknown) {
        if (!cancelado) {
          const msg =
            err instanceof Error ? err.message : 'Error al cargar los datos del historial.';
          setErrorCarga(msg);
          console.error('Error al cargar historial en Ficha:', err);
        }
      } finally {
        if (!cancelado) {
          setEstaCargando(false);
        }
      }
    };

    cargarDatos();

    return () => {
      cancelado = true;
    };
  }, [estaAbierto, datosEntidad, tipo]);

  // Filtros aplicados a las listas
  const orFiltradas = useMemo(() => {
    if (filtroOR === 'todos') return historialOR;
    if (filtroOR === 'abiertas') {
      return historialOR.filter((o) => o.estado === 0 || o.estado === 4);
    }
    if (filtroOR === 'cerradas') return historialOR.filter((o) => o.estado === 1);
    if (filtroOR === 'suspendidas') return historialOR.filter((o) => o.estado === 2);
    if (filtroOR === 'canceladas') return historialOR.filter((o) => o.estado === 3);
    return historialOR;
  }, [historialOR, filtroOR]);

  const ticketsFiltrados = useMemo(() => {
    if (filtroTicket === 'todos') return historialTickets;
    return historialTickets.filter((t) => String(t.estado) === filtroTicket);
  }, [historialTickets, filtroTicket]);

  // Métricas / Stats
  const statsOR = useMemo(() => ({
    total: historialOR.length,
    abiertas: historialOR.filter((o) => o.estado === 0 || o.estado === 4).length,
    cerradas: historialOR.filter((o) => o.estado === 1).length,
  }), [historialOR]);

  const statsTickets = useMemo(() => ({
    total: historialTickets.length,
    abiertos: historialTickets.filter((t) => t.estado === 0 || t.estado === 1).length,
    resueltos: historialTickets.filter((t) => t.estado === 2).length,
  }), [historialTickets]);

  if (!estaAbierto || !datosEntidad) {
    return null;
  }

  const iniciales = obtenerIniciales(datosEntidad.nombre);

  // Icono dinámico según el tipo de ficha
  const IconoTipo =
    tipo === 'tecnico'
      ? Wrench
      : tipo === 'autorizado'
      ? UserCheck
      : tipo === 'administrador'
      ? Shield
      : Building2;

  // Clase de color del talón según el estado de la entidad (degrade en la cabecera)
  const claseHeaderTone = !datosEntidad.activo
    ? estilos.ticketHeaderInactivo
    : tipo === 'tecnico' && datosEntidad.estaDisponible === false
    ? estilos.ticketHeaderNoDisponible
    : estilos.ticketHeaderActivo;

  return (
    <>
      <Modal
        estaAbierto={estaAbierto}
        alCerrar={alCerrar}
        anchoMaximo="720px"
        cerrarAlClicFuera
        ariaLabelledby="tituloModalFichaLaboral"
        className={estilos.contenedorModal}
      >
      {/* Cabecera estilo talón con degrade de color */}
      <div className={`${estilos.ticketHeader} ${claseHeaderTone}`}>
        <div className={`${estilos.ticketNumberBlock} ${tipo === 'empresa' ? estilos.cuitSoloEscritorio : ''}`.trim()}>
          <div className={estilos.ticketNumberLabel}>
            {datosEntidad.identificadorEtiqueta}
          </div>
          <div className={estilos.ticketNumberValue}>
            {tipo === 'empresa'
              ? datosEntidad.identificadorValor
              : String(datosEntidad.identificadorValor).padStart(3, '0')}
          </div>
        </div>

        <div className={`${estilos.ticketDivider} ${tipo === 'empresa' ? estilos.cuitSoloEscritorio : ''}`.trim()} />

        <div className={estilos.ticketAvatarWrapper}>
          {datosEntidad.urlFoto ? (
            <button
              type="button"
              className={estilos.botonAvatarInteractivo}
              onClick={() => setFotoAmpliada(datosEntidad.urlFoto)}
              title="Click para ampliar foto de perfil"
              aria-label={`Ver foto de perfil de ${datosEntidad.nombre} en tamaño completo`}
            >
              <Avatar
                initials={iniciales}
                size={40}
                tipo={datosEntidad.tipoAvatar}
                title={datosEntidad.nombre}
                urlImagen={datosEntidad.urlFoto}
              />
              <span className={estilos.overlayZoomAvatar} aria-hidden="true">
                <ZoomIn size={14} strokeWidth={2.4} />
              </span>
            </button>
          ) : (
            <Avatar
              initials={iniciales}
              size={40}
              tipo={datosEntidad.tipoAvatar}
              title={datosEntidad.nombre}
              urlImagen={datosEntidad.urlFoto}
            />
          )}
        </div>

        <div className={estilos.ticketInfo}>
          <div className={estilos.ticketType}>
            <IconoTipo size={11} strokeWidth={2} />
            <span>{datosEntidad.subtituloTipo.toUpperCase()}</span>
          </div>
          <h2 id="tituloModalFichaLaboral" className={estilos.ticketTitle} title={datosEntidad.nombre}>
            {datosEntidad.nombre}
          </h2>
        </div>

        <div className={estilos.columnaDerechaHeader}>
          {tipo === 'tecnico' && (
            <div className={`${estilos.ticketStatusGroup} ${estilos.estadoSoloEscritorio}`}>
              {datosEntidad.estaDisponible === false ? (
                <span className={estilos.badgeNoDisponible}>
                  <Clock size={11} />
                  No disponible
                </span>
              ) : (
                <span className={estilos.badgeDisponible}>
                  <CheckCircle2 size={11} />
                  Disponible
                </span>
              )}
            </div>
          )}

          <button
            type="button"
            className={estilos.botonCerrarHeader}
            onClick={alCerrar}
            title="Cerrar modal"
            aria-label="Cerrar modal"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Cuerpo del modal con grilla de datos e historial */}
      <div className={estilos.modalBody}>
        {tipo === 'tecnico' && (
          <div className={estilos.filaBadgeMovil}>
            {datosEntidad.estaDisponible === false ? (
              <span className={estilos.badgeNoDisponible}>
                <Clock size={11} />
                No disponible
              </span>
            ) : (
              <span className={estilos.badgeDisponible}>
                <CheckCircle2 size={11} />
                Disponible
              </span>
            )}
          </div>
        )}

        {/* Grilla de metadatos de contacto */}
        <div className={estilos.metaGrid}>
          <div className={estilos.metaGridFila}>
            {tipo === 'empresa' && (
              <div className={`${estilos.itemMetadato} ${estilos.itemMetadatoCuitMovil}`}>
                <div className={estilos.etiquetaMetadato}>
                  <Hash size={11} strokeWidth={2} />
                  <span>CUIT</span>
                </div>
                <div
                  className={estilos.valorMetadato}
                  title={String(datosEntidad.identificadorValor)}
                >
                  {datosEntidad.identificadorValor}
                </div>
              </div>
            )}

            <div className={estilos.itemMetadato}>
              <div className={estilos.etiquetaMetadato}>
                <Mail size={11} strokeWidth={2} />
                <span>CORREO ELECTRÓNICO</span>
              </div>
              <div
                className={estilos.valorMetadato}
                title={datosEntidad.correo || 'Sin correo registrado'}
              >
                {datosEntidad.correo || 'Sin correo registrado'}
              </div>
            </div>

            <div className={estilos.itemMetadato}>
              <div className={estilos.etiquetaMetadato}>
                <Phone size={11} strokeWidth={2} />
                <span>TELÉFONO</span>
              </div>
              <div
                className={estilos.valorMetadato}
                title={datosEntidad.telefono || 'Sin teléfono'}
              >
                {datosEntidad.telefono || 'Sin teléfono'}
              </div>
            </div>
          </div>
        </div>

        {/* Sección de Especialidades (solo para técnicos y empresas) */}
        {tipo !== 'autorizado' && tipo !== 'administrador' && (
          <>
            <div className={estilos.lineaSeparadoraMeta} />
            <div className={estilos.seccionEspecialidades}>
              <div className={estilos.seccionEspecialidadesCabecera}>
                <div className={estilos.etiquetaMetadato}>
                  <Briefcase size={11} strokeWidth={2} />
                  <span>ESPECIALIDAD/ES ({datosEntidad.especialidades.length})</span>
                </div>
              </div>

              {datosEntidad.especialidades.length > 0 ? (
                <div className={estilos.listaEspecialidades}>
                  {datosEntidad.especialidades.map((esp, idx) => (
                    <div key={idx} className={estilos.chipEspecialidad}>
                      <Wrench size={11} className={estilos.iconoEspecialidad} />
                      <span>{esp}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className={estilos.sinEspecialidades}>
                  Sin especialidades asignadas
                </div>
              )}
            </div>
          </>
        )}

        {/* Sección de Métricas / KPI Stats */}
        <div className={estilos.lineaSeparadoraMeta} />
        <div className={estilos.seccionStats}>
          <div className={`${estilos.cardStat} ${estilos.cardStatOcultaMovil}`}>
            <div className={estilos.valorStat}>
              {tipo === 'autorizado' ? statsTickets.total : statsOR.total}
            </div>
            <div className={estilos.etiquetaStat}>
              {tipo === 'autorizado' ? 'TICKETS REPORTADOS' : 'ÓRDENES ASOCIADAS'}
            </div>
          </div>

          <div className={estilos.cardStat}>
            <div className={`${estilos.valorStat} ${estilos.statValorAbiertas}`}>
              {tipo === 'autorizado' ? statsTickets.abiertos : statsOR.abiertas}
            </div>
            <div className={estilos.etiquetaStat}>
              {tipo === 'autorizado' ? 'PENDIENTES / EN CURSO' : 'ÓRDENES ACTIVAS'}
            </div>
          </div>

          <div className={estilos.cardStat}>
            <div className={`${estilos.valorStat} ${estilos.statValorCerradas}`}>
              {tipo === 'autorizado' ? statsTickets.resueltos : statsOR.cerradas}
            </div>
            <div className={estilos.etiquetaStat}>
              {tipo === 'autorizado' ? 'TICKETS RESUELTOS' : 'ÓRDENES FINALIZADAS'}
            </div>
          </div>
        </div>

        {/* Historial de Órdenes / Tickets */}
        <div className={estilos.lineaSeparadoraMeta} />
        <div className={estilos.seccionMedia}>
          <div className={estilos.seccionMediaCabecera}>
            <div className={estilos.seccionMediaTitulo}>
              {tipo === 'autorizado' ? (
                <ClipboardList size={12} className={estilos.iconoWrench} />
              ) : (
                <Wrench size={12} className={estilos.iconoWrench} />
              )}
              <span>
                {tipo === 'autorizado'
                  ? 'HISTORIAL DE TICKETS'
                  : 'HISTORIAL DE ÓRDENES DE REPARACIÓN'}
              </span>
            </div>

            <div className={estilos.accionesCabeceraOR}>
              <span className={estilos.contadorOrdenes}>
                {tipo === 'autorizado'
                  ? filtroTicket === 'todos'
                    ? `${historialTickets.length} ${historialTickets.length === 1 ? 'ticket' : 'tickets'}`
                    : `${ticketsFiltrados.length} de ${historialTickets.length} tickets`
                  : filtroOR === 'todos'
                  ? `${historialOR.length} ${historialOR.length === 1 ? 'orden' : 'órdenes'}`
                  : `${orFiltradas.length} de ${historialOR.length} órdenes`}
              </span>

              {/* Menú desplegable interactivo de filtrado */}
              <div className={estilos.contenedorMiniSelect} ref={menuFiltroRef}>
                <button
                  type="button"
                  className={`${estilos.botonDisparadorMiniFiltro} ${
                    menuFiltroAbierto ? estilos.botonDisparadorMiniFiltroActivo : ''
                  }`}
                  onClick={() => setMenuFiltroAbierto((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={menuFiltroAbierto}
                  title="Filtrar historial por estado"
                >
                  <span>
                    {tipo === 'autorizado'
                      ? OPCIONES_FILTRO_TICKET.find((o) => o.valor === filtroTicket)?.etiqueta ||
                        'Todos'
                      : OPCIONES_FILTRO_OR.find((o) => o.valor === filtroOR)?.etiqueta ||
                        'Todas'}
                  </span>
                  <ChevronDown
                    size={13}
                    className={`${estilos.miniSelectChevron} ${
                      menuFiltroAbierto ? estilos.miniSelectChevronRotado : ''
                    }`}
                  />
                </button>

                {menuFiltroAbierto && (
                  <div className={estilos.miniFiltroDropdown} role="menu">
                    <div className={estilos.tituloMiniFiltroDropdown}>Filtrar por estado</div>
                    {(tipo === 'autorizado' ? OPCIONES_FILTRO_TICKET : OPCIONES_FILTRO_OR).map(
                      (opcion) => {
                        const estaSeleccionada =
                          (tipo === 'autorizado' ? filtroTicket : filtroOR) === opcion.valor;
                        return (
                          <button
                            key={opcion.valor}
                            type="button"
                            role="menuitem"
                            className={`${estilos.opcionMiniFiltro} ${
                              estaSeleccionada ? estilos.opcionMiniFiltroActiva : ''
                            }`}
                            onClick={() => {
                              if (tipo === 'autorizado') {
                                setFiltroTicket(opcion.valor);
                              } else {
                                setFiltroOR(opcion.valor);
                              }
                              setMenuFiltroAbierto(false);
                            }}
                          >
                            <span>{opcion.etiqueta}</span>
                            {estaSeleccionada && (
                              <Check size={13} className={estilos.iconoCheckMiniFiltro} />
                            )}
                          </button>
                        );
                      }
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {estaCargando ? (
            <div className={estilos.cargandoContenedor}>
              <Clock size={18} className={estilos.iconoVacio} />
              <span>
                {tipo === 'autorizado'
                  ? 'Cargando tickets reportados...'
                  : 'Cargando historial de órdenes de reparación...'}
              </span>
            </div>
          ) : errorCarga ? (
            <div className={estilos.listaVacia}>
              <AlertTriangle size={20} className={estilos.iconoVacio} />
              <span>Error al cargar historial: {errorCarga}</span>
            </div>
          ) : tipo === 'autorizado' ? (
            historialTickets.length === 0 ? (
              <div className={estilos.listaVacia}>
                <ClipboardList size={22} className={estilos.iconoVacio} />
                <span>No registra tickets reportados.</span>
              </div>
            ) : ticketsFiltrados.length === 0 ? (
              <div className={estilos.listaVacia}>
                <ClipboardList size={22} className={estilos.iconoVacio} />
                <span>No hay tickets para el filtro seleccionado.</span>
              </div>
            ) : (
              <div className={estilos.contenedorListaOR}>
                {ticketsFiltrados.map((ticket) => (
                  <TarjetaHistorialTicketUsuario
                    key={ticket.id}
                    ticket={ticket}
                    estaDesplegada={ticketsDesplegados.has(ticket.id)}
                    alAlternarDespliegue={() => alternarDespliegueTicket(ticket.id)}
                    alNavegarATicket={(ticketId) => {
                      alCerrar();
                      if (alNavegarATicket) {
                        alNavegarATicket(ticketId);
                      } else {
                        sessionStorage.setItem('prisma_ticket_abrir', String(ticketId));
                        window.dispatchEvent(
                          new CustomEvent('prisma:navegar', {
                            detail: { seccion: 'tickets', ticketId },
                          })
                        );
                        window.dispatchEvent(
                          new CustomEvent('prisma:abrir-ticket', {
                            detail: { ticketId },
                          })
                        );
                      }
                    }}
                  />
                ))}
              </div>
            )
          ) : (
            historialOR.length === 0 ? (
              <div className={estilos.listaVacia}>
                <ClipboardList size={22} className={estilos.iconoVacio} />
                <span>No registra órdenes de reparación asociadas.</span>
              </div>
            ) : orFiltradas.length === 0 ? (
              <div className={estilos.listaVacia}>
                <ClipboardList size={22} className={estilos.iconoVacio} />
                <span>No hay órdenes para el filtro seleccionado.</span>
              </div>
            ) : (
              <div className={estilos.contenedorListaOR}>
                {orFiltradas.map((orden) => (
                  <TarjetaHistorialOREquipo
                    key={orden.or_id}
                    orden={orden}
                    estaDesplegada={orsDesplegadas.has(orden.or_id)}
                    alAlternarDespliegue={() => alternarDespliegueOR(orden.or_id)}
                    alNavegarAOR={
                      alNavegarAOR
                        ? (orId) => {
                            alCerrar();
                            alNavegarAOR(orId);
                          }
                        : undefined
                    }
                  />
                ))}
              </div>
            )
          )}
        </div>
      </div>

      {/* Pie con acciones unificado */}
      {!datosEntidad.activo ? (
        <div className={estilos.pie}>
          {alRestaurar && (
            <BotonAccion
              variante="confirmar"
              texto={
                tipo === 'tecnico'
                  ? 'Restaurar Técnico'
                  : tipo === 'autorizado'
                  ? 'Restaurar Usuario'
                  : tipo === 'administrador'
                  ? 'Restaurar Administrador'
                  : 'Restaurar Empresa'
              }
              icono={<RotateCcw size={14} />}
              posicionIcono="derecha"
              onClick={() => {
                if (entidadOriginal && alRestaurar) {
                  alRestaurar(entidadOriginal);
                }
              }}
              title="Restaurar registro inhabilitado"
            />
          )}
        </div>
      ) : alInhabilitar || alEditar ? (
        <div className={estilos.pie}>
          {alInhabilitar && (
            <BotonAccion
              variante="peligro"
              texto={
                tipo === 'tecnico'
                  ? 'Inhabilitar Técnico'
                  : tipo === 'autorizado'
                  ? 'Inhabilitar Usuario'
                  : tipo === 'administrador'
                  ? 'Inhabilitar Administrador'
                  : 'Inhabilitar Empresa'
              }
              icono={<Trash2 size={14} />}
              posicionIcono="derecha"
              onClick={() => {
                if (entidadOriginal && alInhabilitar) {
                  alInhabilitar(entidadOriginal);
                }
              }}
              title="Inhabilitar registro"
            />
          )}

          {alEditar && (
            <BotonAccion
              variante="confirmar"
              texto={
                tipo === 'tecnico'
                  ? 'Editar Técnico'
                  : tipo === 'autorizado'
                  ? 'Editar Usuario'
                  : tipo === 'administrador'
                  ? 'Editar Administrador'
                  : 'Editar Empresa'
              }
              icono={<Pencil size={14} />}
              posicionIcono="derecha"
              onClick={() => {
                if (entidadOriginal && alEditar) {
                  alEditar(entidadOriginal);
                }
              }}
              title="Editar registro"
            />
          )}
        </div>
      ) : (
        <div className={estilos.pie}>
          <BotonAccion
            variante="cancelar"
            texto="Cerrar"
            onClick={alCerrar}
          />
        </div>
      )}
    </Modal>

    {fotoAmpliada && (
      <VisorImagen
        url={fotoAmpliada}
        alCerrar={() => setFotoAmpliada(null)}
        alt={`Foto de perfil de ${datosEntidad.nombre}`}
        textoVolver="Volver a la ficha"
      />
    )}
  </>
  );
};

export default ModalFichaLaboral;
