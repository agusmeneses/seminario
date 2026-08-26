import React, { useState } from 'react';
import { User, Mail, Hash, Phone, UserCheck, ChevronDown, Plus, X } from 'lucide-react';
import { FormularioNuevoUsuario } from '../../types/usuario';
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
};

export const ModalNuevoUsuario: React.FC<PropiedadesModalNuevoUsuario> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardarUsuario,
}) => {
  const [datosFormulario, setDatosFormulario] = useState<FormularioNuevoUsuario>(estadoInicialFormulario);
  const [erroresValidacion, setErroresValidacion] = useState<Record<string, string>>({});

  // Si el modal no está activo, no se renderiza en el DOM
  if (!estaAbierto) {
    return null;
  }

  // Manejador genérico para la actualización de campos del formulario
  const manejarCambioInput = (
    eventoCambio: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name: nombreCampo, value: valorCampo } = eventoCambio.target;
    setDatosFormulario((datosAnteriores) => ({
      ...datosAnteriores,
      [nombreCampo]: valorCampo,
    }));

    // Limpiar mensaje de error del campo modificado si existía previamente
    if (erroresValidacion[nombreCampo]) {
      setErroresValidacion((erroresAnteriores) => {
        const nuevosErrores = { ...erroresAnteriores };
        delete nuevosErrores[nombreCampo];
        return nuevosErrores;
      });
    }
  };

  // Validar campos y enviar los datos del nuevo usuario a la base de datos
  const manejarEnvio = async (eventoSubmit: React.FormEvent<HTMLFormElement>) => {
    eventoSubmit.preventDefault();

    const nuevosErrores: Record<string, string> = {};

    if (!datosFormulario.nombre.trim()) {
      nuevosErrores.nombre = 'El nombre y apellido es obligatorio.';
    }
    if (!datosFormulario.correo.trim()) {
      nuevosErrores.correo = 'El correo electrónico es obligatorio.';
    }
    if (!datosFormulario.legajo.trim()) {
      nuevosErrores.legajo = 'El número de legajo es obligatorio.';
    } else if (isNaN(Number(datosFormulario.legajo))) {
      nuevosErrores.legajo = 'El legajo debe ser un valor numérico.';
    }
    if (!datosFormulario.telefono.trim()) {
      nuevosErrores.telefono = 'El teléfono es obligatorio.';
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    await alGuardarUsuario(datosFormulario);
    setDatosFormulario(estadoInicialFormulario);
    setErroresValidacion({});
    alCerrar();
  };

  // Cancelar y limpiar los campos del formulario
  const manejarCancelar = () => {
    setDatosFormulario(estadoInicialFormulario);
    setErroresValidacion({});
    alCerrar();
  };

  return (
    <div
      className={estilos.overlayBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tituloModalNuevoUsuario"
      onClick={manejarCancelar}
    >
      <div
        className={estilos.tarjetaModal}
        onClick={(eventoClickTarjeta) => eventoClickTarjeta.stopPropagation()}
      >
        {/* Cabecera del Modal */}
        <header className={estilos.cabeceraModal}>
          <h2 id="tituloModalNuevoUsuario" className={estilos.tituloModal}>
            Nuevo usuario
          </h2>
          <button
            type="button"
            className={estilos.botonCerrarIcono}
            onClick={manejarCancelar}
            aria-label="Cerrar modal"
          >
            <X size={18} />
          </button>
        </header>

        {/* Formulario */}
        <form onSubmit={manejarEnvio} className={estilos.formularioModal} noValidate>
          {/* Campo: Nombre y Apellido */}
          <div className={estilos.grupoCampo}>
            <label htmlFor="inputNombre" className={estilos.etiquetaCampo}>
              Nombre y Apellido <span className={estilos.asteriscoObligatorio}>*</span>
            </label>
            <div className={estilos.envoltorioInput}>
              <User size={16} className={estilos.iconoCampo} aria-hidden="true" />
              <input
                id="inputNombre"
                name="nombre"
                type="text"
                className={`${estilos.inputTexto} ${
                  erroresValidacion.nombre ? estilos.inputConError : ''
                }`}
                placeholder="Nombre Apellido"
                value={datosFormulario.nombre}
                onChange={manejarCambioInput}
                disabled={estaGuardando}
              />
            </div>
            {erroresValidacion.nombre && (
              <span className={estilos.mensajeError}>{erroresValidacion.nombre}</span>
            )}
          </div>

          {/* Campo: Correo */}
          <div className={estilos.grupoCampo}>
            <label htmlFor="inputCorreo" className={estilos.etiquetaCampo}>
              Correo <span className={estilos.asteriscoObligatorio}>*</span>
            </label>
            <div className={estilos.envoltorioInput}>
              <Mail size={16} className={estilos.iconoCampo} aria-hidden="true" />
              <input
                id="inputCorreo"
                name="correo"
                type="email"
                className={`${estilos.inputTexto} ${
                  erroresValidacion.correo ? estilos.inputConError : ''
                }`}
                placeholder="nombre@gmail.com"
                value={datosFormulario.correo}
                onChange={manejarCambioInput}
                disabled={estaGuardando}
              />
            </div>
            {erroresValidacion.correo && (
              <span className={estilos.mensajeError}>{erroresValidacion.correo}</span>
            )}
          </div>

          {/* Fila de 2 Columnas: Legajo y Teléfono */}
          <div className={estilos.filaDosColumnas}>
            {/* Campo: Legajo */}
            <div className={estilos.grupoCampo}>
              <label htmlFor="inputLegajo" className={estilos.etiquetaCampo}>
                Legajo <span className={estilos.asteriscoObligatorio}>*</span>
              </label>
              <div className={estilos.envoltorioInput}>
                <Hash size={16} className={estilos.iconoCampo} aria-hidden="true" />
                <input
                  id="inputLegajo"
                  name="legajo"
                  type="text"
                  className={`${estilos.inputTexto} ${
                    erroresValidacion.legajo ? estilos.inputConError : ''
                  }`}
                  placeholder="000000"
                  value={datosFormulario.legajo}
                  onChange={manejarCambioInput}
                  disabled={estaGuardando}
                />
              </div>
              {erroresValidacion.legajo && (
                <span className={estilos.mensajeError}>{erroresValidacion.legajo}</span>
              )}
            </div>

            {/* Campo: Teléfono */}
            <div className={estilos.grupoCampo}>
              <label htmlFor="inputTelefono" className={estilos.etiquetaCampo}>
                Teléfono <span className={estilos.asteriscoObligatorio}>*</span>
              </label>
              <div className={estilos.envoltorioInput}>
                <Phone size={16} className={estilos.iconoCampo} aria-hidden="true" />
                <input
                  id="inputTelefono"
                  name="telefono"
                  type="tel"
                  className={`${estilos.inputTexto} ${
                    erroresValidacion.telefono ? estilos.inputConError : ''
                  }`}
                  placeholder="3790 00000"
                  value={datosFormulario.telefono}
                  onChange={manejarCambioInput}
                  disabled={estaGuardando}
                />
              </div>
              {erroresValidacion.telefono && (
                <span className={estilos.mensajeError}>{erroresValidacion.telefono}</span>
              )}
            </div>
          </div>

          {/* Campo: Tipo / Rol */}
          <div className={estilos.grupoCampo}>
            <label htmlFor="selectTipo" className={estilos.etiquetaCampo}>
              Tipo <span className={estilos.asteriscoObligatorio}>*</span>
            </label>
            <div className={estilos.envoltorioSelect}>
              <UserCheck size={16} className={estilos.iconoCampo} aria-hidden="true" />
              <select
                id="selectTipo"
                name="tipo"
                className={estilos.selectDesplegable}
                value={datosFormulario.tipo}
                onChange={manejarCambioInput}
                disabled={estaGuardando}
              >
                <option value="Administrador">Administrador</option>
                <option value="Técnico">Técnico</option>
                <option value="Usuario autorizado">Usuario autorizado</option>
              </select>
              <ChevronDown size={16} className={estilos.iconoChevron} aria-hidden="true" />
            </div>
          </div>

          {/* Botones de acción del pie del modal */}
          <footer className={estilos.pieAccionesModal}>
            <button
              type="button"
              className={estilos.botonCancelar}
              onClick={manejarCancelar}
              disabled={estaGuardando}
            >
              Cancelar
            </button>
            <button
              type="submit"
              className={estilos.botonCrear}
              disabled={estaGuardando}
            >
              <Plus size={16} />
              <span>{estaGuardando ? 'Guardando...' : 'Crear'}</span>
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
};

export default ModalNuevoUsuario;
