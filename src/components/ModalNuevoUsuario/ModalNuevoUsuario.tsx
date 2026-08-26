import React, { useState, useEffect, useRef } from 'react';
import { User, Mail, Hash, Phone, UserCheck, ChevronDown, Plus, Wrench } from 'lucide-react';
import { FormularioNuevoUsuario, RolUsuario } from '../../types/usuario';
import { supabaseCliente } from '../../lib/supabaseCliente';
import { EspecialidadTabla } from '../../types/database';
import estilos from './ModalNuevoUsuario.module.css';

interface PropiedadesModalNuevoUsuario {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardarUsuario: (datosUsuario: FormularioNuevoUsuario) => Promise<void> | void;
}

const estadoInicialFormulario: FormularioNuevoUsuario = {
  nombre: '',
  correo: '',
  legajo: '',
  telefono: '',
  tipo: 'Usuario autorizado',
  especialidadId: '',
};

export const ModalNuevoUsuario: React.FC<PropiedadesModalNuevoUsuario> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardarUsuario,
}) => {
  const [datosFormulario, setDatosFormulario] = useState<FormularioNuevoUsuario>(estadoInicialFormulario);
  const [erroresValidacion, setErroresValidacion] = useState<Record<string, string>>({});
  const [especialidades, setEspecialidades] = useState<EspecialidadTabla[]>([]);
  const [cargandoEspecialidades, setCargandoEspecialidades] = useState<boolean>(false);

  // Estados para controlar la apertura de los menús desplegables personalizados
  const [menuTipoAbierto, setMenuTipoAbierto] = useState<boolean>(false);
  const [menuEspecialidadAbierto, setMenuEspecialidadAbierto] = useState<boolean>(false);

  // Referencias para cerrar menús al hacer clic fuera
  const refSelectTipo = useRef<HTMLDivElement>(null);
  const refSelectEspecialidad = useRef<HTMLDivElement>(null);

  // Cargar las especialidades desde Supabase al abrir el modal
  useEffect(() => {
    if (estaAbierto) {
      const cargarEspecialidades = async () => {
        setCargandoEspecialidades(true);
        try {
          const { data, error } = await supabaseCliente
            .from('Especialidad')
            .select('ESP_ID, ESP_nombre, ESP_descripcion')
            .order('ESP_nombre', { ascending: true });

          if (!error && data) {
            setEspecialidades(data as EspecialidadTabla[]);
          }
        } catch (err) {
          console.error('Error al cargar especialidades de Supabase:', err);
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
      if (refSelectTipo.current && !refSelectTipo.current.contains(evento.target as Node)) {
        setMenuTipoAbierto(false);
      }
      if (
        refSelectEspecialidad.current &&
        !refSelectEspecialidad.current.contains(evento.target as Node)
      ) {
        setMenuEspecialidadAbierto(false);
      }
    };

    document.addEventListener('mousedown', manejarClicFuera);
    return () => {
      document.removeEventListener('mousedown', manejarClicFuera);
    };
  }, []);

  // Si el modal no está activo, no se renderiza en el DOM
  if (!estaAbierto) {
    return null;
  }

  // Manejador genérico para inputs de texto
  const manejarCambioInput = (
    eventoCambio: React.ChangeEvent<HTMLInputElement>
  ) => {
    const { name: nombreCampo, value: valorCampo } = eventoCambio.target;
    setDatosFormulario((datosAnteriores) => ({
      ...datosAnteriores,
      [nombreCampo]: valorCampo,
    }));

    if (erroresValidacion[nombreCampo]) {
      setErroresValidacion((erroresAnteriores) => {
        const nuevosErrores = { ...erroresAnteriores };
        delete nuevosErrores[nombreCampo];
        return nuevosErrores;
      });
    }
  };

  const seleccionarTipo = (nuevoTipo: RolUsuario) => {
    setDatosFormulario((prev) => ({
      ...prev,
      tipo: nuevoTipo,
      especialidadId: nuevoTipo === 'Técnico' ? prev.especialidadId : '',
    }));
    setMenuTipoAbierto(false);
    if (erroresValidacion.tipo) {
      setErroresValidacion((prev) => {
        const copia = { ...prev };
        delete copia.tipo;
        return copia;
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
        const copia = { ...prev };
        delete copia.especialidadId;
        return copia;
      });
    }
  };

  // Validar campos y enviar los datos del nuevo usuario a la base de datos
  const manejarEnvio = async (eventoSubmit: React.FormEvent<HTMLFormElement>) => {
    eventoSubmit.preventDefault();

    const nuevosErrores: Record<string, string> = {};

    // 1. Validar Nombre y Apellido
    if (!datosFormulario.nombre.trim()) {
      nuevosErrores.nombre = 'El nombre y apellido es obligatorio.';
    } else if (datosFormulario.nombre.trim().length > 60) {
      nuevosErrores.nombre = 'Máximo 60 caracteres.';
    }

    // 2. Validar Correo Electrónico
    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!datosFormulario.correo.trim()) {
      nuevosErrores.correo = 'El correo es obligatorio.';
    } else if (datosFormulario.correo.trim().length > 60) {
      nuevosErrores.correo = 'Máximo 60 caracteres.';
    } else if (!regexEmail.test(datosFormulario.correo.trim())) {
      nuevosErrores.correo = 'Correo no válido.';
    }

    // 3. Validar Legajo
    if (!datosFormulario.legajo.trim()) {
      nuevosErrores.legajo = 'El legajo es obligatorio.';
    } else if (!/^\d+$/.test(datosFormulario.legajo.trim())) {
      nuevosErrores.legajo = 'Debe ser numérico.';
    }

    // 4. Validar Teléfono
    if (!datosFormulario.telefono.trim()) {
      nuevosErrores.telefono = 'El teléfono es obligatorio.';
    } else if (!/^[0-9\s+-]+$/.test(datosFormulario.telefono.trim())) {
      nuevosErrores.telefono = 'Debe ser numérico.';
    } else if (datosFormulario.telefono.trim().length > 20) {
      nuevosErrores.telefono = 'Máximo 20 caracteres.';
    }

    // 5. Validar Especialidad si el tipo es Técnico
    if (datosFormulario.tipo === 'Técnico' && !datosFormulario.especialidadId) {
      nuevosErrores.especialidadId = 'La especialidad es obligatoria para técnicos.';
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    await alGuardarUsuario(datosFormulario);
    setDatosFormulario(estadoInicialFormulario);
    setErroresValidacion({});
    setMenuTipoAbierto(false);
    setMenuEspecialidadAbierto(false);
    alCerrar();
  };

  // Cancelar y limpiar los campos del formulario
  const manejarCancelar = () => {
    setDatosFormulario(estadoInicialFormulario);
    setErroresValidacion({});
    setMenuTipoAbierto(false);
    setMenuEspecialidadAbierto(false);
    alCerrar();
  };

  const rolesDisponibles: RolUsuario[] = ['Administrador', 'Técnico', 'Usuario autorizado'];

  return (
    <div
      className={estilos.overlayBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tituloModalNuevoUsuario"
      onClick={manejarCancelar}
    >
      <div
        className={estilos.formulario}
        onClick={(eventoClickTarjeta) => eventoClickTarjeta.stopPropagation()}
      >
        {/* Cabecera del Modal */}
        <div className={estilos.header}>
          <div id="tituloModalNuevoUsuario" className={estilos.title}>
            Nuevo usuario
          </div>
        </div>

        {/* Formulario */}
        <form onSubmit={manejarEnvio} className={estilos.formContent} noValidate>
          {/* Campo: Nombre y Apellido */}
          <div className={estilos.field}>
            <p className={estilos.label}>
              <span className={estilos.labelText}>Nombre y Apellido </span>
              <span className={estilos.required}>*</span>
              {erroresValidacion.nombre && (
                <span className={estilos.validationText}> ({erroresValidacion.nombre})</span>
              )}
            </p>
            <div className={`${estilos.input} ${erroresValidacion.nombre ? estilos.inputConError : ''}`}>
              <User size={14} className={estilos.iconoInput} />
              <input
                id="inputNombre"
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

          {/* Campo: Correo */}
          <div className={estilos.field}>
            <p className={estilos.label}>
              <span className={estilos.labelText}>Correo </span>
              <span className={estilos.required}>*</span>
              {erroresValidacion.correo && (
                <span className={estilos.validationText}> ({erroresValidacion.correo})</span>
              )}
            </p>
            <div className={`${estilos.input} ${erroresValidacion.correo ? estilos.inputConError : ''}`}>
              <Mail size={14} className={estilos.iconoInput} />
              <input
                id="inputCorreo"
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

          {/* Fila de 2 Columnas: Legajo y Teléfono */}
          <div className={estilos.fieldRow}>
            {/* Campo: Legajo */}
            <div className={estilos.halfField}>
              <p className={estilos.halfLabel}>
                <span className={estilos.labelText}>Legajo </span>
                <span className={estilos.required}>*</span>
                {erroresValidacion.legajo && (
                  <span className={estilos.validationText}> ({erroresValidacion.legajo})</span>
                )}
              </p>
              <div className={`${estilos.legajoInput} ${erroresValidacion.legajo ? estilos.inputConError : ''}`}>
                <Hash size={14} className={estilos.iconoInput} />
                <input
                  id="inputLegajo"
                  name="legajo"
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  className={estilos.inputElemento}
                  placeholder="000000"
                  value={datosFormulario.legajo}
                  onChange={manejarCambioInput}
                  disabled={estaGuardando}
                />
              </div>
            </div>

            {/* Campo: Teléfono */}
            <div className={estilos.halfField}>
              <p className={estilos.halfLabel}>
                <span className={estilos.labelText}>Teléfono </span>
                <span className={estilos.required}>*</span>
                {erroresValidacion.telefono && (
                  <span className={estilos.validationText}> ({erroresValidacion.telefono})</span>
                )}
              </p>
              <div className={`${estilos.input} ${erroresValidacion.telefono ? estilos.inputConError : ''}`}>
                <Phone size={14} className={estilos.iconoInput} />
                <input
                  id="inputTelefono"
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
          </div>

          {/* Campo: Tipo (Selector Personalizado) */}
          <div className={estilos.field}>
            <p className={estilos.label}>
              <span className={estilos.labelText}>Tipo </span>
              <span className={estilos.required}>*</span>
            </p>
            <div className={estilos.contenedorSelectPersonalizado} ref={refSelectTipo}>
              <button
                type="button"
                className={estilos.botonSelectPersonalizado}
                onClick={() => setMenuTipoAbierto(!menuTipoAbierto)}
                disabled={estaGuardando}
              >
                <UserCheck size={14} className={estilos.iconoInputPersonalizado} />
                <span className={estilos.textoSelectPersonalizado}>
                  {datosFormulario.tipo}
                </span>
                <ChevronDown
                  size={14}
                  className={`${estilos.dropdownIconPersonalizado} ${
                    menuTipoAbierto ? estilos.dropdownIconRotado : ''
                  }`}
                />
              </button>

              {menuTipoAbierto && (
                <div className={estilos.listaOpcionesPersonalizada}>
                  {rolesDisponibles.map((rolItem) => (
                    <button
                      key={rolItem}
                      type="button"
                      className={`${estilos.opcionPersonalizada} ${
                        datosFormulario.tipo === rolItem
                          ? estilos.opcionPersonalizadaSeleccionada
                          : ''
                      }`}
                      onClick={() => seleccionarTipo(rolItem)}
                    >
                      {rolItem}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Campo Dinámico: Especialidad (Solo si el tipo es Técnico) */}
          {datosFormulario.tipo === 'Técnico' && (
            <div className={estilos.field}>
              <p className={estilos.label}>
                <span className={estilos.labelText}>Especialidad </span>
                <span className={estilos.required}>*</span>
                {erroresValidacion.especialidadId && (
                  <span className={estilos.validationText}> ({erroresValidacion.especialidadId})</span>
                )}
              </p>
              <div
                className={estilos.contenedorSelectPersonalizado}
                ref={refSelectEspecialidad}
              >
                <button
                  type="button"
                  className={`${estilos.botonSelectPersonalizado} ${
                    erroresValidacion.especialidadId ? estilos.inputConError : ''
                  }`}
                  onClick={() => setMenuEspecialidadAbierto(!menuEspecialidadAbierto)}
                  disabled={estaGuardando || cargandoEspecialidades}
                >
                  <Wrench size={14} className={estilos.iconoInputPersonalizado} />
                  <span
                    className={`${estilos.textoSelectPersonalizado} ${
                      !datosFormulario.especialidadId ? estilos.textoPlaceholder : ''
                    }`}
                  >
                    {cargandoEspecialidades
                      ? 'Cargando especialidades...'
                      : especialidades.find(
                          (esp) => String(esp.ESP_ID) === datosFormulario.especialidadId
                        )?.ESP_nombre || 'Seleccione una especialidad'}
                  </span>
                  <ChevronDown
                    size={14}
                    className={`${estilos.dropdownIconPersonalizado} ${
                      menuEspecialidadAbierto ? estilos.dropdownIconRotado : ''
                    }`}
                  />
                </button>

                {menuEspecialidadAbierto && (
                  <div className={estilos.listaOpcionesPersonalizada}>
                    {especialidades.map((especialidad) => {
                      const estaSeleccionada =
                        String(especialidad.ESP_ID) === datosFormulario.especialidadId;

                      return (
                        <button
                          key={especialidad.ESP_ID}
                          type="button"
                          className={`${estilos.opcionPersonalizada} ${
                            estaSeleccionada ? estilos.opcionPersonalizadaSeleccionada : ''
                          }`}
                          onClick={() => seleccionarEspecialidad(String(especialidad.ESP_ID))}
                        >
                          {especialidad.ESP_nombre}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Footer del Modal */}
          <div className={estilos.footer}>
            <button
              type="button"
              className={estilos.cancelButton}
              onClick={manejarCancelar}
              disabled={estaGuardando}
            >
              <div className={estilos.buttonText}>Cancelar</div>
            </button>
            <button
              type="submit"
              className={estilos.createButton}
              disabled={estaGuardando}
            >
              <Plus size={14} className={estilos.createIcon} />
              <div className={estilos.createText}>
                {estaGuardando ? 'Guardando...' : 'Crear'}
              </div>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ModalNuevoUsuario;



