import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Wrench,
  MapPin,
  Building,
  Calendar,
  ShieldAlert,
  RotateCw,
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
  MAPA_ESTADO_OR,
  MAPA_PRIORIDAD_OR,
} from '../../types/or';
import { supabaseCliente } from '../../lib/supabaseCliente';
import { ModalTareasOR } from '../Mantenimientos/OR/ModalTareasOR';
import {
  TecnicoOpcion,
  TareaGenericaOpcion,
} from '../Mantenimientos/OR/FormularioOR';
import { MAPA_ICONOS } from './TabTipos';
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

interface LineaTareaBD {
  LINTAR_estado?: number;
  LINTAR_activo: boolean;
  TEC_LEG?: number | null;
  EMPEX_CUIT?: number | null;
  Tecnico?: TecnicoRelacion | TecnicoRelacion[] | null;
  Empresa_Externa?: EmpresaExternaRelacion | EmpresaExternaRelacion[] | null;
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
  ADM_LEG?: number | null;
  EMP_CUIT?: number | null;
  Admin?: AdminRelacion | AdminRelacion[] | null;
  Linea_Tarea?: LineaTareaBD[];
}

interface EspecialidadTecnicoRelacion {
  ESP_ID: number;
}

interface RegistroTecnicoBD {
  TEC_LEG: number;
  TEC_nya: string;
  EMP_CUIT?: number | null;
  TEC_estaDisponible?: boolean;
  Especialidades_Tecnicos?: EspecialidadTecnicoRelacion[];
}

interface RegistroTareaGenericaBD {
  TAR_ID: number;
  TAR_nombre: string;
  ESP_ID?: number;
}

const MAPA_PRIORIDAD_CLASE: Record<PrioridadOR, string> = {
  0: estilos.prioridadBaja,
  1: estilos.prioridadMedia,
  2: estilos.prioridadAlta,
};

const MAPA_ESTADO_CLASE: Record<EstadoOR, string> = {
  0: estilos.estadoAbierta,
  1: estilos.estadoCerrada,
  2: estilos.estadoSuspendida,
  3: estilos.estadoCancelada,
  4: estilos.estadoPendiente,
  5: estilos.estadoAbierta,
};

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
  { valor: '0', etiqueta: 'Abiertas' },
  { valor: '4', etiqueta: 'Pendientes' },
  { valor: '1', etiqueta: 'Cerradas' },
  { valor: '2', etiqueta: 'Suspendidas' },
  { valor: '3', etiqueta: 'Canceladas' },
  { valor: 'todos', etiqueta: 'Todos los estados' },
];

