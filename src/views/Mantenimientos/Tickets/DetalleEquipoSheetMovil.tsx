import React, { useEffect, useState } from 'react';
import {
  X,
  MapPin,
  Laptop,
  ShieldCheck,
  ShieldAlert,
  Calendar,
  Wrench,
  CheckCircle2,
  Plus,
  Loader2,
  User,
  Clock,
} from 'lucide-react';
import type { Equipo } from '../../../types/equipo';
import type { TipoEquipo } from '../../../types/tipoEquipo';
import type { Ubicacion } from '../../../types/ubicacion';
import { supabaseCliente } from '../../../lib/supabaseCliente';
import {
  obtenerIconoTipoEquipo,
  fechaHoraFormato,
  padNumeroTicket,
} from './utilsTickets';
import estilos from './DetalleEquipoSheetMovil.module.css';

export interface PropiedadesDetalleEquipoSheetMovil {
  estaAbierto: boolean;
  alCerrar: () => void;
  equipo: Equipo | null;
  tipoEquipo?: TipoEquipo | null;
  ubicacion?: Ubicacion | null;
  alCrearTicket: (equipo: Equipo) => void;
}

interface ORResumenMovil {
  id: number;
  descripcion: string;
  estado: number;
  fechaAlta: string;
  prioridad: number;
  tecnicoNya?: string;
  empexNombre?: string;
}

interface FilaORBD {
  OR_ID: number;
  EQUIPO_ID: number;
  OR_descripcion?: string | null;
  OR_estado?: number | null;
  OR_prioridad?: number | null;
  OR_fecha_alta?: string | null;
  Linea_Tarea?: Array<{
    LINTAR_estado?: number;
    LINTAR_activo?: boolean;
    Tecnico?: { TEC_nya: string } | Array<{ TEC_nya: string }> | null;
    Empresa_Externa?: { EMPEX_nombre: string } | Array<{ EMPEX_nombre: string }> | null;
  }>;
}

