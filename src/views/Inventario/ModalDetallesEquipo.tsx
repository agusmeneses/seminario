import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Wrench,
  MapPin,
  Building,
  Calendar,
  ShieldAlert,
  Monitor,
  Tag,
  Package,
  X,
  Pencil,
  Trash2,
  ChevronDown,
  Check,
  ScanBarcode,
  Plus,
  Activity,
  RotateCcw,
} from 'lucide-react';
import { ModalCodigoBarrasEquipo } from './ModalCodigoBarrasEquipo';
import { Modal } from '../../components/Modal';
import { BotonAccion } from '../../components/BotonAccion';
import { Equipo } from '../../types/equipo';
import { TipoEquipo } from '../../types/tipoEquipo';
import { Proveedor } from '../../types/proveedor';
import { Ubicacion } from '../../types/ubicacion';
import {
  OR,
  PrioridadOR,
  EstadoOR,
  EstadoLineaTarea,
} from '../../types/or';
import { supabaseCliente } from '../../lib/supabaseCliente';
import { TarjetaHistorialOREquipo } from '../../components/TarjetaHistorialOREquipo';
import { MAPA_ICONOS } from './TabTipos';
import { useEsMovil } from '../../hooks/useEsMovil';
import estilos from './ModalDetallesEquipo.module.css';

interface PropiedadesModalDetallesEquipo {
  estaAbierto: boolean;
  equipo: Equipo | null;
  tiposEquipo: TipoEquipo[];
  proveedores: Proveedor[];
  ubicaciones: Ubicacion[];
  alNavegarAOR?: (orId: string) => void;
  alCerrar: () => void;
  alEditar?: (equipo: Equipo) => void;
  alInhabilitar?: (equipo: Equipo) => void;
  alRestaurar?: (equipo: Equipo) => void;
  modoUsuarioAutorizado?: boolean;
  alLevantarTicket?: (equipo: Equipo) => void;
}

interface AdminRelacion {
  ADM_LEG: number;
  ADM_nya: string;
}

interface TecnicoRelacion {
  TEC_nya: string;
}

interface EmpresaExternaRelacion {
  EMPEX_nombre: string;
}

interface EspecialidadRelacion {
  ESP_ID: number;
  ESP_nombre: string;
  ESP_icono?: string | null;
}

interface TareaGenericaRelacion {
  TAR_ID: number;
  TAR_nombre: string;
  ESP_ID?: number;
  Especialidad?: EspecialidadRelacion | EspecialidadRelacion[] | null;
}

interface LineaTareaBD {
  LINTAR_NRO?: number;
  LINTAR_estado?: number;
  LINTAR_activo: boolean;
  LINTAR_fecha_hr_ini_real?: string | null;
  LINTAR_fecha_hr_fin_real?: string | null;
  LINTAR_motivo_suspension?: string | null;
  LINTAR_motivo_reapertura?: string | null;
  TAR_ID?: number | null;
  TEC_LEG?: number | null;
  EMPEX_CUIT?: number | null;
  Tecnico?: TecnicoRelacion | TecnicoRelacion[] | null;
  Empresa_Externa?: EmpresaExternaRelacion | EmpresaExternaRelacion[] | null;
  Tarea_Generica?: TareaGenericaRelacion | TareaGenericaRelacion[] | null;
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
  OR_fecha_programada?: string | null;
  ADM_LEG?: number | null;
  EMP_CUIT?: number | null;
  Admin?: AdminRelacion | AdminRelacion[] | null;
  Linea_Tarea?: LineaTareaBD[];
}

interface FallaDetalleBD {
  FA_ID: number;
  FA_nombre: string;
  FA_descripcion?: string | null;
}

interface FallaORRegistroBD {
  FA_ID: number;
  OR_ID: number;
  detalle_falla?: string | null;
  FAOR_activo?: boolean;
  Falla?: FallaDetalleBD | FallaDetalleBD[] | null;
}

interface TicketRelacionBD {
  TCK_ID: number;
  OR_ID?: number | null;
}

const MAPA_ESTADO_EQUIPO: Record<number, { etiqueta: string; clase: string }> = {
  0: { etiqueta: 'Funcional', clase: estilos.estadoFuncional },
  1: { etiqueta: 'En mantenimiento', clase: estilos.estadoEnMantenimiento },
  2: { etiqueta: 'Fuera de servicio', clase: estilos.estadoFueraServicio },
  3: { etiqueta: 'Retirado', clase: estilos.estadoRetirado },
};