export const ModalDetallesEquipo: React.FC<PropiedadesModalDetallesEquipo> = ({
  estaAbierto,
  equipo,
  tiposEquipo,
  proveedores,
  ubicaciones,
  alCerrar,
  alEditar,
  alInhabilitar,
  modoUsuarioAutorizado = false,
  alLevantarTicket,
}) => {
  const [listaOR, setListaOR] = useState<OR[]>([]);
  const [estaCargandoOR, setEstaCargandoOR] = useState<boolean>(false);
  const [errorOR, setErrorOR] = useState<string | null>(null);
  const [filtroEstadoOR, setFiltroEstadoOR] = useState<string>('0');
  const [menuFiltroAbierto, setMenuFiltroAbierto] = useState<boolean>(false);
  const [modalCodigoBarrasAbierto, setModalCodigoBarrasAbierto] = useState<boolean>(false);
  const menuFiltroRef = useRef<HTMLDivElement>(null);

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

  // Estados para modal secundario de visualización de detalles de OR sin salir del modal actual
  const [ordenDetalleSeleccionada, setOrdenDetalleSeleccionada] = useState<OR | null>(null);
  const [listaTecnicos, setListaTecnicos] = useState<TecnicoOpcion[]>([]);
  const [listaTareasGenericas, setListaTareasGenericas] = useState<TareaGenericaOpcion[]>([]);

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

  // Cargar órdenes de reparación asociadas al equipo y datos auxiliares para detalle de OR
  useEffect(() => {
    if (!estaAbierto || !equipo) {
      setListaOR([]);
      setOrdenDetalleSeleccionada(null);
      return;
    }

    setFiltroEstadoOR('0');
    let cancelado = false;
    const cargarDatos = async () => {
      setEstaCargandoOR(true);
      setErrorOR(null);

      try {
        const [resOR, resTecnicos, resTareas] = await Promise.all([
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
              OR_activo,
              ADM_LEG,
              EMP_CUIT,
              Admin (
                ADM_LEG,
                ADM_nya
              ),
              Linea_Tarea (
                LINTAR_estado,
                LINTAR_activo,
                TEC_LEG,
                EMPEX_CUIT,
                Tecnico (
                  TEC_nya
                ),
                Empresa_Externa (
                  EMPEX_nombre
                )
              )
            `)
            .eq('EQUIPO_ID', equipo.id)
            .order('OR_ID', { ascending: false }),
          supabaseCliente
            .from('Tecnico')
            .select('TEC_LEG, TEC_nya, EMP_CUIT, TEC_estaDisponible, Especialidades_Tecnicos(ESP_ID)')
            .eq('TEC_activo', true)
            .order('TEC_nya', { ascending: true }),
          supabaseCliente
            .from('Tarea_Generica')
            .select('TAR_ID, TAR_nombre, ESP_ID')
            .eq('TAR_activo', true)
            .order('TAR_nombre', { ascending: true }),
        ]);

        if (cancelado) return;

        if (resOR.error) {
          throw new Error(resOR.error.message);
        }

        const registros = (resOR.data as unknown as RegistroORBD[]) || [];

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
            activo: reg.OR_activo ?? true,
            adm_leg: reg.ADM_LEG ? Number(reg.ADM_LEG) : null,
            admin_nya: adminObj?.ADM_nya || null,
            emp_cuit: reg.EMP_CUIT ? Number(reg.EMP_CUIT) : null,
            Admin: adminObj || null,
            Linea_Tarea: (reg.Linea_Tarea || []).map((lt) => {
              const tecObj = Array.isArray(lt.Tecnico) ? lt.Tecnico[0] : lt.Tecnico;
              const empexObj = Array.isArray(lt.Empresa_Externa) ? lt.Empresa_Externa[0] : lt.Empresa_Externa;
              return {
                LINTAR_estado: (lt.LINTAR_estado ?? 0) as EstadoLineaTarea,
                LINTAR_activo: lt.LINTAR_activo ?? true,
                TEC_LEG: lt.TEC_LEG ? Number(lt.TEC_LEG) : null,
                EMPEX_CUIT: lt.EMPEX_CUIT ? Number(lt.EMPEX_CUIT) : null,
                Tecnico: tecObj ? { TEC_nya: tecObj.TEC_nya } : null,
                Empresa_Externa: empexObj ? { EMPEX_nombre: empexObj.EMPEX_nombre } : null,
              };
            }),
          };
        });

        setListaOR(ordenesMapeadas);

        // Mapear técnicos para modal de detalle de OR
        if (resTecnicos.data) {
          const tecsMapeados: TecnicoOpcion[] = (resTecnicos.data as RegistroTecnicoBD[]).map((t) => ({
            legajo: t.TEC_LEG,
            nombre: t.TEC_nya,
            cuitEmpresa: t.EMP_CUIT ? Number(t.EMP_CUIT) : undefined,
            especialidades: (t.Especialidades_Tecnicos || []).map((e) => e.ESP_ID),
            estaDisponible: t.TEC_estaDisponible ?? true,
          }));
          setListaTecnicos(tecsMapeados);
        }

        // Mapear tareas genéricas para modal de detalle de OR
        if (resTareas.data) {
          const tarsMapeadas: TareaGenericaOpcion[] = (resTareas.data as RegistroTareaGenericaBD[]).map((t) => ({
            id: t.TAR_ID,
            nombre: t.TAR_nombre,
            especialidadId: t.ESP_ID || 0,
          }));
          setListaTareasGenericas(tarsMapeadas);
        }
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
            <div className={estilos.ticketStatusGroup}>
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
            <div className={estilos.metaGridFila}>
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

              <div className={estilos.itemMetadato}>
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
                {listaORFiltrada.map((orden) => {
                  const pClase = MAPA_PRIORIDAD_CLASE[orden.prioridad] || estilos.prioridadMedia;
                  const pEtiqueta = MAPA_PRIORIDAD_OR[orden.prioridad] || 'Media';
                  const eClase = MAPA_ESTADO_CLASE[orden.estado] || estilos.estadoAbierta;
                  const eEtiqueta = MAPA_ESTADO_OR[orden.estado] || 'Abierta';
                  const cantidadTareas = (orden.Linea_Tarea || []).filter((lt) => lt.LINTAR_activo).length;

                  return (
                    <div
                      key={orden.or_id}
                      className={`${estilos.tarjetaOR} ${orden.plmn_id ? estilos.tarjetaORPreventivo : ''} ${
                        modoUsuarioAutorizado ? estilos.tarjetaORSoloLectura : ''
                      }`}
                      onClick={modoUsuarioAutorizado ? undefined : () => setOrdenDetalleSeleccionada(orden)}
                      role={modoUsuarioAutorizado ? undefined : "button"}
                      tabIndex={modoUsuarioAutorizado ? undefined : 0}
                      onKeyDown={
                        modoUsuarioAutorizado
                          ? undefined
                          : (e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                setOrdenDetalleSeleccionada(orden);
                              }
                            }
                      }
                      title={modoUsuarioAutorizado ? `Orden de Reparación #${orden.or_id}` : `Ver detalles de la Orden de Reparación #${orden.or_id}`}
                    >
                      {/* Stub izquierdo estilo ticket */}
                      <div className={`${estilos.stubOR} ${orden.plmn_id ? estilos.stubORPreventivo : pClase}`}>
                        <span className={estilos.stubEtiqueta}>ORDEN</span>
                        <span className={estilos.stubNumero}>
                          {String(orden.or_id).padStart(3, '0')}
                        </span>
                        {orden.plmn_id ? (
                          <span className={estilos.stubPlan} title={`Plan preventivo #${orden.plmn_id}`}>
                            Plan #{orden.plmn_id}
                          </span>
                        ) : (
                          <span className={estilos.stubPrioridad}>{pEtiqueta}</span>
                        )}
                      </div>

                      {/* Perforación visual */}
                      <div className={estilos.perforacionContenedor}>
                        <div className={estilos.perforacionLinea} />
                      </div>

                      {/* Cuerpo principal */}
                      <div className={estilos.cuerpoOR}>
                        <div className={estilos.cabeceraOR}>
                          {orden.plmn_id ? (
                            <span className={estilos.tagPreventivo}>
                              <RotateCw size={11} strokeWidth={2.2} />
                              <span>PLAN #{orden.plmn_id} (PREVENTIVO)</span>
                            </span>
                          ) : (
                            <span className={estilos.tagCorrectivo}>CORRECTIVO</span>
                          )}
                          <span className={`${estilos.badgeEstadoOR} ${eClase}`}>
                            {eEtiqueta}
                          </span>
                        </div>

                        <div className={estilos.descripcionOR} title={orden.descripcion || 'Sin descripción'}>
                          {orden.descripcion || 'Sin descripción'}
                        </div>

                        <div className={estilos.fechaOR}>
                          Alta: {formatoFecha(orden.fecha_alta)}
                          {cantidadTareas > 0 && ` · ${cantidadTareas} ${cantidadTareas === 1 ? 'tarea' : 'tareas'}`}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Pie con acciones */}
        {modoUsuarioAutorizado ? (
          <div className={estilos.pie}>
            <BotonAccion
              variante="confirmar"
              texto="Crear ticket"
              icono={<Plus size={14} />}
              posicionIcono="derecha"
              onClick={() => {
                if (equipo && alLevantarTicket) alLevantarTicket(equipo);
              }}
              title="Crear ticket"
            />
          </div>
        ) : (
          <div className={estilos.pie}>
            {alLevantarTicket && (
              <BotonAccion
                variante="confirmar"
                texto="Crear ticket"
                icono={<Plus size={14} />}
                posicionIcono="derecha"
                onClick={() => {
                  if (equipo && alLevantarTicket) alLevantarTicket(equipo);
                }}
                title="Crear ticket"
              />
            )}
            {alInhabilitar && (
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
              texto="Código de barras"
              icono={<ScanBarcode size={14} />}
              posicionIcono="derecha"
              onClick={() => setModalCodigoBarrasAbierto(true)}
              title="Mostrar código de barras del equipo"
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

      {/* Modal de detalle de orden de reparación: solo vista (HU-49: el avance va por el lápiz en OR) */}
      {!modoUsuarioAutorizado && (
        <ModalTareasOR
          estaAbierto={ordenDetalleSeleccionada !== null}
          alCerrar={() => setOrdenDetalleSeleccionada(null)}
          orden={ordenDetalleSeleccionada}
          tecnicos={listaTecnicos}
          tareasGenericas={listaTareasGenericas}
          alActualizarOrden={(ordenAct) => {
            setListaOR((prev) =>
              prev.map((o) => (o.or_id === ordenAct.or_id ? ordenAct : o))
            );
          }}
        />
      )}
    </>
  );
};

export default ModalDetallesEquipo;
