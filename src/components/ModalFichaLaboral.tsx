import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  X,
  Mail,
  Phone,
  Wrench,
  Building2,
  Calendar,
  Layers,
  Briefcase,
  ClipboardList,
  CheckCircle2,
  Clock,
  AlertTriangle,
  UserCheck,
  Monitor,
  ChevronDown,
  Check,
  RotateCw,
  Pencil,
  Trash2,
} from 'lucide-react';
import { Modal } from './Modal';
import { Avatar, obtenerIniciales } from './Avatar';
import { BotonAccion } from './BotonAccion';
import { Usuario } from '../types/usuario';
import { EmpresaExterna } from '../types/empresaExterna';
import {
  EstadoOR,
  PrioridadOR,
  EstadoLineaTarea,
  MAPA_ESTADO_OR,
  MAPA_PRIORIDAD_OR,
  MAPA_ESTADO_LINEA_TAREA,
} from '../types/or';
import { EstadoTicket, MAPA_ESTADO_TICKET } from '../types/ticket';
import { supabaseCliente } from '../lib/supabaseCliente';
import estilos from './ModalFichaLaboral.module.css';

export type TipoFicha = 'tecnico' | 'empresa' | 'autorizado';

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
}

interface TareaAsignada {
  nro: number;
  nombre: string;
  estado: EstadoLineaTarea;
}

interface HistorialORItem {
  orId: number;
  plmnId: number | null;
  descripcion: string;
  estado: EstadoOR;
  prioridad: PrioridadOR;
  fechaAlta: string;
  fechaFin: string | null;
  equipoNombre: string;
  equipoCodigo?: string | null;
  tareas: TareaAsignada[];
}

