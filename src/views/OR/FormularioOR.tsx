import React, { useState, useEffect, useRef } from "react";
import {
  Monitor,
  AlertTriangle,
  FileText,
  ChevronDown,
  Plus,
  Trash2,
  ListTodo,
  User,
  Calendar,
} from "lucide-react";
import type {
  FormularioOR as DatosFormularioOR,
  PrioridadOR,
  EstadoLineaTarea,
} from "../../types/or";
import { ModalFormulario } from "../../components/ModalFormulario";
import estilosModal from "../../components/ModalFormulario.module.css";
import estilosTareas from "./FormularioOR.module.css";

// Interface para los equipos recibidos en el selector
export interface EquipoOpcion {
  id: number;
  nombre: string;
  modelo?: string;
  marca?: string | null;
}

// Interface para los técnicos disponibles
export interface TecnicoOpcion {
  legajo: number;
  nombre: string;
  cuitEmpresa?: number;
}

// Interface para las tareas genéricas
export interface TareaGenericaOpcion {
  id: number;
  nombre: string;
}

interface PropiedadesFormularioOR {
  estaAbierto: boolean;
  alCerrar: () => void;
  alGuardar: (datos: DatosFormularioOR) => Promise<void> | void;
  estaGuardando?: boolean;
  equipos: EquipoOpcion[];
  tecnicos: TecnicoOpcion[];
  tareasGenericas: TareaGenericaOpcion[];
}

const OPCIONES_PRIORIDAD: { valor: PrioridadOR; etiqueta: string }[] = [
  { valor: 0, etiqueta: "Baja" },
  { valor: 1, etiqueta: "Media" },
  { valor: 2, etiqueta: "Alta" },
];

