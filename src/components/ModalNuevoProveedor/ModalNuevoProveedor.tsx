import React, { useState } from 'react';
import { Building2, Mail, Phone, MapPin, Hash, Plus } from 'lucide-react';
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

    // 1. Validar CUIT
    if (!datosFormulario.cuit.trim()) {
      nuevosErrores.cuit = 'El CUIT es obligatorio.';
    } else if (!/^\d+$/.test(datosFormulario.cuit.trim())) {
      nuevosErrores.cuit = 'Debe ser numérico.';
    }

    // 2. Validar Nombre
    if (!datosFormulario.nombre.trim()) {
      nuevosErrores.nombre = 'El nombre es obligatorio.';
    } else if (datosFormulario.nombre.trim().length > 60) {
      nuevosErrores.nombre = 'Máximo 60 caracteres.';
    }

    // 3. Validar Teléfono
    if (
      datosFormulario.telefono.trim() &&
      !/^[0-9\s+-]+$/.test(datosFormulario.telefono.trim())
    ) {
      nuevosErrores.telefono = 'Debe ser numérico.';
    } else if (datosFormulario.telefono.trim().length > 20) {
      nuevosErrores.telefono = 'Máximo 20 caracteres.';
    }

    // 4. Validar Correo
    const regexEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!datosFormulario.correo.trim()) {
      nuevosErrores.correo = 'El correo es obligatorio.';
    } else if (datosFormulario.correo.trim().length > 60) {
      nuevosErrores.correo = 'Máximo 60 caracteres.';
    } else if (!regexEmail.test(datosFormulario.correo.trim())) {
      nuevosErrores.correo = 'Correo no válido.';
    }

    // 5. Validar Dirección
    if (datosFormulario.direccion.trim().length > 100) {
      nuevosErrores.direccion = 'Máximo 100 caracteres.';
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
        className={estilos.formulario}
        onClick={(eventoClickTarjeta) => eventoClickTarjeta.stopPropagation()}
      >
        {/* Cabecera */}
        <div className={estilos.header}>
          <div id="tituloModalNuevoProveedor" className={estilos.title}>
            Nuevo proveedor
          </div>
        </div>

        {/* Formulario */}
        <form onSubmit={manejarEnvio} className={estilos.formContent} noValidate>
          {/* LÍNEA 1: CUIT */}
          <div className={estilos.field}>
            <p className={estilos.label}>
              <span className={estilos.labelText}>CUIT </span>
              <span className={estilos.required}>*</span>
              {erroresValidacion.cuit && (
                <span className={estilos.validationText}> ({erroresValidacion.cuit})</span>
              )}
            </p>
            <div className={`${estilos.input} ${erroresValidacion.cuit ? estilos.inputConError : ''}`}>
              <Hash size={14} className={estilos.iconoInput} />
              <input
                id="inputCuitProveedor"
                name="cuit"
                type="text"
                inputMode="numeric"
                maxLength={11}
                className={estilos.inputElemento}
                placeholder="30123456789"
                value={datosFormulario.cuit}
                onChange={manejarCambio}
                disabled={estaGuardando}
              />
            </div>
          </div>

          {/* LÍNEA 2: Nombre y Número de Teléfono (en 2 columnas) */}
          <div className={estilos.fieldRow}>
            {/* Nombre */}
            <div className={estilos.halfField}>
              <p className={estilos.halfLabel}>
                <span className={estilos.labelText}>Nombre </span>
                <span className={estilos.required}>*</span>
                {erroresValidacion.nombre && (
                  <span className={estilos.validationText}> ({erroresValidacion.nombre})</span>
                )}
              </p>
              <div className={`${estilos.input} ${erroresValidacion.nombre ? estilos.inputConError : ''}`}>
                <Building2 size={14} className={estilos.iconoInput} />
                <input
                  id="inputNombreProveedor"
                  name="nombre"
                  type="text"
                  maxLength={60}
                  className={estilos.inputElemento}
                  placeholder="Nombre o empresa"
                  value={datosFormulario.nombre}
                  onChange={manejarCambio}
                  disabled={estaGuardando}
                />
              </div>
            </div>

            {/* Teléfono */}
            <div className={estilos.halfField}>
              <p className={estilos.halfLabel}>
                <span className={estilos.labelText}>Teléfono </span>
                {erroresValidacion.telefono && (
                  <span className={estilos.validationText}> ({erroresValidacion.telefono})</span>
                )}
              </p>
              <div className={`${estilos.input} ${erroresValidacion.telefono ? estilos.inputConError : ''}`}>
                <Phone size={14} className={estilos.iconoInput} />
                <input
                  id="inputTelefonoProveedor"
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
            </div>
          </div>

          {/* LÍNEA 3: Correo */}
          <div className={estilos.field}>
            <p className={estilos.label}>
              <span className={estilos.labelText}>Correo electrónico </span>
              <span className={estilos.required}>*</span>
              {erroresValidacion.correo && (
                <span className={estilos.validationText}> ({erroresValidacion.correo})</span>
              )}
            </p>
            <div className={`${estilos.input} ${erroresValidacion.correo ? estilos.inputConError : ''}`}>
              <Mail size={14} className={estilos.iconoInput} />
              <input
                id="inputCorreoProveedor"
                name="correo"
                type="email"
                maxLength={60}
                className={estilos.inputElemento}
                placeholder="proveedor@empresa.com"
                value={datosFormulario.correo}
                onChange={manejarCambio}
                disabled={estaGuardando}
              />
            </div>
          </div>

          {/* LÍNEA 4: Dirección */}
          <div className={estilos.field}>
            <p className={estilos.label}>
              <span className={estilos.labelText}>Dirección </span>
              {erroresValidacion.direccion && (
                <span className={estilos.validationText}> ({erroresValidacion.direccion})</span>
              )}
            </p>
            <div className={`${estilos.input} ${erroresValidacion.direccion ? estilos.inputConError : ''}`}>
              <MapPin size={14} className={estilos.iconoInput} />
              <input
                id="inputDireccionProveedor"
                name="direccion"
                type="text"
                maxLength={100}
                className={estilos.inputElemento}
                placeholder="Dirección o domicilio comercial"
                value={datosFormulario.direccion}
                onChange={manejarCambio}
                disabled={estaGuardando}
              />
            </div>
          </div>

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

export default ModalNuevoProveedor;

