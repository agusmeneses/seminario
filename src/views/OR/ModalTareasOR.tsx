import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  ListTodo,
  User,
  Calendar,
  Plus,
  Trash2,
  X,
  Wrench,
  ChevronDown,
  Clock,
  Activity,
  Lock,
} from "lucide-react";
import { Modal } from "../../components/Modal";
import {
  OR,
  EstadoLineaTarea,
  MAPA_ESTADO_OR,
  MAPA_PRIORIDAD_OR,
  MAPA_ESTADO_LINEA_TAREA,
} from "../../types/or";
import { LineaTareaTabla } from "../../types/database";
import { TecnicoOpcion, TareaGenericaOpcion } from "./FormularioOR";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { useNotificacion } from "../../context/ContextoNotificacion";
import estilosModalForm from "../../components/ModalFormulario.module.css";
import estilos from "./ModalTareasOR.module.css";

interface PropiedadesModalTareasOR {
  estaAbierto: boolean;
  alCerrar: () => void;
  orden: OR | null;
  tecnicos: TecnicoOpcion[];
  tareasGenericas: TareaGenericaOpcion[];
}

export const ModalTareasOR: React.FC<PropiedadesModalTareasOR> = ({
  estaAbierto,
  alCerrar,
  orden,
  tecnicos,
  tareasGenericas,
}) => {
  const { mostrarNotificacion } = useNotificacion();

  // Estados de datos de tareas
  const [listaTareas, setListaTareas] = useState<LineaTareaTabla[]>([]);
  const [estaCargando, setEstaCargando] = useState<boolean>(false);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);

  // Estados del formulario para agregar nueva tarea
  const [nuevaTareaId, setNuevaTareaId] = useState<string>("");
  const [nuevoTecnicoLeg, setNuevoTecnicoLeg] = useState<string>("");
  const [nuevoEstadoTarea, setNuevoEstadoTarea] = useState<EstadoLineaTarea>(0);
  const [fechaIniEstimada, setFechaIniEstimada] = useState<string>("");
  const [fechaFinEstimada, setFechaFinEstimada] = useState<string>("");
  const [errorValidacion, setErrorValidacion] = useState<string | null>(null);

  // Control de dropdowns
  const [menuAbierto, setMenuAbierto] = useState<string | null>(null);
  const refDropdownTarea = useRef<HTMLDivElement>(null);
  const refDropdownTecnico = useRef<HTMLDivElement>(null);

  // Cargar tareas asociadas a la orden desde Supabase
  const cargarTareasDeOrden = useCallback(async () => {
    if (!orden) return;
    setEstaCargando(true);
    try {
      const { data, error } = await supabaseCliente
        .from("Linea_Tarea")
        .select("*")
        .eq("OR_ID", Number(orden.or_id))
        .eq("LINTAR_activo", true);

      if (error) throw new Error(error.message);

      setListaTareas((data as LineaTareaTabla[]) || []);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Error al cargar tareas.";
      console.error(msg);
    } finally {
      setEstaCargando(false);
    }
  }, [orden]);

  useEffect(() => {
    if (estaAbierto && orden) {
      cargarTareasDeOrden();
      setNuevaTareaId("");
      setNuevoTecnicoLeg("");
      setNuevoEstadoTarea(0);
      setFechaIniEstimada("");
      setFechaFinEstimada("");
      setErrorValidacion(null);
      setMenuAbierto(null);
    }
  }, [estaAbierto, orden, cargarTareasDeOrden]);

  // Cerrar menús desplegables al hacer clic fuera
  useEffect(() => {
    const manejarClicFuera = (evento: MouseEvent) => {
      const target = evento.target as Node;
      if (
        refDropdownTarea.current &&
        !refDropdownTarea.current.contains(target) &&
        refDropdownTecnico.current &&
        !refDropdownTecnico.current.contains(target)
      ) {
        setMenuAbierto(null);
      }
    };
    if (menuAbierto) {
      document.addEventListener("mousedown", manejarClicFuera);
    }
    return () => {
      document.removeEventListener("mousedown", manejarClicFuera);
    };
  }, [menuAbierto]);

  // Guardar nueva tarea en Supabase
  const manejarGuardarTarea = async () => {
    if (!orden) return;
    setErrorValidacion(null);

    if (!nuevaTareaId) {
      setErrorValidacion("Debe seleccionar una tarea genérica.");
      return;
    }
    if (!nuevoTecnicoLeg) {
      setErrorValidacion("Debe seleccionar un técnico asignado.");
      return;
    }

    if (fechaIniEstimada && fechaFinEstimada) {
      if (new Date(fechaFinEstimada) < new Date(fechaIniEstimada)) {
        setErrorValidacion("La fecha de fin no puede ser anterior a la de inicio.");
        return;
      }
    }

    setEstaGuardando(true);
    try {
      const tecnicoEncontrado = tecnicos.find(
        (t) => String(t.legajo) === nuevoTecnicoLeg
      );

      const nuevoRegistro = {
        OR_ID: Number(orden.or_id),
        TAR_ID: Number(nuevaTareaId),
        TEC_LEG: Number(nuevoTecnicoLeg),
        EMP_CUIT: tecnicoEncontrado?.cuitEmpresa || 20429945284,
        LINTAR_fecha_hr_ini_estimada: fechaIniEstimada
          ? new Date(fechaIniEstimada).toISOString()
          : null,
        LINTAR_fecha_hr_fin_estimada: fechaFinEstimada
          ? new Date(fechaFinEstimada).toISOString()
          : null,
        LINTAR_estado: nuevoEstadoTarea, // 0: Pendiente, 1: En curso, 2: Suspendida, 3: Completada
        LINTAR_activo: true,
      };

      const { data, error } = await supabaseCliente
        .from("Linea_Tarea")
        .insert([nuevoRegistro])
        .select();

      if (error) {
        throw new Error(`Error al insertar tarea: ${error.message}`);
      }

      if (data && data.length > 0) {
        setListaTareas((previas) => [...previas, data[0] as LineaTareaTabla]);
      } else {
        await cargarTareasDeOrden();
      }

      // Limpiar inputs del subformulario
      setNuevaTareaId("");
      setNuevoTecnicoLeg("");
      setNuevoEstadoTarea(0);
      setFechaIniEstimada("");
      setFechaFinEstimada("");
      mostrarNotificacion("Se agregó la tarea a la orden con éxito", "exito");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Error al registrar la tarea.";
      console.error(msg);
      mostrarNotificacion(msg, "error");
    } finally {
      setEstaGuardando(false);
    }
  };

  // Inhabilitar/quitar tarea de la orden en Supabase
  const manejarInhabilitarTarea = async (tarea: LineaTareaTabla) => {
    if (!orden) return;
    try {
      const query = supabaseCliente
        .from("Linea_Tarea")
        .update({ LINTAR_activo: false })
        .eq("OR_ID", Number(orden.or_id));

      const { error } = tarea.LINTAR_NRO
        ? await query.eq("LINTAR_NRO", tarea.LINTAR_NRO)
        : await query.eq("TAR_ID", tarea.TAR_ID);

      if (error) throw new Error(error.message);

      setListaTareas((previas) =>
        previas.filter((t) => t.LINTAR_NRO !== tarea.LINTAR_NRO)
      );

      mostrarNotificacion("Se quitó la tarea de la orden con éxito", "exito");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Error al quitar la tarea.";
      console.error(msg);
      mostrarNotificacion(msg, "error");
    }
  };

  // Renderizador de badge de estado para cada línea de tarea
  const renderizarBadgeEstadoTarea = (estado: EstadoLineaTarea) => {
    let clase = estilos.tareaEstadoPendiente;
    if (estado === 1) clase = estilos.tareaEstadoEnCurso;
    else if (estado === 2) clase = estilos.tareaEstadoSuspendida;
    else if (estado === 3) clase = estilos.tareaEstadoCompletada;

    const etiqueta = MAPA_ESTADO_LINEA_TAREA[estado] || "Pendiente";

    return (
      <span className={`${estilos.badgeEstadoTarea} ${clase}`}>
        {etiqueta}
      </span>
    );
  };

  if (!orden) return null;

  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      anchoMaximo="680px"
      ariaLabelledby="tituloModalTareas"
    >
      <div className={estilos.contenedorModal}>
        {/* Cabecera con información de la Orden */}
        <div className={estilos.cabecera}>
          <div className={estilos.cabeceraInfo}>
            <h2 id="tituloModalTareas" className={estilos.titulo}>
              <Wrench size={18} color="#3cc2c2" />
              <span>Orden de Reparación #{orden.or_id}</span>
            </h2>
            <div className={estilos.subtitulo}>
              <span>
                Equipo:{" "}
                <strong className={estilos.equipoDestacado}>
                  {orden.eqp_nombre}
                </strong>
              </span>
              <span>•</span>
              <span>Prioridad: {MAPA_PRIORIDAD_OR[orden.prioridad] || "Media"}</span>
              <span>•</span>
              <span>Estado: {MAPA_ESTADO_OR[orden.estado] || "Abierta"}</span>
            </div>
            {orden.descripcion && (
              <p className={estilos.descripcionOrden} title="Descripción de la orden">
                {orden.descripcion}
              </p>
            )}
          </div>
          <button
            type="button"
            className={estilosModalForm.botonCerrarModal || estilos.botonInhabilitarTarea}
            onClick={alCerrar}
            aria-label="Cerrar ventana de tareas"
          >
            <X size={18} />
          </button>
        </div>

        {/* Sección: Listado de tareas existentes en Supabase */}
        <div className={estilos.seccionListado}>
          <div className={estilos.cabeceraSeccion}>
            <div className={estilos.tituloSeccion}>
              <ListTodo size={15} color="#3cc2c2" />
              <span>Tareas Asignadas</span>
              <span className={estilos.contadorBadge}>
                {listaTareas.length}
              </span>
            </div>
          </div>

          {estaCargando ? (
            <div className={estilos.estadoVacio}>Cargando tareas registradas...</div>
          ) : listaTareas.length === 0 ? (
            <div className={estilos.estadoVacio}>
              No hay tareas asignadas a esta orden. Puedes añadir una a continuación.
            </div>
          ) : (
            <div className={estilos.listaTareas}>
              {listaTareas.map((tarea, idx) => {
                const nombreTarea =
                  tareasGenericas.find((t) => t.id === tarea.TAR_ID)
                    ?.nombre || `Tarea #${tarea.TAR_ID}`;
                const nombreTecnico =
                  tecnicos.find((tec) => tec.legajo === tarea.TEC_LEG)
                    ?.nombre || `Legajo #${tarea.TEC_LEG}`;

                return (
                  <div key={idx} className={estilos.tarjetaTarea}>
                    <div className={estilos.infoTarea}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <span className={estilos.nombreTarea}>{nombreTarea}</span>
                        {renderizarBadgeEstadoTarea(tarea.LINTAR_estado ?? 0)}
                      </div>
                      <div className={estilos.detallesTarea}>
                        <span className={estilos.datoTarea}>
                          <User size={12} /> {nombreTecnico}
                        </span>
                        {tarea.LINTAR_fecha_hr_ini_estimada && (
                          <span className={estilos.datoTarea}>
                            <Clock size={12} />
                            Inicio:{" "}
                            {new Date(
                              tarea.LINTAR_fecha_hr_ini_estimada
                            ).toLocaleString("es-AR", {
                              day: "2-digit",
                              month: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        )}
                        {tarea.LINTAR_fecha_hr_fin_estimada && (
                          <span className={estilos.datoTarea}>
                            <Clock size={12} />
                            Fin:{" "}
                            {new Date(
                              tarea.LINTAR_fecha_hr_fin_estimada
                            ).toLocaleString("es-AR", {
                              day: "2-digit",
                              month: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      className={estilos.botonInhabilitarTarea}
                      onClick={() => manejarInhabilitarTarea(tarea)}
                      title="Quitar tarea de la orden"
                      aria-label="Quitar tarea"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Sección: Cargar más tareas a la orden en Supabase */}
        <div className={estilos.seccionAgregar}>
          <div className={estilos.tituloSeccion}>
            <Plus size={14} color="#3cc2c2" />
            <span>Cargar Nueva Tarea</span>
          </div>

          <div className={estilos.filaInputs}>
            {/* Selector de Tarea Genérica */}
            <div
              ref={refDropdownTarea}
              className={estilosModalForm.contenedorSelectPersonalizado}
            >
              <button
                type="button"
                className={estilosModalForm.botonSelectPersonalizado}
                onClick={() =>
                  setMenuAbierto((prev) => (prev === "tarea" ? null : "tarea"))
                }
                disabled={estaGuardando}
              >
                <ListTodo
                  size={13}
                  className={estilosModalForm.iconoInputPersonalizado}
                />
                <span
                  className={`${estilosModalForm.textoSelectPersonalizado} ${
                    !nuevaTareaId ? estilosModalForm.textoPlaceholder : ""
                  }`}
                >
                  {tareasGenericas.find((t) => String(t.id) === nuevaTareaId)
                    ?.nombre || "Seleccionar tarea..."}
                </span>
                <ChevronDown
                  size={13}
                  className={`${estilosModalForm.dropdownIconPersonalizado} ${
                    menuAbierto === "tarea"
                      ? estilosModalForm.dropdownIconRotado
                      : ""
                  }`}
                />
              </button>
              {menuAbierto === "tarea" && (
                <div className={estilosModalForm.listaOpcionesPersonalizada}>
                  {tareasGenericas.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      className={`${estilosModalForm.opcionPersonalizada} ${
                        nuevaTareaId === String(t.id)
                          ? estilosModalForm.opcionPersonalizadaSeleccionada
                          : ""
                      }`}
                      onClick={() => {
                        setNuevaTareaId(String(t.id));
                        setMenuAbierto(null);
                      }}
                    >
                      {t.nombre}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Selector de Técnico */}
            <div
              ref={refDropdownTecnico}
              className={estilosModalForm.contenedorSelectPersonalizado}
            >
              <button
                type="button"
                className={estilosModalForm.botonSelectPersonalizado}
                onClick={() =>
                  setMenuAbierto((prev) =>
                    prev === "tecnico" ? null : "tecnico"
                  )
                }
                disabled={estaGuardando}
              >
                <User
                  size={13}
                  className={estilosModalForm.iconoInputPersonalizado}
                />
                <span
                  className={`${estilosModalForm.textoSelectPersonalizado} ${
                    !nuevoTecnicoLeg ? estilosModalForm.textoPlaceholder : ""
                  }`}
                >
                  {tecnicos.find((tec) => String(tec.legajo) === nuevoTecnicoLeg)
                    ?.nombre || "Seleccionar técnico..."}
                </span>
                <ChevronDown
                  size={13}
                  className={`${estilosModalForm.dropdownIconPersonalizado} ${
                    menuAbierto === "tecnico"
                      ? estilosModalForm.dropdownIconRotado
                      : ""
                  }`}
                />
              </button>
              {menuAbierto === "tecnico" && (
                <div className={estilosModalForm.listaOpcionesPersonalizada}>
                  {tecnicos.map((tec) => (
                    <button
                      key={tec.legajo}
                      type="button"
                      className={`${estilosModalForm.opcionPersonalizada} ${
                        nuevoTecnicoLeg === String(tec.legajo)
                          ? estilosModalForm.opcionPersonalizadaSeleccionada
                          : ""
                      }`}
                      onClick={() => {
                        setNuevoTecnicoLeg(String(tec.legajo));
                        setMenuAbierto(null);
                      }}
                    >
                      {tec.nombre} (Leg: {tec.legajo})
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Selector de Estado de Tarea (Bloqueado siempre en Pendiente) */}
            <div
              className={estilosModalForm.contenedorSelectPersonalizado}
              title="Las nuevas tareas se crean siempre en estado Pendiente"
            >
              <button
                type="button"
                className={`${estilosModalForm.botonSelectPersonalizado} ${estilos.selectorEstadoBloqueado}`}
                disabled={true}
                aria-label="Estado de la tarea bloqueado en Pendiente"
              >
                <Activity
                  size={13}
                  className={estilosModalForm.iconoInputPersonalizado}
                />
                <span className={estilosModalForm.textoSelectPersonalizado}>
                  Pendiente
                </span>
                <Lock
                  size={13}
                  className={estilos.iconoBloqueado}
                  aria-hidden="true"
                />
              </button>
            </div>
          </div>

          {/* Fechas Estimadas */}
          <div className={estilos.filaInputs}>
            <div className={estilosModalForm.input}>
              <Calendar size={13} className={estilosModalForm.iconoInput} />
              <input
                type="datetime-local"
                className={estilosModalForm.inputElemento}
                title="Fecha y hora de inicio estimada"
                value={fechaIniEstimada}
                onChange={(e) => setFechaIniEstimada(e.target.value)}
                disabled={estaGuardando}
              />
            </div>
            <div className={estilosModalForm.input}>
              <Calendar size={13} className={estilosModalForm.iconoInput} />
              <input
                type="datetime-local"
                className={estilosModalForm.inputElemento}
                title="Fecha y hora de fin estimada"
                value={fechaFinEstimada}
                onChange={(e) => setFechaFinEstimada(e.target.value)}
                disabled={estaGuardando}
              />
            </div>
          </div>

          {errorValidacion && (
            <span className={estilosModalForm.etiquetaErrorFormato}>
              {errorValidacion}
            </span>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              type="button"
              className={estilos.botonGuardarTarea}
              onClick={manejarGuardarTarea}
              disabled={estaGuardando}
            >
              <Plus size={14} />
              <span>{estaGuardando ? "Guardando..." : "Guardar tarea"}</span>
            </button>
          </div>
        </div>

        {/* Pie de modal */}
        <div className={estilos.pieModal}>
          <button
            type="button"
            className={estilos.botonCerrar}
            onClick={alCerrar}
          >
            Cerrar
          </button>
        </div>
      </div>
    </Modal>
  );
};

export default ModalTareasOR;
