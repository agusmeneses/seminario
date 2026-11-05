import React, { useState, useEffect, useRef } from "react";
import {
  Tag,
  FileText,
  Package,
  Building2,
  MapPin,
  ShieldCheck,
  ChevronDown,
  Activity,
} from "lucide-react";
import { Equipo, FormularioNuevoEquipo } from "../../types/equipo";
import { TipoEquipo } from "../../types/tipoEquipo";
import { Proveedor } from "../../types/proveedor";
import { Ubicacion } from "../../types/ubicacion";
import { ModalFormulario } from "../../components/ModalFormulario";
import { SelectorFecha } from "../../components/SelectorFecha";
import { MAPA_ICONOS } from "./TabTipos";
import { sonTextosIguales, normalizarTexto } from "../../lib/utilsBusqueda";
import estilos from "../../components/ModalFormulario.module.css";

interface PropiedadesFormularioEquipo {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  equipoAEditar?: Equipo | null;
  alCerrar: () => void;
  alGuardar: (datos: FormularioNuevoEquipo) => Promise<void> | void;
  tiposEquipo: TipoEquipo[];
  proveedores: Proveedor[];
  ubicaciones: Ubicacion[];
  equiposExistentes: Equipo[];
}

const estadoInicial: FormularioNuevoEquipo = {
  nombre: "",
  codigo: "",
  modelo: "",
  marca: "",
  ubiId: "",
  teqId: "",
  provCuit: "",
  fechaCompra: "",
  tipoGarantia: "0",
  estado: "0",
  prioridad: "",
};

const OPCIONES_TIPO_GARANTIA = ["0", "1", "2", "3"];

const MAPA_DURACION_GARANTIA: Record<string, string> = {
  "0": "6 meses",
  "1": "12 meses",
  "2": "18 meses",
  "3": "24 meses",
};

const OPCIONES_ESTADO_EQUIPO = [
  { valor: "0", etiqueta: "Funcional" },
  { valor: "1", etiqueta: "En mantenimiento" },
  { valor: "2", etiqueta: "Fuera de servicio" },
  { valor: "3", etiqueta: "Retirado" },
];

