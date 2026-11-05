import React, { useState, useEffect, useRef } from "react";
import {
  User,
  Mail,
  Hash,
  Phone,
  UserCheck,
  ChevronDown,
  Wrench,
  X,
  Layers,
  Lock,
  Eye,
  EyeOff,
  KeyRound,
} from "lucide-react";
import { FormularioNuevoUsuario, RolUsuario, Usuario } from "../../types/usuario";
import { supabaseCliente } from "../../lib/supabaseCliente";
import { EspecialidadTabla } from "../../types/database";
import { ModalFormulario } from "../../components/ModalFormulario";
import { MAPA_ICONOS_ESPECIALIDADES } from "../../utils/iconosEspecialidades";
import { sonTextosIguales } from "../../lib/utilsBusqueda";
import estilos from "../../components/ModalFormulario.module.css"; // Reutilizamos los estilos del ModalFormulario para los campos
import estilosVista from "./VistaUsuarios.module.css";
interface PropiedadesFormularioUsuario {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardar: (datosUsuario: FormularioNuevoUsuario) => Promise<void> | void;
  datosIniciales?: Partial<FormularioNuevoUsuario>;
  tipoPorDefecto?: RolUsuario;
  usuariosExistentes: Usuario[];
}

const estadoInicialFormulario: FormularioNuevoUsuario = {
  nombre: "",
  correo: "",
  legajo: "",
  telefono: "",
  tipo: "Usuario autorizado",
  estaDisponible: true,
  especialidadesIds: [],
  contrasena: "",
};

const LONGITUD_MINIMA_CONTRASENA = 6;
const LONGITUD_CONTRASENA_GENERADA = 12;
// Sin caracteres ambiguos (0/O, 1/l/I) porque el administrador la transmite a mano
const CARACTERES_CONTRASENA = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const generarContrasena = (): string =>
  Array.from(crypto.getRandomValues(new Uint32Array(LONGITUD_CONTRASENA_GENERADA)))
    .map((valor) => CARACTERES_CONTRASENA[valor % CARACTERES_CONTRASENA.length])
    .join("");

