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
  Pencil,
  Lock,
} from "lucide-react";

import type { FormularioOR as DatosFormularioOR, PrioridadOR } from "../../../types/or";
import type { FallaGenericaOpcion } from "../../../types/falla";
export type { FallaGenericaOpcion };
import { Modal } from "../../../components/Modal";
import { BotonAccion } from "../../../components/BotonAccion";
import { Avatar } from "../../../components/Avatar";
import { normalizarTexto } from "../../../lib/utilsBusqueda";
import estilos from "./FormularioOR.module.css";
import estilosModal from "../../../components/ModalFormulario.module.css";

export interface EquipoOpcion {
  id: number;
  nombre: string;
  modelo?: string;
  marca?: string | null;
}

export interface TecnicoOpcion {
  legajo: number;
  nombre: string;
  cuitEmpresa?: number;
  especialidades: number[];
  estaDisponible?: boolean;
  urlFoto?: string | null;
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

export interface FallaConfirmada {
  uiId: string;
  fa_id: string;
  nombre?: string;
  detalle_falla?: string;
}

export interface FallaInicial {
  fa_id: string;
  detalle_falla?: string;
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
  fallasGenericas?: FallaGenericaOpcion[];
  fallasIniciales?: FallaInicial[];
  valoresIniciales?: DatosFormularioOR | null;
  // HU-49: modo edición
  esEdicion?: boolean;
  // Equipo fijo cuando la OR tiene tickets vinculados (no se puede cambiar)
  equipoBloqueado?: boolean;
  lineasIniciales?: LineaTareaInicial[];
  // HU-53: modo orden preventiva (creada por un plan)
  esPreventivo?: boolean;
  planId?: string;
  ordenId?: string | number;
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
  fallasGenericas = [],
  fallasIniciales = [],
  valoresIniciales,
  esEdicion = false,
  equipoBloqueado = false,
  lineasIniciales = [],
  esPreventivo = false,
  planId,
  ordenId,
}) => {
  const numeroOR = ordenId ? String(ordenId).padStart(3, "0") : "";
  // --- Estados de Formulario Base ---
  const [equipoBuscado, setEquipoBuscado] = useState("");
  const [equipoSeleccionadoId, setEquipoSeleccionadoId] = useState<number | null>(null);
  const [dropdownEquipoAbierto, setDropdownEquipoAbierto] = useState(false);
  const refDropdownEquipo = useRef<HTMLDivElement>(null);

  const [prioridad, setPrioridad] = useState<PrioridadOR>(0); // Baja
  const [dropdownPrioridadAbierta, setDropdownPrioridadAbierta] = useState(false);
  const refDropdownPrioridad = useRef<HTMLDivElement>(null);

  const [descripcion, setDescripcion] = useState("");

  // --- Estados de Secciones Colapsables ---
  const [seccionFallasAbierta, setSeccionFallasAbierta] = useState(true);
  const [seccionTareasAbierta, setSeccionTareasAbierta] = useState(true);

  // --- Estados de las Líneas de Tarea ---
  const [lineaEnEdicionUiId, setLineaEnEdicionUiId] = useState<string | null>(null);

  // --- Estados de Fallas ---
  const [fallasGuardadas, setFallasGuardadas] = useState<FallaConfirmada[]>([]);
  const [fallaBuscada, setFallaBuscada] = useState("");
  const [dropdownFallaAbierto, setDropdownFallaAbierto] = useState(false);
  const refDropdownFalla = useRef<HTMLDivElement>(null);

  // --- Estados de las Líneas de Tarea ---
  const [lineasGuardadas, setLineasGuardadas] = useState<LineaTareaConfirmada[]>([]);
  const [errores, setErrores] = useState<{ equipo?: string; tareas?: string; fallas?: string }>({});

  // Estados del composer inline de tareas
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

  const estaAbiertoPrevio = useRef(false);

  // Inicialización (en edición precarga también las líneas guardadas y fallas)
  // Solo se ejecuta al abrirse el modal para no resetear el estado del usuario mientras interactúa
  useEffect(() => {
    if (estaAbierto && !estaAbiertoPrevio.current) {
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
              tipoAsignacion: (l.empex_cuit ? 'empresa' : 'tecnico') as 'tecnico' | 'empresa',
              lintarNro: String(l.lintarNro),
            }))
          );
          setFallasGuardadas(
            (fallasIniciales || []).map((f, i) => {
              const fg = fallasGenericas.find((g) => String(g.id) === String(f.fa_id));
              return {
                uiId: `falla-${i}-${f.fa_id}`,
                fa_id: String(f.fa_id),
                nombre: fg?.nombre,
                detalle_falla: f.detalle_falla || fg?.descripcion || fg?.nombre,
              };
            })
          );
        } else {
          setLineasGuardadas(
            (valoresIniciales.tareas || []).map((l, i) => ({
              uiId: `nueva-${i}-${l.tar_id}`,
              tar_id: String(l.tar_id),
              tec_leg: l.tec_leg ? String(l.tec_leg) : undefined,
              empex_cuit: l.empex_cuit ? String(l.empex_cuit) : undefined,
              tipoAsignacion: (l.empex_cuit ? 'empresa' : 'tecnico') as 'tecnico' | 'empresa',
            }))
          );
          setFallasGuardadas(
            (valoresIniciales.fallas || []).map((f, i) => {
              const fg = fallasGenericas.find((g) => String(g.id) === String(f.fa_id));
              return {
                uiId: `nueva-falla-${i}-${f.fa_id}`,
                fa_id: String(f.fa_id),
                nombre: fg?.nombre || f.nombre,
                detalle_falla: f.detalle_falla || fg?.descripcion || fg?.nombre,
              };
            })
          );
        }
        setLineaEnEdicionUiId(null);
        cancelarInline();
        cancelarInlineFalla();
      } else {
        setEquipoBuscado("");
        setEquipoSeleccionadoId(null);
        setPrioridad(2);
        setDescripcion("");
        setLineasGuardadas([]);
        setFallasGuardadas([]);
        setLineaEnEdicionUiId(null);
        cancelarInline();
        cancelarInlineFalla();
      }
      setSeccionFallasAbierta(true);
      setSeccionTareasAbierta(true);
      setErrores({});
    }
    estaAbiertoPrevio.current = estaAbierto;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estaAbierto, valoresIniciales, equipos, esEdicion, lineasIniciales, fallasIniciales, fallasGenericas]);

  // Manejo unificado de clics fuera para cerrar desplegables (sin fase de captura)
  useEffect(() => {
    const manejarClicFuera = (e: MouseEvent | TouchEvent) => {
      const objetivo = e.target as Node;
      if (refDropdownEquipo.current && !refDropdownEquipo.current.contains(objetivo)) {
        setDropdownEquipoAbierto(false);
      }
      if (refDropdownPrioridad.current && !refDropdownPrioridad.current.contains(objetivo)) {
        setDropdownPrioridadAbierta(false);
      }
      if (refDropdownFalla.current && !refDropdownFalla.current.contains(objetivo)) {
        setDropdownFallaAbierto(false);
      }
      if (refDropdownTarea.current && !refDropdownTarea.current.contains(objetivo)) {
        setDropdownTareaAbierto(false);
      }
      if (refDropdownAsignado.current && !refDropdownAsignado.current.contains(objetivo)) {
        setDropdownAsignadoAbierto(false);
      }
    };

    document.addEventListener("mousedown", manejarClicFuera);
    document.addEventListener("touchstart", manejarClicFuera);
    return () => {
      document.removeEventListener("mousedown", manejarClicFuera);
      document.removeEventListener("touchstart", manejarClicFuera);
    };
  }, []);

  // --- Filtrado de Opciones ---
  const equiposFiltrados = useMemo(() => {
    const texto = normalizarTexto(equipoBuscado);
    return equipos.filter(
      (e) =>
        normalizarTexto(e.nombre).includes(texto) ||
        String(e.id).includes(texto) ||
        String(e.id).padStart(3, "0").includes(texto)
    );
  }, [equipos, equipoBuscado]);

  const tareasFiltradas = useMemo(() => {
    const texto = normalizarTexto(tareaBuscada);
    let result = tareasGenericas.filter((t) =>
      normalizarTexto(t.nombre).includes(texto)
    );

    if (tipoAsignacionInline === "tecnico" && tecnicoSeleccionadoLeg) {
      const tecnico = tecnicos.find((t) => t.legajo === tecnicoSeleccionadoLeg);
      if (tecnico) {
        result = result.filter((t) =>
          (tecnico.especialidades || []).includes(t.especialidadId)
        );
      }
    } else if (tipoAsignacionInline === "empresa" && empresaSeleccionadaCuit) {
      const empresa = empresasExternas.find((e) => e.cuit === empresaSeleccionadaCuit);
      if (empresa) {
        result = result.filter((e) =>
          (empresa.especialidades || []).includes(e.especialidadId)
        );
      }
    }

    return result;
  }, [
    tareasGenericas,
    tareaBuscada,
    tipoAsignacionInline,
    tecnicoSeleccionadoLeg,
    empresaSeleccionadaCuit,
    tecnicos,
    empresasExternas,
  ]);

  const fallasFiltradas = useMemo(() => {
    const texto = normalizarTexto(fallaBuscada);
    return fallasGenericas.filter(
      (f) =>
        normalizarTexto(f.nombre).includes(texto) ||
        normalizarTexto(f.descripcion).includes(texto)
    );
  }, [fallasGenericas, fallaBuscada]);

  // Tareas del plan preventivo ya presentes en la OR
  const tareasDelPlan = useMemo(() => {
    return lineasGuardadas.map((l) => {
      const infoTG = tareasGenericas.find((t) => String(t.id) === l.tar_id);
      return {
        uiId: l.uiId,
        tarId: Number(l.tar_id),
        nombre: infoTG?.nombre || `Tarea #${l.tar_id}`,
        especialidadNombre: infoTG?.especialidadNombre || "General",
        especialidadId: infoTG?.especialidadId,
        linea: l,
      };
    });
  }, [lineasGuardadas, tareasGenericas]);

  // Tareas ya presentes en la OR que coinciden con el texto buscado (para modificar su asignación)
  const tareasDelPlanFiltradas = useMemo(() => {
    const texto = normalizarTexto(tareaBuscada);
    return tareasDelPlan.filter((tp) => normalizarTexto(tp.nombre).includes(texto));
  }, [tareasDelPlan, tareaBuscada]);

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
    // Preservar la tarea genérica seleccionada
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

  const cancelarInlineFalla = () => {
    setFallaBuscada("");
    setDropdownFallaAbierto(false);
  };

  // --- Acciones de Fallas ---
  const seleccionarFalla = (f: FallaGenericaOpcion) => {
    const yaAgregada = fallasGuardadas.some((item) => item.fa_id === String(f.id));
    if (yaAgregada) {
      setFallasGuardadas((prev) => prev.filter((item) => item.fa_id !== String(f.id)));
      return;
    }

    setFallasGuardadas((prev) => [
      ...prev,
      {
        uiId: `falla-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
        fa_id: String(f.id),
        nombre: f.nombre,
        detalle_falla: f.descripcion || f.nombre,
      },
    ]);
    if (errores.fallas) setErrores((prev) => ({ ...prev, fallas: undefined }));
  };

  const borrarFalla = (uiId: string) => {
    setFallasGuardadas((prev) => prev.filter((f) => f.uiId !== uiId));
  };

  // --- Acciones de Tareas ---
  const guardarLineaInline = () => {
    if (!tareaSeleccionadaId) return;
    if (tipoAsignacionInline === "tecnico" && !tecnicoSeleccionadoLeg) return;
    if (tipoAsignacionInline === "empresa" && !empresaSeleccionadaCuit) return;

    const nuevaLinea: LineaTareaConfirmada = {
      uiId: `tarea-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`,
      tar_id: String(tareaSeleccionadaId),
      tipoAsignacion: tipoAsignacionInline,
      tec_leg: tipoAsignacionInline === "tecnico" ? String(tecnicoSeleccionadoLeg) : undefined,
      empex_cuit: tipoAsignacionInline === "empresa" ? String(empresaSeleccionadaCuit) : undefined,
    };

    setLineasGuardadas((prev) => [...prev, nuevaLinea]);
    cancelarInline();
    if (errores.tareas) setErrores((prev) => ({ ...prev, tareas: undefined }));
  };

  const borrarLinea = (uiId: string) => {
    setLineasGuardadas((prev) => prev.filter((l) => l.uiId !== uiId));
  };

  // --- Helpers de asignación en Modo Preventivo (HU-53) ---
  const iniciarEdicionTarea = (linea: LineaTareaConfirmada) => {
    setLineaEnEdicionUiId(linea.uiId);
    const idTar = Number(linea.tar_id);
    setTareaSeleccionadaId(idTar);
    const tg = tareasGenericas.find((t) => t.id === idTar);
    setTareaBuscada(tg?.nombre || `Tarea #${idTar}`);
    setDropdownTareaAbierto(false);

    if (linea.empex_cuit) {
      setTipoAsignacionInline("empresa");
      setEmpresaSeleccionadaCuit(Number(linea.empex_cuit));
      const emp = empresasExternas.find((e) => String(e.cuit) === linea.empex_cuit);
      setAsignadoBuscado(emp?.nombre || `Empresa #${linea.empex_cuit}`);
      setTecnicoSeleccionadoLeg(null);
    } else if (linea.tec_leg) {
      setTipoAsignacionInline("tecnico");
      setTecnicoSeleccionadoLeg(Number(linea.tec_leg));
      const tec = tecnicos.find((t) => String(t.legajo) === linea.tec_leg);
      setAsignadoBuscado(tec?.nombre || `Técnico #${linea.tec_leg}`);
      setEmpresaSeleccionadaCuit(null);
    } else {
      setTipoAsignacionInline("tecnico");
      setTecnicoSeleccionadoLeg(null);
      setEmpresaSeleccionadaCuit(null);
      setAsignadoBuscado("");
    }
    setDropdownAsignadoAbierto(false);
  };

  const cancelarEdicionTarea = () => {
    setLineaEnEdicionUiId(null);
    cancelarInline();
  };

  const guardarAsignacionPreventiva = () => {
    if (!lineaEnEdicionUiId) return;
    setLineasGuardadas((prev) =>
      prev.map((l) => {
        if (l.uiId !== lineaEnEdicionUiId) return l;
        return {
          ...l,
          tipoAsignacion: tipoAsignacionInline,
          tec_leg: tipoAsignacionInline === "tecnico" && tecnicoSeleccionadoLeg ? String(tecnicoSeleccionadoLeg) : undefined,
          empex_cuit: tipoAsignacionInline === "empresa" && empresaSeleccionadaCuit ? String(empresaSeleccionadaCuit) : undefined,
        };
      })
    );
    cancelarEdicionTarea();
  };

  // --- Guardar Formulario ---
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const nuevosErrores: { equipo?: string; tareas?: string; fallas?: string } = {};

    if (!equipoSeleccionadoId && !esPreventivo) {
      nuevosErrores.equipo = "Seleccione un equipo válido de la lista.";
    }

    if (!esPreventivo && fallasGuardadas.length === 0) {
      nuevosErrores.fallas = "Debe agregar al menos una falla a la orden.";
      setSeccionFallasAbierta(true);
    }

    if (lineasGuardadas.length === 0) {
      nuevosErrores.tareas = "Debe agregar al menos una línea de tarea.";
      setSeccionTareasAbierta(true);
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
      fallas: esPreventivo
        ? []
        : fallasGuardadas.map((f) => ({
            fa_id: f.fa_id,
            nombre: f.nombre,
            detalle_falla: f.detalle_falla,
          })),
      tareas: lineasGuardadas.map((l) => ({
        tar_id: l.tar_id,
        tec_leg: l.tec_leg,
        empex_cuit: l.empex_cuit,
        ...(l.lintarNro ? { lintar_nro: l.lintarNro } : {}),
      })),
    };

    alGuardar(datosOR);
  };

  const labelsPrioridad: Record<number, string> = { 0: "Baja", 1: "Media", 2: "Alta" };
  const claseColorPrioridad: Record<number, string> = {
    0: estilos.iconoPrioridadBaja,
    1: estilos.iconoPrioridadMedia,
    2: estilos.iconoPrioridadAlta,
  };
  const hayEquipoSeleccionado = Boolean(equipoBuscado || equipoSeleccionadoId !== null);
  const filaPrioridadElevada = dropdownEquipoAbierto || dropdownPrioridadAbierta;

  return (
    <Modal
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      anchoMaximo="640px"
      ariaLabelledby="tituloModalOR"
      className={estilos.contenedorModal}
    >
      <div className={estilos.modalHeader}>
        <div className={estilos.modalHeaderLeft}>
          <div className={estilos.headerFilaTitulo}>
            <h2 className={estilos.modalTitle} id="tituloModalOR">
              {esEdicion
                ? (numeroOR ? `Orden de reparación N.º ${numeroOR}` : "Editar orden de reparación")
                : "Nueva orden de reparación"}
            </h2>
          </div>
        </div>
        {planId && (
          <span className={estilos.badgePlanHeader} title={`Plan preventivo asociado #${planId}`}>
            Plan #{planId}
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className={estilos.formularioModal}>
        <div className={estilos.modalBody}>
            {/* Fila: Equipo (70%) y Prioridad (30%) */}
            <div className={`${estilos.fila} ${filaPrioridadElevada ? estilos.filaSuperiorElevada : estilos.filaSuperior}`}>
              <div className={dropdownEquipoAbierto ? estilos.columnaEquipoElevada : estilos.columnaEquipo} ref={refDropdownEquipo}>
                <p className={estilosModal.label}>
                  <span className={estilosModal.labelText}>Equipo a reparar </span>
                  <span className={estilosModal.required}>*</span>
                </p>
                <div className={`${estilosModal.input} ${errores.equipo ? estilosModal.inputConError : ""} ${(equipoBloqueado || esPreventivo) ? estilosModal.inputInhabilitado : ""}`}>
                  <Monitor size={14} className={estilosModal.iconoInput} />
                  <input
                    type="text"
                    className={`${estilosModal.inputElemento} ${hayEquipoSeleccionado && !equipoBloqueado && !esPreventivo ? estilos.inputConIconoYClear : estilos.inputConIcono}`}
                    placeholder="Buscar por nombre o ID..."
                    value={equipoBuscado}
                    onChange={(e) => {
                      setEquipoBuscado(e.target.value);
                      setEquipoSeleccionadoId(null);
                      setDropdownEquipoAbierto(true);
                      if (errores.equipo) setErrores({ ...errores, equipo: undefined });
                    }}
                    onFocus={() => { if (!equipoBloqueado && !esPreventivo) setDropdownEquipoAbierto(true); }}
                    disabled={equipoBloqueado || esPreventivo}
                    title={
                      esPreventivo
                        ? "Equipo asignado por el plan de mantenimiento preventivo"
                        : equipoBloqueado
                          ? "El equipo no se puede cambiar porque la OR tiene tickets vinculados"
                          : undefined
                    }
                  />
                  {hayEquipoSeleccionado && !equipoBloqueado && !esPreventivo && (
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
                {equipoBloqueado && !esPreventivo && (
                  <span className={estilos.notaEquipoBloqueado}>
                    El equipo no se puede cambiar porque la OR tiene tickets vinculados.
                  </span>
                )}
                {dropdownEquipoAbierto && !equipoBloqueado && !esPreventivo && (
                  <div className={`${estilosModal.listaOpcionesPersonalizada} ${estilos.listaOpcionesFlotante}`}>
                    {equiposFiltrados.length > 0 ? (
                      equiposFiltrados.map((eq) => (
                        <div key={eq.id} className={estilosModal.opcionPersonalizada} onClick={() => seleccionarEquipo(eq)}>
                          {eq.nombre} (#{eq.id})
                        </div>
                      ))
                    ) : (
                      <div className={estilosModal.opcionVacia}>No se encontraron equipos</div>
                    )}
                  </div>
                )}
              </div>

              <div className={dropdownPrioridadAbierta ? estilos.columnaPrioridadElevada : estilos.columnaPrioridad} ref={refDropdownPrioridad}>
                <p className={estilosModal.label}>
                  <span className={estilosModal.labelText}>Prioridad </span>
                  <span className={estilosModal.required}>*</span>
                </p>
                {esPreventivo ? (
                  <div
                    className={`${estilosModal.input} ${estilos.selectorPrioridadBloqueado}`}
                    title="Prioridad fija de mantenimiento preventivo"
                  >
                    <AlertTriangle size={14} className={`${estilos.iconoPrioridad} ${claseColorPrioridad[prioridad] || estilos.iconoPrioridadBaja}`} />
                    <div className={estilos.textoPrioridad}>{labelsPrioridad[prioridad]}</div>
                    <Lock size={13} className={estilos.chevronPrioridad} />
                  </div>
                ) : (
                  <div
                    className={`${estilosModal.input} ${estilos.selectorPrioridad}`}
                    onClick={() => setDropdownPrioridadAbierta(!dropdownPrioridadAbierta)}
                  >
                    <AlertTriangle size={14} className={`${estilos.iconoPrioridad} ${claseColorPrioridad[prioridad] || estilos.iconoPrioridadBaja}`} />
                    <div className={estilos.textoPrioridad}>{labelsPrioridad[prioridad]}</div>
                    <ChevronDown size={14} className={estilos.chevronPrioridad} />
                  </div>
                )}
                {dropdownPrioridadAbierta && !esPreventivo && (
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
            <div className={estilos.seccionFormulario}>
              <p className={estilosModal.label}>
                <span className={estilosModal.labelText}>
                  {esPreventivo ? "Descripción del mantenimiento" : "Descripción del problema "}
                </span>
              </p>
              <div className={estilosModal.textareaContenedor}>
                <FileText size={14} className={estilosModal.iconoInputTextarea} />
                <textarea
                  className={`${estilosModal.textareaElemento} ${esPreventivo ? estilos.textareaBloqueado : ""}`}
                  placeholder={esPreventivo ? "Sin descripción..." : "Detalla el desperfecto técnico o trabajo a realizar en el equipo..."}
                  value={descripcion}
                  onChange={(e) => setDescripcion(e.target.value)}
                  readOnly={esPreventivo}
                  disabled={esPreventivo}
                />
              </div>
            </div>

            {/* SECCIÓN 1 (Colapsable): Fallas genéricas identificadas (solo correctivo) */}
            {!esPreventivo && (
              <div className={`${estilos.seccionColapsable} ${dropdownFallaAbierto ? estilos.seccionColapsableElevada : ""}`}>
                <button
                  type="button"
                  className={`${estilos.cabeceraColapsable} ${seccionFallasAbierta ? estilos.cabeceraColapsableAbierta : ""}`}
                  onClick={() => setSeccionFallasAbierta((prev) => !prev)}
                  aria-expanded={seccionFallasAbierta}
                >
                  <span className={estilos.cabeceraColapsableTitulo}>
                    <AlertTriangle size={14} className={estilos.iconoCabeceraFallas} />
                    <span className={estilos.textoCabecera}>Fallas identificadas</span>
                    <span className={estilosModal.required}>*</span>
                    <span className={`${estilos.contadorBadge} ${estilos.contadorBadgeFalla}`}>
                      {fallasGuardadas.length} {fallasGuardadas.length === 1 ? "falla" : "fallas"}
                    </span>
                  </span>
                  <span className={`${estilos.iconoChevron} ${seccionFallasAbierta ? estilos.iconoChevronAbierto : ""}`}>
                    <ChevronDown size={14} />
                  </span>
                </button>

                {seccionFallasAbierta && (
                  <div className={estilos.cuerpoColapsable}>
                    <div className={estilos.fallasSection}>
                      {/* Selector de Fallas con lista desplegable y búsqueda continua */}
                      <div className={estilos.inlineComposerFallas}>
                        <div className={estilos.inlineComposerInputs}>
                          <div
                            className={`${estilos.composerColumna} ${dropdownFallaAbierto ? estilos.columnaElevada : ""}`}
                            ref={refDropdownFalla}
                          >
                            <div
                              className={`${estilosModal.input} ${estilos.contenedorSelectFalla}`}
                              onClick={() => setDropdownFallaAbierto((prev) => !prev)}
                            >
                              <AlertTriangle size={14} className={estilosModal.iconoInput} />
                              <input
                                type="text"
                                className={`${estilosModal.inputElemento} ${estilos.inputElementoConFallaSelect} ${fallaBuscada ? estilos.inputElementoConClear : ""}`}
                                placeholder="Buscar y seleccionar fallas..."
                                value={fallaBuscada}
                                onChange={(e) => {
                                  setFallaBuscada(e.target.value);
                                  setDropdownFallaAbierto(true);
                                  if (errores.fallas) setErrores((prev) => ({ ...prev, fallas: undefined }));
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter") {
                                    e.preventDefault();
                                    if (fallasFiltradas.length > 0) {
                                      seleccionarFalla(fallasFiltradas[0]);
                                    }
                                  }
                                }}
                              />
                              {fallaBuscada && (
                                <button
                                  type="button"
                                  className={estilos.btnClearInputFalla}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    e.preventDefault();
                                    setFallaBuscada("");
                                    setDropdownFallaAbierto(false);
                                  }}
                                  title="Borrar búsqueda"
                                  aria-label="Borrar búsqueda"
                                >
                                  <X size={13} />
                                </button>
                              )}
                              <ChevronDown
                                size={14}
                                className={`${estilos.chevronFalla} ${dropdownFallaAbierto ? estilos.chevronFallaAbierto : ""}`}
                              />
                            </div>

                            {dropdownFallaAbierto && (
                              <div className={`${estilosModal.listaOpcionesPersonalizada} ${estilos.listaOpcionesFlotante}`}>
                                {fallasFiltradas.length > 0 ? (
                                  fallasFiltradas.map((f) => {
                                    const yaAgregada = fallasGuardadas.some((fg) => fg.fa_id === String(f.id));
                                    return (
                                      <div
                                        key={f.id}
                                        className={`${estilos.opcionFallaDropdown} ${yaAgregada ? estilos.opcionFallaYaAgregada : ""}`}
                                        onClick={() => seleccionarFalla(f)}
                                      >
                                        <div className={estilos.opcionFallaFila}>
                                          <AlertTriangle size={13} className={estilos.iconoFallaOpcion} />
                                          <span className={estilos.nombreFallaDropdown}>{f.nombre}</span>
                                          {yaAgregada && (
                                            <Check size={14} className={estilos.iconoCheckYaAgregada} />
                                          )}
                                        </div>
                                        {f.descripcion && (
                                          <span className={estilos.descripcionFallaDropdown}>
                                            {f.descripcion}
                                          </span>
                                        )}
                                      </div>
                                    );
                                  })
                                ) : (
                                  <div className={estilosModal.opcionVacia}>No se encontraron fallas</div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                      </div>

                      <div className={fallasGuardadas.length ? estilos.tareasList : estilos.tareasListEmpty}>
                        {fallasGuardadas.length === 0 && (
                          <div className={estilos.emptyText}>No se han agregado fallas a esta orden.</div>
                        )}

                        {/* Lista de fallas agregadas */}
                        {fallasGuardadas.map((f, index) => {
                          const fg = fallasGenericas.find((item) => String(item.id) === f.fa_id);
                          const nombreFalla = f.nombre || fg?.nombre || `Falla #${f.fa_id}`;
                          const descFalla = f.detalle_falla || fg?.descripcion;

                          return (
                            <div key={f.uiId} className={estilos.taskItem}>
                              <div className={estilos.taskColumnaPrincipal}>
                                <div className={estilos.fallaIcon}>
                                  <span className={estilos.fallaNumero}>{index + 1}</span>
                                </div>
                                <div className={estilos.taskInfo}>
                                  <div className={estilos.taskName}>{nombreFalla}</div>
                                  {descFalla && descFalla !== nombreFalla && (
                                    <div className={estilos.subtextoFallaItem} title={descFalla}>
                                      {descFalla}
                                    </div>
                                  )}
                                </div>
                              </div>
                              <div className={estilos.taskColumnaAcciones}>
                                <button
                                  type="button"
                                  onClick={() => borrarFalla(f.uiId)}
                                  className={`${estilos.btnAction} ${estilos.btnActionDelete}`}
                                  title="Quitar falla"
                                  aria-label="Quitar falla"
                                >
                                  <Trash2 size={13} />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                    {errores.fallas && (
                      <span className={estilosModal.etiquetaErrorFormato}>{errores.fallas}</span>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* SECCIÓN 2 (Colapsable): Líneas de tarea */}
            <div className={`${estilos.seccionColapsable} ${(dropdownTareaAbierto || dropdownAsignadoAbierto) ? estilos.seccionColapsableElevada : ""}`}>
              <button
                type="button"
                className={`${estilos.cabeceraColapsable} ${seccionTareasAbierta ? estilos.cabeceraColapsableAbierta : ""}`}
                onClick={() => setSeccionTareasAbierta((prev) => !prev)}
                aria-expanded={seccionTareasAbierta}
              >
                <span className={estilos.cabeceraColapsableTitulo}>
                  <Wrench size={14} className={estilos.iconoCabeceraTareas} />
                  <span className={estilos.textoCabecera}>
                    {esPreventivo ? "Asignación de tareas del plan" : "Líneas de tarea"}
                  </span>
                  <span className={estilosModal.required}>*</span>
                  <span className={`${estilos.contadorBadge} ${estilos.contadorBadgeTarea}`}>
                    {lineasGuardadas.length} {lineasGuardadas.length === 1 ? "tarea" : "tareas"}
                  </span>
                </span>
                <span className={`${estilos.iconoChevron} ${seccionTareasAbierta ? estilos.iconoChevronAbierto : ""}`}>
                  <ChevronDown size={14} />
                </span>
              </button>

              {seccionTareasAbierta && (
                <div className={estilos.cuerpoColapsable}>
                  {/* Pestañas de asignación: Técnico vs Empresa Externa */}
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
                    {esPreventivo && lineaEnEdicionUiId && (
                      <div className={estilos.avisoComposerPreventivo}>
                        Modificando asignación de tarea. Seleccione el técnico o empresa externa y presione confirmar.
                      </div>
                    )}

                    {/* Composer */}
                    <div className={estilos.inlineComposer}>
                      <div className={estilos.inlineComposerInputs}>
                        {/* Selector de tarea */}
                        <div
                          className={`${estilos.composerColumna} ${estilos.composerColumnaTarea} ${dropdownTareaAbierto ? estilos.columnaElevada : ""}`}
                          ref={refDropdownTarea}
                        >
                          <div className={estilosModal.input}>
                            <ListChecks size={14} className={estilosModal.iconoInput} />
                            <input
                              type="text"
                              className={`${estilosModal.inputElemento} ${(tareaBuscada || tareaSeleccionadaId !== null) ? estilos.inputElementoConClear : ""}`}
                              placeholder={esPreventivo ? "Modificar una tarea del plan o agregar otra..." : "Buscar tarea genérica..."}
                              value={tareaBuscada}
                              onChange={(e) => {
                                if (!lineaEnEdicionUiId) {
                                  setTareaBuscada(e.target.value);
                                  setTareaSeleccionadaId(null);
                                  setDropdownTareaAbierto(true);
                                }
                              }}
                              onFocus={() => { if (!lineaEnEdicionUiId) setDropdownTareaAbierto(true); }}
                              onClick={() => { if (!lineaEnEdicionUiId) setDropdownTareaAbierto(true); }}
                              readOnly={Boolean(lineaEnEdicionUiId)}
                            />
                            {(tareaBuscada || tareaSeleccionadaId !== null) && (
                              <button
                                type="button"
                                className={estilos.btnClearInput}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  e.preventDefault();
                                  if (lineaEnEdicionUiId) {
                                    cancelarEdicionTarea();
                                  } else {
                                    setTareaBuscada("");
                                    setTareaSeleccionadaId(null);
                                  }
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
                              {esPreventivo && tareasDelPlanFiltradas.length > 0 && (
                                <>
                                  <div className={estilos.encabezadoGrupoDropdown}>Tareas de la orden (modificar asignación)</div>
                                  {tareasDelPlanFiltradas.map((tp) => (
                                    <div
                                      key={tp.uiId}
                                      className={`${estilosModal.opcionPersonalizada} ${estilos.opcionTareaDropdown}`}
                                      onClick={() => {
                                        iniciarEdicionTarea(tp.linea);
                                        setDropdownTareaAbierto(false);
                                      }}
                                    >
                                      <span className={estilos.nombreTareaDropdown}>{tp.nombre}</span>
                                      <span className={estilos.especialidadTareaDropdown}>
                                        {tp.especialidadNombre} · {tp.linea.tec_leg ? (tecnicos.find(t => String(t.legajo) === tp.linea.tec_leg)?.nombre || `Técnico #${tp.linea.tec_leg}`) : tp.linea.empex_cuit ? (empresasExternas.find(e => String(e.cuit) === tp.linea.empex_cuit)?.nombre || `Empresa #${tp.linea.empex_cuit}`) : "Sin asignar"}
                                      </span>
                                    </div>
                                  ))}
                                </>
                              )}
                              {esPreventivo && tareasFiltradas.length > 0 && (
                                <div className={estilos.encabezadoGrupoDropdown}>Agregar otra tarea a la orden</div>
                              )}
                              {tareasFiltradas.length > 0 ? (
                                tareasFiltradas.map((t) => (
                                  <div
                                    key={t.id}
                                    className={`${estilosModal.opcionPersonalizada} ${estilos.opcionTareaDropdown}`}
                                    onClick={(e) => { e.stopPropagation(); seleccionarTarea(t); }}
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
                                (!esPreventivo || tareasDelPlanFiltradas.length === 0) && (
                                  <div className={estilosModal.opcionVacia}>
                                    {tipoAsignacionInline === "tecnico" && tecnicoSeleccionadoLeg
                                      ? "No hay tareas asociadas a las especialidades de este técnico"
                                      : tipoAsignacionInline === "empresa" && empresaSeleccionadaCuit
                                      ? "No hay tareas asociadas a las especialidades de esta empresa"
                                      : "No se encontraron tareas"}
                                  </div>
                                )
                              )}
                            </div>
                          )}
                        </div>

                        {/* Selector de Asignado */}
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
                              onClick={() => setDropdownAsignadoAbierto(true)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  if (lineaEnEdicionUiId) {
                                    guardarAsignacionPreventiva();
                                  } else {
                                    guardarLineaInline();
                                  }
                                }
                              }}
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
                                        className={`${estilosModal.opcionPersonalizada} ${estilos.opcionConAvatar} ${noDisponible ? estilos.opcionInhabilitada : ""}`}
                                        onClick={(e) => { e.stopPropagation(); if (!noDisponible) seleccionarTecnico(t); }}
                                      >
                                        <Avatar initials={initials} size={20} tipo="tecnico" title={t.nombre} urlImagen={t.urlFoto} />
                                        <span className={noDisponible ? estilos.textoTecnicoInhabilitado : ""}>
                                          {t.nombre}
                                          {noDisponible && " (No disponible)"}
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
                                      <div key={emp.cuit} className={`${estilosModal.opcionPersonalizada} ${estilos.opcionConAvatar}`} onClick={(e) => { e.stopPropagation(); seleccionarEmpresa(emp); }}>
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

                        {lineaEnEdicionUiId ? (
                          <>
                            <button
                              type="button"
                              className={estilos.btnSaveInline}
                              onClick={guardarAsignacionPreventiva}
                              title="Guardar asignación de la tarea"
                              aria-label="Guardar asignación de la tarea"
                            >
                              <Check size={14} />
                            </button>
                            <button
                              type="button"
                              className={estilos.btnCancelInline}
                              onClick={cancelarEdicionTarea}
                              title="Cancelar asignación"
                              aria-label="Cancelar asignación"
                            >
                              <X size={14} />
                            </button>
                          </>
                        ) : (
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
                        )}
                      </div>

                      {/* Especialidad requerida */}
                      {tareaObj && (
                        <div className={estilos.avisoEspecialidadRow}>
                          <span className={estilos.etiquetaEspecialidad}>Especialidad requerida:</span>
                          <span className={estilos.valorEspecialidadGris}>
                            {tareaObj.especialidadNombre || "General"}
                          </span>
                          {tipoAsignacionInline === "tecnico" && tecnicosFiltrados.length === 0 && (
                            <span className={estilos.alertaSinTecnicos}> (Sin técnicos disponibles)</span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className={lineasGuardadas.length ? estilos.tareasList : estilos.tareasListEmpty}>
                      {lineasGuardadas.length === 0 && (
                        <div className={estilos.emptyText}>No hay tareas registradas en esta orden.</div>
                      )}

                      {/* Tareas guardadas */}
                      {lineasGuardadas.map((l, index) => {
                        const tg = tareasGenericas.find((t) => String(t.id) === l.tar_id);
                        const nombreTarea = tg?.nombre || `Tarea #${l.tar_id}`;
                        const especialidadNombre = tg?.especialidadNombre;
                        const sinAsignar = !l.tec_leg && !l.empex_cuit;

                        let asignado = "Sin asignar";
                        let asignadoFoto: string | null = null;
                        if (l.tec_leg) {
                          const tec = tecnicos.find((t) => String(t.legajo) === l.tec_leg);
                          asignado = tec?.nombre || `Técnico #${l.tec_leg}`;
                          asignadoFoto = tec?.urlFoto ?? null;
                        } else if (l.empex_cuit) {
                          asignado = empresasExternas.find((e) => String(e.cuit) === l.empex_cuit)?.nombre || `Empresa #${l.empex_cuit}`;
                        }
                        const iniciales = sinAsignar ? "" : asignado.split(" ").map((n) => n[0]).join("").substring(0, 2).toUpperCase();

                        const estaEditandoEstaLinea = l.uiId === lineaEnEdicionUiId;

                        return (
                          <div
                            key={l.uiId}
                            className={`${estilos.taskItem} ${estaEditandoEstaLinea ? estilos.taskItemEditando : ""}`}
                          >
                            <div className={estilos.taskColumnaPrincipal}>
                              <div className={estilos.taskIcon}>
                                <span className={estilos.taskNumero}>{index + 1}</span>
                              </div>
                              <div className={estilos.taskInfo}>
                                <div className={estilos.taskName}>{nombreTarea}</div>
                                {especialidadNombre && (
                                  <div className={estilos.subtextoTareaItem}>
                                    {especialidadNombre}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className={estilos.taskColumnaAsignado}>
                              {sinAsignar ? (
                                <span className={estilos.sinAsignarBadge}>Sin asignar</span>
                              ) : (
                                <>
                                  <Avatar initials={iniciales} size={20} tipo={l.tipoAsignacion} title={asignado} urlImagen={asignadoFoto} />
                                  <span className={estilos.asignadoTexto} title={asignado}>
                                    {asignado}
                                  </span>
                                </>
                              )}

                              {esPreventivo && (Boolean(l.lintarNro) || !esEdicion) ? (
                                <button
                                  type="button"
                                  onClick={() => iniciarEdicionTarea(l)}
                                  className={`${estilos.btnEditarAsignacion} ${estaEditandoEstaLinea ? estilos.btnEditarAsignacionActivo : ""}`}
                                  title={sinAsignar ? "Asignar técnico o empresa externa" : "Modificar asignación"}
                                  aria-label="Modificar asignación de tarea"
                                >
                                  <Pencil size={12} />
                                  <span>{sinAsignar ? "Asignar" : "Modificar"}</span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => borrarLinea(l.uiId)}
                                  className={`${estilos.btnAction} ${estilos.btnActionDelete}`}
                                  title="Quitar tarea"
                                  aria-label="Quitar tarea"
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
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
              )}
            </div>
          </div>

          <div className={estilos.modalFooter}>
            <BotonAccion
              variante="cancelar"
              type="button"
              texto="Cancelar"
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
    </Modal>
  );
};

export default FormularioOR;
