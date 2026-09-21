import React, { useState, useEffect, useRef } from "react";
import {
  Monitor,
  AlertTriangle,
  FileText,
  ChevronDown,
  Plus,
  ListChecks,
  User,
  Wrench,
  Building,
  X,
} from "lucide-react";

import type {
  FormularioOR as DatosFormularioOR,
  PrioridadOR,
} from "../../types/or";

import { ModalFormulario } from "../../components/ModalFormulario";
import estilosModal from "../../components/ModalFormulario.module.css";
import estilos from "./FormularioOR.module.css";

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

// Interface para las empresas externas disponibles
export interface EmpresaExternaOpcion {
  cuit: number;
  nombre: string;
}

// Interface para las tareas genéricas
export interface TareaGenericaOpcion {
  id: number;
  nombre: string;
}

// Una línea de tarea ya confirmada
interface LineaTareaConfirmada {
  uiId: string;
  tar_id: string;
  tec_leg?: string;
  empex_cuit?: string;
  tipoAsignacion: "tecnico" | "empresa";
}

interface PropiedadesFormularioOR {
  estaAbierto: boolean;
  alCerrar: () => void;
  alGuardar: (datos: DatosFormularioOR) => Promise<void> | void;
  estaGuardando?: boolean;
  equipos: EquipoOpcion[];
  tecnicos: TecnicoOpcion[];
  empresasExternas: EmpresaExternaOpcion[];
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
  empresasExternas,
  tareasGenericas,
}) => {
  // Estados del formulario principal
  const [equipoSeleccionado, setEquipoSeleccionado] = useState<string>("");
  const [prioridadSeleccionada, setPrioridadSeleccionada] = useState<PrioridadOR>(1);
  const [descripcion, setDescripcion] = useState<string>("");
  const [errores, setErrores] = useState<Record<string, string>>({});

  // Estado para la búsqueda de equipos
  const [busquedaEquipo, setBusquedaEquipo] = useState<string>("");

  // Líneas de tarea confirmadas
  const [lineasTarea, setLineasTarea] = useState<LineaTareaConfirmada[]>([]);

  // Composer state (la zona inferior para agregar)
  const [composerTipoAsignacion, setComposerTipoAsignacion] = useState<"tecnico" | "empresa">("tecnico");
  const [composerTareaId, setComposerTareaId] = useState<string>("");
  const [composerAsignadoId, setComposerAsignadoId] = useState<string>("");
  const [composerBusquedaAsignado, setComposerBusquedaAsignado] = useState<string>("");
  const [errorComposer, setErrorComposer] = useState<string | null>(null);

  // Dropdowns
  const [menuAbierto, setMenuAbierto] = useState<string | null>(null);

  const refDropdownEquipo = useRef<HTMLDivElement>(null);
  const refDropdownPrioridad = useRef<HTMLDivElement>(null);

  // Reiniciar estado al abrir/cerrar el modal
  useEffect(() => {
    if (estaAbierto) {
      setEquipoSeleccionado("");
      setPrioridadSeleccionada(1);
      setDescripcion("");
      setLineasTarea([]);
      setBusquedaEquipo("");
      setErrores({});
      setErrorComposer(null);
      setMenuAbierto(null);
      setComposerTareaId("");
      setComposerAsignadoId("");
      setComposerBusquedaAsignado("");
      setComposerTipoAsignacion("tecnico");
    }
  }, [estaAbierto]);

  // Cierre de dropdowns al hacer clic fuera
  useEffect(() => {
    const manejarClicFuera = (evento: MouseEvent) => {
      const objetivo = evento.target as Node;
      const dropdownRefs = [refDropdownEquipo, refDropdownPrioridad];
      const clickEnDropdown = dropdownRefs.some(
        (ref) => ref.current && ref.current.contains(objetivo)
      );
      if (!clickEnDropdown) {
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

  // Agregar línea desde el composer
  const manejarAgregarLinea = () => {
    setErrorComposer(null);

    if (!composerTareaId) {
      setErrorComposer("Seleccione una tarea genérica.");
      return;
    }
    if (!composerAsignadoId) {
      setErrorComposer(`Seleccione un ${composerTipoAsignacion === "tecnico" ? "técnico" : "empresa externa"}.`);
      return;
    }

    const nueva: LineaTareaConfirmada = {
      uiId: Math.random().toString(36).substring(7),
      tar_id: composerTareaId,
      tipoAsignacion: composerTipoAsignacion,
      ...(composerTipoAsignacion === "tecnico"
        ? { tec_leg: composerAsignadoId }
        : { empex_cuit: composerAsignadoId }),
    };

    setLineasTarea((prev) => [...prev, nueva]);
    // Limpiar composer
    setComposerTareaId("");
    setComposerAsignadoId("");
    setComposerBusquedaAsignado("");
    setErrorComposer(null);
  };

  const manejarQuitarLinea = (uiId: string) => {
    setLineasTarea((prev) => prev.filter((l) => l.uiId !== uiId));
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

    const tareasGuardar = lineasTarea.map((l) => ({
      tar_id: l.tar_id,
      tec_leg: l.tec_leg,
      empex_cuit: l.empex_cuit,
    }));

    await alGuardar({
      eqp_id: equipoSeleccionado,
      descripcion: descripcion.trim(),
      prioridad: prioridadSeleccionada,
      tareas: tareasGuardar,
    });
  };

  const equipoSeleccionadoObj = equipos.find(
    (eq) => String(eq.id) === equipoSeleccionado,
  );

  const prioridadSeleccionadaObj = OPCIONES_PRIORIDAD.find(
    (p) => p.valor === prioridadSeleccionada,
  );

  // Helper: nombre de asignado para una línea confirmada
  const obtenerNombreAsignado = (linea: LineaTareaConfirmada): string => {
    if (linea.tec_leg) {
      return tecnicos.find((t) => String(t.legajo) === linea.tec_leg)?.nombre || "—";
    }
    if (linea.empex_cuit) {
      return empresasExternas.find((e) => String(e.cuit) === linea.empex_cuit)?.nombre || "—";
    }
    return "—";
  };

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo="Nueva Orden de Reparación"
      textoBotonConfirmar="Crear orden"
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      anchoMaximo="640px"
    >
      {/* Fila: Equipo + Prioridad */}
      <div className={estilos.filaDividida}>

        {/* Campo: Equipo */}
        <div className={estilos.colEquipo}>
          <div className={estilosModal.field}>
            <label className={estilos.labelModern}>
              Equipo a reparar <span className={estilos.requiredStar}>*</span>
            </label>
            <div
              ref={refDropdownEquipo}
              className={estilos.comboBoxInputContenedor}
              onClick={() => {
                if (!estaGuardando) toggleMenu("equipo");
              }}
              style={errores.equipo ? { borderColor: 'var(--color-texto-error)' } : {}}
            >
              <Monitor size={15} color="var(--color-texto-secundario)" />
              <input
                type="text"
                className={estilos.inputComboBox}
                placeholder="Seleccionar equipo..."
                value={
                  menuAbierto === "equipo"
                    ? busquedaEquipo
                    : (equipoSeleccionadoObj ? `${equipoSeleccionadoObj.nombre} ${equipoSeleccionadoObj.modelo ? `(${equipoSeleccionadoObj.modelo})` : ""}` : busquedaEquipo)
                }
                onChange={(e) => {
                  setBusquedaEquipo(e.target.value);
                  if (menuAbierto !== "equipo") setMenuAbierto("equipo");
                  if (equipoSeleccionado) setEquipoSeleccionado("");
                  if (errores.equipo) {
                    setErrores((prev) => { const n = { ...prev }; delete n.equipo; return n; });
                  }
                }}
                onFocus={() => {
                  setMenuAbierto("equipo");
                  setBusquedaEquipo("");
                }}
                disabled={estaGuardando}
              />
              <ChevronDown
                size={14}
                className={`${estilosModal.dropdownIconPersonalizado} ${
                  menuAbierto === "equipo" ? estilosModal.dropdownIconRotado : ""
                }`}
              />
            </div>

            {menuAbierto === "equipo" && (
              <div className={estilosModal.listaOpcionesPersonalizada} style={{ width: '100%' }}>
                {equipos.filter((eq) =>
                  `${eq.nombre} ${eq.modelo || ""}`.toLowerCase().includes(busquedaEquipo.toLowerCase())
                ).length === 0 ? (
                  <div className={estilosModal.opcionVacia}>No se encontraron equipos</div>
                ) : (
                  equipos
                    .filter((eq) =>
                      `${eq.nombre} ${eq.modelo || ""}`.toLowerCase().includes(busquedaEquipo.toLowerCase())
                    )
                    .map((eq) => (
                      <button
                        key={eq.id}
                        type="button"
                        className={`${estilosModal.opcionPersonalizada} ${
                          equipoSeleccionado === String(eq.id) ? estilosModal.opcionPersonalizadaSeleccionada : ""
                        }`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setEquipoSeleccionado(String(eq.id));
                          setBusquedaEquipo("");
                          setMenuAbierto(null);
                          if (errores.equipo) {
                            setErrores((prev) => { const n = { ...prev }; delete n.equipo; return n; });
                          }
                        }}
                      >
                        {eq.nombre} {eq.modelo ? `— Modelo: ${eq.modelo}` : ""}
                      </button>
                    ))
                )}
              </div>
            )}
            {errores.equipo && (
              <span className={estilosModal.errorText}>{errores.equipo}</span>
            )}
          </div>
        </div>

        {/* Campo: Prioridad */}
        <div className={estilos.colPrioridad}>
          <div className={estilosModal.field}>
            <label className={estilos.labelModern}>Prioridad</label>
            <div ref={refDropdownPrioridad} style={{ position: 'relative' }}>
              <div
                className={estilos.comboBoxInputContenedor}
                style={{ cursor: 'pointer', background: 'rgba(37,108,102,0.18)', borderColor: 'var(--color-primario)' }}
                onClick={() => { if (!estaGuardando) toggleMenu("prioridad"); }}
              >
                <AlertTriangle size={15} color="var(--color-primario-brillante)" />
                <span style={{ fontSize: '13.5px', color: '#ffffff', flex: 1, userSelect: 'none' }}>
                  {prioridadSeleccionadaObj?.etiqueta}
                </span>
                <ChevronDown
                  size={14}
                  className={`${estilosModal.dropdownIconPersonalizado} ${
                    menuAbierto === "prioridad" ? estilosModal.dropdownIconRotado : ""
                  }`}
                  color="#ffffff"
                />
              </div>

              {menuAbierto === "prioridad" && (
                <div className={estilosModal.listaOpcionesPersonalizada}>
                  {OPCIONES_PRIORIDAD.map((p) => (
                    <button
                      key={p.valor}
                      type="button"
                      className={`${estilosModal.opcionPersonalizada} ${
                        prioridadSeleccionada === p.valor ? estilosModal.opcionPersonalizadaSeleccionada : ""
                      }`}
                      onClick={() => {
                        setPrioridadSeleccionada(p.valor);
                        setMenuAbierto(null);
                      }}
                    >
                      {p.etiqueta}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Campo: Descripción */}
      <div className={estilosModal.field}>
        <label className={estilos.labelModern}>
          Descripción del problema <span className={estilos.requiredStar}>*</span>
        </label>
        <div
          className={estilos.comboBoxInputContenedor}
          style={{ alignItems: 'flex-start', ...(errores.descripcion ? { borderColor: 'var(--color-texto-error)' } : {}) }}
        >
          <FileText size={15} color="var(--color-texto-secundario)" style={{ marginTop: 2, flexShrink: 0 }} />
          <textarea
            className={estilos.inputComboBox}
            style={{ resize: 'none' }}
            placeholder="Detalla el desperfecto técnico o trabajo a realizar en el equipo..."
            value={descripcion}
            onChange={(e) => {
              setDescripcion(e.target.value);
              if (errores.descripcion) {
                setErrores((prev) => { const n = { ...prev }; delete n.descripcion; return n; });
              }
            }}
            disabled={estaGuardando}
            rows={3}
          />
        </div>
        {errores.descripcion && (
          <span className={estilosModal.etiquetaErrorFormato}>{errores.descripcion}</span>
        )}
      </div>

      {/* ═══════════════ Sección: Líneas de Tarea ═══════════════ */}
      <div className={estilos.seccionTareas}>
        {/* Cabecera */}
        <div className={estilos.cabeceraTareas}>
          <h4 className={estilos.tituloTareas}>
            <ListChecks size={15} className={estilos.tituloIcono} /> Líneas de tarea
          </h4>
          <span className={estilos.contadorTareas}>
            {lineasTarea.length} agregadas
          </span>
        </div>

        {/* Lista de líneas confirmadas */}
        <div className={estilos.cuerpoTareas}>
          {lineasTarea.length === 0 && (
            <p className={estilos.textoSubtareaVacia}>
              No se han agregado líneas de tarea a esta orden.
            </p>
          )}
          {lineasTarea.map((linea) => {
            const tarObj = tareasGenericas.find((t) => String(t.id) === linea.tar_id);
            const asignadoNombre = obtenerNombreAsignado(linea);
            const esTecnico = linea.tipoAsignacion === "tecnico";

            return (
              <div key={linea.uiId} className={estilos.tarjetaLineaTarea}>
                <div className={estilos.iconoLineaTarea}>
                  {esTecnico
                    ? <Wrench size={13} color="var(--color-primario-brillante)" />
                    : <Building size={13} color="var(--color-primario-brillante)" />
                  }
                </div>
                <div className={estilos.infoLineaTarea}>
                  <div className={estilos.nombreLineaTarea}>{tarObj?.nombre || "Tarea"}</div>
                  <div className={estilos.metaLineaTarea}>
                    {esTecnico ? "Técnico" : "Externa"} · {asignadoNombre}
                  </div>
                </div>
                <button
                  type="button"
                  className={estilos.botonQuitarLinea}
                  onClick={() => manejarQuitarLinea(linea.uiId)}
                  title="Quitar"
                >
                  <X size={13} />
                </button>
              </div>
            );
          })}
        </div>

        {/* Composer: Agregar línea */}
        <div className={estilos.composerContenedor}>
          {/* Selector de tarea */}
          <div style={{ position: 'relative' }}>
            <div
              className={estilos.composerSelect}
              onClick={() => toggleMenu("composerTarea")}
            >
              <ListChecks size={14} color="var(--color-texto-atenuado)" />
              <span className={composerTareaId ? estilos.composerTextoSeleccionado : estilos.composerTextoPlaceholder}>
                {composerTareaId
                  ? tareasGenericas.find((t) => String(t.id) === composerTareaId)?.nombre
                  : "Seleccionar tarea..."}
              </span>
              <ChevronDown size={13} color="var(--color-texto-atenuado)" />
            </div>
            {menuAbierto === "composerTarea" && (
              <div className={estilosModal.listaOpcionesPersonalizada} style={{ width: '100%' }}>
                {tareasGenericas.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`${estilosModal.opcionPersonalizada} ${composerTareaId === String(t.id) ? estilosModal.opcionPersonalizadaSeleccionada : ""}`}
                    onClick={() => {
                      setComposerTareaId(String(t.id));
                      setMenuAbierto(null);
                    }}
                  >
                    {t.nombre}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Fila: Tabs asignación + selector asignado + botón + */}
          <div className={estilos.composerFilaInferior}>
            {/* Toggle Técnico / Externa */}
            <div className={estilos.toggleTipoAsignacion}>
              {(["tecnico", "empresa"] as const).map((tipo) => (
                <div
                  key={tipo}
                  className={`${estilos.toggleOpcion} ${composerTipoAsignacion === tipo ? estilos.toggleOpcionActiva : ""}`}
                  onClick={() => {
                    setComposerTipoAsignacion(tipo);
                    setComposerAsignadoId("");
                    setComposerBusquedaAsignado("");
                  }}
                >
                  {tipo === "tecnico" ? <Wrench size={12} /> : <Building size={12} />}
                  {tipo === "tecnico" ? "Técnico" : "Externa"}
                </div>
              ))}
            </div>

            {/* Selector de asignado con búsqueda */}
            <div className={estilos.composerSelectAsignado} style={{ position: 'relative' }}>
              <div
                className={estilos.composerSelect}
                onClick={() => toggleMenu("composerAsignado")}
              >
                <User size={14} color="var(--color-texto-atenuado)" />
                <input
                  type="text"
                  className={estilos.inputComboBox}
                  style={{ fontSize: '12.5px' }}
                  placeholder={`Seleccionar ${composerTipoAsignacion === "tecnico" ? "técnico" : "empresa"}...`}
                  value={
                    menuAbierto === "composerAsignado"
                      ? composerBusquedaAsignado
                      : (composerTipoAsignacion === "tecnico"
                          ? (composerAsignadoId ? tecnicos.find((t) => String(t.legajo) === composerAsignadoId)?.nombre : "")
                          : (composerAsignadoId ? empresasExternas.find((e) => String(e.cuit) === composerAsignadoId)?.nombre : "")
                        ) || composerBusquedaAsignado
                  }
                  onChange={(e) => {
                    setComposerBusquedaAsignado(e.target.value);
                    setComposerAsignadoId("");
                    if (menuAbierto !== "composerAsignado") setMenuAbierto("composerAsignado");
                  }}
                  onFocus={() => {
                    setMenuAbierto("composerAsignado");
                    setComposerBusquedaAsignado("");
                  }}
                />
                <ChevronDown size={13} color="var(--color-texto-atenuado)" />
              </div>
              {menuAbierto === "composerAsignado" && (
                <div className={estilosModal.listaOpcionesPersonalizada} style={{ width: '100%' }}>
                  {composerTipoAsignacion === "tecnico" ? (
                    tecnicos.filter((t) => t.nombre.toLowerCase().includes(composerBusquedaAsignado.toLowerCase())).length === 0 ? (
                      <div className={estilosModal.opcionVacia}>No hay técnicos</div>
                    ) : (
                      tecnicos.filter((t) => t.nombre.toLowerCase().includes(composerBusquedaAsignado.toLowerCase())).map((t) => (
                        <button
                          key={t.legajo}
                          type="button"
                          className={`${estilosModal.opcionPersonalizada} ${composerAsignadoId === String(t.legajo) ? estilosModal.opcionPersonalizadaSeleccionada : ""}`}
                          onClick={() => {
                            setComposerAsignadoId(String(t.legajo));
                            setComposerBusquedaAsignado("");
                            setMenuAbierto(null);
                          }}
                        >
                          {t.nombre}
                        </button>
                      ))
                    )
                  ) : (
                    empresasExternas.filter((e) => e.nombre.toLowerCase().includes(composerBusquedaAsignado.toLowerCase())).length === 0 ? (
                      <div className={estilosModal.opcionVacia}>No hay empresas</div>
                    ) : (
                      empresasExternas.filter((e) => e.nombre.toLowerCase().includes(composerBusquedaAsignado.toLowerCase())).map((e) => (
                        <button
                          key={e.cuit}
                          type="button"
                          className={`${estilosModal.opcionPersonalizada} ${composerAsignadoId === String(e.cuit) ? estilosModal.opcionPersonalizadaSeleccionada : ""}`}
                          onClick={() => {
                            setComposerAsignadoId(String(e.cuit));
                            setComposerBusquedaAsignado("");
                            setMenuAbierto(null);
                          }}
                        >
                          {e.nombre}
                        </button>
                      ))
                    )
                  )}
                </div>
              )}
            </div>

            {/* Botón + agregar */}
            <button
              type="button"
              className={estilos.botonAgregarLinea}
              onClick={manejarAgregarLinea}
              title="Agregar línea"
              disabled={estaGuardando}
            >
              <Plus size={16} />
            </button>
          </div>

          {errorComposer && (
            <span className={estilosModal.errorText} style={{ fontSize: '11px' }}>{errorComposer}</span>
          )}
        </div>
      </div>
    </ModalFormulario>
  );
};

export default FormularioOR;
