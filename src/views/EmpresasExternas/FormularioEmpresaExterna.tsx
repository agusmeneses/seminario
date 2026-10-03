import React, { useState, useEffect, useRef } from "react";
import { Building, Mail, Phone, Hash, Wrench, ChevronDown, X } from "lucide-react";
import { FormularioNuevaEmpresaExterna, EmpresaExterna } from "../../types/empresaExterna";
import { EspecialidadTabla } from "../../types/database";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { ModalFormulario } from "../../components/ModalFormulario";
import { MAPA_ICONOS_ESPECIALIDADES } from "../../utils/iconosEspecialidades";
import { Layers } from "lucide-react";
import estilos from "../../components/ModalFormulario.module.css";
import estilosVista from "./VistaEmpresasExternas.module.css";

interface PropiedadesFormularioEmpresaExterna {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardar: (datosEmpresa: FormularioNuevaEmpresaExterna) => Promise<void> | void;
  datosIniciales?: Partial<FormularioNuevaEmpresaExterna>;
  empresasExistentes: EmpresaExterna[];
}

const estadoInicialFormulario: FormularioNuevaEmpresaExterna = {
  cuit: "",
  nombre: "",
  correo: "",
  telefono: "",
  especialidadesIds: [],
};

export const FormularioEmpresaExterna: React.FC<PropiedadesFormularioEmpresaExterna> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardar,
  datosIniciales,
  empresasExistentes,
}) => {
  const [datosFormulario, setDatosFormulario] =
    useState<FormularioNuevaEmpresaExterna>(estadoInicialFormulario);
  const [erroresValidacion, setErroresValidacion] = useState<
    Record<string, string>
  >({});
  const [especialidades, setEspecialidades] = useState<EspecialidadTabla[]>([]);
  const [cargandoEspecialidades, setCargandoEspecialidades] =
    useState<boolean>(false);
  const [menuEspecialidadAbierto, setMenuEspecialidadAbierto] =
    useState<boolean>(false);

  const refSelectEspecialidad = useRef<HTMLDivElement>(null);
  const esEdicion = !!datosIniciales && Object.keys(datosIniciales).length > 0;

  useEffect(() => {
    if (estaAbierto) {
      if (datosIniciales) {
        setDatosFormulario({
          cuit: datosIniciales.cuit || "",
          nombre: datosIniciales.nombre || "",
          correo: datosIniciales.correo || "",
          telefono: datosIniciales.telefono || "",
          especialidadesIds: datosIniciales.especialidadesIds || [],
        });
      } else {
        setDatosFormulario(estadoInicialFormulario);
      }
      setErroresValidacion({});
      setMenuEspecialidadAbierto(false);

      const cargarEspecialidades = async () => {
        setCargandoEspecialidades(true);
        try {
          const { data, error } = await supabaseCliente
            .from("Especialidad")
            .select("ESP_ID, ESP_nombre, ESP_descripcion, ESP_icono")
            .eq("ESP_activo", true)
            .order("ESP_nombre", { ascending: true });

          if (!error && data) {
            setEspecialidades(data as EspecialidadTabla[]);
          }
        } catch (err) {
          console.error("Error al cargar especialidades:", err);
        } finally {
          setCargandoEspecialidades(false);
        }
      };

      cargarEspecialidades();
    }
  }, [estaAbierto, datosIniciales]);

  // Manejo de clic fuera para cerrar el menú desplegable de especialidades
  useEffect(() => {
    const manejarClicFuera = (evento: MouseEvent) => {
      if (
        refSelectEspecialidad.current &&
        !refSelectEspecialidad.current.contains(evento.target as Node)
      ) {
        setMenuEspecialidadAbierto(false);
      }
    };

    document.addEventListener("mousedown", manejarClicFuera);
    return () => {
      document.removeEventListener("mousedown", manejarClicFuera);
    };
  }, []);

  const manejarCambio = (evento: React.ChangeEvent<HTMLInputElement>) => {
    const { name: nombreCampo, value: valorCampo } = evento.target;
    setDatosFormulario((prev) => ({
      ...prev,
      [nombreCampo]: valorCampo,
    }));

    if (erroresValidacion[nombreCampo]) {
      setErroresValidacion((prev) => {
        const nuevos = { ...prev };
        delete nuevos[nombreCampo];
        return nuevos;
      });
    }
  };

  const seleccionarEspecialidad = (idEsp: string) => {
    setDatosFormulario((prev) => {
      const idsActuales = prev.especialidadesIds || [];
      const nuevosIds = idsActuales.includes(idEsp)
        ? idsActuales.filter((id) => id !== idEsp)
        : [...idsActuales, idEsp];

      return {
        ...prev,
        especialidadesIds: nuevosIds,
      };
    });

    if (erroresValidacion.especialidadesIds) {
      setErroresValidacion((prev) => {
        const nuevos = { ...prev };
        delete nuevos.especialidadesIds;
        return nuevos;
      });
    }
  };

  const manejarEnvio = async (
    eventoSubmit: React.FormEvent<HTMLFormElement>,
  ) => {
    eventoSubmit.preventDefault();
    const nuevosErrores: Record<string, string> = {};

    // CUIT (Obligatorio, formato de 11 números)
    if (!datosFormulario.cuit.trim()) {
      nuevosErrores.cuit = "Campo obligatorio.";
    } else if (
      !/^\d+$/.test(datosFormulario.cuit.trim()) ||
      datosFormulario.cuit.trim().length !== 11
    ) {
      nuevosErrores.cuit = "Formato incorrecto.";
    }

    const cuitActualEdicion = esEdicion ? datosFormulario.cuit.trim() : null;
    if (
      !nuevosErrores.cuit &&
      datosFormulario.cuit.trim() &&
      empresasExistentes.some(
        (empresa) =>
          String(empresa.cuit) !== cuitActualEdicion &&
          String(empresa.cuit) === datosFormulario.cuit.trim(),
      )
    ) {
      nuevosErrores.cuit = "Ya existe ese CUIT.";
    }

    // Nombre (Obligatorio, máx 60 caracteres)
    if (!datosFormulario.nombre.trim()) {
      nuevosErrores.nombre = "Campo obligatorio.";
    } else if (datosFormulario.nombre.trim().length > 60) {
      nuevosErrores.nombre = "Formato incorrecto.";
    }

    // Correo electrónico (Obligatorio, formato email, máx 60 caracteres)
    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!datosFormulario.correo.trim()) {
      nuevosErrores.correo = "Campo obligatorio.";
    } else if (
      datosFormulario.correo.trim().length > 60 ||
      !regexEmail.test(datosFormulario.correo.trim())
    ) {
      nuevosErrores.correo = "Formato incorrecto.";
    }

    // Teléfono (Obligatorio, formato válido con mínimo 10 dígitos)
    if (!datosFormulario.telefono.trim()) {
      nuevosErrores.telefono = "Campo obligatorio.";
    } else {
      const telNumeros = datosFormulario.telefono.trim().replace(/[\s+-]/g, "");
      if (
        !/^[0-9\s+-]+$/.test(datosFormulario.telefono.trim()) ||
        telNumeros.length < 10 ||
        datosFormulario.telefono.trim().length > 20
      ) {
        nuevosErrores.telefono = "Formato incorrecto.";
      }
    }

    // Especialidades (Obligatorio, al menos una seleccionada)
    if (
      !datosFormulario.especialidadesIds ||
      datosFormulario.especialidadesIds.length === 0
    ) {
      nuevosErrores.especialidadesIds = "Campo obligatorio.";
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    await alGuardar(datosFormulario);
  };

  const renderizarErrorCampo = (campo: keyof FormularioNuevaEmpresaExterna) => {
    const error = erroresValidacion[campo];
    if (!error) return null;

    return (
      <label className={estilosVista.etiquetaErrorFormato}>
        {error}
      </label>
    );
  };

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={esEdicion ? "Editar empresa externa" : "Nueva empresa externa"}
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      textoBotonConfirmar={esEdicion ? "Guardar cambios" : "Crear"}
      anchoMaximo="418px"
    >
      {/* Fila 1: CUIT (35%) y Nombre (65%) */}
      <div className={estilos.fieldRow}>
        <div className={estilosVista.campoCuit}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>CUIT </span>
            <span className={estilos.required}>*</span>
          </p>
          <div
            className={`${estilos.input} ${
              erroresValidacion.cuit
                ? `${estilos.inputConError} ${estilosVista.inputConError}`
                : ""
            }`}
          >
            <Hash size={14} className={estilos.iconoInput} />
            <input
              name="cuit"
              type="text"
              inputMode="numeric"
              maxLength={11}
              className={estilos.inputElemento}
              placeholder="30123456789"
              value={datosFormulario.cuit}
              onChange={manejarCambio}
              disabled={estaGuardando || esEdicion}
            />
          </div>
          {renderizarErrorCampo("cuit")}
        </div>

        <div className={estilosVista.campoLargo}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Nombre </span>
            <span className={estilos.required}>*</span>
          </p>
          <div
            className={`${estilos.input} ${
              erroresValidacion.nombre
                ? `${estilos.inputConError} ${estilosVista.inputConError}`
                : ""
            }`}
          >
            <Building size={14} className={estilos.iconoInput} />
            <input
              name="nombre"
              type="text"
              maxLength={60}
              className={estilos.inputElemento}
              placeholder="Nombre de la empresa"
              value={datosFormulario.nombre}
              onChange={manejarCambio}
              disabled={estaGuardando}
            />
          </div>
          {renderizarErrorCampo("nombre")}
        </div>
      </div>

      {/* Fila 2: Correo electrónico (100%) */}
      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Correo electrónico </span>
          <span className={estilos.required}>*</span>
        </p>
        <div
          className={`${estilos.input} ${
            erroresValidacion.correo
              ? `${estilos.inputConError} ${estilosVista.inputConError}`
              : ""
          }`}
        >
          <Mail size={14} className={estilos.iconoInput} />
          <input
            name="correo"
            type="email"
            maxLength={60}
            className={estilos.inputElemento}
            placeholder="contacto@empresa.com"
            value={datosFormulario.correo}
            onChange={manejarCambio}
            disabled={estaGuardando}
          />
        </div>
        {renderizarErrorCampo("correo")}
      </div>

      {/* Fila 3: Teléfono (100%) */}
      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Teléfono </span>
          <span className={estilos.required}>*</span>
        </p>
        <div
          className={`${estilos.input} ${
            erroresValidacion.telefono
              ? `${estilos.inputConError} ${estilosVista.inputConError}`
              : ""
          }`}
        >
          <Phone size={14} className={estilos.iconoInput} />
          <input
            name="telefono"
            type="tel"
            inputMode="numeric"
            maxLength={20}
            className={estilos.inputElemento}
            placeholder="3790 00000"
            value={datosFormulario.telefono}
            onChange={manejarCambio}
            disabled={estaGuardando}
          />
        </div>
        {renderizarErrorCampo("telefono")}
      </div>

      {/* Fila 4: Especialidades con desplegable y checkboxes */}
      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Especialidades </span>
          <span className={estilos.required}>*</span>
        </p>
        <div
          className={estilos.contenedorSelectPersonalizado}
          ref={refSelectEspecialidad}
        >
          <div
            role="button"
            tabIndex={0}
            className={`${estilos.botonSelectPersonalizado} ${
              erroresValidacion.especialidadesIds ? estilos.inputConError : ""
            } ${estaGuardando || cargandoEspecialidades ? estilos.inputDeshabilitado : ""}`}
            onClick={() =>
              !estaGuardando && !cargandoEspecialidades && setMenuEspecialidadAbierto(!menuEspecialidadAbierto)
            }
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (!estaGuardando && !cargandoEspecialidades) {
                  setMenuEspecialidadAbierto(!menuEspecialidadAbierto);
                }
              }
            }}
          >
            <Wrench size={14} className={estilos.iconoInputPersonalizado} />
            <span
              className={`${estilos.textoSelectPersonalizado} ${
                !(
                  datosFormulario.especialidadesIds &&
                  datosFormulario.especialidadesIds.length > 0
                )
                  ? estilos.textoPlaceholderClaro
                  : ""
              }`}
            >
              {cargandoEspecialidades
                ? "Cargando..."
                : datosFormulario.especialidadesIds &&
                    datosFormulario.especialidadesIds.length > 0
                  ? `${datosFormulario.especialidadesIds.length} seleccionada(s)`
                  : "Seleccione especialidades"}
            </span>
            {datosFormulario.especialidadesIds && datosFormulario.especialidadesIds.length > 0 && !estaGuardando && (
              <button
                type="button"
                className={estilos.btnClearInputRelativo}
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  setDatosFormulario(prev => ({ ...prev, especialidadesIds: [] }));
                  setMenuEspecialidadAbierto(true);
                }}
                title="Borrar todas las especialidades seleccionadas"
                aria-label="Borrar todas las especialidades seleccionadas"
              >
                <X size={13} />
              </button>
            )}
            <ChevronDown
              size={14}
              className={`${estilos.dropdownIconPersonalizado} ${
                menuEspecialidadAbierto ? estilos.dropdownIconRotado : ""
              }`}
            />
          </div>

          {menuEspecialidadAbierto && (
            <div className={estilos.listaOpcionesPersonalizada}>
              {especialidades.map((esp) => {
                const idStr = String(esp.ESP_ID);
                const estaSeleccionada = (
                  datosFormulario.especialidadesIds || []
                ).includes(idStr);

                const Icono = esp.ESP_icono && MAPA_ICONOS_ESPECIALIDADES[esp.ESP_icono] ? MAPA_ICONOS_ESPECIALIDADES[esp.ESP_icono] : Layers;
                return (
                  <button
                    key={esp.ESP_ID}
                    type="button"
                    className={`${estilos.opcionPersonalizada} ${
                      estaSeleccionada
                        ? estilos.opcionPersonalizadaSeleccionada
                        : ""
                    }`}
                    onClick={() => seleccionarEspecialidad(idStr)}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={estaSeleccionada}
                        readOnly
                        className={estilos.checkboxPersonalizado}
                      />
                      <Icono size={14} />
                      <span>{esp.ESP_nombre}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {renderizarErrorCampo("especialidadesIds")}
      </div>
    </ModalFormulario>
  );
};

export default FormularioEmpresaExterna;