interface HistorialTicketItem {
  id: number;
  eqpId: number;
  eqpNombre: string;
  equipoCodigo?: string | null;
  fechaCreado: string;
  estado: EstadoTicket;
  activo: boolean;
  orId: number | null;
  descripcion: string;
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

interface RegistroLineaTareaBD {
  OR_ID: number;
  LINTAR_NRO: number;
  LINTAR_estado?: number | null;
  LINTAR_activo: boolean;
  TAR_ID?: number | null;
}

interface RegistroORBD {
  OR_ID: number;
  PLMNTPR_ID?: number | null;
  EQUIPO_ID: number;
  OR_descripcion?: string | null;
  OR_estado?: number | null;
  OR_prioridad?: number | null;
  OR_fecha_alta?: string | null;
  OR_fecha_fin?: string | null;
  OR_activo?: boolean | null;
}

interface RegistroEquipoBD {
  EQP_ID: number;
  EQP_nombre: string;
  EQP_codigo?: string | null;
}

interface RegistroTareaGenericaBD {
  TAR_ID: number;
  TAR_nombre: string;
}

const MAPA_ESTADO_CLASE: Record<EstadoOR, string> = {
  0: estilos.estadoAbierta,
  1: estilos.estadoCerrada,
  2: estilos.estadoSuspendida,
  3: estilos.estadoCancelada,
  4: estilos.estadoPendiente,
  5: estilos.estadoAbierta,
};

const MAPA_PRIORIDAD_CLASE: Record<PrioridadOR, string> = {
  0: estilos.prioridadBaja,
  1: estilos.prioridadMedia,
  2: estilos.prioridadAlta,
};

const MAPA_ESTADO_TAREA_CLASE: Record<EstadoLineaTarea, string> = {
  0: estilos.tareaPendiente,
  1: estilos.tareaEnCurso,
  2: estilos.tareaSuspendida,
  3: estilos.tareaCompletada,
  4: estilos.tareaCancelada,
};

const MAPA_ESTADO_TICKET_CLASE: Record<EstadoTicket, string> = {
  0: estilos.estadoTicketAbierto,
  1: estilos.estadoTicketEnCurso,
  2: estilos.estadoTicketResuelto,
  3: estilos.estadoTicketAnulado,
};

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

const formatoFecha = (fechaStr?: string | null): string => {
  if (!fechaStr) return '-';
  try {
    const f = new Date(fechaStr);
    if (isNaN(f.getTime())) return fechaStr;
    return f.toLocaleDateString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  } catch {
    return fechaStr;
  }
};

const formatoFechaHora = (fechaStr?: string | null): string => {
  if (!fechaStr) return '-';
  try {
    const f = new Date(fechaStr);
    if (isNaN(f.getTime())) return fechaStr;
    return f.toLocaleDateString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return fechaStr;
  }
};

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
}) => {
  const [historialOR, setHistorialOR] = useState<HistorialORItem[]>([]);
  const [historialTickets, setHistorialTickets] = useState<HistorialTicketItem[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  // Estados de filtrado local para el historial
  const [filtroOR, setFiltroOR] = useState<string>('todos');
  const [filtroTicket, setFiltroTicket] = useState<string>('todos');
  const [menuFiltroAbierto, setMenuFiltroAbierto] = useState<boolean>(false);
  const menuFiltroRef = useRef<HTMLDivElement>(null);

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
        alCerrar();
      }
    };
    window.addEventListener('keydown', manejarTeclaEscape);
    return () => window.removeEventListener('keydown', manejarTeclaEscape);
  }, [estaAbierto, alCerrar]);

  // Normalizar datos de la entidad activa (Técnico, Empresa Externa o Usuario Autorizado)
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
        tipoAvatar: 'autorizado' as const,
        subtituloTipo: 'Usuario autorizado',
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
        tipoAvatar: 'empresa' as const,
        subtituloTipo: 'Empresa externa',
      };
    }

    return null;
  }, [tipo, tecnico, empresa, autorizado, usuario]);

  // Entidad original para delegar callbacks de edición e inhabilitación
  const entidadOriginal = useMemo(() => {
    if (tipo === 'tecnico') return tecnico || usuario || null;
    if (tipo === 'autorizado') return autorizado || usuario || null;
    if (tipo === 'empresa') return empresa || null;
    return null;
  }, [tipo, tecnico, autorizado, usuario, empresa]);

  // Cargar historial de órdenes (para técnicos y empresas) o historial de tickets (para usuario autorizado)
  useEffect(() => {
    if (!estaAbierto || !datosEntidad) {
      setHistorialOR([]);
      setHistorialTickets([]);
      setFiltroOR('todos');
      setFiltroTicket('todos');
      setMenuFiltroAbierto(false);
      return;
    }

    setFiltroOR('todos');
    setFiltroTicket('todos');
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

          const mapaEquipos = new Map<number, { nombre: string; codigo?: string | null }>();
          if (eqpIds.length > 0) {
            const { data: equiposData } = await supabaseCliente
              .from('Equipo')
              .select('EQP_ID, EQP_nombre, EQP_codigo')
              .in('EQP_ID', eqpIds);

            ((equiposData as unknown as RegistroEquipoBD[]) || []).forEach((eq) => {
              mapaEquipos.set(eq.EQP_ID, {
                nombre: eq.EQP_nombre,
                codigo: eq.EQP_codigo,
              });
            });
          }

          const resultadoTickets: HistorialTicketItem[] = registrosTickets.map(
            (t) => {
              const eqInfo = mapaEquipos.get(t.EQP_ID);
              const lineasActivas = (t.Linea_Ticket || []).filter(
                (l) => l.LT_activo !== false
              );
              const descripcionFalla =
                lineasActivas.length > 0
                  ? lineasActivas
                      .map((l) => l.LT_descripcion)
                      .filter(Boolean)
                      .join(' • ')
                  : 'Sin descripción';

              return {
                id: t.TCK_ID,
                eqpId: t.EQP_ID,
                eqpNombre: eqInfo?.nombre || `Equipo #${t.EQP_ID}`,
                equipoCodigo: eqInfo?.codigo || null,
                fechaCreado: t.TCK_fecha_Hora_creado,
                estado: (t.TCK_estado ?? 0) as EstadoTicket,
                activo: t.TCK_activo ?? true,
                orId: t.OR_ID ?? null,
                descripcion: descripcionFalla,
              };
            }
          );

          if (!cancelado) {
            setHistorialTickets(resultadoTickets);
          }
        } else {
          // --- CONSULTA PARA TÉCNICOS Y EMPRESAS: ÓRDENES DE REPARACIÓN ---
          const columnaFiltro = tipo === 'tecnico' ? 'TEC_LEG' : 'EMPEX_CUIT';

          // 1. Obtener líneas de tareas asignadas al técnico o empresa
          const { data: lineas, error: errorLineas } = await supabaseCliente
            .from('Linea_Tarea')
            .select('OR_ID, LINTAR_NRO, LINTAR_estado, LINTAR_activo, TAR_ID')
            .eq(columnaFiltro, datosEntidad.idNumerico)
            .eq('LINTAR_activo', true);

          if (errorLineas) throw new Error(errorLineas.message);

          const registrosLineas = (lineas as unknown as RegistroLineaTareaBD[]) || [];

          if (registrosLineas.length === 0) {
            if (!cancelado) {
              setHistorialOR([]);
              setEstaCargando(false);
            }
            return;
          }

          // Obtener IDs únicos de OR
          const idsOR = Array.from(new Set(registrosLineas.map((l) => l.OR_ID))).filter(
            (id): id is number => typeof id === 'number'
          );

          if (idsOR.length === 0) {
            if (!cancelado) {
              setHistorialOR([]);
              setEstaCargando(false);
            }
            return;
          }

          // Obtener nombres de tareas genéricas para las líneas
          const tarIds = Array.from(new Set(registrosLineas.map((l) => l.TAR_ID))).filter(
            (id): id is number => typeof id === 'number'
          );
          const mapaNombresTareas = new Map<number, string>();
          if (tarIds.length > 0) {
            const { data: tareasData } = await supabaseCliente
              .from('Tarea_Generica')
              .select('TAR_ID, TAR_nombre')
              .in('TAR_ID', tarIds);
            ((tareasData as unknown as RegistroTareaGenericaBD[]) || []).forEach((t) => {
              mapaNombresTareas.set(t.TAR_ID, t.TAR_nombre);
            });
          }

          // 2. Obtener las órdenes de reparación correspondientes (incluyendo PLMNTPR_ID)
          const { data: ordenesData, error: errorOR } = await supabaseCliente
            .from('OR')
            .select(
              'OR_ID, PLMNTPR_ID, EQUIPO_ID, OR_descripcion, OR_estado, OR_prioridad, OR_fecha_alta, OR_fecha_fin, OR_activo'
            )
            .in('OR_ID', idsOR)
            .order('OR_ID', { ascending: false });

          if (errorOR) throw new Error(errorOR.message);

          const registrosOR = (ordenesData as unknown as RegistroORBD[]) || [];

          // 3. Obtener nombres de equipos asociados
          const equipoIds = Array.from(
            new Set(registrosOR.map((o) => o.EQUIPO_ID))
          ).filter((id): id is number => typeof id === 'number' && id > 0);

          const mapaEquipos = new Map<number, { nombre: string; codigo?: string | null }>();
          if (equipoIds.length > 0) {
            const { data: equiposData } = await supabaseCliente
              .from('Equipo')
              .select('EQP_ID, EQP_nombre, EQP_codigo')
              .in('EQP_ID', equipoIds);
            ((equiposData as unknown as RegistroEquipoBD[]) || []).forEach((eq) => {
              mapaEquipos.set(eq.EQP_ID, {
                nombre: eq.EQP_nombre,
                codigo: eq.EQP_codigo,
              });
            });
          }

          // 4. Mapear todo al modelo de presentación del historial
          const resultadoMapeado: HistorialORItem[] = registrosOR.map(
            (orItem) => {
              const eqInfo = mapaEquipos.get(orItem.EQUIPO_ID);
              const lineasDeEstaOR = registrosLineas.filter((l) => l.OR_ID === orItem.OR_ID);
              const tareasMapeadas: TareaAsignada[] = lineasDeEstaOR.map((l) => ({
                nro: l.LINTAR_NRO,
                nombre:
                  (l.TAR_ID && mapaNombresTareas.get(l.TAR_ID)) ||
                  `Tarea #${l.LINTAR_NRO}`,
                estado: (l.LINTAR_estado ?? 0) as EstadoLineaTarea,
              }));

              return {
                orId: orItem.OR_ID,
                plmnId: orItem.PLMNTPR_ID ?? null,
                descripcion: orItem.OR_descripcion || '',
                estado: (orItem.OR_estado ?? 0) as EstadoOR,
                prioridad: (orItem.OR_prioridad ?? 1) as PrioridadOR,
                fechaAlta: orItem.OR_fecha_alta || '',
                fechaFin: orItem.OR_fecha_fin || null,
                equipoNombre: eqInfo?.nombre || `Equipo #${orItem.EQUIPO_ID}`,
                equipoCodigo: eqInfo?.codigo || null,
                tareas: tareasMapeadas,
              };
            }
          );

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
    tipo === 'tecnico' ? Wrench : tipo === 'autorizado' ? UserCheck : Building2;

  // Clase de color del talón según el estado de la entidad
  const claseHeaderTone = !datosEntidad.activo
    ? estilos.ticketHeaderInactivo
    : tipo === 'tecnico' && datosEntidad.estaDisponible === false
    ? estilos.ticketHeaderNoDisponible
    : estilos.ticketHeaderActivo;

  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      anchoMaximo="720px"
      cerrarAlClicFuera
      ariaLabelledby="tituloModalFichaLaboral"
      className={estilos.contenedorModal}
    >
      {/* Cabecera estilo talón unificada con ModalDetallesEquipo */}
      <div className={`${estilos.ticketHeader} ${claseHeaderTone}`}>
        <div className={estilos.ticketNumberBlock}>
          <div className={estilos.ticketNumberLabel}>
            {datosEntidad.identificadorEtiqueta}
          </div>
          <div className={estilos.ticketNumberValue}>
            {tipo === 'empresa'
              ? datosEntidad.identificadorValor
              : String(datosEntidad.identificadorValor).padStart(3, '0')}
          </div>
        </div>

        <div className={estilos.ticketDivider} />

        <div className={estilos.ticketAvatarWrapper}>
          <Avatar
            initials={iniciales}
            size={40}
            tipo={datosEntidad.tipoAvatar}
            title={datosEntidad.nombre}
          />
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
          <div className={estilos.ticketStatusGroup}>
            {datosEntidad.activo ? (
              <span className={estilos.badgeActivo}>Activo</span>
            ) : (
              <span className={estilos.badgeInactivo}>Inhabilitado</span>
            )}

            {tipo === 'tecnico' &&
              (datosEntidad.estaDisponible === false ? (
                <span className={estilos.badgeNoDisponible}>
                  <Clock size={11} />
                  No disponible
                </span>
              ) : (
                <span className={estilos.badgeDisponible}>
                  <CheckCircle2 size={11} />
                  Disponible
                </span>
              ))}
          </div>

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
        {/* Grilla de metadatos de contacto */}
        <div className={estilos.metaGrid}>
          <div className={estilos.metaGridFila}>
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
        {tipo !== 'autorizado' && (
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
          {tipo === 'autorizado' ? (
            <>
              <div className={estilos.itemStat}>
                <span className={estilos.etiquetaStat}>TICKETS TOTALES</span>
                <span className={estilos.valorStat}>{statsTickets.total}</span>
              </div>
              <div className={estilos.itemStat}>
                <span className={estilos.etiquetaStat}>ABIERTOS / EN CURSO</span>
                <span className={`${estilos.valorStat} ${estilos.statTeal}`}>
                  {statsTickets.abiertos}
                </span>
              </div>
              <div className={estilos.itemStat}>
                <span className={estilos.etiquetaStat}>RESUELTOS</span>
                <span className={estilos.valorStat}>{statsTickets.resueltos}</span>
              </div>
            </>
          ) : (
            <>
              <div className={estilos.itemStat}>
                <span className={estilos.etiquetaStat}>ÓRDENES TOTALES</span>
                <span className={estilos.valorStat}>{statsOR.total}</span>
              </div>
              <div className={estilos.itemStat}>
                <span className={estilos.etiquetaStat}>ABIERTAS</span>
                <span className={`${estilos.valorStat} ${estilos.statTeal}`}>
                  {statsOR.abiertas}
                </span>
              </div>
              <div className={estilos.itemStat}>
                <span className={estilos.etiquetaStat}>CERRADAS</span>
                <span className={estilos.valorStat}>{statsOR.cerradas}</span>
              </div>
            </>
          )}
        </div>

        {/* Sección de Historial de Órdenes o Tickets */}
        <div className={estilos.lineaSeparadoraMeta} />
        <div className={estilos.seccionMedia}>
          <div className={estilos.seccionMediaCabecera}>
            <div className={estilos.seccionMediaTitulo}>
              <ClipboardList size={12} className={estilos.iconoHistorial} />
              <span>
                {tipo === 'autorizado'
                  ? 'HISTORIAL DE TICKETS REPORTADOS'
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
                {ticketsFiltrados.map((ticket) => {
                  const eClase =
                    MAPA_ESTADO_TICKET_CLASE[ticket.estado] || estilos.estadoTicketAbierto;
                  const eEtiqueta = MAPA_ESTADO_TICKET[ticket.estado] || 'Abierto';

                  return (
                    <div key={ticket.id} className={estilos.tarjetaOR}>
                      {/* Stub izquierdo estilo ticket con número de ticket */}
                      <div className={`${estilos.stubOR} ${estilos.stubTicket}`}>
                        <span className={estilos.stubEtiqueta}>TICKET</span>
                        <span className={estilos.stubNumero}>
                          {String(ticket.id).padStart(3, '0')}
                        </span>
                        <span className={estilos.stubFalla}>FALLA</span>
                      </div>

                      {/* Perforación visual */}
                      <div className={estilos.perforacionContenedor}>
                        <div className={estilos.perforacionLinea} />
                      </div>

                      {/* Cuerpo principal con datos del ticket */}
                      <div className={estilos.cuerpoOR}>
                        <div className={estilos.cabeceraOR}>
                          <div className={estilos.equipoOR} title={ticket.eqpNombre}>
                            <Monitor size={12} />
                            <span>
                              {ticket.eqpNombre}
                              {ticket.equipoCodigo ? ` (${ticket.equipoCodigo})` : ''}
                            </span>
                          </div>
                          <span className={`${estilos.badgeEstadoTicket} ${eClase}`}>
                            {eEtiqueta}
                          </span>
                        </div>

                        <div className={estilos.descripcionOR} title={ticket.descripcion}>
                          {ticket.descripcion}
                        </div>

                        <div className={estilos.filaPieOR}>
                          <div className={estilos.fechaOR}>
                            <Calendar size={11} />
                            <span>Reportado: {formatoFechaHora(ticket.fechaCreado)}</span>
                          </div>

                          {ticket.orId && (
                            <span
                              className={estilos.chipORAsociada}
                              title={`Asociado a Orden de Reparación #${ticket.orId}`}
                            >
                              OR #{ticket.orId}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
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
                {orFiltradas.map((orden) => {
                  const pClase = MAPA_PRIORIDAD_CLASE[orden.prioridad] || estilos.prioridadMedia;
                  const pEtiqueta = MAPA_PRIORIDAD_OR[orden.prioridad] || 'Media';
                  const eClase = MAPA_ESTADO_CLASE[orden.estado] || estilos.estadoAbierta;
                  const eEtiqueta = MAPA_ESTADO_OR[orden.estado] || 'Abierta';

                  return (
                    <div
                      key={orden.orId}
                      className={`${estilos.tarjetaOR} ${
                        orden.plmnId ? estilos.tarjetaORPreventivo : ''
                      }`}
                    >
                      {/* Stub izquierdo estilo ticket con número y prioridad o plan */}
                      <div
                        className={`${estilos.stubOR} ${
                          orden.plmnId ? estilos.stubORPreventivo : pClase
                        }`}
                      >
                        <span className={estilos.stubEtiqueta}>ORDEN</span>
                        <span className={estilos.stubNumero}>
                          {String(orden.orId).padStart(3, '0')}
                        </span>
                        {orden.plmnId ? (
                          <span
                            className={estilos.stubPlan}
                            title={`Plan preventivo #${orden.plmnId}`}
                          >
                            Plan #{orden.plmnId}
                          </span>
                        ) : (
                          <span className={estilos.stubPrioridad}>{pEtiqueta}</span>
                        )}
                      </div>

                      {/* Perforación visual */}
                      <div className={estilos.perforacionContenedor}>
                        <div className={estilos.perforacionLinea} />
                      </div>

                      {/* Cuerpo principal con datos de la OR y tareas */}
                      <div className={estilos.cuerpoOR}>
                        <div className={estilos.cabeceraOR}>
                          {orden.plmnId ? (
                            <span className={estilos.tagPreventivo}>
                              <RotateCw size={11} strokeWidth={2.2} />
                              <span>PLAN #{orden.plmnId} (PREVENTIVO)</span>
                            </span>
                          ) : (
                            <span className={estilos.tagCorrectivo}>CORRECTIVO</span>
                          )}
                          <span className={`${estilos.badgeEstadoOR} ${eClase}`}>
                            {eEtiqueta}
                          </span>
                        </div>

                        <div className={estilos.equipoOR} title={orden.equipoNombre}>
                          <Layers size={12} />
                          <span>
                            {orden.equipoNombre}
                            {orden.equipoCodigo ? ` (${orden.equipoCodigo})` : ''}
                          </span>
                        </div>

                        {orden.descripcion && (
                          <div className={estilos.descripcionOR} title={orden.descripcion}>
                            {orden.descripcion}
                          </div>
                        )}

                        <div className={estilos.filaPieOR}>
                          <div className={estilos.fechaOR}>
                            <Calendar size={11} />
                            <span>Alta: {formatoFecha(orden.fechaAlta)}</span>
                            {orden.fechaFin && (
                              <span> · Fin: {formatoFecha(orden.fechaFin)}</span>
                            )}
                          </div>

                          {orden.tareas.length > 0 && (
                            <div className={estilos.tareasOR}>
                              {orden.tareas.map((tarea, tIdx) => {
                                const tClase =
                                  MAPA_ESTADO_TAREA_CLASE[tarea.estado] ||
                                  estilos.tareaPendiente;
                                const tEtiqueta =
                                  MAPA_ESTADO_LINEA_TAREA[tarea.estado] || 'Pendiente';

                                return (
                                  <span
                                    key={tIdx}
                                    className={`${estilos.chipTarea} ${tClase}`}
                                    title={`Tarea: ${tarea.nombre} (${tEtiqueta})`}
                                  >
                                    {tarea.nombre} · {tEtiqueta}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}
        </div>
      </div>

      {/* Pie con acciones unificado a ModalDetallesEquipo */}
      {alInhabilitar || alEditar ? (
        <div className={estilos.pie}>
          {alInhabilitar && (
            <BotonAccion
              variante="peligro"
              texto={
                tipo === 'tecnico'
                  ? 'Inhabilitar Técnico'
                  : tipo === 'autorizado'
                  ? 'Inhabilitar Usuario'
                  : 'Inhabilitar Empresa'
              }
              icono={<Trash2 size={14} />}
              posicionIcono="derecha"
              disabled={datosEntidad.activo === false}
              onClick={() => {
                if (entidadOriginal && alInhabilitar) {
                  alInhabilitar(entidadOriginal);
                }
              }}
              title={
                datosEntidad.activo === false
                  ? 'El registro ya se encuentra inhabilitado'
                  : 'Inhabilitar registro'
              }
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
                  : 'Editar Empresa'
              }
              icono={<Pencil size={14} />}
              posicionIcono="derecha"
              disabled={datosEntidad.activo === false}
              onClick={() => {
                if (entidadOriginal && alEditar) {
                  alEditar(entidadOriginal);
                }
              }}
              title={
                datosEntidad.activo === false
                  ? 'No se puede editar un registro inhabilitado'
                  : 'Editar registro'
              }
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
  );
};

export default ModalFichaLaboral;