export const FormularioOR: React.FC<PropiedadesFormularioOR> = ({
  estaAbierto,
  alCerrar,
  alGuardar,
  estaGuardando = false,
  equipos,
  tecnicos,
  tareasGenericas,
}) => {
  // Estados del formulario principal
  const [equipoSeleccionado, setEquipoSeleccionado] = useState<string>("");
  const [prioridadSeleccionada, setPrioridadSeleccionada] = useState<PrioridadOR>(1);
  const [descripcion, setDescripcion] = useState<string>("");
  const [errores, setErrores] = useState<Record<string, string>>({});

  // Estados del subformulario para agregar tareas
  const [tareasAgregadas, setTareasAgregadas] = useState<
    DatosFormularioOR["tareas"]
  >([]);
  const [nuevaTareaId, setNuevaTareaId] = useState<string>("");
  const [nuevoTecnicoLeg, setNuevoTecnicoLeg] = useState<string>("");
  const [fechaIniEstimada, setFechaIniEstimada] = useState<string>("");
  const [fechaFinEstimada, setFechaFinEstimada] = useState<string>("");
  const [errorSubtarea, setErrorSubtarea] = useState<string | null>(null);

  // Estados para controlar los dropdowns abiertos
  const [menuAbierto, setMenuAbierto] = useState<string | null>(null);

  const refDropdownEquipo = useRef<HTMLDivElement>(null);
  const refDropdownPrioridad = useRef<HTMLDivElement>(null);
  const refDropdownTarea = useRef<HTMLDivElement>(null);
  const refDropdownTecnico = useRef<HTMLDivElement>(null);

  // Reiniciar estado al abrir/cerrar el modal
  useEffect(() => {
    if (estaAbierto) {
      setEquipoSeleccionado("");
      setPrioridadSeleccionada(1);
      setDescripcion("");
      setTareasAgregadas([]);
      setNuevaTareaId("");
      setNuevoTecnicoLeg("");
      setFechaIniEstimada("");
      setFechaFinEstimada("");
      setErrores({});
      setErrorSubtarea(null);
      setMenuAbierto(null);
    }
  }, [estaAbierto]);

  // Cierre de dropdowns al hacer clic fuera
  useEffect(() => {
    const manejarClicFuera = (evento: MouseEvent) => {
      const objetivo = evento.target as Node;
      if (
        refDropdownEquipo.current &&
        !refDropdownEquipo.current.contains(objetivo) &&
        refDropdownPrioridad.current &&
        !refDropdownPrioridad.current.contains(objetivo) &&
        refDropdownTarea.current &&
        !refDropdownTarea.current.contains(objetivo) &&
        refDropdownTecnico.current &&
        !refDropdownTecnico.current.contains(objetivo)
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

  const toggleMenu = (identificador: string) => {
    setMenuAbierto((previo) => (previo === identificador ? null : identificador));
  };

  // Agregar una tarea al listado provisional
  const manejarAgregarTarea = () => {
    setErrorSubtarea(null);

    if (!nuevaTareaId) {
      setErrorSubtarea("Seleccione una tarea genérica.");
      return;
    }
    if (!nuevoTecnicoLeg) {
      setErrorSubtarea("Seleccione el técnico a asignar.");
      return;
    }

    if (fechaIniEstimada && fechaFinEstimada) {
      const ini = new Date(fechaIniEstimada);
      const fin = new Date(fechaFinEstimada);
      if (fin < ini) {
        setErrorSubtarea("La fecha fin no puede ser anterior a la de inicio.");
        return;
      }
    }

    setTareasAgregadas((prev) => [
      ...prev,
      {
        tar_id: nuevaTareaId,
        tec_leg: nuevoTecnicoLeg,
        fecha_ini_estimada: fechaIniEstimada,
        fecha_fin_estimada: fechaFinEstimada,
        estado: 0 as EstadoLineaTarea,
      },
    ]);

    // Limpiar campos del subformulario
    setNuevaTareaId("");
    setNuevoTecnicoLeg("");
    setFechaIniEstimada("");
    setFechaFinEstimada("");
  };

  const manejarQuitarTarea = (indice: number) => {
    setTareasAgregadas((prev) => prev.filter((_, i) => i !== indice));
  };

  // Validación y envío del formulario principal
  const manejarEnvio = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const nuevosErrores: Record<string, string> = {};

    if (!equipoSeleccionado) {
      nuevosErrores.equipo = "Debe seleccionar un equipo para la orden.";
    }
    if (!descripcion.trim()) {
      nuevosErrores.descripcion = "La descripción del trabajo es obligatoria.";
    } else if (descripcion.trim().length < 5) {
      nuevosErrores.descripcion = "La descripción debe tener al menos 5 caracteres.";
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErrores(nuevosErrores);
      return;
    }

    await alGuardar({
      eqp_id: equipoSeleccionado,
      descripcion: descripcion.trim(),
      prioridad: prioridadSeleccionada,
      tareas: tareasAgregadas,
    });
  };

  const equipoSeleccionadoObj = equipos.find(
    (eq) => String(eq.id) === equipoSeleccionado,
  );

  const prioridadSeleccionadaObj = OPCIONES_PRIORIDAD.find(
    (p) => p.valor === prioridadSeleccionada,
  );

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo="Nueva Orden de Reparación"
      textoBotonConfirmar="Crear orden"
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      anchoMaximo="580px"
    >
      {/* Campo: Equipo */}
      <div className={estilosModal.field}>
        <p className={estilosModal.label}>
          <span className={estilosModal.labelText}>Equipo a reparar </span>
          <span className={estilosModal.required}>*</span>
        </p>
        <div
          ref={refDropdownEquipo}
          className={estilosModal.contenedorSelectPersonalizado}
        >
          <button
            type="button"
            className={`${estilosModal.botonSelectPersonalizado} ${
              errores.equipo ? estilosModal.inputConError : ""
            }`}
            onClick={() => toggleMenu("equipo")}
            disabled={estaGuardando}
          >
            <Monitor size={14} className={estilosModal.iconoInputPersonalizado} />
            <span
              className={`${estilosModal.textoSelectPersonalizado} ${
                !equipoSeleccionado ? estilosModal.textoPlaceholder : ""
              }`}
            >
              {equipoSeleccionadoObj
                ? `${equipoSeleccionadoObj.nombre} ${
                    equipoSeleccionadoObj.modelo
                      ? `(${equipoSeleccionadoObj.modelo})`
                      : ""
                  }`
                : "Seleccionar equipo..."}
            </span>
            <ChevronDown
              size={14}
              className={`${estilosModal.dropdownIconPersonalizado} ${
                menuAbierto === "equipo" ? estilosModal.dropdownIconRotado : ""
              }`}
            />
          </button>

          {menuAbierto === "equipo" && (
            <div className={estilosModal.listaOpcionesPersonalizada}>
              {equipos.length === 0 ? (
                <div className={estilosModal.opcionVacia}>
                  No hay equipos disponibles
                </div>
              ) : (
                equipos.map((eq) => (
                  <button
                    key={eq.id}
                    type="button"
                    className={`${estilosModal.opcionPersonalizada} ${
                      equipoSeleccionado === String(eq.id)
                        ? estilosModal.opcionPersonalizadaSeleccionada
                        : ""
                    }`}
                    onClick={() => {
                      setEquipoSeleccionado(String(eq.id));
                      setMenuAbierto(null);
                      if (errores.equipo) {
                        setErrores((prev) => {
                          const n = { ...prev };
                          delete n.equipo;
                          return n;
                        });
                      }
                    }}
                  >
                    {eq.nombre} {eq.modelo ? `— Modelo: ${eq.modelo}` : ""}
                  </button>
                ))
              )}
            </div>
          )}
        </div>
        {errores.equipo && (
          <span className={estilosModal.etiquetaErrorFormato}>
            {errores.equipo}
          </span>
        )}
      </div>

      {/* Campo: Prioridad */}
      <div className={estilosModal.field}>
        <p className={estilosModal.label}>
          <span className={estilosModal.labelText}>Nivel de Prioridad </span>
          <span className={estilosModal.required}>*</span>
        </p>
        <div
          ref={refDropdownPrioridad}
          className={estilosModal.contenedorSelectPersonalizado}
        >
          <button
            type="button"
            className={estilosModal.botonSelectPersonalizado}
            onClick={() => toggleMenu("prioridad")}
            disabled={estaGuardando}
          >
            <AlertTriangle
              size={14}
              className={estilosModal.iconoInputPersonalizado}
            />
            <span className={estilosModal.textoSelectPersonalizado}>
              {prioridadSeleccionadaObj
                ? prioridadSeleccionadaObj.etiqueta
                : "Seleccionar prioridad..."}
            </span>
            <ChevronDown
              size={14}
              className={`${estilosModal.dropdownIconPersonalizado} ${
                menuAbierto === "prioridad"
                  ? estilosModal.dropdownIconRotado
                  : ""
              }`}
            />
          </button>

          {menuAbierto === "prioridad" && (
            <div className={estilosModal.listaOpcionesPersonalizada}>
              {OPCIONES_PRIORIDAD.map((opcion) => (
                <button
                  key={opcion.valor}
                  type="button"
                  className={`${estilosModal.opcionPersonalizada} ${
                    prioridadSeleccionada === opcion.valor
                      ? estilosModal.opcionPersonalizadaSeleccionada
                      : ""
                  }`}
                  onClick={() => {
                    setPrioridadSeleccionada(opcion.valor);
                    setMenuAbierto(null);
                  }}
                >
                  {opcion.etiqueta}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Campo: Descripción */}
      <div className={estilosModal.field}>
        <p className={estilosModal.label}>
          <span className={estilosModal.labelText}>Descripción del problema </span>
          <span className={estilosModal.required}>*</span>
        </p>
        <div
          className={`${estilosModal.textareaContenedor} ${
            errores.descripcion ? estilosModal.inputConError : ""
          }`}
        >
          <FileText size={14} className={estilosModal.iconoInputTextarea} />
          <textarea
            className={estilosModal.textareaElemento}
            placeholder="Detalla el desperfecto técnico o trabajo a realizar en el equipo..."
            value={descripcion}
            onChange={(e) => {
              setDescripcion(e.target.value);
              if (errores.descripcion) {
                setErrores((prev) => {
                  const n = { ...prev };
                  delete n.descripcion;
                  return n;
                });
              }
            }}
            disabled={estaGuardando}
            rows={3}
          />
        </div>
        {errores.descripcion && (
          <span className={estilosModal.etiquetaErrorFormato}>
            {errores.descripcion}
          </span>
        )}
      </div>

      {/* Sección Opcional: Asignación de Tareas Iniciales */}
      <div className={estilosTareas.seccionTareas}>
        <div className={estilosTareas.cabeceraTareas}>
          <div className={estilosTareas.tituloTareas}>
            <ListTodo size={14} />
            <span>Líneas de Tarea</span>
            <span className={estilosTareas.contadorTareas}>
              {tareasAgregadas.length}
            </span>
          </div>
        </div>

        {/* Subformulario para agregar una tarea */}
        <div className={estilosTareas.subformularioTarea}>
          <div className={estilosTareas.filaCampos}>
            {/* Selector de Tarea Genérica */}
            <div
              ref={refDropdownTarea}
              className={estilosModal.contenedorSelectPersonalizado}
            >
              <button
                type="button"
                className={estilosModal.botonSelectPersonalizado}
                onClick={() => toggleMenu("tarea")}
                disabled={estaGuardando}
              >
                <ListTodo
                  size={13}
                  className={estilosModal.iconoInputPersonalizado}
                />
                <span
                  className={`${estilosModal.textoSelectPersonalizado} ${
                    !nuevaTareaId ? estilosModal.textoPlaceholder : ""
                  }`}
                >
                  {tareasGenericas.find((t) => String(t.id) === nuevaTareaId)
                    ?.nombre || "Tarea genérica..."}
                </span>
                <ChevronDown
                  size={13}
                  className={`${estilosModal.dropdownIconPersonalizado} ${
                    menuAbierto === "tarea"
                      ? estilosModal.dropdownIconRotado
                      : ""
                  }`}
                />
              </button>
              {menuAbierto === "tarea" && (
                <div className={estilosModal.listaOpcionesPersonalizada}>
                  {tareasGenericas.length === 0 ? (
                    <div className={estilosModal.opcionVacia}>
                      No hay tareas registradas
                    </div>
                  ) : (
                    tareasGenericas.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className={`${estilosModal.opcionPersonalizada} ${
                          nuevaTareaId === String(t.id)
                            ? estilosModal.opcionPersonalizadaSeleccionada
                            : ""
                        }`}
                        onClick={() => {
                          setNuevaTareaId(String(t.id));
                          setMenuAbierto(null);
                        }}
                      >
                        {t.nombre}
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>

            {/* Selector de Técnico */}
            <div
              ref={refDropdownTecnico}
              className={estilosModal.contenedorSelectPersonalizado}
            >
              <button
                type="button"
                className={estilosModal.botonSelectPersonalizado}
                onClick={() => toggleMenu("tecnico")}
                disabled={estaGuardando}
              >
                <User size={13} className={estilosModal.iconoInputPersonalizado} />
                <span
                  className={`${estilosModal.textoSelectPersonalizado} ${
                    !nuevoTecnicoLeg ? estilosModal.textoPlaceholder : ""
                  }`}
                >
                  {tecnicos.find((tec) => String(tec.legajo) === nuevoTecnicoLeg)
                    ?.nombre || "Técnico asignado..."}
                </span>
                <ChevronDown
                  size={13}
                  className={`${estilosModal.dropdownIconPersonalizado} ${
                    menuAbierto === "tecnico"
                      ? estilosModal.dropdownIconRotado
                      : ""
                  }`}
                />
              </button>
              {menuAbierto === "tecnico" && (
                <div className={estilosModal.listaOpcionesPersonalizada}>
                  {tecnicos.length === 0 ? (
                    <div className={estilosModal.opcionVacia}>
                      No hay técnicos disponibles
                    </div>
                  ) : (
                    tecnicos.map((tec) => (
                      <button
                        key={tec.legajo}
                        type="button"
                        className={`${estilosModal.opcionPersonalizada} ${
                          nuevoTecnicoLeg === String(tec.legajo)
                            ? estilosModal.opcionPersonalizadaSeleccionada
                            : ""
                        }`}
                        onClick={() => {
                          setNuevoTecnicoLeg(String(tec.legajo));
                          setMenuAbierto(null);
                        }}
                      >
                        {tec.nombre} (Leg: {tec.legajo})
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Fila de Fechas Estimadas */}
          <div className={estilosTareas.filaCampos}>
            <div className={estilosModal.input}>
              <Calendar size={13} className={estilosModal.iconoInput} />
              <input
                type="datetime-local"
                className={estilosModal.inputElemento}
                title="Fecha y hora de inicio estimada"
                value={fechaIniEstimada}
                onChange={(e) => setFechaIniEstimada(e.target.value)}
                disabled={estaGuardando}
              />
            </div>
            <div className={estilosModal.input}>
              <Calendar size={13} className={estilosModal.iconoInput} />
              <input
                type="datetime-local"
                className={estilosModal.inputElemento}
                title="Fecha y hora de fin estimada"
                value={fechaFinEstimada}
                onChange={(e) => setFechaFinEstimada(e.target.value)}
                disabled={estaGuardando}
              />
            </div>
          </div>

          {errorSubtarea && (
            <span className={estilosModal.etiquetaErrorFormato}>
              {errorSubtarea}
            </span>
          )}

          <button
            type="button"
            className={estilosTareas.botonAgregarTarea}
            onClick={manejarAgregarTarea}
            disabled={estaGuardando}
          >
            <Plus size={13} />
            <span>Agregar tarea</span>
          </button>
        </div>

        {/* Lista de tareas agregadas */}
        <div className={estilosTareas.listaTareasAgregadas}>
          {tareasAgregadas.length === 0 ? (
            <p className={estilosTareas.textoSinTareas}>
              No se han asignado tareas todavía a esta orden.
            </p>
          ) : (
            tareasAgregadas.map((tarea, indice) => {
              const tareaNombre =
                tareasGenericas.find((t) => String(t.id) === tarea.tar_id)
                  ?.nombre || `Tarea #${tarea.tar_id}`;
              const tecnicoNombre =
                tecnicos.find((tec) => String(tec.legajo) === tarea.tec_leg)
                  ?.nombre || `Leg: ${tarea.tec_leg}`;

              return (
                <div key={indice} className={estilosTareas.tarjetaTarea}>
                  <div className={estilosTareas.infoTarea}>
                    <span className={estilosTareas.nombreTarea}>
                      {tareaNombre}
                    </span>
                    <div className={estilosTareas.metaTarea}>
                      <span>Técnico: {tecnicoNombre}</span>
                      {tarea.fecha_ini_estimada && (
                        <span>
                          Inicio:{" "}
                          {new Date(tarea.fecha_ini_estimada).toLocaleDateString()}
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    className={estilosTareas.botonQuitarTarea}
                    onClick={() => manejarQuitarTarea(indice)}
                    title="Quitar tarea"
                    disabled={estaGuardando}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </ModalFormulario>
  );
};

export default FormularioOR;
