import React from "react";
import { Monitor, Trash2, Edit2 } from "lucide-react";
import estilos from "../../../components/TarjetaOR.module.css";
import { Avatar } from "../../../components/Avatar";
import type { OR, PrioridadOR, EstadoOR } from "../../../types/or";

interface PropiedadesTarjetaOR {
  orden: OR;
  tarjetaInactiva?: boolean;
  alEliminar: (orden: OR) => void;
  alEditar?: (orden: OR) => void;
  alHacerClic: (orden: OR) => void;
}

interface PropiedadesAccionesOR {
  editarDisponible: boolean;
  inhabilitarDisponible: boolean;
  tituloEditar: string;
  tituloInhabilitar: string;
  alEditar?: () => void;
  alInhabilitar?: () => void;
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
  4: { etiqueta: "Pendiente", clase: estilos.estadoPendiente },
  5: { etiqueta: "Revisión", clase: estilos.estadoRevision },
};

export const AccionesOR: React.FC<PropiedadesAccionesOR> = ({
  editarDisponible,
  inhabilitarDisponible,
  tituloEditar,
  tituloInhabilitar,
  alEditar,
  alInhabilitar,
}) => (
  <div className={estilos.acciones}>
    <button
      type="button"
      className={`${estilos.botonAccion} ${estilos.botonEditar}`}
      onClick={(evento) => {
        evento.stopPropagation();
        if (editarDisponible) alEditar?.();
      }}
      title={tituloEditar}
      aria-label={tituloEditar}
      disabled={!editarDisponible}
    >
      <Edit2 size={14} />
    </button>
    <button
      type="button"
      className={`${estilos.botonAccion} ${estilos.botonEliminar}`}
      onClick={(evento) => {
        evento.stopPropagation();
        if (inhabilitarDisponible) alInhabilitar?.();
      }}
      title={tituloInhabilitar}
      aria-label={tituloInhabilitar}
      disabled={!inhabilitarDisponible}
    >
      <Trash2 size={14} />
    </button>
  </div>
);