export const DetalleEquipoSheetMovil: React.FC<PropiedadesDetalleEquipoSheetMovil> = ({
  estaAbierto,
  alCerrar,
  equipo,
  tipoEquipo,
  ubicacion,
  alCrearTicket,
}) => {
  const [ordenesActivas, setOrdenesActivas] = useState<ORResumenMovil[]>([]);
  const [cargandoOR, setCargandoOR] = useState<boolean>(false);

  useEffect(() => {
    if (!estaAbierto || !equipo) {
      setOrdenesActivas([]);
      return;
    }

    let cancelado = false;
    const cargarOrdenes = async () => {
      setCargandoOR(true);
      try {
        const { data, error } = await supabaseCliente
          .from('OR')
          .select(`
            OR_ID,
            EQUIPO_ID,
            OR_descripcion,
            OR_estado,
            OR_prioridad,
            OR_fecha_alta,
            Linea_Tarea (
              LINTAR_estado,
              LINTAR_activo,
              Tecnico (
                TEC_nya
              ),
              Empresa_Externa (
                EMPEX_nombre
              )
            )
          `)
          .eq('EQUIPO_ID', equipo.id)
          .order('OR_ID', { ascending: false });

        if (cancelado) return;
        if (error) throw error;

        const filas = (data as unknown as FilaORBD[]) || [];
        // Filtramos las órdenes actualmente activas (0: Abierta/En curso, 2: Suspendida, 4: Pendiente)
        const mapeadas: ORResumenMovil[] = filas
          .filter((f) => f.OR_estado !== 1 && f.OR_estado !== 3)
          .map((f) => {
            let tecnicoNya: string | undefined;
            let empexNombre: string | undefined;

            if (f.Linea_Tarea && f.Linea_Tarea.length > 0) {
              const primeraLinea = f.Linea_Tarea[0];
              const tecObj = Array.isArray(primeraLinea.Tecnico)
                ? primeraLinea.Tecnico[0]
                : primeraLinea.Tecnico;
              if (tecObj?.TEC_nya) tecnicoNya = tecObj.TEC_nya;

              const empObj = Array.isArray(primeraLinea.Empresa_Externa)
                ? primeraLinea.Empresa_Externa[0]
                : primeraLinea.Empresa_Externa;
              if (empObj?.EMPEX_nombre) empexNombre = empObj.EMPEX_nombre;
            }

            return {
              id: f.OR_ID,
              descripcion: f.OR_descripcion || 'Sin descripción detallada.',
              estado: f.OR_estado ?? 0,
              fechaAlta: f.OR_fecha_alta || new Date().toISOString(),
              prioridad: f.OR_prioridad ?? 1,
              tecnicoNya,
              empexNombre,
            };
          });

        setOrdenesActivas(mapeadas);
      } catch {
        if (!cancelado) setOrdenesActivas([]);
      } finally {
        if (!cancelado) setCargandoOR(false);
      }
    };

    void cargarOrdenes();
    return () => {
      cancelado = true;
    };
  }, [estaAbierto, equipo]);

  if (!estaAbierto || !equipo) return null;

  const nombreTipo = tipoEquipo?.nombre || 'Equipo';
  const IconoTipo = obtenerIconoTipoEquipo(nombreTipo);

  const ubicacionTexto = ubicacion
    ? [
        ubicacion.nombreEdificio,
        ubicacion.piso !== undefined ? `Piso ${ubicacion.piso}` : null,
        ubicacion.oficina ? `Of. ${ubicacion.oficina}` : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Sin ubicación asignada';

  // Chip de estado del equipo
  const renderizarChipEstadoEquipo = () => {
    switch (equipo.estado) {
      case 0:
        return (
          <span className={`${estilos.chipEstado} ${estilos.estadoFuncional}`}>
            Funcional
          </span>
        );
      case 1:
        return (
          <span className={`${estilos.chipEstado} ${estilos.estadoEnMantenimiento}`}>
            En mantenimiento
          </span>
        );
      case 2:
        return (
          <span className={`${estilos.chipEstado} ${estilos.estadoFueraServicio}`}>
            Fuera de servicio
          </span>
        );
      case 3:
      default:
        return <span className={`${estilos.chipEstado} ${estilos.estadoRetirado}`}>Retirado</span>;
    }
  };

  // Badge de estado de la OR
  const renderizarBadgeEstadoOR = (estado: number) => {
    switch (estado) {
      case 0:
        return <span className={estilos.badgeEstadoOR}>Abierta</span>;
      case 2:
        return (
          <span className={`${estilos.badgeEstadoOR} ${estilos.badgeEstadoSuspendida}`}>
            Suspendida
          </span>
        );
      case 4:
      default:
        return <span className={estilos.badgeEstadoOR}>Pendiente</span>;
    }
  };

  // Garantía
  const garantiaInfo = (() => {
    if (!equipo.fechaVencGarantia) return null;
    const fVenc = new Date(`${equipo.fechaVencGarantia}T00:00:00`);
    const hoy = new Date(new Date().setHours(0, 0, 0, 0));
    const esVigente = fVenc >= hoy;
    return {
      vigente: esVigente,
      fecha: fVenc.toLocaleDateString('es-AR'),
    };
  })();

  return (
    <div className={estilos.overlaySheet} onClick={alCerrar} role="dialog" aria-modal="true">
      <div className={estilos.contenedorSheet} onClick={(e) => e.stopPropagation()}>
        {/* Manija táctil */}
        <div className={estilos.manijaArrastreContenedor}>
          <div className={estilos.manijaArrastre} />
        </div>

        {/* Cabecera */}
        <div className={estilos.cabeceraSheet}>
          <div>
            <div className={estilos.kicker}>CONSULTA DE EQUIPO</div>
            <h2 className={estilos.titulo} title={equipo.nombre}>
              {equipo.nombre}
            </h2>
          </div>
          <button
            type="button"
            className={estilos.botonCerrar}
            onClick={alCerrar}
            aria-label="Cerrar detalles del equipo"
          >
            <X size={18} />
          </button>
        </div>

        {/* Contenido scrolleable */}
        <div className={estilos.cuerpoScroll}>
          {/* Fila de chips superiores */}
          <div className={estilos.filaChipsSuperiores}>
            <span className={estilos.chipTipo}>
              <IconoTipo size={13} />
              <span>{nombreTipo}</span>
            </span>

            <span className={estilos.chipCodigo}>
              EQP #{padNumeroTicket(equipo.id)}
            </span>

            {renderizarChipEstadoEquipo()}
          </div>

          {/* Grilla de datos clave del equipo */}
          <div className={estilos.grillaInfoEquipo}>
            <div className={`${estilos.tarjetaInfo} ${estilos.tarjetaInfoAnchoCompleto}`}>
              <div className={estilos.iconoInfoWrapper}>
                <MapPin size={17} />
              </div>
              <div className={contenidoInfoStyle()}>
                <div className={estilos.labelInfo}>UBICACIÓN</div>
                <div className={estilos.valorInfo}>{ubicacionTexto}</div>
              </div>
            </div>

            <div className={estilos.tarjetaInfo}>
              <div className={estilos.iconoInfoWrapper}>
                <Laptop size={16} />
              </div>
              <div className={contenidoInfoStyle()}>
                <div className={estilos.labelInfo}>MARCA Y MODELO</div>
                <div className={estilos.valorInfo}>
                  {equipo.marca || '—'}
                </div>
                {equipo.modelo && (
                  <div className={estilos.subvalorInfo}>{equipo.modelo}</div>
                )}
              </div>
            </div>

            <div className={estilos.tarjetaInfo}>
              <div className={estilos.iconoInfoWrapper}>
                {garantiaInfo ? (
                  garantiaInfo.vigente ? (
                    <ShieldCheck size={16} color="var(--color-primario-brillante, #4fa89f)" />
                  ) : (
                    <ShieldAlert size={16} color="var(--color-texto-atenuado)" />
                  )
                ) : (
                  <Calendar size={16} />
                )}
              </div>
              <div className={contenidoInfoStyle()}>
                <div className={estilos.labelInfo}>GARANTÍA</div>
                <div className={estilos.valorInfo}>
                  {garantiaInfo
                    ? garantiaInfo.vigente
                      ? 'Vigente'
                      : 'Vencida'
                    : 'Sin registro'}
                </div>
                {garantiaInfo && (
                  <div className={estilos.subvalorInfo}>Hasta {garantiaInfo.fecha}</div>
                )}
              </div>
            </div>
          </div>

          {/* Historial de Órdenes de Reparación Activas */}
          <div className={estilos.seccionOR}>
            <div className={estilos.cabeceraSeccionOR}>
              <div className={estilos.tituloSeccionOR}>
                <Wrench size={13} />
                <span>ÓRDENES EN CURSO</span>
              </div>
              <span
                className={`${estilos.badgeContadorOR} ${
                  ordenesActivas.length > 0 ? estilos.contadorActivo : estilos.contadorCero
                }`}
              >
                {cargandoOR ? '...' : `${ordenesActivas.length} activa${ordenesActivas.length !== 1 ? 's' : ''}`}
              </span>
            </div>

            {cargandoOR ? (
              <div className={estilos.cargandoContenedor}>
                <Loader2 size={16} className="spin" />
                <span>Consultando reparaciones en curso...</span>
              </div>
            ) : ordenesActivas.length > 0 ? (
              <div className={estilos.listaOR}>
                {ordenesActivas.map((orden) => (
                  <div key={orden.id} className={estilos.tarjetaOR}>
                    <div className={estilos.cabeceraTarjetaOR}>
                      <span className={estilos.numeroOR}>
                        OR #{padNumeroTicket(orden.id)}
                      </span>
                      {renderizarBadgeEstadoOR(orden.estado)}
                    </div>

                    <div className={estilos.descripcionOR}>
                      {orden.descripcion}
                    </div>

                    <div className={estilos.metaOR}>
                      <div className={estilos.itemMetaOR}>
                        <Clock size={12} />
                        <span>{fechaHoraFormato(orden.fechaAlta)}</span>
                      </div>

                      {(orden.tecnicoNya || orden.empexNombre) && (
                        <div className={estilos.itemMetaOR}>
                          <User size={12} />
                          <span>{orden.tecnicoNya || orden.empexNombre}</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className={estilos.estadoVacioOR}>
                <div className={estilos.iconoVacioORWrapper}>
                  <CheckCircle2 size={20} />
                </div>
                <div>
                  <div className={estilos.tituloVacioOR}>Sin reparaciones activas</div>
                  <div className={estilos.subtituloVacioOR}>
                    Este equipo no tiene órdenes de reparación en curso actualmente.
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Pie con botón de crear ticket */}
        <div className={estilos.pieSheet}>
          {(() => {
            const noDisponible = !equipo || equipo.activo === false || equipo.estado === 2 || equipo.estado === 3;
            const motivoNoDisponible = !equipo
              ? undefined
              : equipo.activo === false
              ? 'No disponible (Equipo inactivo)'
              : equipo.estado === 2
              ? 'No disponible (Equipo fuera de servicio)'
              : equipo.estado === 3
              ? 'No disponible (Equipo retirado)'
              : undefined;

            const tooltip = !equipo
              ? undefined
              : equipo.activo === false
              ? 'No se puede crear un ticket para un equipo inhabilitado'
              : equipo.estado === 2
              ? 'No se pueden levantar tickets sobre un equipo fuera de servicio'
              : equipo.estado === 3
              ? 'No se pueden levantar tickets sobre un equipo retirado'
              : 'Crear ticket para este equipo';

            return (
              <button
                type="button"
                className={`${estilos.botonCrearTicket} ${noDisponible ? estilos.botonDeshabilitado : ''}`}
                disabled={noDisponible}
                onClick={() => {
                  if (!noDisponible) alCrearTicket(equipo);
                }}
                title={tooltip}
              >
                <Plus size={18} strokeWidth={2.4} />
                <span>{motivoNoDisponible || 'Crear ticket para este equipo'}</span>
              </button>
            );
          })()}
        </div>
      </div>
    </div>
  );
};

function contenidoInfoStyle(): string {
  return estilos.contenidoInfo;
}

export default DetalleEquipoSheetMovil;