export const FormularioUsuario: React.FC<PropiedadesFormularioUsuario> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardar,
  datosIniciales,
  tipoPorDefecto,
  usuariosExistentes,
}) => {
  const [datosFormulario, setDatosFormulario] =
    useState<FormularioNuevoUsuario>(estadoInicialFormulario);
  const [erroresValidacion, setErroresValidacion] = useState<
    Record<string, string>
  >({});
  const [especialidades, setEspecialidades] = useState<EspecialidadTabla[]>([]);
  const [cargandoEspecialidades, setCargandoEspecialidades] =
    useState<boolean>(false);

  const [mostrarContrasena, setMostrarContrasena] = useState<boolean>(false);

  const [menuTipoAbierto, setMenuTipoAbierto] = useState<boolean>(false);
  const [menuEspecialidadAbierto, setMenuEspecialidadAbierto] =
    useState<boolean>(false);
  const [menuDisponibilidadAbierto, setMenuDisponibilidadAbierto] =
    useState<boolean>(false);

  const refSelectTipo = useRef<HTMLDivElement>(null);
  const refSelectEspecialidad = useRef<HTMLDivElement>(null);
  const refSelectDisponibilidad = useRef<HTMLDivElement>(null);

  const esEdicion = !!datosIniciales && Object.keys(datosIniciales).length > 0;

  // Cargar datos iniciales si los hay, o limpiar si no
  useEffect(() => {
    if (estaAbierto) {
      if (datosIniciales) {
        setDatosFormulario({ ...estadoInicialFormulario, ...datosIniciales });
      } else {
        setDatosFormulario({
          ...estadoInicialFormulario,
          tipo: tipoPorDefecto || estadoInicialFormulario.tipo,
        });
      }
      setErroresValidacion({});
      setMostrarContrasena(false);
      setMenuTipoAbierto(false);
      setMenuEspecialidadAbierto(false);
    }
  }, [estaAbierto, datosIniciales, tipoPorDefecto]);

  // Cargar las especialidades desde Supabase al abrir el modal
  useEffect(() => {
    if (estaAbierto) {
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
      if (
        refSelectDisponibilidad.current &&
        !refSelectDisponibilidad.current.contains(evento.target as Node)
      ) {
        setMenuDisponibilidadAbierto(false);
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

  const manejarGenerarContrasena = () => {
    setDatosFormulario((prev) => ({ ...prev, contrasena: generarContrasena() }));
    setMostrarContrasena(true);
    setErroresValidacion((prev) => {
      const nuevos = { ...prev };
      delete nuevos.contrasena;
      return nuevos;
    });
  };

  const seleccionarTipo = (nuevoTipo: RolUsuario) => {
    setDatosFormulario((prev) => ({
      ...prev,
      tipo: nuevoTipo,
      especialidadesIds: nuevoTipo === "Técnico" ? prev.especialidadesIds : [],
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
    // No cerramos el menú porque es selección múltiple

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

    if (!datosFormulario.nombre.trim()) {
      nuevosErrores.nombre = "Campo obligatorio.";
    } else if (datosFormulario.nombre.trim().length > 60) {
      nuevosErrores.nombre = "Máx 60 carac.";
    }

    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!datosFormulario.correo.trim()) {
      nuevosErrores.correo = "Campo obligatorio.";
    } else if (datosFormulario.correo.trim().length > 60) {
      nuevosErrores.correo = "Máx 60 carac.";
    } else if (!regexEmail.test(datosFormulario.correo.trim())) {
      nuevosErrores.correo = "Inválido.";
    }

    if (!datosFormulario.legajo.trim()) {
      nuevosErrores.legajo = "Campo obligatorio.";
    } else if (!/^\d+$/.test(datosFormulario.legajo.trim())) {
      nuevosErrores.legajo = "Solo números.";
    }

    const legajoActualEdicion = esEdicion ? datosFormulario.legajo.trim() : null;
    if (
      !nuevosErrores.legajo &&
      datosFormulario.legajo.trim() &&
      usuariosExistentes.some(
        (usuario) =>
          usuario.legajo !== legajoActualEdicion &&
          usuario.legajo === datosFormulario.legajo.trim(),
      )
    ) {
      nuevosErrores.legajo = "Ya existe ese legajo.";
    }

    if (
      !nuevosErrores.correo &&
      datosFormulario.correo.trim() &&
      usuariosExistentes.some(
        (usuario) =>
          usuario.legajo !== legajoActualEdicion &&
          sonTextosIguales(usuario.correo, datosFormulario.correo),
      )
    ) {
      nuevosErrores.correo = "Ya existe ese correo.";
    }

    if (!esEdicion && !datosFormulario.contrasena) {
      nuevosErrores.contrasena = "Campo obligatorio.";
    } else if (
      datosFormulario.contrasena &&
      datosFormulario.contrasena.length < LONGITUD_MINIMA_CONTRASENA
    ) {
      nuevosErrores.contrasena = `Mínimo ${LONGITUD_MINIMA_CONTRASENA} carac.`;
    }

    if (datosFormulario.telefono.trim()) {
      const telNumeros = datosFormulario.telefono.trim().replace(/[\s+-]/g, "");
      if (!/^[0-9\s+-]+$/.test(datosFormulario.telefono.trim())) {
        nuevosErrores.telefono = "Inválido.";
      } else if (telNumeros.length < 10) {
        nuevosErrores.telefono = "Mínimo 10 dígitos.";
      }
    }

    if (datosFormulario.tipo === "Técnico" && (!datosFormulario.especialidadesIds || datosFormulario.especialidadesIds.length === 0)) {
      nuevosErrores.especialidadesIds = "Campo obligatorio.";
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    await alGuardar(datosFormulario);
  };

  const renderizarErrorCampo = (campo: keyof FormularioNuevoUsuario) => {
    const error = erroresValidacion[campo];
    if (!error) return null;
    return <span className={estilos.etiquetaErrorFormato}>{error}</span>;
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
      anchoMaximo="460px"
    >
      <div className={estilos.fieldRow}>
        <div className={`${estilos.halfField} ${estilosVista.campoLegajo}`}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Legajo </span>
            <span className={estilos.required}>*</span>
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
          {renderizarErrorCampo("legajo")}
        </div>

        <div className={`${estilos.halfField} ${estilosVista.campoNombre}`}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Nombre y Apellido </span>
            <span className={estilos.required}>*</span>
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
          {renderizarErrorCampo("nombre")}
        </div>
      </div>

      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Correo </span>
          <span className={estilos.required}>*</span>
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
        {renderizarErrorCampo("correo")}
      </div>

      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>
            {esEdicion ? "Nueva contraseña " : "Contraseña "}
          </span>
          {!esEdicion && <span className={estilos.required}>*</span>}
        </p>
        <div className={estilosVista.filaContrasena}>
          <div
            className={`${estilos.input} ${estilosVista.inputContrasena} ${erroresValidacion.contrasena ? estilos.inputConError : ""}`}
          >
            <Lock size={14} className={estilos.iconoInput} />
            <input
              name="contrasena"
              type={mostrarContrasena ? "text" : "password"}
              autoComplete="new-password"
              className={estilos.inputElemento}
              placeholder={esEdicion ? "Dejar vacío para no cambiarla" : "Mínimo 6 caracteres"}
              value={datosFormulario.contrasena}
              onChange={manejarCambioInput}
              disabled={estaGuardando}
            />
            <button
              type="button"
              className={estilosVista.botonVerContrasena}
              onClick={() => setMostrarContrasena((prev) => !prev)}
              title={mostrarContrasena ? "Ocultar contraseña" : "Mostrar contraseña"}
              aria-label={mostrarContrasena ? "Ocultar contraseña" : "Mostrar contraseña"}
            >
              {mostrarContrasena ? <EyeOff size={14} /> : <Eye size={14} />}
            </button>
          </div>
          <button
            type="button"
            className={estilosVista.botonGenerarContrasena}
            onClick={manejarGenerarContrasena}
            disabled={estaGuardando}
          >
            <KeyRound size={14} />
            Generar
          </button>
        </div>
        {renderizarErrorCampo("contrasena")}
        <span className={estilosVista.ayudaContrasena}>
          No se envía por correo: compartila con el usuario.
        </span>
      </div>

      <div className={estilos.fieldRow}>
        <div className={estilos.halfField}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Teléfono </span>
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
          {renderizarErrorCampo("telefono")}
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
              disabled={estaGuardando || esEdicion}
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
            {menuTipoAbierto && !esEdicion && (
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
        <div className={esEdicion ? estilos.fieldRow : estilos.field}>
          <div className={esEdicion ? estilos.halfField : ""} style={esEdicion ? { flex: '0 0 68%' } : { width: '100%', display: 'flex', flexDirection: 'column', gap: '5px' }}>
            <p className={esEdicion ? estilos.halfLabel : estilos.label}>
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
                className={`${estilos.botonSelectPersonalizado} ${erroresValidacion.especialidadesIds ? estilos.inputConError : ""} ${estaGuardando || cargandoEspecialidades ? estilos.inputDeshabilitado : ""}`}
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
                  className={`${estilos.textoSelectPersonalizado} ${!(datosFormulario.especialidadesIds && datosFormulario.especialidadesIds.length > 0) ? estilos.textoPlaceholderClaro : ""}`}
                >
                  {cargandoEspecialidades
                    ? "Cargando..."
                    : datosFormulario.especialidadesIds && datosFormulario.especialidadesIds.length > 0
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
                  className={`${estilos.dropdownIconPersonalizado} ${menuEspecialidadAbierto ? estilos.dropdownIconRotado : ""}`}
                />
              </div>
              {menuEspecialidadAbierto && (
                <div className={estilos.listaOpcionesPersonalizada}>
                  {especialidades.map((esp) => {
                    const Icono = esp.ESP_icono && MAPA_ICONOS_ESPECIALIDADES[esp.ESP_icono] ? MAPA_ICONOS_ESPECIALIDADES[esp.ESP_icono] : Layers;
                    return (
                      <button
                        key={esp.ESP_ID}
                        type="button"
                        className={`${estilos.opcionPersonalizada} ${(datosFormulario.especialidadesIds || []).includes(String(esp.ESP_ID)) ? estilos.opcionPersonalizadaSeleccionada : ""}`}
                        onClick={() => seleccionarEspecialidad(String(esp.ESP_ID))}
                      >
                        <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                          <input
                            type="checkbox"
                            checked={(datosFormulario.especialidadesIds || []).includes(String(esp.ESP_ID))}
                            readOnly
                            className={estilos.checkboxPersonalizado}
                          />
                          <Icono size={14} />
                          {esp.ESP_nombre}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
            {renderizarErrorCampo("especialidadesIds")}
          </div>

          {esEdicion && (
            <div className={estilos.halfField} style={{ flex: '1' }}>
              <p className={estilos.halfLabel}>
                <span className={estilos.labelText}>Disponibilidad</span>
              </p>
              <div className={estilos.contenedorSelectPersonalizado} ref={refSelectDisponibilidad}>
                <button
                  type="button"
                  className={estilos.botonSelectPersonalizado}
                  onClick={() => setMenuDisponibilidadAbierto(!menuDisponibilidadAbierto)}
                  disabled={estaGuardando}
                >
                  <span className={estilos.textoSelectPersonalizado}>
                    {datosFormulario.estaDisponible === false ? "No disponible" : "Disponible"}
                  </span>
                  <ChevronDown size={14} className={`${estilos.dropdownIconPersonalizado} ${menuDisponibilidadAbierto ? estilos.dropdownIconRotado : ""}`} />
                </button>
                {menuDisponibilidadAbierto && (
                  <div className={estilos.listaOpcionesPersonalizada}>
                    <button
                      type="button"
                      className={`${estilos.opcionPersonalizada} ${datosFormulario.estaDisponible !== false ? estilos.opcionPersonalizadaSeleccionada : ""}`}
                      onClick={() => { setDatosFormulario({ ...datosFormulario, estaDisponible: true }); setMenuDisponibilidadAbierto(false); }}
                    >
                      Disponible
                    </button>
                    <button
                      type="button"
                      className={`${estilos.opcionPersonalizada} ${datosFormulario.estaDisponible === false ? estilos.opcionPersonalizadaSeleccionada : ""}`}
                      onClick={() => { setDatosFormulario({ ...datosFormulario, estaDisponible: false }); setMenuDisponibilidadAbierto(false); }}
                    >
                      No disponible
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </ModalFormulario>
  );
};

export default FormularioUsuario;
