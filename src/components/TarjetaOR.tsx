import React from "react";
import { Monitor, Trash2, Edit2 } from "lucide-react";
import estilos from "./TarjetaOR.module.css";
import type { OR, PrioridadOR, EstadoOR } from "../types/or";

interface PropiedadesTarjetaOR {
  orden: OR;
  alEliminar: (orden: OR) => void;
  alHacerClic: (orden: OR) => void;
}

const MAPA_PRIORIDAD = {
  0: { etiqueta: "Baja", clase: estilos.prioridadBaja },
  1: { etiqueta: "Media", clase: estilos.prioridadMedia },
  2: { etiqueta: "Alta", clase: estilos.prioridadAlta },
};

const MAPA_ESTADO = {
  0: { etiqueta: "Abierta", clase: estilos.estadoAbierta },
  1: { etiqueta: "Cerrada", clase: estilos.estadoCerrada },
  2: { etiqueta: "Suspendida", clase: estilos.estadoSuspendida },
  3: { etiqueta: "Cancelada", clase: estilos.estadoCancelada },
};

export const TarjetaOR: React.FC<PropiedadesTarjetaOR> = ({
  orden,
  alEliminar,
  alHacerClic,
}) => {
  // Configuración según datos
  const pMeta = MAPA_PRIORIDAD[orden.prioridad as PrioridadOR] || MAPA_PRIORIDAD[1];
  const eMeta = MAPA_ESTADO[orden.estado as EstadoOR] || MAPA_ESTADO[0];
  
  // Asumimos un icono genérico por ahora, ya que la BDD no guarda tipo de equipo
  const TipoIcon = Monitor;
  
  // Plan
  const planLabel = orden.plmn_id ? `Plan #${orden.plmn_id} (Preventivo)` : "Correctivo";
  
  // Formateo de fechas
  const formatoFecha = (f?: string | null) => {
    if (!f) return null;
    return new Date(f).toLocaleDateString("es-AR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    });
  };

  // Estos datos se calculan con el JOIN de Linea_Tarea
  const tareasActivas = orden.Linea_Tarea?.filter(lt => lt.LINTAR_activo) || [];
  const tareasTotal = tareasActivas.length;
  const tareasHechas = tareasActivas.filter(lt => lt.LINTAR_estado === 3).length; // 3 = Completada
  const progressPct = tareasTotal ? Math.round((tareasHechas / tareasTotal) * 100) : 0;

  return (
    <div className={estilos.tarjeta} onClick={() => alHacerClic(orden)}>
      {/* Stub / Sección izquierda */}
      <div className={`${estilos.stub} ${pMeta.clase}`}>
        <div className={estilos.stubEtiqueta}>ORDEN N.º</div>
        <div className={estilos.stubNumero}>
          {String(orden.or_id).padStart(3, "0")}
        </div>
        <div className={estilos.stubPrioridad}>
          {pMeta.etiqueta}
        </div>
      </div>

      {/* Perforación visual */}
      <div className={estilos.perforacionContenedor}>
        <div className={estilos.perforacionLinea} />
        <div className={estilos.perforacionHoyoArriba} />
        <div className={estilos.perforacionHoyoAbajo} />
      </div>

      {/* Cuerpo principal */}
      <div className={estilos.cuerpo}>
        <div className={estilos.cabecera}>
          <div className={estilos.infoPrincipal}>
            <div className={estilos.tipoEquipo}>
              <TipoIcon size={12} strokeWidth={2} />
              {orden.eqp_tipo_nombre.toUpperCase()}
            </div>
            <h3 className={estilos.tituloEquipo}>{orden.eqp_nombre}</h3>
          </div>
          <div className={`${estilos.badgeEstado} ${eMeta.clase}`}>
            {orden.estado === 0 && <span className={estilos.puntoLatente} />}
            {eMeta.etiqueta}
          </div>
        </div>

        <div className={estilos.detalles}>
          <div className={estilos.bloqueDetalle}>
            <div className={estilos.etiquetaDetalle}>MANTENIMIENTO</div>
            <div className={estilos.valorDetalle}>{planLabel}</div>
          </div>
          <div className={estilos.bloqueDetalle}>
            <div className={estilos.etiquetaDetalle}>ALTA</div>
            <div className={estilos.valorMono}>{formatoFecha(orden.fecha_alta) || "-"}</div>
          </div>
          <div className={estilos.bloqueDetalle}>
            <div className={estilos.etiquetaDetalle}>FIN</div>
            <div className={`${orden.fecha_fin ? estilos.valorMono : estilos.valorIncompleto}`}>
              {formatoFecha(orden.fecha_fin) || "En curso"}
            </div>
          </div>

          {/* Progreso */}
          <div className={estilos.progresoContenedor}>
            <div className={estilos.progresoCabecera}>
              <span>TAREAS</span>
              <span>{tareasHechas}/{tareasTotal}</span>
            </div>
            <div className={estilos.barraFondo}>
              <div className={estilos.barraLlena} style={{ width: `${progressPct}%` }} />
            </div>
          </div>

          <div className={estilos.acciones}>
            <button
              className={`${estilos.botonAccion} ${estilos.botonEditar}`}
              onClick={(e) => {
                e.stopPropagation();
                // TODO: Implementar edición
              }}
              title="Editar (Próximamente)"
              disabled
            >
              <Edit2 size={14} />
            </button>
            <button
              className={`${estilos.botonAccion} ${estilos.botonEliminar}`}
              onClick={(e) => {
                e.stopPropagation();
                alEliminar(orden);
              }}
              title="Inhabilitar"
            >
              <Trash2 size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
