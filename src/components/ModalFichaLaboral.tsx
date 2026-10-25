import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpenText,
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
}

interface TareaAsignada {
  nro: number;
  nombre: string;
  estado: EstadoLineaTarea;
}

interface HistorialORItem {
  orId: number;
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
};

const MAPA_ESTADO_TICKET_CLASE: Record<EstadoTicket, string> = {
  0: estilos.estadoTicketAbierto,
  1: estilos.estadoTicketEnCurso,
  2: estilos.estadoTicketResuelto,
  3: estilos.estadoTicketAnulado,
};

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
}) => {
  const [historialOR, setHistorialOR] = useState<HistorialORItem[]>([]);
  const [historialTickets, setHistorialTickets] = useState<HistorialTicketItem[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  // Normalizar datos de la entidad activa (Técnico, Empresa Externa o Usuario Autorizado)
  const datosEntidad = useMemo(() => {
    const uTecnico = tecnico || (tipo === 'tecnico' ? usuario : null);
    if (tipo === 'tecnico' && uTecnico) {
      return {
        nombre: uTecnico.nombre,
        idNumerico: Number(uTecnico.legajo),
        identificadorEtiqueta: 'Legajo',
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
        identificadorEtiqueta: 'Legajo',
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
        identificadorValor: empresa.cuit,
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

  // Cargar historial de órdenes (para técnicos y empresas) o historial de tickets (para usuario autorizado)
  useEffect(() => {
    if (!estaAbierto || !datosEntidad) {
      setHistorialOR([]);
      setHistorialTickets([]);
      return;
    }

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

          if (!ticketsData || ticketsData.length === 0) {
            if (!cancelado) {
              setHistorialTickets([]);
              setEstaCargando(false);
            }
            return;
          }

          // Obtener nombres de equipos asociados
          const eqpIds = Array.from(
            new Set((ticketsData || []).map((t: any) => t.EQP_ID))
          ).filter(Boolean);

          const mapaEquipos = new Map<number, { nombre: string; codigo?: string | null }>();
          if (eqpIds.length > 0) {
            const { data: equiposData } = await supabaseCliente
              .from('Equipo')
              .select('EQP_ID, EQP_nombre, EQP_codigo')
              .in('EQP_ID', eqpIds);

            (equiposData || []).forEach((eq: any) => {
              mapaEquipos.set(eq.EQP_ID, {
                nombre: eq.EQP_nombre,
                codigo: eq.EQP_codigo,
              });
            });
          }

          const resultadoTickets: HistorialTicketItem[] = (ticketsData || []).map(
            (t: any) => {
              const eqInfo = mapaEquipos.get(t.EQP_ID);
              const lineasActivas = (t.Linea_Ticket || []).filter(
                (l: any) => l.LT_activo !== false
              );
              const descripcionFalla =
                lineasActivas.length > 0
                  ? lineasActivas
                      .map((l: any) => l.LT_descripcion)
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

          if (!lineas || lineas.length === 0) {
            if (!cancelado) {
              setHistorialOR([]);
              setEstaCargando(false);
            }
            return;
          }

          // Obtener IDs únicos de OR
          const idsOR = Array.from(new Set(lineas.map((l: any) => l.OR_ID))).filter(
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
          const tarIds = Array.from(new Set(lineas.map((l: any) => l.TAR_ID))).filter(
            (id): id is number => typeof id === 'number'
          );
          const mapaNombresTareas = new Map<number, string>();
          if (tarIds.length > 0) {
            const { data: tareasData } = await supabaseCliente
              .from('Tarea_Generica')
              .select('TAR_ID, TAR_nombre')
              .in('TAR_ID', tarIds);
            (tareasData || []).forEach((t: any) => {
              mapaNombresTareas.set(t.TAR_ID, t.TAR_nombre);
            });
          }

          // 2. Obtener las órdenes de reparación correspondientes
          const { data: ordenesData, error: errorOR } = await supabaseCliente
            .from('OR')
            .select(
              'OR_ID, EQUIPO_ID, OR_descripcion, OR_estado, OR_prioridad, OR_fecha_alta, OR_fecha_fin, OR_activo'
            )
            .in('OR_ID', idsOR)
            .order('OR_ID', { ascending: false });

          if (errorOR) throw new Error(errorOR.message);

          // 3. Obtener nombres de equipos asociados
          const equipoIds = Array.from(
            new Set((ordenesData || []).map((o: any) => o.EQUIPO_ID))
          ).filter(Boolean);
          const mapaEquipos = new Map<number, { nombre: string; codigo?: string | null }>();
          if (equipoIds.length > 0) {
            const { data: equiposData } = await supabaseCliente
              .from('Equipo')
              .select('EQP_ID, EQP_nombre, EQP_codigo')
              .in('EQP_ID', equipoIds);
            (equiposData || []).forEach((eq: any) => {
              mapaEquipos.set(eq.EQP_ID, {
                nombre: eq.EQP_nombre,
                codigo: eq.EQP_codigo,
              });
            });
          }

          // 4. Mapear todo al modelo de presentación del historial
          const resultadoMapeado: HistorialORItem[] = (ordenesData || []).map(
            (orItem: any) => {
              const eqInfo = mapaEquipos.get(orItem.EQUIPO_ID);
              const lineasDeEstaOR = lineas.filter((l: any) => l.OR_ID === orItem.OR_ID);
              const tareasMapeadas: TareaAsignada[] = lineasDeEstaOR.map((l: any) => ({
                nro: l.LINTAR_NRO,
                nombre:
                  (l.TAR_ID && mapaNombresTareas.get(l.TAR_ID)) ||
                  `Tarea #${l.LINTAR_NRO}`,
                estado: (l.LINTAR_estado ?? 0) as EstadoLineaTarea,
              }));

              return {
                orId: orItem.OR_ID,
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

  if (!estaAbierto || !datosEntidad) {
    return null;
  }

  const iniciales = obtenerIniciales(datosEntidad.nombre);
  const tituloModal =
    tipo === 'autorizado'
      ? 'Ficha de usuario autorizado'
      : 'Ficha laboral';

  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      anchoMaximo="700px"
      cerrarAlClicFuera
    >
      <div className={estilos.cabecera}>
        <div className={estilos.titulo}>
          <BookOpenText size={18} />
          <span>{tituloModal}</span>
        </div>
        <button
          type="button"
          className={estilos.botonCerrar}
          onClick={alCerrar}
          title="Cerrar ficha"
          aria-label="Cerrar ficha"
        >
          <X size={18} />
        </button>
      </div>

      <div className={estilos.cuerpoModal}>
        {/* Tarjeta de Identificación y Datos de Contacto */}
        <section className={estilos.tarjetaFicha} aria-label="Datos de contacto e identificación">
          <div className={estilos.filaSuperiorFicha}>
            <div className={estilos.perfilInfo}>
              <div className={estilos.avatarContenedor}>
                <Avatar
                  initials={iniciales}
                  size={52}
                  tipo={datosEntidad.tipoAvatar}
                  title={datosEntidad.nombre}
                />
              </div>

              <div className={estilos.detallesPrincipales}>
                <div className={estilos.nombrePrincipal}>{datosEntidad.nombre}</div>
                <div className={estilos.filaBadges}>
                  <span className={estilos.badgeRol}>
                    {tipo === 'tecnico' ? (
                      <Wrench size={11} />
                    ) : tipo === 'autorizado' ? (
                      <UserCheck size={11} />
                    ) : (
                      <Building2 size={11} />
                    )}
                    {datosEntidad.subtituloTipo}
                  </span>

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
              </div>
            </div>

            <div className={estilos.cajaIdentificador}>
              <span className={estilos.etiquetaIdentificador}>
                {datosEntidad.identificadorEtiqueta}
              </span>
              <span className={estilos.valorIdentificador}>
                {datosEntidad.identificadorValor}
              </span>
            </div>
          </div>

          {/* Grilla de datos de contacto */}
          <div className={estilos.gridContacto}>
            <div className={estilos.itemContacto} title={datosEntidad.correo}>
              <Mail size={14} className={estilos.iconoContacto} />
              <span className={estilos.textoContacto}>
                {datosEntidad.correo || 'Sin correo registrado'}
              </span>
            </div>

            <div className={estilos.itemContacto} title={datosEntidad.telefono || 'Sin teléfono'}>
              <Phone size={14} className={estilos.iconoContacto} />
              <span className={estilos.textoContacto}>
                {datosEntidad.telefono || 'Sin teléfono'}
              </span>
            </div>
          </div>
        </section>

        {/* Sección de Especialidades (solo para técnicos y empresas externas) */}
        {tipo !== 'autorizado' && (
          <section className={estilos.seccionEspecialidades} aria-label="Especialidades">
            <div className={estilos.cabeceraSeccion}>
              <h3 className={estilos.subtituloSeccion}>
                <Briefcase size={14} />
                <span>Especialidad/es</span>
              </h3>
              <span className={estilos.contadorBadge}>
                {datosEntidad.especialidades.length}
              </span>
            </div>

            {datosEntidad.especialidades.length > 0 ? (
              <div className={estilos.listaEspecialidades}>
                {datosEntidad.especialidades.map((esp, idx) => (
                  <div key={idx} className={estilos.chipEspecialidad}>
                    <Wrench size={12} className={estilos.iconoEspecialidad} />
                    <span>{esp}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className={estilos.sinEspecialidades}>
                Sin especialidades asignadas.
              </div>
            )}
          </section>
        )}

        {/* Sección de Historial: Tickets para Usuario Autorizado, Órdenes para Técnicos y Empresas */}
        {tipo === 'autorizado' ? (
          <section className={estilos.seccionHistorial} aria-label="Historial de tickets reportados">
            <div className={estilos.cabeceraSeccion}>
              <h3 className={estilos.subtituloSeccion}>
                <ClipboardList size={14} />
                <span>Tickets reportados</span>
              </h3>
              <span className={estilos.contadorBadge}>
                {historialTickets.length} {historialTickets.length === 1 ? 'ticket' : 'tickets'}
              </span>
            </div>

            {estaCargando ? (
              <div className={estilos.cargandoContenedor}>
                <Clock size={20} className={estilos.iconoVacio} />
                <span>Cargando tickets reportados...</span>
              </div>
            ) : errorCarga ? (
              <div className={estilos.listaVacia}>
                <AlertTriangle size={22} className={estilos.iconoVacio} />
                <span>Error al cargar tickets: {errorCarga}</span>
              </div>
            ) : historialTickets.length === 0 ? (
              <div className={estilos.listaVacia}>
                <ClipboardList size={24} className={estilos.iconoVacio} />
                <span>No registra tickets reportados.</span>
              </div>
            ) : (
              <div className={estilos.contenedorListaOR}>
                {historialTickets.map((ticket) => {
                  const eClase =
                    MAPA_ESTADO_TICKET_CLASE[ticket.estado] || estilos.estadoTicketAbierto;
                  const eEtiqueta = MAPA_ESTADO_TICKET[ticket.estado] || 'Abierto';

                  return (
                    <div key={ticket.id} className={estilos.tarjetaOR}>
                      {/* Stub izquierdo estilo ticket con número de ticket */}
                      <div className={`${estilos.stubOR} ${estilos.stubTicket}`}>
                        <span className={estilos.stubEtiqueta}>TICKET N.º</span>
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
                          <span className={estilos.equipoOR} title={ticket.eqpNombre}>
                            <Monitor size={13} />
                            {ticket.eqpNombre}
                            {ticket.equipoCodigo ? ` (${ticket.equipoCodigo})` : ''}
                          </span>
                          <span className={`${estilos.badgeEstado} ${eClase}`}>
                            {eEtiqueta}
                          </span>
                        </div>

                        <div className={estilos.descripcionOR} title={ticket.descripcion}>
                          {ticket.descripcion}
                        </div>

                        <div className={estilos.filaPieOR}>
                          <div className={estilos.fechaOR}>
                            <Calendar size={12} />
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
            )}
          </section>
        ) : (
          <section className={estilos.seccionHistorial} aria-label="Historial de órdenes de reparación">
            <div className={estilos.cabeceraSeccion}>
              <h3 className={estilos.subtituloSeccion}>
                <ClipboardList size={14} />
                <span>Historial de órdenes de reparación</span>
              </h3>
              <span className={estilos.contadorBadge}>
                {historialOR.length} {historialOR.length === 1 ? 'orden' : 'órdenes'}
              </span>
            </div>

            {estaCargando ? (
              <div className={estilos.cargandoContenedor}>
                <Clock size={20} className={estilos.iconoVacio} />
                <span>Cargando historial de órdenes de reparación...</span>
              </div>
            ) : errorCarga ? (
              <div className={estilos.listaVacia}>
                <AlertTriangle size={22} className={estilos.iconoVacio} />
                <span>Error al cargar historial: {errorCarga}</span>
              </div>
            ) : historialOR.length === 0 ? (
              <div className={estilos.listaVacia}>
                <ClipboardList size={24} className={estilos.iconoVacio} />
                <span>No registra órdenes de reparación asociadas.</span>
              </div>
            ) : (
              <div className={estilos.contenedorListaOR}>
                {historialOR.map((orden) => {
                  const pClase = MAPA_PRIORIDAD_CLASE[orden.prioridad] || estilos.prioridadMedia;
                  const pEtiqueta = MAPA_PRIORIDAD_OR[orden.prioridad] || 'Media';
                  const eClase = MAPA_ESTADO_CLASE[orden.estado] || estilos.estadoAbierta;
                  const eEtiqueta = MAPA_ESTADO_OR[orden.estado] || 'Abierta';

                  return (
                    <div key={orden.orId} className={estilos.tarjetaOR}>
                      {/* Stub izquierdo estilo ticket con número de orden y prioridad */}
                      <div className={`${estilos.stubOR} ${pClase}`}>
                        <span className={estilos.stubEtiqueta}>ORDEN N.º</span>
                        <span className={estilos.stubNumero}>
                          {String(orden.orId).padStart(3, '0')}
                        </span>
                        <span className={estilos.stubPrioridad}>{pEtiqueta}</span>
                      </div>

                      {/* Perforación visual */}
                      <div className={estilos.perforacionContenedor}>
                        <div className={estilos.perforacionLinea} />
                      </div>

                      {/* Cuerpo principal con datos de la OR y tareas */}
                      <div className={estilos.cuerpoOR}>
                        <div className={estilos.cabeceraOR}>
                          <span className={estilos.equipoOR} title={orden.equipoNombre}>
                            <Layers size={13} />
                            {orden.equipoNombre}
                            {orden.equipoCodigo ? ` (${orden.equipoCodigo})` : ''}
                          </span>
                          <span className={`${estilos.badgeEstado} ${eClase}`}>
                            {eEtiqueta}
                          </span>
                        </div>

                        <div className={estilos.descripcionOR} title={orden.descripcion}>
                          {orden.descripcion || 'Sin descripción'}
                        </div>

                        <div className={estilos.filaPieOR}>
                          <div className={estilos.fechaOR}>
                            <Calendar size={12} />
                            <span>Alta: {formatoFecha(orden.fechaAlta)}</span>
                            {orden.fechaFin && (
                              <span> • Fin: {formatoFecha(orden.fechaFin)}</span>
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
                                    {tarea.nombre} ({tEtiqueta})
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
            )}
          </section>
        )}
      </div>

      <div className={estilos.pie}>
        <BotonAccion
          variante="cancelar"
          texto="Cerrar"
          onClick={alCerrar}
        />
      </div>
    </Modal>
  );
};

export default ModalFichaLaboral;
