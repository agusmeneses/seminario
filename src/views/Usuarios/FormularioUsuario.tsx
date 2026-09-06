import React, { useState, useEffect, useRef } from "react";
import {
  User,
  Mail,
  Hash,
  Phone,
  UserCheck,
  ChevronDown,
  Wrench,
} from "lucide-react";
import { FormularioNuevoUsuario, RolUsuario } from "../../types/usuario";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { EspecialidadTabla } from "../../types/database";
import { ModalFormulario } from "../../components/ModalFormulario";
import estilos from "../../components/ModalFormulario.module.css"; // Reutilizamos los estilos del ModalFormulario para los campos
import estilosVista from "./VistaUsuarios.module.css";

interface PropiedadesFormularioUsuario {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardar: (datosUsuario: FormularioNuevoUsuario) => Promise<void> | void;
  datosIniciales?: Partial<FormularioNuevoUsuario>;
}

const estadoInicialFormulario: FormularioNuevoUsuario = {
  nombre: "",
  correo: "",
  legajo: "",
  telefono: "",
  tipo: "Usuario autorizado",
  especialidadId: "",
};

export const FormularioUsuario: React.FC<PropiedadesFormularioUsuario> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardar,
  datosIniciales,
}) => {
  const [datosFormulario, setDatosFormulario] =
    useState<FormularioNuevoUsuario>(estadoInicialFormulario);
  const [erroresValidacion, setErroresValidacion] = useState<
    Record<string, string>
  >({});
  const [especialidades, setEspecialidades] = useState<EspecialidadTabla[]>([]);
  const [cargandoEspecialidades, setCargandoEspecialidades] =
    useState<boolean>(false);

  const [menuTipoAbierto, setMenuTipoAbierto] = useState<boolean>(false);
  const [menuEspecialidadAbierto, setMenuEspecialidadAbierto] =
    useState<boolean>(false);

  const refSelectTipo = useRef<HTMLDivElement>(null);
  const refSelectEspecialidad = useRef<HTMLDivElement>(null);

  const esEdicion = !!datosIniciales && Object.keys(datosIniciales).length > 0;

  // Cargar datos iniciales si los hay, o limpiar si no
  useEffect(() => {
    if (estaAbierto) {
      if (datosIniciales) {
        setDatosFormulario({ ...estadoInicialFormulario, ...datosIniciales });
      } else {
        setDatosFormulario(estadoInicialFormulario);
      }
      setErroresValidacion({});
      setMenuTipoAbierto(false);
      setMenuEspecialidadAbierto(false);
    }
  }, [estaAbierto, datosIniciales]);

  // Cargar las especialidades desde Supabase al abrir el modal
  useEffect(() => {
    if (estaAbierto) {
      const cargarEspecialidades = async () => {
        setCargandoEspecialidades(true);
        try {
          const { data, error } = await supabaseCliente
            .from("Especialidad")
            .select("ESP_ID, ESP_nombre, ESP_descripcion")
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
  }, [estaAbierto]);

  // Manejo de clic fuera para cerrar menús
  useEffect(() => {
    const manejarClicFuera = (evento: MouseEvent) => {
      if (
        refSelectTipo.current &&
        !refSelectTipo.current.contains(evento.target as Node)
      ) {
        setMenuTipoAbierto(false);
      }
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

  const manejarCambioInput = (
    eventoCambio: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const { name: nombreCampo, value: valorCampo } = eventoCambio.target;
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

  const seleccionarTipo = (nuevoTipo: RolUsuario) => {
    setDatosFormulario((prev) => ({
      ...prev,
      tipo: nuevoTipo,
      especialidadId: nuevoTipo === "Técnico" ? prev.especialidadId : "",
    }));
    setMenuTipoAbierto(false);
    if (erroresValidacion.tipo) {
      setErroresValidacion((prev) => {
        const nuevos = { ...prev };
        delete nuevos.tipo;
        return nuevos;
      });
    }
  };

  const seleccionarEspecialidad = (idEsp: string) => {
    setDatosFormulario((prev) => ({
      ...prev,
      especialidadId: idEsp,
    }));
    setMenuEspecialidadAbierto(false);
    if (erroresValidacion.especialidadId) {
      setErroresValidacion((prev) => {
        const nuevos = { ...prev };
        delete nuevos.especialidadId;
        return nuevos;
      });
    }
  };

  const manejarEnvio = async (
    eventoSubmit: React.FormEvent<HTMLFormElement>,
  ) => {
    eventoSubmit.preventDefault();

    const nuevosErrores: Record<string, string> = {};

    if (!datosFormulario.nombre.trim()) {
      nuevosErrores.nombre = "Obligatorio.";
    } else if (datosFormulario.nombre.trim().length > 60) {
      nuevosErrores.nombre = "Máx 60 carac.";
    }

    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!datosFormulario.correo.trim()) {
      nuevosErrores.correo = "Obligatorio.";
    } else if (datosFormulario.correo.trim().length > 60) {
      nuevosErrores.correo = "Máx 60 carac.";
    } else if (!regexEmail.test(datosFormulario.correo.trim())) {
      nuevosErrores.correo = "Inválido.";
    }

    if (!datosFormulario.legajo.trim()) {
      nuevosErrores.legajo = "Obligatorio.";
    } else if (!/^\d+$/.test(datosFormulario.legajo.trim())) {
      nuevosErrores.legajo = "Solo números.";
    }

    if (!datosFormulario.telefono.trim()) {
      nuevosErrores.telefono = "Obligatorio.";
    } else if (!/^[0-9\s+-]+$/.test(datosFormulario.telefono.trim())) {
      nuevosErrores.telefono = "Inválido.";
    }

    if (datosFormulario.tipo === "Técnico" && !datosFormulario.especialidadId) {
      nuevosErrores.especialidadId = "Obligatoria para técnicos.";
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    await alGuardar(datosFormulario);
  };

  const rolesDisponibles: RolUsuario[] = [
    "Administrador",
    "Técnico",
    "Usuario autorizado",
  ];

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={esEdicion ? "Editar usuario" : "Nuevo usuario"}
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      textoBotonConfirmar={esEdicion ? "Guardar cambios" : "Crear"}
    >
      <div className={estilos.fieldRow}>
        <div className={`${estilos.halfField} ${estilosVista.campoLegajo}`}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Legajo </span>
            <span className={estilos.required}>*</span>
            {erroresValidacion.legajo && (
              <span className={estilos.validationText}>
                {" "}
                ({erroresValidacion.legajo})
              </span>
            )}
          </p>
          <div
            className={`${estilos.input} ${erroresValidacion.legajo ? estilos.inputConError : ""}`}
          >
            <Hash size={14} className={estilos.iconoInput} />
            <input
              name="legajo"
              type="text"
              inputMode="numeric"
              maxLength={12}
              className={estilos.inputElemento}
              placeholder="000000"
              value={datosFormulario.legajo}
              onChange={manejarCambioInput}
              disabled={estaGuardando || esEdicion} // El legajo no debería cambiarse idealmente si es PK
            />
          </div>
        </div>

        <div className={`${estilos.halfField} ${estilosVista.campoNombre}`}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Nombre y Apellido </span>
            <span className={estilos.required}>*</span>
            {erroresValidacion.nombre && (
              <span className={estilos.validationText}>
                {" "}
                ({erroresValidacion.nombre})
              </span>
            )}
          </p>
          <div
            className={`${estilos.input} ${erroresValidacion.nombre ? estilos.inputConError : ""}`}
          >
            <User size={14} className={estilos.iconoInput} />
            <input
              name="nombre"
              type="text"
              maxLength={60}
              className={estilos.inputElemento}
              placeholder="Nombre Apellido"
              value={datosFormulario.nombre}
              onChange={manejarCambioInput}
              disabled={estaGuardando}
            />
          </div>
        </div>
      </div>

      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Correo </span>
          <span className={estilos.required}>*</span>
          {erroresValidacion.correo && (
            <span className={estilos.validationText}>
              {" "}
              ({erroresValidacion.correo})
            </span>
          )}
        </p>
        <div
          className={`${estilos.input} ${erroresValidacion.correo ? estilos.inputConError : ""}`}
        >
          <Mail size={14} className={estilos.iconoInput} />
          <input
            name="correo"
            type="email"
            maxLength={60}
            className={estilos.inputElemento}
            placeholder="nombre@gmail.com"
            value={datosFormulario.correo}
            onChange={manejarCambioInput}
            disabled={estaGuardando}
          />
        </div>
      </div>

      <div className={estilos.fieldRow}>
        <div className={estilos.halfField}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Teléfono </span>
            <span className={estilos.required}>*</span>
            {erroresValidacion.telefono && (
              <span className={estilos.validationText}>
                {" "}
                ({erroresValidacion.telefono})
              </span>
            )}
          </p>
          <div
            className={`${estilos.input} ${erroresValidacion.telefono ? estilos.inputConError : ""}`}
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
              onChange={manejarCambioInput}
              disabled={estaGuardando}
            />
          </div>
        </div>

        <div className={estilos.halfField}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Tipo </span>
            <span className={estilos.required}>*</span>
          </p>
          <div
            className={estilos.contenedorSelectPersonalizado}
            ref={refSelectTipo}
          >
            <button
              type="button"
              className={estilos.botonSelectPersonalizado}
              onClick={() => setMenuTipoAbierto(!menuTipoAbierto)}
              disabled={estaGuardando}
            >
              <UserCheck
                size={14}
                className={estilos.iconoInputPersonalizado}
              />
              <span className={estilos.textoSelectPersonalizado}>
                {datosFormulario.tipo}
              </span>
              <ChevronDown
                size={14}
                className={`${estilos.dropdownIconPersonalizado} ${menuTipoAbierto ? estilos.dropdownIconRotado : ""}`}
              />
            </button>
            {menuTipoAbierto && (
              <div className={estilos.listaOpcionesPersonalizada}>
                {rolesDisponibles.map((rolItem) => (
                  <button
                    key={rolItem}
                    type="button"
                    className={`${estilos.opcionPersonalizada} ${datosFormulario.tipo === rolItem ? estilos.opcionPersonalizadaSeleccionada : ""}`}
                    onClick={() => seleccionarTipo(rolItem)}
                  >
                    {rolItem}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {datosFormulario.tipo === "Técnico" && (
        <div className={estilos.field}>
          <p className={estilos.label}>
            <span className={estilos.labelText}>Especialidad </span>
            <span className={estilos.required}>*</span>
            {erroresValidacion.especialidadId && (
              <span className={estilos.validationText}>
                {" "}
                ({erroresValidacion.especialidadId})
              </span>
            )}
          </p>
          <div
            className={estilos.contenedorSelectPersonalizado}
            ref={refSelectEspecialidad}
          >
            <button
              type="button"
              className={`${estilos.botonSelectPersonalizado} ${erroresValidacion.especialidadId ? estilos.inputConError : ""}`}
              onClick={() =>
                setMenuEspecialidadAbierto(!menuEspecialidadAbierto)
              }
              disabled={estaGuardando || cargandoEspecialidades}
            >
              <Wrench size={14} className={estilos.iconoInputPersonalizado} />
              <span
                className={`${estilos.textoSelectPersonalizado} ${!datosFormulario.especialidadId ? estilos.textoPlaceholder : ""}`}
              >
                {cargandoEspecialidades
                  ? "Cargando..."
                  : especialidades.find(
                      (esp) =>
                        String(esp.ESP_ID) === datosFormulario.especialidadId,
                    )?.ESP_nombre || "Seleccione especialidad"}
              </span>
              <ChevronDown
                size={14}
                className={`${estilos.dropdownIconPersonalizado} ${menuEspecialidadAbierto ? estilos.dropdownIconRotado : ""}`}
              />
            </button>
            {menuEspecialidadAbierto && (
              <div className={estilos.listaOpcionesPersonalizada}>
                {especialidades.map((esp) => (
                  <button
                    key={esp.ESP_ID}
                    type="button"
                    className={`${estilos.opcionPersonalizada} ${String(esp.ESP_ID) === datosFormulario.especialidadId ? estilos.opcionPersonalizadaSeleccionada : ""}`}
                    onClick={() => seleccionarEspecialidad(String(esp.ESP_ID))}
                  >
                    {esp.ESP_nombre}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </ModalFormulario>
  );
};

export default FormularioUsuario;