const formatoFecha = (f?: string | null): string => {
  if (!f) return '-';
  return new Date(f).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

const OPCIONES_MINI_FILTRO_OR = [
  { valor: 'todos', etiqueta: 'Todos' },
  { valor: '0', etiqueta: 'Abiertas' },
  { valor: '4', etiqueta: 'Pendientes' },
  { valor: '1', etiqueta: 'Cerradas' },
  { valor: '2', etiqueta: 'Suspendidas' },
  { valor: '3', etiqueta: 'Canceladas' },
];

export const ModalDetallesEquipo: React.FC<PropiedadesModalDetallesEquipo> = ({
  estaAbierto,
  equipo,
  tiposEquipo,
  proveedores,
  ubicaciones,
  alNavegarAOR,
  alCerrar,
  alEditar,
  alInhabilitar,
  alRestaurar,
  modoUsuarioAutorizado = false,
  alLevantarTicket,
}) => {
  const esMovil = useEsMovil();
  const [listaOR, setListaOR] = useState<OR[]>([]);
  const [orsDesplegadas, setOrsDesplegadas] = useState<Set<string>>(new Set());
  const [estaCargandoOR, setEstaCargandoOR] = useState<boolean>(false);
  const [errorOR, setErrorOR] = useState<string | null>(null);
  const [filtroEstadoOR, setFiltroEstadoOR] = useState<string>('todos');
  const [menuFiltroAbierto, setMenuFiltroAbierto] = useState<boolean>(false);
  const [modalCodigoBarrasAbierto, setModalCodigoBarrasAbierto] = useState<boolean>(false);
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

  const listaORFiltrada = useMemo(() => {
    if (modoUsuarioAutorizado) {
      return listaOR.filter((o) => o.estado === 0);
    }
    if (filtroEstadoOR === 'todos') return listaOR;
    return listaOR.filter((o) => String(o.estado) === filtroEstadoOR);
  }, [listaOR, filtroEstadoOR, modoUsuarioAutorizado]);

  const tipoEncontrado = useMemo(
    () => tiposEquipo.find((t) => t.id === equipo?.teqId),
    [tiposEquipo, equipo?.teqId]
  );

  const proveedorEncontrado = useMemo(
    () => proveedores.find((p) => p.cuit === equipo?.provCuit),
    [proveedores, equipo?.provCuit]
  );

  const ubicacionEncontrada = useMemo(
    () => ubicaciones.find((u) => u.id === equipo?.ubiId),
    [ubicaciones, equipo?.ubiId]
  );

  const nombreTipo = tipoEncontrado?.nombre || '-';
  const nombreProveedor = proveedorEncontrado?.nombre || '-';
  const nombreUbicacion = ubicacionEncontrada
    ? [
        ubicacionEncontrada.nombreEdificio,
        ubicacionEncontrada.piso ? `Piso ${ubicacionEncontrada.piso}` : null,
        ubicacionEncontrada.oficina ? `Of. ${ubicacionEncontrada.oficina}` : null,
      ].filter(Boolean).join(' · ')
    : '-';

  const { esVigente, fechaGarantiaTexto, estadoGarantiaLabel } = useMemo(() => {
    if (!equipo?.fechaVencGarantia) {
      return { esVigente: false, fechaGarantiaTexto: '-', estadoGarantiaLabel: null };
    }
    const fechaVenc = new Date(`${equipo.fechaVencGarantia}T00:00:00`);
    const hoy = new Date(new Date().setHours(0, 0, 0, 0));
    const vigente = fechaVenc >= hoy;
    return {
      esVigente: vigente,
      fechaGarantiaTexto: formatoFecha(equipo.fechaVencGarantia),
      estadoGarantiaLabel: vigente ? 'vigente' : 'vencida',
    };
  }, [equipo?.fechaVencGarantia]);

  const IconoTipo =
    tipoEncontrado?.icono && MAPA_ICONOS[tipoEncontrado.icono]
      ? MAPA_ICONOS[tipoEncontrado.icono]
      : Monitor;

  const estadoEquipoMeta =
    equipo?.estado !== null && equipo?.estado !== undefined
      ? MAPA_ESTADO_EQUIPO[equipo.estado] || MAPA_ESTADO_EQUIPO[0]
      : MAPA_ESTADO_EQUIPO[0];

  // Cargar órdenes de reparación asociadas al equipo con sus tareas, fallas y tickets
  useEffect(() => {
    if (!estaAbierto || !equipo) {
      setListaOR([]);
      setOrsDesplegadas(new Set());
      return;
    }

    setFiltroEstadoOR('todos');
    setOrsDesplegadas(new Set());
    let cancelado = false;

    const cargarDatos = async () => {
      setEstaCargandoOR(true);
      setErrorOR(null);

      try {
        const [resOR, resTickets] = await Promise.all([
          supabaseCliente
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
              )
            `)
            .eq('EQUIPO_ID', equipo.id)
            .order('OR_ID', { ascending: false }),
          supabaseCliente
            .from('Ticket')
            .select('TCK_ID, OR_ID')
            .eq('EQP_ID', equipo.id),
        ]);

        if (cancelado) return;

        if (resOR.error) {
          throw new Error(resOR.error.message);
        }

        const registros = (resOR.data as unknown as RegistroORBD[]) || [];
        const orIds = registros.map((r) => r.OR_ID);

        let dataFallas: FallaORRegistroBD[] = [];
        if (orIds.length > 0) {
          const resFallas = await supabaseCliente
            .from('FallaOR')
            .select('FA_ID, OR_ID, detalle_falla, FAOR_activo, Falla(FA_ID, FA_nombre, FA_descripcion)')
            .in('OR_ID', orIds)
            .eq('FAOR_activo', true);

          if (!resFallas.error && resFallas.data) {
            dataFallas = resFallas.data as unknown as FallaORRegistroBD[];
          }
        }

        if (cancelado) return;

        // Agrupar tickets asociados por OR_ID
        const mapaTicketsPorOR: Record<number, string[]> = {};
        if (resTickets.data) {
          const ticketsData = resTickets.data as unknown as TicketRelacionBD[];
          ticketsData.forEach((t) => {
            if (t.OR_ID) {
              if (!mapaTicketsPorOR[t.OR_ID]) mapaTicketsPorOR[t.OR_ID] = [];
              mapaTicketsPorOR[t.OR_ID].push(String(t.TCK_ID).padStart(3, '0'));
            }
          });
        }

        // Agrupar fallas asociadas por OR_ID
        const mapaFallasPorOR: Record<
          number,
          Array<{
            FA_ID: number;
            detalle_falla?: string | null;
            FAOR_activo?: boolean;
            Falla?: {
              FA_ID: number;
              FA_nombre: string;
              FA_descripcion?: string | null;
            } | null;
          }>
        > = {};

        dataFallas.forEach((f) => {
          if (f.OR_ID) {
            if (!mapaFallasPorOR[f.OR_ID]) mapaFallasPorOR[f.OR_ID] = [];
            const fallaDetalle = Array.isArray(f.Falla) ? f.Falla[0] : f.Falla;
            mapaFallasPorOR[f.OR_ID].push({
              FA_ID: f.FA_ID,
              detalle_falla: f.detalle_falla,
              FAOR_activo: f.FAOR_activo,
              Falla: fallaDetalle || null,
            });
          }
        });

        const ordenesMapeadas: OR[] = registros.map((reg) => {
          const adminObj = Array.isArray(reg.Admin) ? reg.Admin[0] : reg.Admin;
          return {
            or_id: String(reg.OR_ID),
            plmn_id: reg.PLMNTPR_ID ? String(reg.PLMNTPR_ID) : '',
            eqp_id: String(reg.EQUIPO_ID),
            eqp_nombre: equipo.nombre,
            eqp_tipo_nombre: nombreTipo,
            descripcion: reg.OR_descripcion || '',
            estado: (reg.OR_estado ?? 0) as EstadoOR,
            prioridad: (reg.OR_prioridad ?? 1) as PrioridadOR,
            fecha_alta: reg.OR_fecha_alta || '',
            fecha_fin: reg.OR_fecha_fin || null,
            fecha_programada: reg.OR_fecha_programada || null,
            activo: true,
            adm_leg: reg.ADM_LEG ? Number(reg.ADM_LEG) : null,
            admin_nya: adminObj?.ADM_nya || null,
            emp_cuit: reg.EMP_CUIT ? Number(reg.EMP_CUIT) : null,
            Admin: adminObj || null,
            ticketsAsociadosIds: mapaTicketsPorOR[reg.OR_ID] || [],
            FallaOR: mapaFallasPorOR[reg.OR_ID] || [],
            Linea_Tarea: (reg.Linea_Tarea || []).map((lt) => {
              const tecObj = Array.isArray(lt.Tecnico) ? lt.Tecnico[0] : lt.Tecnico;
              const empexObj = Array.isArray(lt.Empresa_Externa) ? lt.Empresa_Externa[0] : lt.Empresa_Externa;
              const tarGenObj = Array.isArray(lt.Tarea_Generica) ? lt.Tarea_Generica[0] : lt.Tarea_Generica;
              return {
                LINTAR_NRO: lt.LINTAR_NRO,
                LINTAR_estado: (lt.LINTAR_estado ?? 0) as EstadoLineaTarea,
                LINTAR_activo: lt.LINTAR_activo ?? true,
                LINTAR_fecha_hr_ini_real: lt.LINTAR_fecha_hr_ini_real ?? null,
                LINTAR_fecha_hr_fin_real: lt.LINTAR_fecha_hr_fin_real ?? null,
                LINTAR_motivo_suspension: lt.LINTAR_motivo_suspension ?? null,
                LINTAR_motivo_reapertura: lt.LINTAR_motivo_reapertura ?? null,
                TAR_ID: lt.TAR_ID ? Number(lt.TAR_ID) : null,
                TEC_LEG: lt.TEC_LEG ? Number(lt.TEC_LEG) : null,
                EMPEX_CUIT: lt.EMPEX_CUIT ? Number(lt.EMPEX_CUIT) : null,
                Tecnico: tecObj ? { TEC_nya: tecObj.TEC_nya } : null,
                Empresa_Externa: empexObj ? { EMPEX_nombre: empexObj.EMPEX_nombre } : null,
                Tarea_Generica: tarGenObj || null,
              };
            }),
          };
        });

        setListaOR(ordenesMapeadas);
      } catch (err) {
        if (!cancelado) {
          const mensaje = err instanceof Error ? err.message : 'Error desconocido al cargar ORs';
          setErrorOR(mensaje);
        }
      } finally {
        if (!cancelado) {
          setEstaCargandoOR(false);
        }
      }
    };

    cargarDatos();

    return () => {
      cancelado = true;
    };
  }, [estaAbierto, equipo, nombreTipo]);

  const claseHeaderEstado =
    equipo?.estado === 1
      ? estilos.ticketHeaderMantenimiento
      : equipo?.estado === 3
      ? estilos.ticketHeaderRetirado
      : equipo?.estado === 2
      ? estilos.ticketHeaderFueraServicio
      : '';

  return (
    <>
      <Modal
        estaAbierto={estaAbierto}
        alCerrar={alCerrar}
        anchoMaximo="720px"
        cerrarAlClicFuera
        ariaLabelledby="tituloModalDetalleEquipo"
        className={estilos.contenedorModal}
      >
        {/* Cabecera estilo talón con ID de equipo, tipo de equipo y estado */}
        <div className={`${estilos.ticketHeader} ${claseHeaderEstado}`}>
          <div className={estilos.ticketNumberBlock}>
            <div className={estilos.ticketNumberLabel}>EQUIPO N.º</div>
            <div className={estilos.ticketNumberValue}>
              {equipo ? String(equipo.id).padStart(3, '0') : '---'}
            </div>
          </div>

          <div className={estilos.ticketDivider} />

          <div className={estilos.ticketInfo}>
            <div className={estilos.ticketType}>
              <IconoTipo size={12} strokeWidth={2} />
              <span>{nombreTipo.toUpperCase()}</span>
            </div>
            <h2 id="tituloModalDetalleEquipo" className={estilos.ticketTitle} title={equipo?.nombre}>
              {equipo?.nombre || 'Detalles del equipo'}
            </h2>
          </div>

          <div className={estilos.columnaDerechaHeader}>
            <div className={`${estilos.ticketStatusGroup} ${estilos.estadoSoloEscritorio}`}>
              {estadoEquipoMeta && (
                <div className={`${estilos.badgeEstadoEquipo} ${estadoEquipoMeta.clase}`}>
                  {estadoEquipoMeta.etiqueta}
                </div>
              )}
            </div>
            <button
              type="button"
              className={estilos.botonCerrarHeader}
              onClick={alCerrar}
              title="Cerrar"
              aria-label="Cerrar modal"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Cuerpo del modal con grilla de datos e historial */}
        <div className={estilos.modalBody}>
          {/* Grilla de metadatos (Fila 1: Marca, Modelo, Ubicación / Divisor / Fila 2: Proveedor, Fecha compra, Venc. garantía) */}
          <div className={estilos.metaGrid}>
            <div className={`${estilos.metaGridFila} ${estilos.metaGridFilaPrincipal}`}>
              <div className={estilos.itemMetadato}>
                <div className={estilos.etiquetaMetadato}>
                  <Tag size={11} strokeWidth={2} />
                  <span>MARCA</span>
                </div>
                <div className={estilos.valorMetadato} title={equipo?.marca?.trim() || '-'}>
                  {equipo?.marca?.trim() || '-'}
                </div>
              </div>

              <div className={estilos.itemMetadato}>
                <div className={estilos.etiquetaMetadato}>
                  <Package size={11} strokeWidth={2} />
                  <span>MODELO</span>
                </div>
                <div className={estilos.valorMetadato} title={equipo?.modelo?.trim() || '-'}>
                  {equipo?.modelo?.trim() || '-'}
                </div>
              </div>

              {estadoEquipoMeta && (
                <div className={`${estilos.itemMetadato} ${estilos.itemEstadoMovil}`}>
                  <div className={estilos.etiquetaMetadato}>
                    <Activity size={11} strokeWidth={2} />
                    <span>ESTADO</span>
                  </div>
                  <div className={estilos.valorEstadoMovil}>
                    <span className={`${estilos.badgeEstadoEquipo} ${estilos.badgeEstadoEquipoCompacto} ${estadoEquipoMeta.clase}`}>
                      {estadoEquipoMeta.etiqueta}
                    </span>
                  </div>
                </div>
              )}

              <div className={`${estilos.itemMetadato} ${estilos.itemUbicacionMovil}`}>
                <div className={estilos.etiquetaMetadato}>
                  <MapPin size={11} strokeWidth={2} />
                  <span>UBICACIÓN</span>
                </div>
                <div className={estilos.valorMetadato} title={nombreUbicacion}>
                  {nombreUbicacion}
                </div>
              </div>
            </div>

            {!modoUsuarioAutorizado && (
              <>
                <div className={estilos.lineaSeparadoraMeta} />

                <div className={estilos.metaGridFila}>
                  <div className={estilos.itemMetadato}>
                    <div className={estilos.etiquetaMetadato}>
                      <Building size={11} strokeWidth={2} />
                      <span>PROVEEDOR</span>
                    </div>
                    <div className={estilos.valorMetadato} title={nombreProveedor}>
                      {nombreProveedor}
                    </div>
                  </div>

                  <div className={estilos.itemMetadato}>
                    <div className={estilos.etiquetaMetadato}>
                      <Calendar size={11} strokeWidth={2} />
                      <span>FECHA DE COMPRA</span>
                    </div>
                    <div className={`${estilos.valorMetadato} ${estilos.valorMono}`}>
                      {equipo?.fechaCompra ? formatoFecha(equipo.fechaCompra) : '-'}
                    </div>
                  </div>

                  <div className={estilos.itemMetadato}>
                    <div className={estilos.etiquetaMetadato}>
                      <ShieldAlert size={11} strokeWidth={2} />
                      <span>VENC. GARANTÍA</span>
                    </div>
                    <div className={estilos.valorMetadato}>
                      <span className={estilos.valorMono}>{fechaGarantiaTexto}</span>
                      {estadoGarantiaLabel && (
                        <>
                          <span className={estilos.separadorPunto}>·</span>
                          <span className={esVigente ? estilos.garantiaVigente : estilos.garantiaVencida}>
                            {estadoGarantiaLabel}
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Sección media: Historial de Órdenes de Reparación asociadas */}
          <div className={estilos.seccionMedia}>
            <div className={estilos.seccionMediaCabecera}>
              <div className={estilos.seccionMediaTitulo}>
                <Wrench size={12} className={estilos.iconoWrench} />
                <span>
                  {modoUsuarioAutorizado
                    ? 'ÓRDENES DE REPARACIÓN EN CURSO'
                    : 'HISTORIAL DE ÓRDENES DE REPARACIÓN'}
                </span>
              </div>
              <div className={estilos.accionesCabeceraOR}>
                <span className={estilos.contadorOrdenes}>
                  {modoUsuarioAutorizado
                    ? `${listaORFiltrada.length} ${listaORFiltrada.length === 1 ? 'orden en curso' : 'órdenes en curso'}`
                    : filtroEstadoOR === 'todos'
                    ? `${listaOR.length} ${listaOR.length === 1 ? 'orden' : 'órdenes'}`
                    : `${listaORFiltrada.length} de ${listaOR.length} ${listaOR.length === 1 ? 'orden' : 'órdenes'}`}
                </span>
                {!modoUsuarioAutorizado && (
                  <div className={estilos.contenedorMiniSelect} ref={menuFiltroRef}>
                    <button
                      type="button"
                      className={`${estilos.botonDisparadorMiniFiltro} ${menuFiltroAbierto ? estilos.botonDisparadorMiniFiltroActivo : ''}`}
                      onClick={() => setMenuFiltroAbierto((prev) => !prev)}
                      aria-haspopup="menu"
                      aria-expanded={menuFiltroAbierto}
                      title="Filtrar historial por estado de OR"
                    >
                      <span>{OPCIONES_MINI_FILTRO_OR.find((o) => o.valor === filtroEstadoOR)?.etiqueta || 'Estado'}</span>
                      <ChevronDown
                        size={13}
                        className={`${estilos.miniSelectChevron} ${menuFiltroAbierto ? estilos.miniSelectChevronRotado : ''}`}
                      />
                    </button>

                    {menuFiltroAbierto && (
                      <div className={estilos.miniFiltroDropdown} role="menu">
                        <div className={estilos.tituloMiniFiltroDropdown}>Filtrar por estado</div>
                        {OPCIONES_MINI_FILTRO_OR.map((opcion) => {
                          const estaSeleccionada = filtroEstadoOR === opcion.valor;
                          return (
                            <button
                              key={opcion.valor}
                              type="button"
                              role="menuitem"
                              className={`${estilos.opcionMiniFiltro} ${estaSeleccionada ? estilos.opcionMiniFiltroActiva : ''}`}
                              onClick={() => {
                                setFiltroEstadoOR(opcion.valor);
                                setMenuFiltroAbierto(false);
                              }}
                            >
                              <span>{opcion.etiqueta}</span>
                              {estaSeleccionada && <Check size={13} className={estilos.iconoCheckMiniFiltro} />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {estaCargandoOR ? (
              <div className={estilos.cargandoContenedor}>
                <span>Cargando órdenes de reparación asociadas...</span>
              </div>
            ) : errorOR ? (
              <div className={estilos.listaVacia}>
                <span>Error al cargar las órdenes: {errorOR}</span>
              </div>
            ) : listaOR.length === 0 ? (
              <div className={estilos.listaVacia}>
                <Wrench size={22} />
                <span>
                  {modoUsuarioAutorizado
                    ? 'Este equipo no tiene órdenes de reparación en curso actualmente.'
                    : 'Este equipo no tiene órdenes de reparación registradas.'}
                </span>
              </div>
            ) : listaORFiltrada.length === 0 ? (
              <div className={estilos.listaVacia}>
                <Wrench size={22} />
                <span>
                  {modoUsuarioAutorizado
                    ? 'Este equipo no tiene órdenes de reparación en curso actualmente.'
                    : 'No hay órdenes de reparación con el estado seleccionado.'}
                </span>
              </div>
            ) : (
              <div className={estilos.contenedorListaOR}>
                {listaORFiltrada.map((orden) => (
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
            )}
          </div>
        </div>

        {/* Pie con acciones */}
        {modoUsuarioAutorizado ? (
          <div className={estilos.pie}>
            <BotonAccion
              variante="confirmar"
              texto={
                !equipo
                  ? "Crear ticket"
                  : equipo.activo === false
                  ? "No disponible (Equipo inactivo)"
                  : equipo.estado === 2
                  ? "No disponible (Equipo fuera de servicio)"
                  : equipo.estado === 3
                  ? "No disponible (Equipo retirado)"
                  : "Crear ticket"
              }
              icono={<Plus size={14} />}
              posicionIcono="derecha"
              disabled={!equipo || equipo.activo === false || equipo.estado === 2 || equipo.estado === 3}
              onClick={() => {
                if (equipo && alLevantarTicket && equipo.activo !== false && equipo.estado !== 2 && equipo.estado !== 3) {
                  alLevantarTicket(equipo);
                }
              }}
              title={
                !equipo
                  ? 'Crear ticket'
                  : equipo.activo === false
                  ? 'No se puede crear un ticket para un equipo inhabilitado'
                  : equipo.estado === 2
                  ? 'No se pueden levantar tickets sobre un equipo fuera de servicio'
                  : equipo.estado === 3
                  ? 'No se pueden levantar tickets sobre un equipo retirado'
                  : 'Crear ticket'
              }
            />
          </div>
        ) : (
          <div className={estilos.pie}>
            {alLevantarTicket && (
              <BotonAccion
                variante="confirmar"
                texto={
                  !equipo
                    ? "Crear ticket"
                    : equipo.activo === false
                    ? "No disponible (Equipo inactivo)"
                    : equipo.estado === 2
                    ? "No disponible (Equipo fuera de servicio)"
                    : equipo.estado === 3
                    ? "No disponible (Equipo retirado)"
                    : "Crear ticket"
                }
                icono={<Plus size={14} />}
                posicionIcono="derecha"
                disabled={!equipo || equipo.activo === false || equipo.estado === 2 || equipo.estado === 3}
                onClick={() => {
                  if (equipo && alLevantarTicket && equipo.activo !== false && equipo.estado !== 2 && equipo.estado !== 3) {
                    alLevantarTicket(equipo);
                  }
                }}
                title={
                  !equipo
                    ? 'Crear ticket'
                    : equipo.activo === false
                    ? 'No se puede crear un ticket para un equipo inhabilitado'
                    : equipo.estado === 2
                    ? 'No se pueden levantar tickets sobre un equipo fuera de servicio'
                    : equipo.estado === 3
                    ? 'No se pueden levantar tickets sobre un equipo retirado'
                    : 'Crear ticket'
                }
              />
            )}
            {equipo?.activo === false && alRestaurar ? (
              <BotonAccion
                variante="confirmar"
                texto="Restaurar Equipo"
                icono={<RotateCcw size={14} />}
                posicionIcono="derecha"
                onClick={() => {
                  if (equipo) alRestaurar(equipo);
                }}
                title="Restaurar equipo"
              />
            ) : alInhabilitar && (
              <BotonAccion
                variante="peligro"
                texto="Inhabilitar Equipo"
                icono={<Trash2 size={14} />}
                posicionIcono="derecha"
                disabled={equipo?.activo === false}
                onClick={() => {
                  if (equipo && alInhabilitar) alInhabilitar(equipo);
                }}
                title={equipo?.activo === false ? "El equipo ya está inhabilitado" : "Inhabilitar equipo"}
              />
            )}
            {alEditar && (
              <BotonAccion
                variante="confirmar"
                texto="Editar Equipo"
                icono={<Pencil size={14} />}
                posicionIcono="derecha"
                disabled={equipo?.activo === false}
                onClick={() => {
                  if (equipo && alEditar) alEditar(equipo);
                }}
                title={equipo?.activo === false ? "No se puede editar un equipo inhabilitado" : "Editar equipo"}
              />
            )}
            <BotonAccion
              variante="cancelar"
              className={estilos.botonCodigoBarras}
              texto={esMovil ? undefined : "Código de barras"}
              icono={<ScanBarcode size={14} />}
              posicionIcono="derecha"
              onClick={() => setModalCodigoBarrasAbierto(true)}
              title="Mostrar código de barras del equipo"
              aria-label="Código de barras"
            />
          </div>
        )}
      </Modal>

      {/* Modal de código de barras del equipo */}
      <ModalCodigoBarrasEquipo
        estaAbierto={modalCodigoBarrasAbierto}
        alCerrar={() => setModalCodigoBarrasAbierto(false)}
        equipo={equipo}
        nombreTipo={nombreTipo}
        nombreUbicacion={nombreUbicacion}
      />
    </>
  );
};

export default ModalDetallesEquipo;
