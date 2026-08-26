import React, { useState } from 'react';
import { Building2, Mail, Phone, MapPin, Hash, Plus, X } from 'lucide-react';
import { FormularioNuevoProveedor } from '../../types/proveedor';
import estilos from './ModalNuevoProveedor.module.css';

interface PropiedadesModalNuevoProveedor {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardarProveedor: (datosProveedor: FormularioNuevoProveedor) => Promise<void> | void;
}

const estadoInicialFormulario: FormularioNuevoProveedor = {
  cuit: '',
  nombre: '',
  correo: '',
  telefono: '',
  direccion: '',
};

export const ModalNuevoProveedor: React.FC<PropiedadesModalNuevoProveedor> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardarProveedor,
}) => {
  const [datosFormulario, setDatosFormulario] =
    useState<FormularioNuevoProveedor>(estadoInicialFormulario);
  const [erroresValidacion, setErroresValidacion] = useState<Record<string, string>>({});

  if (!estaAbierto) {
    return null;
  }

  const manejarCambio = (evento: React.ChangeEvent<HTMLInputElement>) => {
    const { name: nombreCampo, value: valorCampo } = evento.target;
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

  const manejarEnvio = async (eventoSubmit: React.FormEvent<HTMLFormElement>) => {
    eventoSubmit.preventDefault();

    const nuevosErrores: Record<string, string> = {};

    // 1. Validar Nombre
    if (!datosFormulario.nombre.trim()) {
      nuevosErrores.nombre = 'El nombre del proveedor es obligatorio.';
    } else if (datosFormulario.nombre.trim().length > 60) {
      nuevosErrores.nombre = 'El nombre no puede superar los 60 caracteres.';
    }

    // 2. Validar Correo
    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!datosFormulario.correo.trim()) {
      nuevosErrores.correo = 'El correo electrónico es obligatorio.';
    } else if (datosFormulario.correo.trim().length > 60) {
      nuevosErrores.correo = 'El correo no puede superar los 60 caracteres.';
    } else if (!regexEmail.test(datosFormulario.correo.trim())) {
      nuevosErrores.correo = 'Ingrese un correo electrónico válido.';
    }

    // 3. Validar CUIT si se proporciona
    if (datosFormulario.cuit.trim() && !/^\d+$/.test(datosFormulario.cuit.trim())) {
      nuevosErrores.cuit = 'El CUIT debe ser numérico.';
    }

    // 4. Validar Teléfono si se proporciona
    if (
      datosFormulario.telefono.trim() &&
      !/^[0-9\s+-]+$/.test(datosFormulario.telefono.trim())
    ) {
      nuevosErrores.telefono = 'El teléfono debe ser numérico.';
    } else if (datosFormulario.telefono.trim().length > 20) {
      nuevosErrores.telefono = 'El teléfono no puede superar los 20 caracteres.';
    }

    // 5. Validar Dirección
    if (datosFormulario.direccion.trim().length > 100) {
      nuevosErrores.direccion = 'La dirección no puede superar los 100 caracteres.';
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    await alGuardarProveedor(datosFormulario);
    setDatosFormulario(estadoInicialFormulario);
    setErroresValidacion({});
    alCerrar();
  };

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
      aria-labelledby="tituloModalNuevoProveedor"
      onClick={manejarCancelar}
    >
      <div
        className={estilos.tarjetaModal}
        onClick={(eventoClickTarjeta) => eventoClickTarjeta.stopPropagation()}
      >
        {/* Cabecera */}
        <header className={estilos.cabeceraModal}>
          <h2 id="tituloModalNuevoProveedor" className={estilos.tituloModal}>
            Nuevo proveedor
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
          {/* Campo: Nombre */}
          <div className={estilos.grupoCampo}>
            <label htmlFor="inputNombreProveedor" className={estilos.etiquetaCampo}>
              Nombre <span className={estilos.asteriscoObligatorio}>*</span>
            </label>
            <div className={estilos.envoltorioInput}>
              <Building2 size={16} className={estilos.iconoCampo} aria-hidden="true" />
              <input
                id="inputNombreProveedor"
                name="nombre"
                type="text"
                maxLength={60}
                className={`${estilos.inputTexto} ${
                  erroresValidacion.nombre ? estilos.inputConError : ''
                }`}
                placeholder="Nombre de la empresa o proveedor"
                value={datosFormulario.nombre}
                onChange={manejarCambio}
                disabled={estaGuardando}
              />
            </div>
            {erroresValidacion.nombre && (
              <span className={estilos.mensajeError}>{erroresValidacion.nombre}</span>
            )}
          </div>

          {/* Campo: Correo */}
          <div className={estilos.grupoCampo}>
            <label htmlFor="inputCorreoProveedor" className={estilos.etiquetaCampo}>
              Correo electrónico <span className={estilos.asteriscoObligatorio}>*</span>
            </label>
            <div className={estilos.envoltorioInput}>
              <Mail size={16} className={estilos.iconoCampo} aria-hidden="true" />
              <input
                id="inputCorreoProveedor"
                name="correo"
                type="email"
                maxLength={60}
                className={`${estilos.inputTexto} ${
                  erroresValidacion.correo ? estilos.inputConError : ''
                }`}
                placeholder="proveedor@empresa.com"
                value={datosFormulario.correo}
                onChange={manejarCambio}
                disabled={estaGuardando}
              />
            </div>
            {erroresValidacion.correo && (
              <span className={estilos.mensajeError}>{erroresValidacion.correo}</span>
            )}
          </div>

          {/* Fila: CUIT y Teléfono */}
          <div className={estilos.filaDosColumnas}>
            {/* CUIT */}
            <div className={estilos.grupoCampo}>
              <label htmlFor="inputCuitProveedor" className={estilos.etiquetaCampo}>
                CUIT (opcional)
              </label>
              <div className={estilos.envoltorioInput}>
                <Hash size={16} className={estilos.iconoCampo} aria-hidden="true" />
                <input
                  id="inputCuitProveedor"
                  name="cuit"
                  type="text"
                  inputMode="numeric"
                  maxLength={11}
                  className={`${estilos.inputTexto} ${
                    erroresValidacion.cuit ? estilos.inputConError : ''
                  }`}
                  placeholder="30123456789"
                  value={datosFormulario.cuit}
                  onChange={manejarCambio}
                  disabled={estaGuardando}
                />
              </div>
              {erroresValidacion.cuit && (
                <span className={estilos.mensajeError}>{erroresValidacion.cuit}</span>
              )}
            </div>

            {/* Teléfono */}
            <div className={estilos.grupoCampo}>
              <label htmlFor="inputTelefonoProveedor" className={estilos.etiquetaCampo}>
                Teléfono
              </label>
              <div className={estilos.envoltorioInput}>
                <Phone size={16} className={estilos.iconoCampo} aria-hidden="true" />
                <input
                  id="inputTelefonoProveedor"
                  name="telefono"
                  type="tel"
                  inputMode="numeric"
                  maxLength={20}
                  className={`${estilos.inputTexto} ${
                    erroresValidacion.telefono ? estilos.inputConError : ''
                  }`}
                  placeholder="3790 00000"
                  value={datosFormulario.telefono}
                  onChange={manejarCambio}
                  disabled={estaGuardando}
                />
              </div>
              {erroresValidacion.telefono && (
                <span className={estilos.mensajeError}>{erroresValidacion.telefono}</span>
              )}
            </div>
          </div>

          {/* Campo: Dirección */}
          <div className={estilos.grupoCampo}>
            <label htmlFor="inputDireccionProveedor" className={estilos.etiquetaCampo}>
              Dirección
            </label>
            <div className={estilos.envoltorioInput}>
              <MapPin size={16} className={estilos.iconoCampo} aria-hidden="true" />
              <input
                id="inputDireccionProveedor"
                name="direccion"
                type="text"
                maxLength={100}
                className={`${estilos.inputTexto} ${
                  erroresValidacion.direccion ? estilos.inputConError : ''
                }`}
                placeholder="Dirección o domicilio comercial"
                value={datosFormulario.direccion}
                onChange={manejarCambio}
                disabled={estaGuardando}
              />
            </div>
            {erroresValidacion.direccion && (
              <span className={estilos.mensajeError}>{erroresValidacion.direccion}</span>
            )}
          </div>

          {/* Pie de botones */}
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

export default ModalNuevoProveedor;
