import React, { useState, useEffect, useRef, useMemo } from "react";
import {
  Monitor,
  AlertTriangle,
  FileText,
  ListChecks,
  User,
  Wrench,
  Building,
  Plus,
  Check,
  ChevronDown,
  Trash2,
  X,
} from "lucide-react";

import type { FormularioOR as DatosFormularioOR, PrioridadOR } from "../../../types/or";
import { Modal } from "../../../components/Modal";
import { BotonAccion } from "../../../components/BotonAccion";
import { Avatar } from "../../../components/Avatar";
import { useNotificacion } from "../../../context/ContextoNotificacion";
import { normalizarTexto } from "../../../lib/utilsBusqueda";
import estilos from "./FormularioOR.module.css";
import estilosModal from "../../../components/ModalFormulario.module.css";

export interface EquipoOpcion {
  id: number;
  nombre: string;
  codigo?: string | null;
  modelo?: string;
  marca?: string | null;
}

export interface TecnicoOpcion {
  legajo: number;
  nombre: string;
  cuitEmpresa?: number;
  especialidades: number[];
  estaDisponible?: boolean;
}

export interface EmpresaExternaOpcion {
  cuit: number;
  nombre: string;
  especialidades: number[];
}

export interface TareaGenericaOpcion {
  id: number;
  nombre: string;
  especialidadId: number;
  especialidadNombre?: string;
}

interface LineaTareaConfirmada {
  uiId: string;
  tar_id: string;
  tec_leg?: string;
  empex_cuit?: string;
  tipoAsignacion: "tecnico" | "empresa";
  // HU-49: nro de línea existente (si falta, al guardar se inserta como nueva)
  lintarNro?: string;
}

// HU-49: línea ya guardada en BD para precargar el editor
export interface LineaTareaInicial {
  lintarNro: string;
  tar_id: string;
  tec_leg?: string;
  empex_cuit?: string;
}

interface PropiedadesFormularioOR {
  estaAbierto: boolean;
  alCerrar: () => void;
  alGuardar: (datos: DatosFormularioOR) => void;
  estaGuardando?: boolean;
  equipos: EquipoOpcion[];
  tecnicos: TecnicoOpcion[];
  empresasExternas: EmpresaExternaOpcion[];
  tareasGenericas: TareaGenericaOpcion[];
  valoresIniciales?: DatosFormularioOR | null;
  // HU-49: modo edición
  esEdicion?: boolean;
  // Equipo fijo cuando la OR tiene tickets vinculados (no se puede cambiar)
  equipoBloqueado?: boolean;
  lineasIniciales?: LineaTareaInicial[];
}

// Hook auxiliar para clics fuera
function useClickOutside(ref: React.RefObject<HTMLElement>, handler: () => void) {
  useEffect(() => {
    const listener = (event: MouseEvent | TouchEvent) => {
      if (!ref.current || ref.current.contains(event.target as Node)) {
        return;
      }
      handler();
    };
    document.addEventListener("mousedown", listener);
    document.addEventListener("touchstart", listener);
    return () => {
      document.removeEventListener("mousedown", listener);
      document.removeEventListener("touchstart", listener);
    };
  }, [ref, handler]);
}

