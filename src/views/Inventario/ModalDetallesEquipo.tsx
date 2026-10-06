import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { BookOpenText, X, Wrench } from 'lucide-react';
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
import { propagarEstadoTicketsDeOR } from '../../lib/propagacionTickets';
import { useNotificacion } from '../../context/ContextoNotificacion';
import estilos from './ModalDetallesEquipo.module.css';

interface PropiedadesModalDetallesEquipo {
  estaAbierto: boolean;
  equipo: Equipo | null;
  tiposEquipo: TipoEquipo[];
  proveedores: Proveedor[];
  ubicaciones: Ubicacion[];
  alNavegarAOR?: (orId: string) => void;
  alCerrar: () => void;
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
  Tecnico?: TecnicoRelacion | null;
  Empresa_Externa?: EmpresaExternaRelacion | null;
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
};

const formatoFecha = (f?: string | null): string => {
  if (!f) return '-';
  return new Date(f).toLocaleDateString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
};

export const ModalDetallesEquipo: React.FC<PropiedadesModalDetallesEquipo> = ({
  estaAbierto,
  equipo,
  tiposEquipo,
  proveedores,
  ubicaciones,
  alCerrar,
}) => {
  const { mostrarNotificacion } = useNotificacion();
  const [listaOR, setListaOR] = useState<OR[]>([]);
  const [estaCargandoOR, setEstaCargandoOR] = useState<boolean>(false);
  const [errorOR, setErrorOR] = useState<string | null>(null);

  // Estados para modal secundario de visualización de detalles de OR sin salir del modal actual
  const [ordenDetalleSeleccionada, setOrdenDetalleSeleccionada] = useState<OR | null>(null);
  const [listaTecnicos, setListaTecnicos] = useState<TecnicoOpcion[]>([]);
  const [listaTareasGenericas, setListaTareasGenericas] = useState<TareaGenericaOpcion[]>([]);
  const [estaCambiandoEstado, setEstaCambiandoEstado] = useState<boolean>(false);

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
    ? ubicacionEncontrada.nombreEdificio
      ? `${ubicacionEncontrada.nombreEdificio} (Piso ${ubicacionEncontrada.piso} - Of ${ubicacionEncontrada.oficina})`
      : `Piso ${ubicacionEncontrada.piso} - Of ${ubicacionEncontrada.oficina}`
    : '-';

  const esVigente = useMemo(() => {
    if (!equipo?.fechaVencGarantia) return false;
    return (
      new Date(`${equipo.fechaVencGarantia}T00:00:00`) >=
      new Date(new Date().setHours(0, 0, 0, 0))
    );
  }, [equipo?.fechaVencGarantia]);

  const fechaGarantiaTexto = equipo?.fechaVencGarantia
    ? !esVigente
      ? `${equipo.fechaVencGarantia} (Vencida)`
      : equipo.fechaVencGarantia
    : '-';

  // Cargar órdenes de reparación asociadas al equipo y datos auxiliares para detalle de OR
  useEffect(() => {
    if (!estaAbierto || !equipo) {
      setListaOR([]);
      setOrdenDetalleSeleccionada(null);
      return;
    }

    let cancelado = false;
    const cargarDatos = async () => {
      setEstaCargandoOR(true);
      setErrorOR(null);

      try {
        const [resOR, resTecnicos, resTareas] = await Promise.all([
          supabaseCliente
            .from('OR')
            .select(
              '*, Admin(ADM_LEG, ADM_nya), Linea_Tarea(LINTAR_estado, LINTAR_activo, TEC_LEG, EMPEX_CUIT, Tecnico(TEC_nya), Empresa_Externa(EMPEX_nombre))'
            )
            .eq('EQUIPO_ID', equipo.id)
            .eq('OR_activo', true)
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

        if (resOR.error) {
          throw new Error(resOR.error.message);
        }

        if (!cancelado) {
          if (resTecnicos.data) {
            const tecs: TecnicoOpcion[] = (
              resTecnicos.data as unknown as RegistroTecnicoBD[]
            ).map((t) => ({
              legajo: t.TEC_LEG,
              nombre: t.TEC_nya,
              cuitEmpresa: t.EMP_CUIT ?? undefined,
              especialidades: t.Especialidades_Tecnicos?.map((e) => e.ESP_ID) || [],
              estaDisponible: t.TEC_estaDisponible,
            }));
            setListaTecnicos(tecs);
          }

          if (resTareas.data) {
            const tars: TareaGenericaOpcion[] = (
              resTareas.data as unknown as RegistroTareaGenericaBD[]
            ).map((tar) => ({
              id: tar.TAR_ID,
              nombre: tar.TAR_nombre,
              especialidadId: tar.ESP_ID ?? 0,
            }));
            setListaTareasGenericas(tars);
          }

          const mapeadas: OR[] = (
            (resOR.data as unknown as RegistroORBD[]) || []
          ).map((registro) => {
            const adminObj = Array.isArray(registro.Admin)
              ? registro.Admin[0]
              : registro.Admin;
            return {
              or_id: String(registro.OR_ID),
              plmn_id: registro.PLMNTPR_ID ? String(registro.PLMNTPR_ID) : '',
              eqp_id: String(registro.EQUIPO_ID),
              eqp_nombre: equipo.nombre,
              eqp_tipo_nombre: nombreTipo !== '-' ? nombreTipo : 'Equipo',
              descripcion: registro.OR_descripcion || '',
              estado: (registro.OR_estado ?? 0) as EstadoOR,
              prioridad: (registro.OR_prioridad ?? 1) as PrioridadOR,
              fecha_alta: registro.OR_fecha_alta || '',
              fecha_fin: registro.OR_fecha_fin || null,
              activo: registro.OR_activo ?? true,
              adm_leg: registro.ADM_LEG ? Number(registro.ADM_LEG) : null,
              admin_nya: adminObj?.ADM_nya || null,
              emp_cuit: registro.EMP_CUIT ? Number(registro.EMP_CUIT) : null,
              Admin: adminObj || null,
              Linea_Tarea: (registro.Linea_Tarea || []).map((lt) => ({
                LINTAR_estado: (lt.LINTAR_estado ?? 0) as EstadoLineaTarea,
                LINTAR_activo: lt.LINTAR_activo,
                TEC_LEG: lt.TEC_LEG,
                EMPEX_CUIT: lt.EMPEX_CUIT,
                Tecnico: lt.Tecnico,
                Empresa_Externa: lt.Empresa_Externa,
              })),
            };
          });
          setListaOR(mapeadas);
        }
      } catch (err: unknown) {
        if (!cancelado) {
          const msg =
            err instanceof Error
              ? err.message
              : 'Error al consultar órdenes de reparación.';
          setErrorOR(msg);
          console.error(msg);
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

  // Mantener scroll del body bloqueado si se cierra el modal anidado de detalle
  useEffect(() => {
    if (estaAbierto && !ordenDetalleSeleccionada) {
      document.body.style.overflow = 'hidden';
      document.body.classList.add('modal-abierto');
    }
  }, [estaAbierto, ordenDetalleSeleccionada]);

  // Permitir avanzar/cambiar el estado de la OR desde el modal de detalles
  const cambiarEstadoOR = useCallback(
    async (orden: OR, nuevoEstado: EstadoOR) => {
      if (orden.estado === nuevoEstado) return;
      setEstaCambiandoEstado(true);
      try {
        const actualizacion: {
          OR_estado: EstadoOR;
          OR_fecha_fin?: string | null;
        } = {
          OR_estado: nuevoEstado,
        };
        if (nuevoEstado === 1) {
          actualizacion.OR_fecha_fin = new Date().toISOString();
        }
        if (nuevoEstado === 0) {
          actualizacion.OR_fecha_fin = null;
        }
        const { error } = await supabaseCliente
          .from('OR')
          .update(actualizacion)
          .eq('OR_ID', Number(orden.or_id));

        if (error) throw new Error(error.message);

        try {
          await propagarEstadoTicketsDeOR(
            Number(orden.or_id),
            Number(orden.eqp_id),
            nuevoEstado
          );
        } catch (errProp: unknown) {
          console.warn('Error propagando tickets:', errProp);
        }

        setListaOR((prev) =>
          prev.map((o) =>
            o.or_id === orden.or_id ? { ...o, estado: nuevoEstado } : o
          )
        );
        setOrdenDetalleSeleccionada((prev) =>
          prev && prev.or_id === orden.or_id
            ? { ...prev, estado: nuevoEstado }
            : prev
        );
        mostrarNotificacion(
          `Estado de OR #${orden.or_id} actualizado a ${MAPA_ESTADO_OR[nuevoEstado]}.`,
          'exito'
        );
      } catch (err: unknown) {
        const msg =
          err instanceof Error ? err.message : 'Error al cambiar estado de la orden.';
        mostrarNotificacion(msg, 'error');
      } finally {
        setEstaCambiandoEstado(false);
      }
    },
    [mostrarNotificacion]
  );

  return (
    <>
      <Modal
        estaAbierto={estaAbierto}
        alCerrar={alCerrar}
        anchoMaximo="680px"
        cerrarAlClicFuera
      >
        <div className={estilos.cabecera}>
          <div className={estilos.titulo}>
            <BookOpenText size={18} />
            <span>
              {equipo ? `Detalles del equipo: ${equipo.nombre}` : 'Detalles del equipo'}
            </span>
          </div>
          <button
            type="button"
            className={estilos.botonCerrar}
            onClick={alCerrar}
            title="Cerrar"
            aria-label="Cerrar ventana emergente"
          >
            <X size={18} />
          </button>
        </div>

        {/* Parte superior del modal: Datos clave sin fichas ni contenedores visibles */}
        <div className={estilos.seccionDetalles}>
          {/* Bloque 1: Tipo de equipo, Ubicación, Proveedor */}
          <div className={estilos.grupoEntidad}>
            <div className={estilos.itemDetalle}>
              <span className={estilos.etiquetaDato}>Tipo de equipo</span>
              <span className={estilos.valorDato} title={nombreTipo}>
                {nombreTipo}
              </span>
            </div>

            <div className={estilos.separadorVertical} />

            <div className={estilos.itemDetalle}>
              <span className={estilos.etiquetaDato}>Ubicación</span>
              <span className={estilos.valorDato} title={nombreUbicacion}>
                {nombreUbicacion}
              </span>
            </div>

            <div className={estilos.separadorVertical} />

            <div className={estilos.itemDetalle}>
              <span className={estilos.etiquetaDato}>Proveedor</span>
              <span className={estilos.valorDato} title={nombreProveedor}>
                {nombreProveedor}
              </span>
            </div>
          </div>

          {/* Separador entre datos de entidad y datos de fecha */}
          <div className={estilos.separadorHorizontal} />

          {/* Bloque 2: Fecha de compra, Fecha de garantía */}
          <div className={estilos.grupoFechas}>
            <div className={estilos.itemDetalle}>
              <span className={estilos.etiquetaDato}>Fecha de compra</span>
              <span className={estilos.valorDatoMono}>
                {equipo?.fechaCompra || '-'}
              </span>
            </div>

            <div className={estilos.separadorVertical} />

            <div className={estilos.itemDetalle}>
              <span className={estilos.etiquetaDato}>Fecha de garantía</span>
              <span
                className={`${estilos.valorDatoMono} ${
                  !esVigente && equipo?.fechaVencGarantia ? estilos.textoVencido : ''
                }`}
              >
                {fechaGarantiaTexto}
              </span>
            </div>
          </div>
        </div>

        {/* Sección media: Listado de Órdenes de Reparación asociadas */}
        <div className={estilos.seccionMedia}>
          <div className={estilos.seccionMediaCabecera}>
            <div className={estilos.seccionMediaTitulo}>
              <Wrench size={15} />
              <span>Órdenes de Reparación</span>
            </div>
            <span className={estilos.contadorBadge}>
              {listaOR.length} {listaOR.length === 1 ? 'orden' : 'órdenes'}
            </span>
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
              <span>Este equipo no tiene órdenes de reparación registradas.</span>
            </div>
          ) : (
            <div className={estilos.contenedorListaOR}>
              {listaOR.map((orden) => {
                const pClase = MAPA_PRIORIDAD_CLASE[orden.prioridad] || estilos.prioridadMedia;
                const pEtiqueta = MAPA_PRIORIDAD_OR[orden.prioridad] || 'Media';
                const eClase = MAPA_ESTADO_CLASE[orden.estado] || estilos.estadoAbierta;
                const eEtiqueta = MAPA_ESTADO_OR[orden.estado] || 'Abierta';
                const planTexto = orden.plmn_id
                  ? `Plan #${orden.plmn_id} (Preventivo)`
                  : 'Correctivo';
                const cantidadTareas = (orden.Linea_Tarea || []).filter((lt) => lt.LINTAR_activo).length;

                return (
                  <div key={orden.or_id} className={estilos.tarjetaOR}>
                    {/* Stub izquierdo estilo ticket */}
                    <div className={`${estilos.stubOR} ${pClase}`}>
                      <span className={estilos.stubEtiqueta}>ORDEN N.º</span>
                      <span className={estilos.stubNumero}>
                        {String(orden.or_id).padStart(3, '0')}
                      </span>
                      <span className={estilos.stubPrioridad}>{pEtiqueta}</span>
                    </div>

                    {/* Perforación visual */}
                    <div className={estilos.perforacionContenedor}>
                      <div className={estilos.perforacionLinea} />
                    </div>

                    {/* Cuerpo principal */}
                    <div className={estilos.cuerpoOR}>
                      <div className={estilos.cabeceraOR}>
                        <span className={estilos.tipoMantenimiento}>{planTexto}</span>
                        <span className={`${estilos.badgeEstado} ${eClase}`}>
                          {eEtiqueta}
                        </span>
                      </div>

                      <div className={estilos.descripcionOR} title={orden.descripcion}>
                        {orden.descripcion || 'Sin descripción'}
                      </div>

                      <div className={estilos.fechaOR}>
                        Alta: {formatoFecha(orden.fecha_alta)}
                        {cantidadTareas > 0 && ` • ${cantidadTareas} ${cantidadTareas === 1 ? 'tarea' : 'tareas'}`}
                      </div>
                    </div>

                    {/* Extremo derecho: Botón BookOpenText para ver detalle sin salir del modal */}
                    <div className={estilos.accionOR}>
                      <button
                        type="button"
                        className={estilos.botonDetalleOR}
                        onClick={() => setOrdenDetalleSeleccionada(orden)}
                        title={`Ver detalles de la Orden de Reparación #${orden.or_id}`}
                        aria-label={`Ver detalles de la Orden de Reparación #${orden.or_id}`}
                      >
                        <BookOpenText size={17} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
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

      {/* Modal de detalle de orden de reparación: permanece dentro de ModalDetallesEquipo */}
      <ModalTareasOR
        estaAbierto={ordenDetalleSeleccionada !== null}
        alCerrar={() => setOrdenDetalleSeleccionada(null)}
        orden={ordenDetalleSeleccionada}
        tecnicos={listaTecnicos}
        tareasGenericas={listaTareasGenericas}
        alCambiarEstado={cambiarEstadoOR}
        estaCambiandoEstado={estaCambiandoEstado}
      />
    </>
  );
};

export default ModalDetallesEquipo;

