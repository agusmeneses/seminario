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
} from "lucide-react";

import type { FormularioOR as DatosFormularioOR, PrioridadOR } from "../../../types/or";
import { Modal } from "../../../components/Modal";
import { Avatar } from "../../../components/Avatar";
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
}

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
  alGuardar: (datos: DatosFormularioOR) => void;
  estaGuardando?: boolean;
  equipos: EquipoOpcion[];
  tecnicos: TecnicoOpcion[];
  empresasExternas: EmpresaExternaOpcion[];
  tareasGenericas: TareaGenericaOpcion[];
  valoresIniciales?: DatosFormularioOR | null;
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
}) => {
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

  // Inicialización
  useEffect(() => {
    if (estaAbierto) {
      if (valoresIniciales) {
        setEquipoSeleccionadoId(Number(valoresIniciales.eqp_id));
        const eq = equipos.find(e => String(e.id) === String(valoresIniciales.eqp_id));
        setEquipoBuscado(eq ? eq.nombre : "");
        setPrioridad(valoresIniciales.prioridad);
        setDescripcion(valoresIniciales.descripcion || "");
        // Nota: para editar habría que cargar también las líneas de tarea, pero según dijiste editar está deshabilitado por ahora.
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
  }, [estaAbierto, valoresIniciales]);

  // Click Outside hooks
  useClickOutside(refDropdownEquipo, () => setDropdownEquipoAbierto(false));
  useClickOutside(refDropdownPrioridad, () => setDropdownPrioridadAbierta(false));
  useClickOutside(refDropdownTarea, () => setDropdownTareaAbierto(false));
  useClickOutside(refDropdownAsignado, () => setDropdownAsignadoAbierto(false));

  // --- Filtrado de Opciones ---
  const equiposFiltrados = useMemo(() => {
    const texto = equipoBuscado.toLowerCase();
    return equipos.filter(
      (e) =>
        e.nombre.toLowerCase().includes(texto) ||
        String(e.id).includes(texto) ||
        (e.codigo || '').toLowerCase().includes(texto)
    );
  }, [equipos, equipoBuscado]);

  const tareasFiltradas = useMemo(() => {
    return tareasGenericas.filter((t) =>
      t.nombre.toLowerCase().includes(tareaBuscada.toLowerCase())
    );
  }, [tareasGenericas, tareaBuscada]);

  const tecnicosFiltrados = useMemo(() => {
    let result = tecnicos.filter((t) =>
      t.nombre.toLowerCase().includes(asignadoBuscado.toLowerCase())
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
    let result = empresasExternas.filter((e) =>
      e.nombre.toLowerCase().includes(asignadoBuscado.toLowerCase())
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
            <h2 className={estilos.modalTitle} id="tituloModalOR">Nueva orden de reparación</h2>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className={estilos.modalBody}>
            {/* Fila: Equipo (70%) y Prioridad (30%) */}
            <div className={estilos.fila}>
              <div style={{ flex: 7, position: "relative", display: "flex", flexDirection: "column", gap: "6px" }} ref={refDropdownEquipo}>
                <p className={estilosModal.label}>
                  <span className={estilosModal.labelText}>Equipo a reparar </span>
                  <span className={estilosModal.required}>*</span>
                </p>
                <div className={`${estilosModal.input} ${errores.equipo ? estilosModal.inputConError : ""}`}>
                  <Monitor size={14} className={estilosModal.iconoInput} />
                  <input
                    type="text"
                    className={estilosModal.inputElemento}
                    style={{ paddingLeft: 34 }}
                    placeholder="Buscar por nombre, ID o código..."
                    value={equipoBuscado}
                    onChange={(e) => {
                      setEquipoBuscado(e.target.value);
                      setEquipoSeleccionadoId(null);
                      setDropdownEquipoAbierto(true);
                      if (errores.equipo) setErrores({ ...errores, equipo: undefined });
                    }}
                    onFocus={() => setDropdownEquipoAbierto(true)}
                  />
                </div>
                {errores.equipo && <span className={estilosModal.etiquetaErrorFormato}>{errores.equipo}</span>}
                {dropdownEquipoAbierto && (
                  <div className={estilosModal.listaOpcionesPersonalizada}>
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

              <div style={{ flex: 3, position: "relative", display: "flex", flexDirection: "column", gap: "6px" }} ref={refDropdownPrioridad}>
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
                  <div className={estilosModal.listaOpcionesPersonalizada}>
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

            {/* Líneas de Tarea (Rediseñado dinámico) */}
            <div className={estilos.tareasSection}>
              <div className={estilos.tareasHeader}>
                <ListChecks size={15} color="#4fa89f" />
                <span className={estilos.tareasHeaderTitle}>Líneas de tarea <span className={estilosModal.required}>*</span></span>
                <span className={estilos.tareasHeaderCount} style={{ marginLeft: "auto" }}>{lineasGuardadas.length} agregadas</span>
              </div>
              {errores.tareas && (
                <div style={{ color: "#ef4444", fontSize: "11px", padding: "0 10px" }}>{errores.tareas}</div>
              )}

              {/* Fila Composer Inline Permanente */}
              <div className={estilos.inlineComposer}>
                <div style={{ flex: 1, position: "relative" }} ref={refDropdownTarea}>
                  <div className={estilosModal.input}>
                    <ListChecks size={14} className={estilosModal.iconoInput} />
                    <input
                      type="text"
                      className={estilosModal.inputElemento}
                      style={{ paddingLeft: 34 }}
                      placeholder="Buscar tarea genérica..."
                      value={tareaBuscada}
                      onChange={(e) => {
                        setTareaBuscada(e.target.value);
                        setTareaSeleccionadaId(null);
                        setDropdownTareaAbierto(true);
                      }}
                      onFocus={() => setDropdownTareaAbierto(true)}
                    />
                  </div>
                  {dropdownTareaAbierto && (
                    <div className={estilosModal.listaOpcionesPersonalizada}>
                      {tareasFiltradas.length > 0 ? (
                        tareasFiltradas.map((t) => (
                          <div key={t.id} className={estilosModal.opcionPersonalizada} onClick={() => seleccionarTarea(t)}>
                            {t.nombre}
                          </div>
                        ))
                      ) : (
                        <div className={estilosModal.opcionVacia}>No se encontraron tareas</div>
                      )}
                    </div>
                  )}
                </div>

                <div className={estilos.typeToggle}>
                  <button
                    type="button"
                    className={`${estilos.typeBtn} ${tipoAsignacionInline === "tecnico" ? estilos.typeBtnActive : estilos.typeBtnInactive}`}
                    onClick={() => { setTipoAsignacionInline("tecnico"); setAsignadoBuscado(""); setTecnicoSeleccionadoLeg(null); }}
                  >
                    <Wrench size={12} />
                    {tipoAsignacionInline === "tecnico" && <span className={estilos.btnText}>Técnico</span>}
                  </button>
                  <button
                    type="button"
                    className={`${estilos.typeBtn} ${tipoAsignacionInline === "empresa" ? estilos.typeBtnActive : estilos.typeBtnInactive}`}
                    onClick={() => { setTipoAsignacionInline("empresa"); setAsignadoBuscado(""); setEmpresaSeleccionadaCuit(null); }}
                  >
                    <Building size={12} />
                    {tipoAsignacionInline === "empresa" && <span className={estilos.btnText}>Externo</span>}
                  </button>
                </div>

                <div style={{ flex: 1, position: "relative" }} ref={refDropdownAsignado}>
                  <div className={estilosModal.input}>
                    <User size={14} className={estilosModal.iconoInput} />
                    <input
                      type="text"
                      className={estilosModal.inputElemento}
                      style={{ paddingLeft: 34 }}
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
                  </div>
                  {dropdownAsignadoAbierto && (
                    <div className={estilosModal.listaOpcionesPersonalizada}>
                      {tipoAsignacionInline === "tecnico" ? (
                        tecnicosFiltrados.length > 0 ? (
                          tecnicosFiltrados.map((t) => {
                            const initials = t.nombre.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();
                            return (
                              <div 
                                key={t.legajo} 
                                className={`${estilosModal.opcionPersonalizada} ${t.estaDisponible === false ? estilosModal.opcionInhabilitada : ''}`} 
                                style={{ 
                                  display: 'flex', 
                                  alignItems: 'center', 
                                  gap: '8px',
                                  cursor: t.estaDisponible === false ? 'not-allowed' : 'pointer',
                                  color: t.estaDisponible === false ? 'var(--color-texto-atenuado)' : 'inherit',
                                  fontStyle: t.estaDisponible === false ? 'italic' : 'normal'
                                }} 
                                onClick={() => t.estaDisponible !== false && seleccionarTecnico(t)}
                              >
                                <Avatar initials={initials} size={20} tipo="tecnico" title={t.nombre} />
                                {t.nombre}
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
                              <div key={emp.cuit} className={estilosModal.opcionPersonalizada} style={{ display: 'flex', alignItems: 'center', gap: '8px' }} onClick={() => seleccionarEmpresa(emp)}>
                                <Avatar initials={initials} size={20} tipo="empresa" title={emp.nombre} />
                                {emp.nombre}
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
                >
                  <Plus size={14} />
                </button>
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
                    <div key={l.uiId} className={estilos.taskItem} style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1 }}>
                        <div className={estilos.taskIcon}>
                          <span style={{ color: "#65b6b0", fontSize: "11px", fontWeight: "600" }}>{index + 1}</span>
                        </div>
                        <div className={estilos.taskInfo}>
                          <div className={estilos.taskName}>{nombreTarea}</div>
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: "12px", marginLeft: "auto" }}>
                        <Avatar initials={iniciales} size={24} tipo={l.tipoAsignacion} title={asignado} />
                        <button type="button" onClick={() => borrarLinea(l.uiId)} className={`${estilos.btnAction} ${estilos.btnActionDelete}`}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          <div className={estilos.modalFooter}>
            <button type="button" onClick={alCerrar} className={estilos.btnCancel} disabled={estaGuardando}>Cancelar</button>
            <button type="submit" disabled={estaGuardando} className={estilos.btnSubmit}>
              <Check size={15} />
              {estaGuardando ? "Guardando..." : "Guardar"}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
};

export default FormularioOR;
