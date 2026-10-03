import React, { useState, useEffect, useRef } from "react";
import {
  Tag,
  FileText,
  Package,
  Building2,
  MapPin,
  ShieldCheck,
  ChevronDown,
  Barcode,
  X,
} from "lucide-react";
import { Equipo, FormularioNuevoEquipo } from "../../types/equipo";
import { TipoEquipo } from "../../types/tipoEquipo";
import { Proveedor } from "../../types/proveedor";
import { Ubicacion } from "../../types/ubicacion";
import { ModalFormulario } from "../../components/ModalFormulario";
import { SelectorFecha } from "../../components/SelectorFecha";
import { MAPA_ICONOS } from "./TabTipos";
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
  estado: "",
  prioridad: "",
};

const OPCIONES_TIPO_GARANTIA = ["0", "1", "2", "3"];

const MAPA_DURACION_GARANTIA: Record<string, string> = {
  "0": "6 meses",
  "1": "12 meses",
  "2": "18 meses",
  "3": "24 meses",
};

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

  const refSelectTeqId = useRef<HTMLDivElement>(null);
  const refSelectProvCuit = useRef<HTMLDivElement>(null);
  const refSelectUbiId = useRef<HTMLDivElement>(null);
  const refSelectTipoGarantia = useRef<HTMLDivElement>(null);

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
          estado: equipoAEditar.estado ? String(equipoAEditar.estado) : "",
          prioridad: equipoAEditar.prioridad
            ? String(equipoAEditar.prioridad)
            : "",
        });
        
        const ubi = ubicaciones.find(u => String(u.id) === String(equipoAEditar.ubiId));
        setBusquedas({
          teqId: tiposEquipo.find(t => String(t.id) === String(equipoAEditar.teqId))?.nombre || "",
          provCuit: proveedores.find(p => String(p.cuit) === String(equipoAEditar.provCuit))?.nombre || "",
          ubiId: ubi ? `Piso ${ubi.piso} - Oficina ${ubi.oficina}` : "",
          tipoGarantia: equipoAEditar.tipoGarantia ? `Tipo ${Number(equipoAEditar.tipoGarantia) + 1} (${MAPA_DURACION_GARANTIA[equipoAEditar.tipoGarantia]})` : ""
        });
      } else {
        setDatosFormulario({
          ...estadoInicial,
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
        refSelectUbiId,
        refSelectTipoGarantia,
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
          eq.nombre.trim().toLowerCase() ===
            datosFormulario.nombre.trim().toLowerCase(),
      )
    )
      errores.nombre = "Ya existe ese nombre.";

    const codigoTrim = (datosFormulario.codigo || "").trim();
    if (codigoTrim) {
      if (codigoTrim.length > 60) errores.codigo = "Max 60 carac.";
      else if (!/^[A-Za-z0-9_-]+$/.test(codigoTrim))
        errores.codigo = "Solo letras, números, guion y guion bajo.";
      else if (
        equiposExistentes.some(
          (eq) =>
            eq.id !== equipoAEditar?.id &&
            (eq.codigo || "").trim().toLowerCase() === codigoTrim.toLowerCase(),
        )
      )
        errores.codigo = "Ya existe ese código.";
    }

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

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={esEdicion ? "Editar equipo" : "Nuevo equipo"}
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      textoBotonConfirmar={esEdicion ? "Guardar cambios" : "Crear"}
      anchoMaximo="580px"
    >
      {/* Fila 1: Nombre de equipo y Código opcional de Inventario */}
      <div className={estilos.fieldRow}>
        <div className={estilos.halfField}>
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

        <div className={estilos.halfField}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Código de inventario (opcional)</span>
          </p>
          <div
            className={`${estilos.input} ${erroresValidacion.codigo ? estilos.inputConError : ""}`}
          >
            <Barcode size={14} className={estilos.iconoInput} />
            <input
              name="codigo"
              type="text"
              maxLength={60}
              className={estilos.inputElemento}
              placeholder="Ej: EQ-PC-001"
              value={datosFormulario.codigo || ""}
              onChange={manejarCambio}
              disabled={estaGuardando}
            />
          </div>
          {renderizarErrorCampo("codigo")}
        </div>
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

      {/* Fila 3: Desplegables Ubicación y Tipo de Equipo */}
      <div className={estilos.fieldRow}>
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
              {(datosFormulario.ubiId || busquedas.ubiId) && !estaGuardando && (
                <button
                  type="button"
                  className={estilos.btnClearInput}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setDatosFormulario(prev => ({ ...prev, ubiId: "" }));
                    setBusquedas(prev => ({ ...prev, ubiId: "" }));
                    setMenuAbierto("ubiId");
                  }}
                  title="Borrar selección de ubicación"
                  aria-label="Borrar selección de ubicación"
                >
                  <X size={13} />
                </button>
              )}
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
                {ubicaciones.length === 0 ? (
                  <div className={estilos.opcionVacia}>
                    No hay ubicaciones disponibles
                  </div>
                ) : (
                  (() => {
                    const termino = (datosFormulario.ubiId ? "" : (busquedas.ubiId || "")).toLowerCase();
                    const ubiFiltradas = ubicaciones.filter(u => {
                      const nombreBusqueda = `Piso ${u.piso} - Oficina ${u.oficina}`.toLowerCase();
                      const nombreEdificio = (u.nombreEdificio || "Edificio Desconocido").toLowerCase();
                      return nombreBusqueda.includes(termino) || nombreEdificio.includes(termino);
                    });

                    if (ubiFiltradas.length === 0) {
                      return <div className={estilos.opcionVacia}>No hay coincidencias</div>;
                    }

                    const agrupadas = ubiFiltradas.reduce((acc, u) => {
                      const ed = u.nombreEdificio || "Edificio Desconocido";
                      if (!acc[ed]) acc[ed] = [];
                      acc[ed].push(u);
                      return acc;
                    }, {} as Record<string, Ubicacion[]>);

                    const edificiosOrdenados = Object.keys(agrupadas).sort((a, b) => a.localeCompare(b));

                    return edificiosOrdenados.map((edificio) => (
                      <React.Fragment key={`grupo-${edificio}`}>
                        <div className={estilos.separadorEdificio}>
                          {edificio}
                        </div>
                        {agrupadas[edificio].map(u => {
                          const estaSeleccionado = String(u.id) === datosFormulario.ubiId;
                          const nombreVisual = `Piso ${u.piso} - Oficina ${u.oficina}`;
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

        <div className={estilos.halfField}>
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
              {(datosFormulario.teqId || busquedas.teqId) && !estaGuardando && (
                <button
                  type="button"
                  className={estilos.btnClearInput}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    setDatosFormulario(prev => ({ ...prev, teqId: "" }));
                    setBusquedas(prev => ({ ...prev, teqId: "" }));
                    setMenuAbierto("teqId");
                  }}
                  title="Borrar selección de tipo de equipo"
                  aria-label="Borrar selección de tipo de equipo"
                >
                  <X size={13} />
                </button>
              )}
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
                  const terminoTeq = (datosFormulario.teqId ? "" : (busquedas.teqId || "")).toLowerCase();
                  const tiposFiltrados = tiposEquipo.filter(t => t.nombre.toLowerCase().includes(terminoTeq));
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
      </div>

      {/* Fila 4: Proveedores, fecha de compra y Tipo de garantía */}
      <div className={estilos.fieldRow}>
        <div className={estilos.thirdField}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Proveedor </span>
            <span className={estilos.required}>*</span>
          </p>
          <div
            className={estilos.contenedorSelectPersonalizado}
            ref={refSelectProvCuit}
          >
            {datosFormulario.provCuit ? (
              <div
                className={`${estilos.input} ${estilos.inputProveedorWrap} ${estaGuardando || esEdicion ? estilos.inputDeshabilitado : ""} ${erroresValidacion.provCuit ? estilos.inputConError : ""}`}
                onClick={() => !esEdicion && !estaGuardando && setMenuAbierto(menuAbierto === "provCuit" ? null : "provCuit")}
                style={{ cursor: estaGuardando || esEdicion ? 'not-allowed' : 'pointer' }}
              >
                <Building2
                  size={14}
                  className={estilos.iconoInput}
                  style={{
                    color: 'var(--color-secundario-claro, #4fa89f)',
                    top: '10px',
                    transform: 'none',
                  }}
                />
                <div
                  className={estilos.textoWrapProveedor}
                  title={proveedores.find(p => String(p.cuit) === String(datosFormulario.provCuit))?.nombre || busquedas.provCuit || ""}
                >
                  {proveedores.find(p => String(p.cuit) === String(datosFormulario.provCuit))?.nombre || busquedas.provCuit || ""}
                </div>
                {!esEdicion && !estaGuardando && (
                  <button
                    type="button"
                    className={estilos.btnClearInput}
                    style={{ top: '8px', transform: 'none', right: '26px' }}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      setDatosFormulario(prev => ({ ...prev, provCuit: "" }));
                      setBusquedas(prev => ({ ...prev, provCuit: "" }));
                      setMenuAbierto("provCuit");
                    }}
                    title="Borrar selección de proveedor"
                    aria-label="Borrar selección de proveedor"
                  >
                    <X size={13} />
                  </button>
                )}
                <ChevronDown
                  size={14}
                  className={`${estilos.dropdownIconPersonalizado} ${menuAbierto === "provCuit" ? estilos.dropdownIconRotado : ""}`}
                  style={{
                    position: 'absolute',
                    right: '8px',
                    top: '10px',
                    cursor: estaGuardando || esEdicion ? 'not-allowed' : 'pointer',
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (!esEdicion && !estaGuardando) {
                      setMenuAbierto(menuAbierto === "provCuit" ? null : "provCuit");
                    }
                  }}
                />
              </div>
            ) : (
              <div
                className={`${estilos.input} ${erroresValidacion.provCuit ? estilos.inputConError : ""}`}
                onClick={() => !esEdicion && !estaGuardando && setMenuAbierto("provCuit")}
              >
                <Building2 size={14} className={estilos.iconoInput} />
                <input
                  type="text"
                  className={estilos.inputElemento}
                  placeholder="Seleccionar proveedor..."
                  value={busquedas.provCuit ?? ""}
                  onChange={(e) => manejarCambioBusqueda("provCuit", e.target.value)}
                  onFocus={() => !esEdicion && setMenuAbierto("provCuit")}
                  disabled={estaGuardando || esEdicion}
                  style={{
                    cursor: estaGuardando || esEdicion ? 'not-allowed' : 'text',
                    paddingRight: busquedas.provCuit && !esEdicion && !estaGuardando ? 48 : 28,
                  }}
                  autoFocus={menuAbierto === "provCuit"}
                />
                {busquedas.provCuit && !esEdicion && !estaGuardando && (
                  <button
                    type="button"
                    className={estilos.btnClearInput}
                    onClick={(e) => {
                      e.stopPropagation();
                      e.preventDefault();
                      setBusquedas(prev => ({ ...prev, provCuit: "" }));
                      setMenuAbierto("provCuit");
                    }}
                    title="Borrar búsqueda de proveedor"
                    aria-label="Borrar búsqueda de proveedor"
                  >
                    <X size={13} />
                  </button>
                )}
                <ChevronDown
                  size={14}
                  className={`${estilos.dropdownIconPersonalizado} ${menuAbierto === "provCuit" ? estilos.dropdownIconRotado : ""}`}
                  style={{ position: 'absolute', right: '8px', cursor: 'pointer' }}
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
                  const terminoProv = (datosFormulario.provCuit ? "" : (busquedas.provCuit || "")).toLowerCase();
                  const proveedoresFiltrados = proveedores.filter(p => p.nombre.toLowerCase().includes(terminoProv));
                  if (proveedoresFiltrados.length === 0) {
                    return (
                      <div className={estilos.opcionVacia}>
                        No hay proveedores disponibles
                      </div>
                    );
                  }
                  return proveedoresFiltrados.map((p) => {
                    const estaSeleccionado = String(p.cuit) === datosFormulario.provCuit;
                    return (
                      <button
                        key={p.cuit}
                        type="button"
                        className={`${estilos.opcionPersonalizada} ${estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ""}`}
                        onClick={() =>
                          seleccionarCampo("provCuit", String(p.cuit), p.nombre)
                        }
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

        <div className={estilos.thirdField}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Fecha de compra </span>
            <span className={estilos.required}>*</span>
          </p>
          <SelectorFecha
            valor={datosFormulario.fechaCompra}
            alCambiar={(fecha) => manejarCambioFecha("fechaCompra", fecha)}
            deshabilitado={estaGuardando || esEdicion}
            conError={!!erroresValidacion.fechaCompra}
            maxHoy={true}
          />
          {renderizarErrorCampo("fechaCompra")}
        </div>

        <div className={estilos.thirdField}>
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
              className={`${estilos.botonSelectPersonalizado} ${estilos.botonSelectWrap} ${estaGuardando || esEdicion ? estilos.inputDeshabilitado : ""} ${erroresValidacion.tipoGarantia ? estilos.inputConError : ""}`}
              onClick={() =>
                !esEdicion &&
                !estaGuardando &&
                setMenuAbierto(
                  menuAbierto === "tipoGarantia" ? null : "tipoGarantia",
                )
              }
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (!esEdicion && !estaGuardando) {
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
              {datosFormulario.tipoGarantia && !esEdicion && !estaGuardando && (
                <button
                  type="button"
                  className={estilos.btnClearInputRelativo}
                  onClick={(e) => {
                    e.stopPropagation();
                    e.preventDefault();
                    seleccionarCampo("tipoGarantia", "");
                    setMenuAbierto("tipoGarantia");
                  }}
                  title="Borrar selección de tipo de garantía"
                  aria-label="Borrar selección de tipo de garantía"
                >
                  <X size={13} />
                </button>
              )}
              <ChevronDown
                size={14}
                className={`${estilos.dropdownIconPersonalizado} ${menuAbierto === "tipoGarantia" ? estilos.dropdownIconRotado : ""}`}
              />
            </div>
            {menuAbierto === "tipoGarantia" && !esEdicion && (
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