export const FormularioOR: React.FC<PropiedadesFormularioOR> = ({
  estaAbierto,
  alCerrar,
  alGuardar,
  estaGuardando,
  equipos,
  tecnicos,
  empresasExternas,
  tareasGenericas,
  valoresIniciales,
  esEdicion = false,
  equipoBloqueado = false,
  lineasIniciales = [],
}) => {
  const { mostrarNotificacion } = useNotificacion();

  // --- Estados de Formulario Base ---
  const [equipoBuscado, setEquipoBuscado] = useState("");
  const [equipoSeleccionadoId, setEquipoSeleccionadoId] = useState<number | null>(null);
  const [dropdownEquipoAbierto, setDropdownEquipoAbierto] = useState(false);
  const refDropdownEquipo = useRef<HTMLDivElement>(null);

  const [prioridad, setPrioridad] = useState<PrioridadOR>(0); // Baja
  const [dropdownPrioridadAbierta, setDropdownPrioridadAbierta] = useState(false);
  const refDropdownPrioridad = useRef<HTMLDivElement>(null);

  const [descripcion, setDescripcion] = useState("");

  // --- Estados de las Líneas de Tarea (Nuevo Flujo Inline Permanente) ---
  const [lineasGuardadas, setLineasGuardadas] = useState<LineaTareaConfirmada[]>([]);
  const [errores, setErrores] = useState<{ equipo?: string; tareas?: string }>({});

  // Estados del composer inline
  const [tareaBuscada, setTareaBuscada] = useState("");
  const [tareaSeleccionadaId, setTareaSeleccionadaId] = useState<number | null>(null);
  const [dropdownTareaAbierto, setDropdownTareaAbierto] = useState(false);
  const refDropdownTarea = useRef<HTMLDivElement>(null);

  const [tipoAsignacionInline, setTipoAsignacionInline] = useState<"tecnico" | "empresa">("tecnico");
  const [asignadoBuscado, setAsignadoBuscado] = useState("");
  const [tecnicoSeleccionadoLeg, setTecnicoSeleccionadoLeg] = useState<number | null>(null);
  const [empresaSeleccionadaCuit, setEmpresaSeleccionadaCuit] = useState<number | null>(null);
  const [dropdownAsignadoAbierto, setDropdownAsignadoAbierto] = useState(false);
  const refDropdownAsignado = useRef<HTMLDivElement>(null);

  // Inicialización (en edición precarga también las líneas guardadas)
  useEffect(() => {
    if (estaAbierto) {
      setErrores({});
      if (valoresIniciales) {
        const idEq = Number(valoresIniciales.eqp_id);
        setEquipoSeleccionadoId(isNaN(idEq) ? null : idEq);
        const eq = equipos.find((e) => String(e.id) === String(valoresIniciales.eqp_id));
        setEquipoBuscado(eq ? eq.nombre : (valoresIniciales.eqp_nombre || ""));
        setPrioridad(valoresIniciales.prioridad);
        setDescripcion(valoresIniciales.descripcion || "");
        if (esEdicion) {
          setLineasGuardadas(
            lineasIniciales.map((l, i) => ({
              uiId: `linea-${i}-${l.lintarNro}`,
              tar_id: String(l.tar_id),
              tec_leg: l.tec_leg ? String(l.tec_leg) : undefined,
              empex_cuit: l.empex_cuit ? String(l.empex_cuit) : undefined,
              tipoAsignacion: (l.tec_leg ? 'tecnico' : 'empresa') as 'tecnico' | 'empresa',
              lintarNro: String(l.lintarNro),
            }))
          );
        } else {
          setLineasGuardadas(
            (valoresIniciales.tareas || []).map((l, i) => ({
              uiId: `nueva-${i}-${l.tar_id}`,
              tar_id: String(l.tar_id),
              tec_leg: l.tec_leg ? String(l.tec_leg) : undefined,
              empex_cuit: l.empex_cuit ? String(l.empex_cuit) : undefined,
              tipoAsignacion: (l.tec_leg ? 'tecnico' : 'empresa') as 'tecnico' | 'empresa',
            }))
          );
        }
        cancelarInline();
      } else {
        setEquipoBuscado("");
        setEquipoSeleccionadoId(null);
        setPrioridad(2);
        setDescripcion("");
        setLineasGuardadas([]);
        cancelarInline();
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estaAbierto, valoresIniciales, equipos, esEdicion, lineasIniciales]);

  // Click Outside hooks
  useClickOutside(refDropdownEquipo, () => setDropdownEquipoAbierto(false));
  useClickOutside(refDropdownPrioridad, () => setDropdownPrioridadAbierta(false));
  useClickOutside(refDropdownTarea, () => setDropdownTareaAbierto(false));
  useClickOutside(refDropdownAsignado, () => setDropdownAsignadoAbierto(false));

  // --- Filtrado de Opciones ---
  const equiposFiltrados = useMemo(() => {
    const texto = normalizarTexto(equipoBuscado);
    return equipos.filter(
      (e) =>
        normalizarTexto(e.nombre).includes(texto) ||
        String(e.id).includes(texto) ||
        normalizarTexto(e.codigo).includes(texto)
    );
  }, [equipos, equipoBuscado]);

  const tareasFiltradas = useMemo(() => {
    const texto = normalizarTexto(tareaBuscada);
    return tareasGenericas.filter((t) =>
      normalizarTexto(t.nombre).includes(texto)
    );
  }, [tareasGenericas, tareaBuscada]);

  const tareaObj = useMemo(() => {
    return tareasGenericas.find((t) => t.id === tareaSeleccionadaId);
  }, [tareasGenericas, tareaSeleccionadaId]);

  const tecnicosFiltrados = useMemo(() => {
    const texto = normalizarTexto(asignadoBuscado);
    let result = tecnicos.filter((t) =>
      normalizarTexto(t.nombre).includes(texto)
    );
    if (tareaSeleccionadaId) {
      const tarea = tareasGenericas.find((t) => t.id === tareaSeleccionadaId);
      if (tarea) {
        result = result.filter((t) => t.especialidades.includes(tarea.especialidadId));
      }
    }
    return result;
  }, [tecnicos, asignadoBuscado, tareaSeleccionadaId, tareasGenericas]);

  const empresasFiltradas = useMemo(() => {
    const texto = normalizarTexto(asignadoBuscado);
    let result = empresasExternas.filter((e) =>
      normalizarTexto(e.nombre).includes(texto)
    );
    if (tareaSeleccionadaId) {
      const tarea = tareasGenericas.find((t) => t.id === tareaSeleccionadaId);
      if (tarea) {
        result = result.filter((e) => e.especialidades.includes(tarea.especialidadId));
      }
    }
    return result;
  }, [empresasExternas, asignadoBuscado, tareaSeleccionadaId, tareasGenericas]);

  // --- Helpers de selección ---
  const seleccionarEquipo = (eq: EquipoOpcion) => {
    setEquipoSeleccionadoId(eq.id);
    setEquipoBuscado(eq.nombre);
    setDropdownEquipoAbierto(false);
  };

  const seleccionarPrioridad = (val: PrioridadOR) => {
    setPrioridad(val);
    setDropdownPrioridadAbierta(false);
  };

  const seleccionarTarea = (t: TareaGenericaOpcion) => {
    setTareaSeleccionadaId(t.id);
    setTareaBuscada(t.nombre);
    setDropdownTareaAbierto(false);
  };

  const seleccionarTecnico = (t: TecnicoOpcion) => {
    setTecnicoSeleccionadoLeg(t.legajo);
    setAsignadoBuscado(t.nombre);
    setDropdownAsignadoAbierto(false);
  };

  const seleccionarEmpresa = (e: EmpresaExternaOpcion) => {
    setEmpresaSeleccionadaCuit(e.cuit);
    setAsignadoBuscado(e.nombre);
    setDropdownAsignadoAbierto(false);
  };

  const cambiarPestanaAsignacion = (tipo: "tecnico" | "empresa") => {
    if (tipo === tipoAsignacionInline) return;
    setTipoAsignacionInline(tipo);
    // Preservar la tarea genérica seleccionada (tareaBuscada y tareaSeleccionadaId)
    // Limpiar únicamente la búsqueda y selección del asignado anterior
    setAsignadoBuscado("");
    setTecnicoSeleccionadoLeg(null);
    setEmpresaSeleccionadaCuit(null);
    setDropdownAsignadoAbierto(false);
  };

  const cancelarInline = () => {
    setTareaBuscada("");
    setTareaSeleccionadaId(null);
    setTipoAsignacionInline("tecnico");
    setAsignadoBuscado("");
    setTecnicoSeleccionadoLeg(null);
    setEmpresaSeleccionadaCuit(null);
  };

  const guardarLineaInline = () => {
    if (!tareaSeleccionadaId) return;
    if (tipoAsignacionInline === "tecnico" && !tecnicoSeleccionadoLeg) return;
    if (tipoAsignacionInline === "empresa" && !empresaSeleccionadaCuit) return;

    const nuevaLinea: LineaTareaConfirmada = {
      uiId: crypto.randomUUID(),
      tar_id: String(tareaSeleccionadaId),
      tipoAsignacion: tipoAsignacionInline,
      tec_leg: tipoAsignacionInline === "tecnico" ? String(tecnicoSeleccionadoLeg) : undefined,
      empex_cuit: tipoAsignacionInline === "empresa" ? String(empresaSeleccionadaCuit) : undefined,
    };

    setLineasGuardadas([...lineasGuardadas, nuevaLinea]);
    cancelarInline();
    setErrores((prev) => ({ ...prev, tareas: undefined }));
  };

  const borrarLinea = (uiId: string) => {
    setLineasGuardadas(lineasGuardadas.filter((l) => l.uiId !== uiId));
  };

  // --- Guardar Formulario ---
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nuevosErrores: { equipo?: string; tareas?: string } = {};

    if (!equipoSeleccionadoId) {
      nuevosErrores.equipo = "Seleccione un equipo válido de la lista.";
    }

    if (lineasGuardadas.length === 0) {
      nuevosErrores.tareas = "Debe agregar al menos una línea de tarea.";
      mostrarNotificacion("Debe incluir al menos una tarea para guardar la orden.", "error");
    } else if (nuevosErrores.equipo) {
      mostrarNotificacion("Seleccione un equipo válido de la lista.", "error");
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErrores(nuevosErrores);
      return;
    }

    setErrores({});

    const datosOR: DatosFormularioOR = {
      eqp_id: String(equipoSeleccionadoId),
      prioridad,
      descripcion,
      tareas: lineasGuardadas.map(l => ({
        tar_id: l.tar_id,
        tec_leg: l.tec_leg,
        empex_cuit: l.empex_cuit,
        ...(l.lintarNro ? { lintar_nro: l.lintarNro } : {}),
      }))
    };

    alGuardar(datosOR);
  };

  const labelsPrioridad: Record<number, string> = { 0: "Baja", 1: "Media", 2: "Alta" };
  const colorPrioridad: Record<number, string> = { 0: "#4fa89f", 1: "#b38914", 2: "#b94545" };

  return (
    <Modal estaAbierto={estaAbierto} alCerrar={alCerrar} anchoMaximo="640px" ariaLabelledby="tituloModalOR">
      <div className={estilos.contenedorModal}>
        <div className={estilos.modalHeader}>
          <div className={estilos.modalHeaderLeft}>
            <h2 className={estilos.modalTitle} id="tituloModalOR">{esEdicion ? 'Editar orden de reparación' : 'Nueva orden de reparación'}</h2>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className={estilos.modalBody}>
            {/* Fila: Equipo (70%) y Prioridad (30%) */}
            <div className={estilos.fila} style={{ position: "relative", zIndex: (dropdownEquipoAbierto || dropdownPrioridadAbierta) ? 40 : 1 }}>
              <div style={{ flex: 7, position: "relative", display: "flex", flexDirection: "column", gap: "6px", zIndex: dropdownEquipoAbierto ? 45 : 1 }} ref={refDropdownEquipo}>
                <p className={estilosModal.label}>
                  <span className={estilosModal.labelText}>Equipo a reparar </span>
                  <span className={estilosModal.required}>*</span>
                </p>
                <div className={`${estilosModal.input} ${errores.equipo ? estilosModal.inputConError : ""}`}>
                  <Monitor size={14} className={estilosModal.iconoInput} />
                  <input
                    type="text"
                    className={estilosModal.inputElemento}
                    style={{ paddingLeft: 34, paddingRight: (equipoBuscado || equipoSeleccionadoId !== null) ? 28 : 10 }}
                    placeholder="Buscar por nombre, ID o código..."
                    value={equipoBuscado}
                    onChange={(e) => {
                      setEquipoBuscado(e.target.value);
                      setEquipoSeleccionadoId(null);
                      setDropdownEquipoAbierto(true);
                      if (errores.equipo) setErrores({ ...errores, equipo: undefined });
                    }}
                    onFocus={() => { if (!equipoBloqueado && !esEdicion) setDropdownEquipoAbierto(true); }}
                    disabled={equipoBloqueado || esEdicion}
                    title={
                      esEdicion
                        ? "El equipo no se puede modificar en una orden existente"
                        : equipoBloqueado
                        ? "El equipo no se puede cambiar porque la OR tiene tickets vinculados"
                        : undefined
                    }
                  />
                  {(equipoBuscado || equipoSeleccionadoId !== null) && !equipoBloqueado && !esEdicion && (
                    <button
                      type="button"
                      className={estilos.btnClearInput}
                      onClick={(e) => {
                        e.stopPropagation();
                        e.preventDefault();
                        setEquipoBuscado("");
                        setEquipoSeleccionadoId(null);
                        setDropdownEquipoAbierto(false);
                      }}
                      title="Borrar selección de equipo"
                      aria-label="Borrar selección de equipo"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
                {errores.equipo && <span className={estilosModal.etiquetaErrorFormato}>{errores.equipo}</span>}
                {esEdicion ? (
                  <span className={estilos.notaEquipoBloqueado}>
                    El equipo no se puede modificar en una orden existente.
                  </span>
                ) : equipoBloqueado ? (
                  <span className={estilos.notaEquipoBloqueado}>
                    El equipo no se puede cambiar porque la OR tiene tickets vinculados.
                  </span>
                ) : null}
                {dropdownEquipoAbierto && !equipoBloqueado && !esEdicion && (
                  <div className={`${estilosModal.listaOpcionesPersonalizada} ${estilos.listaOpcionesFlotante}`}>
                    {equiposFiltrados.length > 0 ? (
                      equiposFiltrados.map((eq) => (
                        <div key={eq.id} className={estilosModal.opcionPersonalizada} onClick={() => seleccionarEquipo(eq)}>
                          {eq.nombre}{eq.codigo ? ` · ${eq.codigo}` : ''} (#{eq.id})
                        </div>
                      ))
                    ) : (
                      <div className={estilosModal.opcionVacia}>No se encontraron equipos</div>
                    )}
                  </div>
                )}
              </div>

              <div style={{ flex: 3, position: "relative", display: "flex", flexDirection: "column", gap: "6px", zIndex: dropdownPrioridadAbierta ? 45 : 1 }} ref={refDropdownPrioridad}>
                <p className={estilosModal.label}>
                  <span className={estilosModal.labelText}>Prioridad </span>
                  <span className={estilosModal.required}>*</span>
                </p>
                <div 
                  className={estilosModal.input} 
                  style={{ cursor: "pointer" }}
                  onClick={() => setDropdownPrioridadAbierta(!dropdownPrioridadAbierta)}
                >
                  <AlertTriangle size={14} style={{ color: colorPrioridad[prioridad], position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)" }} />
                  <div style={{ flex: 1, paddingLeft: 34, fontSize: "11px", color: "#fff", fontFamily: '"Poppins-Light", "Poppins", Helvetica, sans-serif' }}>{labelsPrioridad[prioridad]}</div>
                  <ChevronDown size={14} color="#65b6b0" style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)" }} />
                </div>
                {dropdownPrioridadAbierta && (
                  <div className={`${estilosModal.listaOpcionesPersonalizada} ${estilos.listaOpcionesFlotante}`}>
                    {[0, 1, 2].map((val) => (
                      <div key={val} className={estilosModal.opcionPersonalizada} onClick={() => seleccionarPrioridad(val as PrioridadOR)}>
                        {labelsPrioridad[val]}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Descripción */}
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <p className={estilosModal.label}>
                <span className={estilosModal.labelText}>Descripción del problema </span>
              </p>
              <div className={estilosModal.textareaContenedor}>
                <FileText size={14} className={estilosModal.iconoInputTextarea} />
                <textarea
                  className={estilosModal.textareaElemento}
                  placeholder="Detalla el desperfecto técnico o trabajo a realizar en el equipo..."
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                />
              </div>
            </div>

            {/* Línea de tarea */}
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              <p className={estilosModal.label}>
                <span className={estilosModal.labelText}>Línea de tarea </span>
                <span className={estilosModal.required}>*</span>
              </p>

              {/* Pestañas de asignación: Técnico vs Empresa Externa sobre el fondo del modal */}
              <div className={estilos.contenedorTabsAsignacion}>
                <button
                  type="button"
                  className={`${estilos.tabAsignacion} ${tipoAsignacionInline === "tecnico" ? estilos.tabAsignacionActiva : ""}`}
                  onClick={() => cambiarPestanaAsignacion("tecnico")}
                >
                  <Wrench size={13} />
                  <span>Técnico</span>
                </button>
                <button
                  type="button"
                  className={`${estilos.tabAsignacion} ${tipoAsignacionInline === "empresa" ? estilos.tabAsignacionActiva : ""}`}
                  onClick={() => cambiarPestanaAsignacion("empresa")}
                >
                  <Building size={13} />
                  <span>Empresa externa</span>
                </button>
              </div>

              <div className={estilos.tareasSection}>
                {/* Fila Composer Inline Permanente */}
                <div className={estilos.inlineComposer}>
                  <div className={estilos.inlineComposerInputs}>
                    <div
                      className={`${estilos.composerColumna} ${estilos.composerColumnaTarea} ${dropdownTareaAbierto ? estilos.columnaElevada : ""}`}
                      ref={refDropdownTarea}
                    >
                      <div className={estilosModal.input}>
                        <ListChecks size={14} className={estilosModal.iconoInput} />
                        <input
                          type="text"
                          className={`${estilosModal.inputElemento} ${(tareaBuscada || tareaSeleccionadaId !== null) ? estilos.inputElementoConClear : ""}`}
                          placeholder="Buscar tarea genérica..."
                          value={tareaBuscada}
                          onChange={(e) => {
                            setTareaBuscada(e.target.value);
                            setTareaSeleccionadaId(null);
                            setDropdownTareaAbierto(true);
                          }}
                          onFocus={() => setDropdownTareaAbierto(true)}
                        />
                        {(tareaBuscada || tareaSeleccionadaId !== null) && (
                          <button
                            type="button"
                            className={estilos.btnClearInput}
                            onClick={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              setTareaBuscada("");
                              setTareaSeleccionadaId(null);
                              setDropdownTareaAbierto(false);
                            }}
                            title="Borrar selección de tarea"
                            aria-label="Borrar selección de tarea"
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>

                      {dropdownTareaAbierto && (
                        <div className={`${estilosModal.listaOpcionesPersonalizada} ${estilos.listaOpcionesFlotante}`}>
                          {tareasFiltradas.length > 0 ? (
                            tareasFiltradas.map((t) => (
                              <div
                                key={t.id}
                                className={`${estilosModal.opcionPersonalizada} ${estilos.opcionTareaDropdown}`}
                                onClick={() => seleccionarTarea(t)}
                              >
                                <span className={estilos.nombreTareaDropdown}>{t.nombre}</span>
                                {t.especialidadNombre && (
                                  <span className={estilos.especialidadTareaDropdown}>
                                    {t.especialidadNombre}
                                  </span>
                                )}
                              </div>
                            ))
                          ) : (
                            <div className={estilosModal.opcionVacia}>No se encontraron tareas</div>
                          )}
                        </div>
                      )}
                    </div>

                    <div
                      className={`${estilos.composerColumna} ${estilos.composerColumnaAsignado} ${dropdownAsignadoAbierto ? estilos.columnaElevada : ""}`}
                      ref={refDropdownAsignado}
                    >
                      <div className={estilosModal.input}>
                        {tipoAsignacionInline === "tecnico" ? (
                          <User size={14} className={estilosModal.iconoInput} />
                        ) : (
                          <Building size={14} className={estilosModal.iconoInput} />
                        )}
                        <input
                          type="text"
                          className={`${estilosModal.inputElemento} ${(asignadoBuscado || tecnicoSeleccionadoLeg !== null || empresaSeleccionadaCuit !== null) ? estilos.inputElementoConClear : ""}`}
                          placeholder={tipoAsignacionInline === "tecnico" ? "Buscar técnico..." : "Buscar empresa externa..."}
                          value={asignadoBuscado}
                          onChange={(e) => {
                            setAsignadoBuscado(e.target.value);
                            setTecnicoSeleccionadoLeg(null);
                            setEmpresaSeleccionadaCuit(null);
                            setDropdownAsignadoAbierto(true);
                          }}
                          onFocus={() => setDropdownAsignadoAbierto(true)}
                        />
                        {(asignadoBuscado || tecnicoSeleccionadoLeg !== null || empresaSeleccionadaCuit !== null) && (
                          <button
                            type="button"
                            className={estilos.btnClearInput}
                            onClick={(e) => {
                              e.stopPropagation();
                              e.preventDefault();
                              setAsignadoBuscado("");
                              setTecnicoSeleccionadoLeg(null);
                              setEmpresaSeleccionadaCuit(null);
                              setDropdownAsignadoAbierto(false);
                            }}
                            title={tipoAsignacionInline === "tecnico" ? "Borrar selección de técnico" : "Borrar selección de empresa"}
                            aria-label={tipoAsignacionInline === "tecnico" ? "Borrar selección de técnico" : "Borrar selección de empresa"}
                          >
                            <X size={13} />
                          </button>
                        )}
                      </div>
                      {dropdownAsignadoAbierto && (
                        <div className={`${estilosModal.listaOpcionesPersonalizada} ${estilos.listaOpcionesFlotante}`}>
                          {tipoAsignacionInline === "tecnico" ? (
                            tecnicosFiltrados.length > 0 ? (
                              tecnicosFiltrados.map((t) => {
                                const initials = t.nombre.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();
                                const noDisponible = t.estaDisponible === false;
                                return (
                                  <div 
                                    key={t.legajo} 
                                    className={`${estilosModal.opcionPersonalizada} ${estilos.opcionConAvatar} ${noDisponible ? estilos.opcionInhabilitada : ''}`} 
                                    onClick={() => !noDisponible && seleccionarTecnico(t)}
                                  >
                                    <Avatar initials={initials} size={20} tipo="tecnico" title={t.nombre} />
                                    <span className={noDisponible ? estilos.textoTecnicoInhabilitado : ''}>
                                      {t.nombre}
                                      {noDisponible && ' (No disponible)'}
                                    </span>
                                  </div>
                                );
                              })
                            ) : (
                              <div className={estilosModal.opcionVacia}>
                                {tareaSeleccionadaId ? "No hay técnicos especializados en esta tarea" : "No se encontraron técnicos"}
                              </div>
                            )
                          ) : (
                            empresasFiltradas.length > 0 ? (
                              empresasFiltradas.map((emp) => {
                                const initials = emp.nombre.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();
                                return (
                                  <div key={emp.cuit} className={`${estilosModal.opcionPersonalizada} ${estilos.opcionConAvatar}`} onClick={() => seleccionarEmpresa(emp)}>
                                    <Avatar initials={initials} size={20} tipo="empresa" title={emp.nombre} />
                                    <span>{emp.nombre}</span>
                                  </div>
                                );
                              })
                            ) : (
                              <div className={estilosModal.opcionVacia}>
                                {tareaSeleccionadaId ? "No hay empresas externas especializadas en esta tarea" : "No se encontraron empresas externas"}
                              </div>
                            )
                          )}
                        </div>
                      )}
                    </div>

                    <button 
                      type="button" 
                      className={estilos.btnSaveInline} 
                      onClick={guardarLineaInline}
                      disabled={!tareaSeleccionadaId || (tipoAsignacionInline === "tecnico" ? !tecnicoSeleccionadoLeg : !empresaSeleccionadaCuit)}
                      title="Agregar línea de tarea"
                      aria-label="Agregar línea de tarea"
                    >
                      <Plus size={14} />
                    </button>
                  </div>

                  {/* Especialidad requerida mostrada abajo de toda la fila de inputs */}
                  {tareaObj && (
                    <div className={estilos.avisoEspecialidadRow}>
                      <span className={estilos.etiquetaEspecialidad}>Especialidad requerida:</span>
                      <span className={estilos.valorEspecialidadGris}>
                        {tareaObj.especialidadNombre || 'General'}
                      </span>
                      {tipoAsignacionInline === "tecnico" && tecnicosFiltrados.length === 0 && (
                        <span className={estilos.alertaSinTecnicos}> (Sin técnicos disponibles)</span>
                      )}
                    </div>
                  )}
                </div>

              <div className={lineasGuardadas.length ? estilos.tareasList : estilos.tareasListEmpty}>
                {lineasGuardadas.length === 0 && (
                  <div className={estilos.emptyText}>No se han agregado líneas de tarea a esta orden.</div>
                )}

                {/* Tareas guardadas */}
                {lineasGuardadas.map((l, index) => {
                  const nombreTarea = tareasGenericas.find(t => String(t.id) === l.tar_id)?.nombre;
                  const asignado = l.tipoAsignacion === "tecnico" 
                    ? tecnicos.find(t => String(t.legajo) === l.tec_leg)?.nombre || `Técnico #${l.tec_leg}`
                    : empresasExternas.find(e => String(e.cuit) === l.empex_cuit)?.nombre || `Empresa #${l.empex_cuit}`;
                  const iniciales = asignado.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();
                  
                  return (
                    <div key={l.uiId} className={estilos.taskItem}>
                      <div className={estilos.taskColumnaPrincipal}>
                        <div className={estilos.taskIcon}>
                          <span className={estilos.taskNumero}>{index + 1}</span>
                        </div>
                        <div className={estilos.taskInfo}>
                          <div className={estilos.taskName}>{nombreTarea}</div>
                        </div>
                      </div>
                      <div className={estilos.taskColumnaAsignado}>
                        <Avatar initials={iniciales} size={20} tipo={l.tipoAsignacion} title={asignado} />
                        <span className={estilos.asignadoTexto} title={asignado}>
                          {asignado}
                        </span>
                        <button
                          type="button"
                          onClick={() => borrarLinea(l.uiId)}
                          className={`${estilos.btnAction} ${estilos.btnActionDelete}`}
                          title="Quitar tarea"
                          aria-label="Quitar tarea"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            {errores.tareas && (
              <span className={estilosModal.etiquetaErrorFormato}>{errores.tareas}</span>
            )}
          </div>
          </div>

          <div className={estilos.modalFooter}>
            <BotonAccion
              variante="cancelar"
              type="button"
              texto={esEdicion ? "Cerrar" : "Cancelar"}
              onClick={alCerrar}
              disabled={estaGuardando}
            />
            <BotonAccion
              variante="confirmar"
              type="submit"
              texto={estaGuardando ? (esEdicion ? "Guardando..." : "Creando...") : (esEdicion ? "Guardar cambios" : "Crear")}
              icono={esEdicion ? <Check size={14} /> : <Plus size={14} />}
              posicionIcono="derecha"
              disabled={estaGuardando}
            />
          </div>
        </form>
      </div>
    </Modal>
  );
};

export default FormularioOR;