export const TarjetaOR: React.FC<PropiedadesTarjetaOR> = ({
  orden,
  tarjetaInactiva = false,
  alEliminar,
  alEditar,
  alHacerClic,
}) => {
  // Configuración según datos
  const pMeta = MAPA_PRIORIDAD[orden.prioridad as PrioridadOR] || MAPA_PRIORIDAD[1];
  const eMeta = MAPA_ESTADO[orden.estado as EstadoOR] || MAPA_ESTADO[0];
  
  // Asumimos un icono genérico por ahora, ya que la BDD no guarda tipo de equipo
  const TipoIcon = Monitor;
  
  // Plan
  const esPreventivo = Boolean(orden.plmn_id);
  const planLabel = esPreventivo ? "Preventivo" : "Correctivo";
  const estiloStub = esPreventivo ? estilos.stubPreventivo : pMeta.clase;
  
  // Formateo de fechas
  const formatoFecha = (f?: string | null) => {
    if (!f) return null;
    const fecha = new Date(f.includes("T") ? f : `${f}T12:00:00`);
    return fecha.toLocaleDateString("es-AR", {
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

  // Extraer asignados para los avatares
  const asignadosUnicos: { id: string; nombre: string; tipo: "tecnico" | "empresa"; urlFoto: string | null }[] = [];
  tareasActivas.forEach((t) => {
    if (t.TEC_LEG) {
      if (!asignadosUnicos.some(a => a.id === `TEC_${t.TEC_LEG}`)) {
        const nombreTec = t.Tecnico?.TEC_nya || `Técnico #${t.TEC_LEG}`;
        asignadosUnicos.push({
          id: `TEC_${t.TEC_LEG}`,
          nombre: nombreTec,
          tipo: "tecnico",
          urlFoto: t.Tecnico?.url_foto ?? null,
        });
      }
    } else if (t.EMPEX_CUIT) {
      if (!asignadosUnicos.some(a => a.id === `EMP_${t.EMPEX_CUIT}`)) {
        const empexObj = t.Empresa_Externa;
        let nombreEmp = `Empresa Externa`;
        if (empexObj) {
          const extraido = Array.isArray(empexObj) ? empexObj[0]?.EMPEX_nombre : empexObj.EMPEX_nombre;
          if (extraido) nombreEmp = extraido;
        }
        
        asignadosUnicos.push({
          id: `EMP_${t.EMPEX_CUIT}`,
          nombre: nombreEmp,
          tipo: "empresa",
          urlFoto: null,
        });
      }
    }
  });

  const asignadosFull = asignadosUnicos.map((asig) => {
    const initials = asig.nombre.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();
    return { ...asig, initials };
  });

  // HU-50: Las órdenes de planes preventivos no se pueden cancelar según regla de negocio
  const esPreventiva = Boolean(orden.plmn_id);
  const puedeCancelar = !esPreventiva && orden.estado !== 1 && orden.estado !== 3 && orden.estado !== 5;
  let motivoInhabilitar = "Cancelar orden de reparación";
  if (esPreventiva) {
    motivoInhabilitar = "Las órdenes de planes preventivos no se pueden cancelar";
  } else if (orden.estado === 3) {
    motivoInhabilitar = "La orden ya está cancelada";
  } else if (orden.estado === 1) {
    motivoInhabilitar = "La orden ya está cerrada";
  } else if (orden.estado === 5) {
    motivoInhabilitar = "La orden está en revisión de finalización";
  }

  // Todas las ORs que no estén cerradas (1), canceladas (3) o en revisión (5), se pueden editar
  const puedeEditar = orden.estado !== 1 && orden.estado !== 3 && orden.estado !== 5;

  // HU-49: edición habilitada para ORs correctivas; preventivas usan su propio flujo
  const editarDisponible = puedeEditar && Boolean(alEditar);
  const inhabilitarDisponible = puedeCancelar;

  const tituloEditar = !puedeEditar
    ? (orden.estado === 1
        ? "No se puede editar una orden cerrada"
        : orden.estado === 3
          ? "No se puede editar una orden cancelada"
          : "La orden está en revisión de finalización")
    : (esPreventiva ? "Editar orden preventiva (asignar tareas)" : "Editar orden de reparación");
  const tituloInhabilitar = motivoInhabilitar;

  return (
    <div
      className={`${estilos.tarjeta} ${estilos.tarjetaOR} ${tarjetaInactiva ? estilos.tarjetaInactiva : ""} ${orden.plmn_id ? estilos.tarjetaPreventivo : ""}`}
      onClick={() => alHacerClic(orden)}
    >
      {/* Stub / Sección izquierda */}
      <div className={`${estilos.stub} ${estiloStub}`}>
        <div className={estilos.stubEtiqueta}>ORDEN N.º</div>
        <div className={estilos.stubNumero}>
          {String(orden.or_id).padStart(3, "0")}
        </div>
        {orden.plmn_id ? (
          <div className={estilos.stubPlan} title={`Plan preventivo #${orden.plmn_id}`}>
            Plan #{orden.plmn_id}
          </div>
        ) : (
          <div className={estilos.stubPrioridad}>
            {pMeta.etiqueta}
          </div>
        )}
        <div className={`${estilos.badgeEstado} ${estilos.badgeEstadoStubMovil} ${eMeta.clase}`}>
          {eMeta.etiqueta}
        </div>
      </div>

      {/* Perforación visual */}
      <div className={estilos.perforacionContenedor}>
        <div className={estilos.perforacionLinea} />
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
          {orden.fecha_programada && (
            <div className={estilos.bloqueDetalle}>
              <div className={estilos.etiquetaDetalle}>PROGRAMADA</div>
              <div className={estilos.valorMono}>{formatoFecha(orden.fecha_programada)}</div>
            </div>
          )}
          <div className={estilos.bloqueDetalle}>
            <div className={estilos.etiquetaDetalle}>FIN</div>
            <div className={`${orden.fecha_fin ? estilos.valorMono : estilos.valorIncompleto}`}>
              {formatoFecha(orden.fecha_fin) || "En curso"}
            </div>
          </div>

          <div className={estilos.progresoYAsignados}>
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

            {/* Asignados (Avatares) */}
            {asignadosFull.length > 0 && (
              <div className={estilos.avatarList}>
                {asignadosFull.map((a, i) => (
                  <div key={i} className={estilos.avatarWrapper}>
                    <Avatar initials={a.initials} size={28} tipo={a.tipo} title={a.nombre} urlImagen={a.urlFoto} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <AccionesOR
            editarDisponible={editarDisponible}
            inhabilitarDisponible={inhabilitarDisponible}
            tituloEditar={tituloEditar}
            tituloInhabilitar={tituloInhabilitar}
            alEditar={() => alEditar?.(orden)}
            alInhabilitar={() => alEliminar(orden)}
          />
        </div>
      </div>
    </div>
  );
};
