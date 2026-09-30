import React, { useState, useEffect, useMemo } from 'react';
import {
  BookOpenText,
  X,
  Layers,
  MapPin,
  Truck,
  CalendarDays,
  ShieldAlert,
  ArrowBigRight,
  Wrench,
} from 'lucide-react';
import { Modal } from '../../components/Modal';
import { BotonAccion } from '../../components/BotonAccion';
import { Equipo } from '../../types/equipo';
import { TipoEquipo } from '../../types/tipoEquipo';
import { Proveedor } from '../../types/proveedor';
import { Ubicacion } from '../../types/ubicacion';
import { OR, PrioridadOR, EstadoOR, MAPA_ESTADO_OR, MAPA_PRIORIDAD_OR } from '../../types/or';
import { supabaseCliente } from '../../lib/supabaseCliente';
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
  alNavegarAOR,
  alCerrar,
}) => {
  const [listaOR, setListaOR] = useState<OR[]>([]);
  const [estaCargandoOR, setEstaCargandoOR] = useState<boolean>(false);
  const [errorOR, setErrorOR] = useState<string | null>(null);

  // Cargar órdenes de reparación asociadas al equipo al abrir el modal
  useEffect(() => {
    if (!estaAbierto || !equipo) {
      setListaOR([]);
      return;
    }

    let cancelado = false;
    const cargarORsEquipo = async () => {
      setEstaCargandoOR(true);
      setErrorOR(null);

      try {
        const { data, error } = await supabaseCliente
          .from('OR')
          .select(
            '*, Linea_Tarea(LINTAR_estado, LINTAR_activo, TEC_LEG, EMPEX_CUIT, Tecnico(TEC_nya), Empresa_Externa(EMPEX_nombre))'
          )
          .eq('EQUIPO_ID', equipo.id)
          .eq('OR_activo', true)
          .order('OR_ID', { ascending: false });

        if (error) {
          throw new Error(error.message);
        }

        if (!cancelado) {
          const mapeadas: OR[] = (data || []).map((registro: any) => ({
            or_id: String(registro.OR_ID),
            plmn_id: registro.PLMNTPR_ID ? String(registro.PLMNTPR_ID) : '',
            eqp_id: String(registro.EQUIPO_ID),
            eqp_nombre: equipo.nombre,
            eqp_tipo_nombre: '',
            descripcion: registro.OR_descripcion || '',
            estado: (registro.OR_estado ?? 0) as EstadoOR,
            prioridad: (registro.OR_prioridad ?? 1) as PrioridadOR,
            fecha_alta: registro.OR_fecha_alta || '',
            fecha_fin: registro.OR_fecha_fin || null,
            activo: registro.OR_activo ?? true,
            Linea_Tarea: registro.Linea_Tarea || [],
          }));
          setListaOR(mapeadas);
        }
      } catch (err: unknown) {
        if (!cancelado) {
          const msg =
            err instanceof Error ? err.message : 'Error al consultar órdenes de reparación.';
          setErrorOR(msg);
          console.error(msg);
        }
      } finally {
        if (!cancelado) {
          setEstaCargandoOR(false);
        }
      }
    };

    cargarORsEquipo();

    return () => {
      cancelado = true;
    };
  }, [estaAbierto, equipo]);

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

  const IconoTipo =
    tipoEncontrado?.icono && MAPA_ICONOS[tipoEncontrado.icono]
      ? MAPA_ICONOS[tipoEncontrado.icono]
      : Layers;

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

  const manejarIrAOR = (orId: string) => {
    alCerrar();
    sessionStorage.setItem('prisma_or_abrir', orId);
    if (alNavegarAOR) {
      alNavegarAOR(orId);
    }
  };

  return (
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

      {/* Parte superior del modal: Datos clave en dos hileras (3 y 2 elementos) */}
      <div className={estilos.contenedorSuperior}>
        {/* Hilera 1: Tipo de equipo, Ubicación, Proveedor */}
        <div className={estilos.hileraTres}>
          <div className={estilos.tarjetaDato}>
            <span className={estilos.etiquetaDato}>
              <IconoTipo size={12} />
              Tipo de equipo
            </span>
            <span className={estilos.valorDato} title={nombreTipo}>
              {nombreTipo}
            </span>
          </div>

          <div className={estilos.tarjetaDato}>
            <span className={estilos.etiquetaDato}>
              <MapPin size={12} />
              Ubicación
            </span>
            <span className={estilos.valorDato} title={nombreUbicacion}>
              {nombreUbicacion}
            </span>
          </div>

          <div className={estilos.tarjetaDato}>
            <span className={estilos.etiquetaDato}>
              <Truck size={12} />
              Proveedor
            </span>
            <span className={estilos.valorDato} title={nombreProveedor}>
              {nombreProveedor}
            </span>
          </div>
        </div>

        {/* Hilera 2: Fecha de compra, Fecha de garantía */}
        <div className={estilos.hileraDos}>
          <div className={estilos.tarjetaDato}>
            <span className={estilos.etiquetaDato}>
              <CalendarDays size={12} />
              Fecha de compra
            </span>
            <span className={estilos.valorDatoMono}>
              {equipo?.fechaCompra || '-'}
            </span>
          </div>

          <div className={estilos.tarjetaDato}>
            <span className={estilos.etiquetaDato}>
              <ShieldAlert size={12} />
              Fecha de garantía
            </span>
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

                  {/* Extremo derecho: Botón flecha ArrowBigRight */}
                  <div className={estilos.accionOR}>
                    <button
                      type="button"
                      className={estilos.botonIrOR}
                      onClick={() => manejarIrAOR(orden.or_id)}
                      title={`Ir a la Orden de Reparación #${orden.or_id}`}
                      aria-label={`Ir a la Orden de Reparación #${orden.or_id}`}
                    >
                      <ArrowBigRight size={18} />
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
  );
};

export default ModalDetallesEquipo;