export const FormularioEquipo: React.FC<PropiedadesFormularioEquipo> = ({
  estaAbierto,
  estaGuardando = false,
  equipoAEditar,
  alCerrar,
  alGuardar,
  tiposEquipo,
  proveedores,
  ubicaciones,
  equiposExistentes,
}) => {
  const [datosFormulario, setDatosFormulario] =
    useState<FormularioNuevoEquipo>(estadoInicial);
  const [erroresValidacion, setErroresValidacion] = useState<
    Record<string, string>
  >({});
  const [menuAbierto, setMenuAbierto] = useState<string | null>(null);
  const [busquedas, setBusquedas] = useState<Record<string, string>>({});
  const [edificioId, setEdificioId] = useState<string>("");

  const refSelectTeqId = useRef<HTMLDivElement>(null);
  const refSelectProvCuit = useRef<HTMLDivElement>(null);
  const refSelectEdificioId = useRef<HTMLDivElement>(null);
  const refSelectUbiId = useRef<HTMLDivElement>(null);
  const refSelectTipoGarantia = useRef<HTMLDivElement>(null);
  const refSelectEstado = useRef<HTMLDivElement>(null);

  const esEdicion = !!equipoAEditar;

  useEffect(() => {
    if (estaAbierto) {
      if (equipoAEditar) {
        setDatosFormulario({
          nombre: equipoAEditar.nombre,
          codigo: equipoAEditar.codigo || "",
          modelo: equipoAEditar.modelo || "",
          marca: equipoAEditar.marca || "",
          ubiId: String(equipoAEditar.ubiId),
          teqId: String(equipoAEditar.teqId),
          provCuit: String(equipoAEditar.provCuit),
          fechaCompra: equipoAEditar.fechaCompra || "",
          tipoGarantia: String(equipoAEditar.tipoGarantia || "0"),
          estado:
            equipoAEditar.estado !== null && equipoAEditar.estado !== undefined
              ? String(equipoAEditar.estado)
              : "0",
          prioridad: equipoAEditar.prioridad
            ? String(equipoAEditar.prioridad)
            : "",
        });
        
        const ubi = ubicaciones.find(u => String(u.id) === String(equipoAEditar.ubiId));
        if (ubi) {
          setEdificioId(String(ubi.idEdificio));
        } else {
          setEdificioId("");
        }
        setBusquedas({
          teqId: tiposEquipo.find(t => String(t.id) === String(equipoAEditar.teqId))?.nombre || "",
          provCuit: proveedores.find(p => String(p.cuit) === String(equipoAEditar.provCuit))?.nombre || "",
          ubiId: ubi ? `Oficina ${ubi.oficina}` : "",
          tipoGarantia: equipoAEditar.tipoGarantia ? `Tipo ${Number(equipoAEditar.tipoGarantia) + 1} (${MAPA_DURACION_GARANTIA[equipoAEditar.tipoGarantia]})` : ""
        });
      } else {
        setDatosFormulario({
          ...estadoInicial,
          estado: "0",
          fechaCompra: new Date().toISOString().split("T")[0],
        });
        setBusquedas({});
      }
      setErroresValidacion({});
      setMenuAbierto(null);
    }
  }, [estaAbierto, equipoAEditar]);

  useEffect(() => {
    const manejarClicFuera = (evento: MouseEvent) => {
      const contenedores = [
        refSelectTeqId,
        refSelectProvCuit,
        refSelectEdificioId,
        refSelectUbiId,
        refSelectTipoGarantia,
        refSelectEstado,
      ];
      const clicDentro = contenedores.some(
        (ref) => ref.current && ref.current.contains(evento.target as Node),
      );
      if (!clicDentro) setMenuAbierto(null);
    };

    document.addEventListener("mousedown", manejarClicFuera);
    return () => document.removeEventListener("mousedown", manejarClicFuera);
  }, []);

  const manejarCambio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value, type } = e.target;
    const val = type === "checkbox" ? e.target.checked : value;
    setDatosFormulario((prev) => ({ ...prev, [name]: val }));
    if (erroresValidacion[name]) {
      setErroresValidacion((prev) => {
        const n = { ...prev };
        delete n[name];
        return n;
      });
    }
  };

  const seleccionarCampo = (campo: string, valor: string, nombreBusqueda?: string) => {
    setDatosFormulario((prev) => ({ ...prev, [campo]: valor }));
    if (erroresValidacion[campo]) {
      setErroresValidacion((prev) => {
        const n = { ...prev };
        delete n[campo];
        return n;
      });
    }
    if (nombreBusqueda !== undefined) {
      setBusquedas(prev => ({ ...prev, [campo]: nombreBusqueda }));
    }
    setMenuAbierto(null);
  };

  const manejarCambioBusqueda = (campo: string, valor: string) => {
    setBusquedas(prev => ({ ...prev, [campo]: valor }));
    setDatosFormulario(prev => ({ ...prev, [campo]: "" }));
    setMenuAbierto(campo);
  };

  const manejarCambioFecha = (campo: string, fecha: string) => {
    setDatosFormulario((prev) => ({ ...prev, [campo]: fecha }));
    if (erroresValidacion[campo]) {
      setErroresValidacion((prev) => {
        const n = { ...prev };
        delete n[campo];
        return n;
      });
    }
  };

  const manejarEnvio = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const errores: Record<string, string> = {};

    if (!datosFormulario.nombre.trim()) errores.nombre = "Campo obligatorio.";
    else if (datosFormulario.nombre.trim().length > 120)
      errores.nombre = "Max 120 carac.";
    else if (
      equiposExistentes.some(
        (eq) =>
          eq.id !== equipoAEditar?.id &&
          sonTextosIguales(eq.nombre, datosFormulario.nombre),
      )
    )
      errores.nombre = "Ya existe ese nombre.";



    if (!datosFormulario.modelo.trim()) errores.modelo = "Campo obligatorio.";
    else if (datosFormulario.modelo.trim().length > 80)
      errores.modelo = "Max 80 carac.";

    if (!datosFormulario.marca.trim()) {
      errores.marca = "Campo obligatorio.";
    } else if (datosFormulario.marca.trim().length > 60) {
      errores.marca = "Max 60 carac.";
    }

    if (!datosFormulario.teqId)
      errores.teqId = "Debe seleccionar un tipo de equipo.";
    if (!datosFormulario.provCuit)
      errores.provCuit = "Debe seleccionar un proveedor.";
    if (!datosFormulario.ubiId)
      errores.ubiId = "Debe seleccionar una ubicación.";
    if (!datosFormulario.tipoGarantia && datosFormulario.tipoGarantia !== "0")
      errores.tipoGarantia = "Debe seleccionar un tipo de garantía.";
    if (!datosFormulario.fechaCompra) {
      errores.fechaCompra = "Campo obligatorio.";
    } else {
      const hoy = new Date();
      hoy.setHours(0, 0, 0, 0);
      const fechaIngresada = new Date(
        `${datosFormulario.fechaCompra}T00:00:00`,
      );
      if (fechaIngresada > hoy) {
        errores.fechaCompra = "No puede ser futura.";
      }
    }

    if (esEdicion && (!datosFormulario.estado || datosFormulario.estado.trim() === "")) {
      errores.estado = "Debe seleccionar un estado.";
    }

    if (Object.keys(errores).length > 0) {
      setErroresValidacion(errores);
      return;
    }

    await alGuardar(datosFormulario);
  };

  const renderizarErrorCampo = (campo: keyof FormularioNuevoEquipo) => {
    const error = erroresValidacion[campo];
    if (!error) return null;
    return <span className={estilos.etiquetaErrorFormato}>{error}</span>;
  };



  const edificios = React.useMemo(() => {
    const map = new Map();
    ubicaciones.forEach(u => {
      if (u.idEdificio && !map.has(String(u.idEdificio))) {
        map.set(String(u.idEdificio), { id: String(u.idEdificio), nombre: u.nombreEdificio || "Edificio Desconocido" });
      }
    });
    return Array.from(map.values()).sort((a, b) => a.nombre.localeCompare(b.nombre));
  }, [ubicaciones]);

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={esEdicion ? "Editar equipo" : "Nuevo equipo"}
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      textoBotonConfirmar={esEdicion ? "Guardar cambios" : "Crear"}
      anchoMaximo={esEdicion ? "640px" : "610px"}
    >
      {/* Fila 1: Nombre de equipo, Tipo de equipo y Estado (solo en edición) */}
      <div className={estilos.fieldRow}>
        <div className={esEdicion ? estilos.thirdField : estilos.halfField}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Nombre </span>
            <span className={estilos.required}>*</span>
          </p>
          <div
            className={`${estilos.input} ${erroresValidacion.nombre ? estilos.inputConError : ""}`}
          >
            <Tag size={14} className={estilos.iconoInput} />
            <input
              name="nombre"
              type="text"
              maxLength={120}
              className={estilos.inputElemento}
              placeholder="Ej: PC Administracion 01"
              value={datosFormulario.nombre}
              onChange={manejarCambio}
              disabled={estaGuardando}
            />
          </div>
          {renderizarErrorCampo("nombre")}
        </div>

        <div className={esEdicion ? estilos.thirdField : estilos.halfField}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Tipo de equipo </span>
            <span className={estilos.required}>*</span>
          </p>
          <div
            className={estilos.contenedorSelectPersonalizado}
            ref={refSelectTeqId}
          >
            <div
              className={`${estilos.input} ${erroresValidacion.teqId ? estilos.inputConError : ""}`}
              onClick={() => !estaGuardando && setMenuAbierto("teqId")}
            >
              {(() => {
                const tipoSeleccionado = tiposEquipo.find((t) => String(t.id) === datosFormulario.teqId);
                const IconoSeleccionado = tipoSeleccionado && tipoSeleccionado.icono && MAPA_ICONOS[tipoSeleccionado.icono] ? MAPA_ICONOS[tipoSeleccionado.icono] : Tag;
                return <IconoSeleccionado size={14} className={estilos.iconoInput} style={{ color: datosFormulario.teqId ? 'var(--color-secundario-claro, #4fa89f)' : undefined }} />;
              })()}
              <input
                type="text"
                className={estilos.inputElemento}
                placeholder="Seleccionar tipo..."
                value={busquedas.teqId ?? ""}
                onChange={(e) => manejarCambioBusqueda("teqId", e.target.value)}
                onFocus={() => setMenuAbierto("teqId")}
                disabled={estaGuardando}
                style={{
                  cursor: estaGuardando ? 'not-allowed' : 'text',
                  paddingRight: (datosFormulario.teqId || busquedas.teqId) && !estaGuardando ? 48 : 28,
                }}
              />

              <ChevronDown
                size={14}
                className={`${estilos.dropdownIconPersonalizado} ${menuAbierto === "teqId" ? estilos.dropdownIconRotado : ""}`}
                style={{ position: 'absolute', right: '8px', cursor: 'pointer' }}
                onClick={(e) => { e.stopPropagation(); !estaGuardando && setMenuAbierto(menuAbierto === "teqId" ? null : "teqId"); }}
              />
            </div>
            {menuAbierto === "teqId" && (
              <div className={estilos.listaOpcionesPersonalizada}>
                {(() => {
                  const terminoTeq = normalizarTexto(datosFormulario.teqId ? "" : (busquedas.teqId || ""));
                  const tiposFiltrados = tiposEquipo.filter(t => normalizarTexto(t.nombre).includes(terminoTeq));
                  if (tiposFiltrados.length === 0) {
                    return (
                      <div className={estilos.opcionVacia}>
                        No hay tipos de equipo disponibles
                      </div>
                    );
                  }
                  return tiposFiltrados.map((t) => {
                    const estaSeleccionado = String(t.id) === datosFormulario.teqId;
                    const IconoOpcion = t.icono && MAPA_ICONOS[t.icono] ? MAPA_ICONOS[t.icono] : Tag;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={`${estilos.opcionPersonalizada} ${estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ""}`}
                        onClick={() => seleccionarCampo("teqId", String(t.id), t.nombre)}
                        style={{ display: 'flex', alignItems: 'center', gap: '8px' }}
                      >
                        <IconoOpcion size={14} style={{ color: 'var(--color-secundario-claro, #4fa89f)' }} />
                        {t.nombre}
                      </button>
                    );
                  });
                })()}
              </div>
            )}
          </div>
          {renderizarErrorCampo("teqId")}
        </div>

        {esEdicion && (
          <div className={estilos.thirdField}>
            <p className={estilos.halfLabel}>
              <span className={estilos.labelText}>Estado </span>
              <span className={estilos.required}>*</span>
            </p>
            <div
              className={estilos.contenedorSelectPersonalizado}
              ref={refSelectEstado}
            >
              <div
                role="button"
                tabIndex={0}
                className={`${estilos.botonSelectPersonalizado} ${estilos.botonSelectWrap} ${estaGuardando ? estilos.inputDeshabilitado : ""} ${erroresValidacion.estado ? estilos.inputConError : ""}`}
                onClick={() =>
                  !estaGuardando &&
                  setMenuAbierto(menuAbierto === "estado" ? null : "estado")
                }
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    if (!estaGuardando) {
                      setMenuAbierto(
                        menuAbierto === "estado" ? null : "estado"
                      );
                    }
                  }
                }}
              >
                <Activity
                  size={14}
                  className={estilos.iconoInputPersonalizado}
                  style={{ color: "var(--color-secundario-claro, #4fa89f)" }}
                />
                <span className={estilos.textoSelectPersonalizado}>
                  {OPCIONES_ESTADO_EQUIPO.find((o) => o.valor === datosFormulario.estado)?.etiqueta || "Seleccionar..."}
                </span>
                <ChevronDown
                  size={14}
                  className={`${estilos.dropdownIconPersonalizado} ${menuAbierto === "estado" ? estilos.dropdownIconRotado : ""}`}
                />
              </div>
              {menuAbierto === "estado" && (
                <div className={estilos.listaOpcionesPersonalizada}>
                  {OPCIONES_ESTADO_EQUIPO.map((opc) => {
                    const estaSeleccionado = datosFormulario.estado === opc.valor;
                    return (
                      <button
                        key={opc.valor}
                        type="button"
                        className={`${estilos.opcionPersonalizada} ${estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ""}`}
                        onClick={() => seleccionarCampo("estado", opc.valor)}
                      >
                        {opc.etiqueta}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            {renderizarErrorCampo("estado")}
          </div>
        )}
      </div>

      {/* Fila 2: Modelo y Marca */}
      <div className={estilos.fieldRow}>
        <div className={estilos.halfField}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Modelo </span>
            <span className={estilos.required}>*</span>
          </p>
          <div
            className={`${estilos.input} ${erroresValidacion.modelo ? estilos.inputConError : ""}`}
          >
            <Package size={14} className={estilos.iconoInput} />
            <input
              name="modelo"
              type="text"
              maxLength={80}
              className={estilos.inputElemento}
              placeholder="Ej: OptiPlex 3080"
              value={datosFormulario.modelo}
              onChange={manejarCambio}
              disabled={estaGuardando}
            />
          </div>
          {renderizarErrorCampo("modelo")}
        </div>

        <div className={estilos.halfField}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Marca </span>
            <span className={estilos.required}>*</span>
          </p>
          <div
            className={`${estilos.input} ${erroresValidacion.marca ? estilos.inputConError : ""}`}
          >
            <FileText size={14} className={estilos.iconoInput} />
            <input
              name="marca"
              type="text"
              maxLength={60}
              className={estilos.inputElemento}
              placeholder="Ej: Dell"
              value={datosFormulario.marca}
              onChange={manejarCambio}
              disabled={estaGuardando}
            />
          </div>
          {renderizarErrorCampo("marca")}
        </div>
      </div>

      {/* Fila 3: Edificio y Ubicación */}
      <div className={estilos.fieldRow}>
        <div className={estilos.halfField}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Edificio </span>
          </p>
          <div className={estilos.contenedorSelectPersonalizado} ref={refSelectEdificioId}>
            <div
              className={`${estilos.input} ${estaGuardando ? estilos.inputDeshabilitado : ""}`}
              onClick={() => !estaGuardando && setMenuAbierto("edificioId")}
            >
              <Building2
                size={14}
                className={estilos.iconoInput}
                style={{ color: edificioId ? 'var(--color-secundario-claro, #4fa89f)' : undefined }}
              />
              <input
                type="text"
                className={estilos.inputElemento}
                placeholder="Seleccionar edificio..."
                value={busquedas.edificioId ?? (edificios.find(e => e.id === edificioId)?.nombre || "")}
                onChange={(e) => {
                  const valor = e.target.value;
                  setBusquedas(prev => ({ ...prev, edificioId: valor }));
                  setMenuAbierto("edificioId");
                  if (!valor) {
                    setEdificioId("");
                    setDatosFormulario(prev => ({ ...prev, ubiId: "" }));
                    setBusquedas(prev => ({ ...prev, edificioId: "", ubiId: "" }));
                  }
                }}
                onFocus={() => setMenuAbierto("edificioId")}
                disabled={estaGuardando}
                style={{
                  cursor: estaGuardando ? "not-allowed" : "text",
                  paddingRight: (edificioId || busquedas.edificioId) && !estaGuardando ? 48 : 28,
                }}
              />

              <ChevronDown
                size={14}
                className={`${estilos.dropdownIconPersonalizado} ${menuAbierto === "edificioId" ? estilos.dropdownIconRotado : ""}`}
                style={{
                  position: "absolute",
                  right: "8px",
                  cursor: estaGuardando ? "not-allowed" : "pointer",
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  if (!estaGuardando) {
                    setMenuAbierto(menuAbierto === "edificioId" ? null : "edificioId");
                  }
                }}
              />
            </div>
            {menuAbierto === "edificioId" && (
              <div className={estilos.listaOpcionesPersonalizada}>
                {(() => {
                  const termino = normalizarTexto(busquedas.edificioId || "");
                  const edFiltrados = edificios.filter(ed => normalizarTexto(ed.nombre).includes(termino));
                  if (edFiltrados.length === 0) {
                    return <div className={estilos.opcionVacia}>No hay edificios disponibles</div>;
                  }
                  return edFiltrados.map((ed) => {
                    const estaSeleccionado = ed.id === edificioId;
                    return (
                      <button
                        key={ed.id}
                        type="button"
                        className={`${estilos.opcionPersonalizada} ${estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ""}`}
                        onClick={() => {
                          setEdificioId(ed.id);
                          setBusquedas(prev => {
                            const nuevo: Record<string, string> = { ...prev, edificioId: ed.nombre };
                            if (datosFormulario.ubiId) {
                              const ubiActual = ubicaciones.find(u => String(u.id) === datosFormulario.ubiId);
                              if (ubiActual && String(ubiActual.idEdificio) !== ed.id) {
                                delete nuevo.ubiId;
                              }
                            }
                            return nuevo;
                          });
                          if (datosFormulario.ubiId) {
                            const ubiActual = ubicaciones.find(u => String(u.id) === datosFormulario.ubiId);
                            if (ubiActual && String(ubiActual.idEdificio) !== ed.id) {
                              setDatosFormulario(prev => ({ ...prev, ubiId: "" }));
                            }
                          }
                          setMenuAbierto(null);
                        }}
                      >
                        {ed.nombre}
                      </button>
                    );
                  });
                })()}
              </div>
            )}
          </div>
        </div>

        <div className={estilos.halfField}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Ubicación </span>
            <span className={estilos.required}>*</span>
          </p>
          <div
            className={estilos.contenedorSelectPersonalizado}
            ref={refSelectUbiId}
          >
            <div
              className={`${estilos.input} ${erroresValidacion.ubiId ? estilos.inputConError : ""}`}
              onClick={() => !estaGuardando && setMenuAbierto("ubiId")}
            >
              <MapPin size={14} className={estilos.iconoInput} style={{ color: datosFormulario.ubiId ? 'var(--color-secundario-claro, #4fa89f)' : undefined }} />
              <input
                type="text"
                className={estilos.inputElemento}
                placeholder="Seleccionar ubicación..."
                value={busquedas.ubiId ?? ""}
                onChange={(e) => manejarCambioBusqueda("ubiId", e.target.value)}
                onFocus={() => setMenuAbierto("ubiId")}
                disabled={estaGuardando}
                style={{
                  cursor: estaGuardando ? 'not-allowed' : 'text',
                  paddingRight: (datosFormulario.ubiId || busquedas.ubiId) && !estaGuardando ? 48 : 28,
                }}
              />

              <ChevronDown
                size={14}
                className={`${estilos.dropdownIconPersonalizado} ${menuAbierto === "ubiId" ? estilos.dropdownIconRotado : ""}`}
                style={{ position: 'absolute', right: '8px', cursor: 'pointer' }}
                onClick={(e) => { e.stopPropagation(); !estaGuardando && setMenuAbierto(menuAbierto === "ubiId" ? null : "ubiId"); }}
              />
            </div>
            {menuAbierto === "ubiId" && (
              <div
                className={estilos.listaOpcionesPersonalizada}
                style={{ maxHeight: "160px" }}
              >
                {!edificioId ? (
                  <div className={estilos.opcionVacia}>
                    Seleccionar edificio
                  </div>
                ) : ubicaciones.length === 0 ? (
                  <div className={estilos.opcionVacia}>
                    No hay ubicaciones disponibles
                  </div>
                ) : (
                  (() => {
                    const termino = normalizarTexto(datosFormulario.ubiId ? "" : (busquedas.ubiId || ""));
                    const ubiFiltradas = ubicaciones.filter(u => {
                      if (String(u.idEdificio) !== edificioId) return false;
                      const nombreBusqueda = `Oficina ${u.oficina}`;
                      return normalizarTexto(nombreBusqueda).includes(termino);
                    });

                    if (ubiFiltradas.length === 0) {
                      return <div className={estilos.opcionVacia}>No hay coincidencias</div>;
                    }

                    const agrupadas = ubiFiltradas.reduce((acc, u) => {
                      const pisoStr = `Piso ${u.piso}`;
                      if (!acc[pisoStr]) acc[pisoStr] = [];
                      acc[pisoStr].push(u);
                      return acc;
                    }, {} as Record<string, Ubicacion[]>);

                    const pisosOrdenados = Object.keys(agrupadas).sort((a, b) => {
                       const pA = parseInt(a.replace('Piso ', '')) || 0;
                       const pB = parseInt(b.replace('Piso ', '')) || 0;
                       return pA - pB;
                    });

                    return pisosOrdenados.map((piso) => (
                      <React.Fragment key={`grupo-${piso}`}>
                        <div className={estilos.separadorEdificio}>
                          {piso}
                        </div>
                        {agrupadas[piso].map(u => {
                          const estaSeleccionado = String(u.id) === datosFormulario.ubiId;
                          const nombreVisual = `Oficina ${u.oficina}`;
                          return (
                            <button
                              key={u.id}
                              type="button"
                              className={`${estilos.opcionPersonalizada} ${estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ""}`}
                              onClick={() => seleccionarCampo("ubiId", String(u.id), nombreVisual)}
                            >
                              {nombreVisual}
                            </button>
                          );
                        })}
                      </React.Fragment>
                    ));
                  })()
                )}
              </div>
            )}
          </div>
          {renderizarErrorCampo("ubiId")}
        </div>

      </div>

      <div className={estilos.fieldRow}>
        <div style={{ flex: 4, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <p className={estilos.label}>
            <span className={estilos.labelText}>Proveedor </span>
            <span className={estilos.required}>*</span>
          </p>
          <div className={estilos.contenedorSelectPersonalizado} ref={refSelectProvCuit}>
            {esEdicion ? (
              <div
                className={`${estilos.input} ${estaGuardando || esEdicion ? estilos.inputDeshabilitado : ""} ${erroresValidacion.provCuit ? estilos.inputConError : ""}`}
                onClick={() => !esEdicion && !estaGuardando && setMenuAbierto("provCuit")}
                style={{ cursor: estaGuardando || esEdicion ? 'not-allowed' : 'pointer' }}
              >
                <Package
                  size={14}
                  className={estilos.iconoInput}
                  style={{ color: 'var(--color-secundario-claro, #4fa89f)', top: '10px', transform: 'none' }}
                />
                <div
                  className={estilos.textoWrapProveedor}
                  title={proveedores.find(p => String(p.cuit) === String(datosFormulario.provCuit))?.nombre || busquedas.provCuit || ""}
                >
                  {proveedores.find(p => String(p.cuit) === String(datosFormulario.provCuit))?.nombre || busquedas.provCuit || ""}
                </div>
              </div>
            ) : (
              <div
                className={`${estilos.input} ${estaGuardando || esEdicion ? estilos.inputDeshabilitado : ""} ${erroresValidacion.provCuit ? estilos.inputConError : ""}`}
                onClick={() => !esEdicion && !estaGuardando && setMenuAbierto("provCuit")}
                style={{ cursor: estaGuardando || esEdicion ? 'not-allowed' : 'text' }}
              >
                <Package
                  size={14}
                  className={estilos.iconoInput}
                  style={{ color: datosFormulario.provCuit ? 'var(--color-secundario-claro, #4fa89f)' : undefined }}
                />
                <input
                  type="text"
                  className={estilos.inputElemento}
                  placeholder="Seleccionar proveedor..."
                  value={busquedas.provCuit ?? ""}
                  onChange={(e) => manejarCambioBusqueda("provCuit", e.target.value)}
                  onFocus={() => !esEdicion && setMenuAbierto("provCuit")}
                  disabled={estaGuardando || esEdicion}
                  style={{
                    cursor: estaGuardando || esEdicion ? "not-allowed" : "text",
                    paddingRight: (datosFormulario.provCuit || busquedas.provCuit) && !estaGuardando && !esEdicion ? 48 : 28,
                  }}
                />

                <ChevronDown
                  size={14}
                  className={`${estilos.dropdownIconPersonalizado} ${menuAbierto === "provCuit" ? estilos.dropdownIconRotado : ""}`}
                  style={{ position: "absolute", right: "8px", cursor: estaGuardando || esEdicion ? "not-allowed" : "pointer" }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!esEdicion && !estaGuardando) {
                      setMenuAbierto(menuAbierto === "provCuit" ? null : "provCuit");
                    }
                  }}
                />
              </div>
            )}
            {menuAbierto === "provCuit" && !esEdicion && (
              <div className={estilos.listaOpcionesPersonalizada}>
                {(() => {
                  const terminoProv = normalizarTexto(datosFormulario.provCuit ? "" : (busquedas.provCuit || ""));
                  const proveedoresFiltrados = proveedores.filter(p => normalizarTexto(p.nombre).includes(terminoProv));
                  if (proveedoresFiltrados.length === 0) {
                    return <div className={estilos.opcionVacia}>No hay proveedores disponibles</div>;
                  }
                  return proveedoresFiltrados.map((p) => {
                    const estaSeleccionado = String(p.cuit) === datosFormulario.provCuit;
                    return (
                      <button
                        key={p.cuit}
                        type="button"
                        className={`${estilos.opcionPersonalizada} ${estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ""}`}
                        onClick={() => seleccionarCampo("provCuit", String(p.cuit), p.nombre)}
                      >
                        {p.nombre}
                      </button>
                    );
                  });
                })()}
              </div>
            )}
          </div>
          {renderizarErrorCampo("provCuit")}
        </div>

        <div style={{ flex: 3, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <p className={estilos.label}>
            <span className={estilos.labelText}>Fecha de compra </span>
            <span className={estilos.required}>*</span>
          </p>
          <SelectorFecha
            valor={datosFormulario.fechaCompra}
            alCambiar={(fecha) => manejarCambioFecha("fechaCompra", fecha)}
            deshabilitado={estaGuardando}
            conError={!!erroresValidacion.fechaCompra}
            maxHoy={true}
          />
          {renderizarErrorCampo("fechaCompra")}
        </div>

        <div style={{ flex: 3, minWidth: 0, display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Tipo de garantía </span>
            <span className={estilos.required}>*</span>
          </p>
          <div
            className={estilos.contenedorSelectPersonalizado}
            ref={refSelectTipoGarantia}
          >
            <div
              role="button"
              tabIndex={0}
              className={`${estilos.botonSelectPersonalizado} ${estilos.botonSelectWrap} ${estaGuardando ? estilos.inputDeshabilitado : ""} ${erroresValidacion.tipoGarantia ? estilos.inputConError : ""}`}
              onClick={() =>
                !estaGuardando &&
                setMenuAbierto(
                  menuAbierto === "tipoGarantia" ? null : "tipoGarantia",
                )
              }
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (!estaGuardando) {
                    setMenuAbierto(menuAbierto === "tipoGarantia" ? null : "tipoGarantia");
                  }
                }
              }}
            >
              <ShieldCheck
                size={14}
                className={estilos.iconoInputPersonalizado}
              />
              <span
                className={`${estilos.textoSelectPersonalizado} ${estilos.textoSelectWrap} ${!datosFormulario.tipoGarantia ? `${estilos.textoPlaceholder} ${estilos.textoPlaceholderClaro}` : ""}`}
              >
                {datosFormulario.tipoGarantia
                  ? `Tipo ${Number(datosFormulario.tipoGarantia) + 1} (${MAPA_DURACION_GARANTIA[datosFormulario.tipoGarantia]})`
                  : "Seleccionar tipo de garantía..."}
              </span>

              <ChevronDown
                size={14}
                className={`${estilos.dropdownIconPersonalizado} ${menuAbierto === "tipoGarantia" ? estilos.dropdownIconRotado : ""}`}
              />
            </div>
            {menuAbierto === "tipoGarantia" && (
              <div className={estilos.listaOpcionesPersonalizada}>
                {OPCIONES_TIPO_GARANTIA.map((opcion) => {
                  const estaSeleccionado =
                    datosFormulario.tipoGarantia === opcion;
                  return (
                    <button
                      key={opcion}
                      type="button"
                      className={`${estilos.opcionPersonalizada} ${estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ""}`}
                      onClick={() => seleccionarCampo("tipoGarantia", opcion)}
                    >
                      Tipo {Number(opcion) + 1} ({MAPA_DURACION_GARANTIA[opcion]})
                    </button>
                  );
                })}
              </div>
            )}
          </div>
          {renderizarErrorCampo("tipoGarantia")}
        </div>
      </div>

    </ModalFormulario>
  );
};

export default FormularioEquipo;
