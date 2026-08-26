import React, { useState } from 'react';
import { Tag, FileText, Plus } from 'lucide-react';
import { FormularioNuevoTipoEquipo } from '../../types/tipoEquipo';
import estilos from './ModalNuevoTipoEquipo.module.css';

interface PropiedadesModalNuevoTipoEquipo {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardarTipoEquipo: (datosTipoEquipo: FormularioNuevoTipoEquipo) => Promise<void> | void;
}

const estadoInicialFormulario: FormularioNuevoTipoEquipo = {
  nombre: '',
  descripcion: '',
};

export const ModalNuevoTipoEquipo: React.FC<PropiedadesModalNuevoTipoEquipo> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardarTipoEquipo,
}) => {
  const [datosFormulario, setDatosFormulario] =
    useState<FormularioNuevoTipoEquipo>(estadoInicialFormulario);
  const [erroresValidacion, setErroresValidacion] = useState<Record<string, string>>({});

  if (!estaAbierto) {
    return null;
  }

  // Manejador de cambio de valor para inputs y textarea
  const manejarCambio = (
    evento: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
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

  // Validar campos y enviar los datos del nuevo tipo de equipo
  const manejarEnvio = async (eventoSubmit: React.FormEvent<HTMLFormElement>) => {
    eventoSubmit.preventDefault();

    const nuevosErrores: Record<string, string> = {};

    if (!datosFormulario.nombre.trim()) {
      nuevosErrores.nombre = 'El nombre del tipo de equipo es obligatorio.';
    } else if (datosFormulario.nombre.trim().length > 120) {
      nuevosErrores.nombre = 'Máximo 120 caracteres.';
    }

    if (datosFormulario.descripcion.trim().length > 500) {
      nuevosErrores.descripcion = 'Máximo 500 caracteres.';
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    await alGuardarTipoEquipo(datosFormulario);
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
      aria-labelledby="tituloModalNuevoTipoEquipo"
      onClick={manejarCancelar}
    >
      <div
        className={estilos.formulario}
        onClick={(eventoClickTarjeta) => eventoClickTarjeta.stopPropagation()}
      >
        {/* Cabecera */}
        <div className={estilos.header}>
          <div id="tituloModalNuevoTipoEquipo" className={estilos.title}>
            Nuevo tipo de equipo
          </div>
        </div>

        {/* Formulario */}
        <form onSubmit={manejarEnvio} className={estilos.formContent} noValidate>
          {/* Campo: Nombre */}
          <div className={estilos.field}>
            <p className={estilos.label}>
              <span className={estilos.labelText}>Nombre </span>
              <span className={estilos.required}>*</span>
              {erroresValidacion.nombre && (
                <span className={estilos.validationText}> ({erroresValidacion.nombre})</span>
              )}
            </p>
            <div className={`${estilos.input} ${erroresValidacion.nombre ? estilos.inputConError : ''}`}>
              <Tag size={14} className={estilos.iconoInput} />
              <input
                id="inputNombreTipoEquipo"
                name="nombre"
                type="text"
                maxLength={120}
                className={estilos.inputElemento}
                placeholder="Nombre"
                value={datosFormulario.nombre}
                onChange={manejarCambio}
                disabled={estaGuardando}
              />
            </div>
          </div>

          {/* Campo: Descripción */}
          <div className={estilos.field}>
            <p className={estilos.label}>
              <span className={estilos.labelText}>Descripción </span>
              {erroresValidacion.descripcion && (
                <span className={estilos.validationText}> ({erroresValidacion.descripcion})</span>
              )}
            </p>
            <div className={`${estilos.textareaContenedor} ${erroresValidacion.descripcion ? estilos.inputConError : ''}`}>
              <FileText size={14} className={estilos.iconoInputTextarea} />
              <textarea
                id="textareaDescripcionTipoEquipo"
                name="descripcion"
                rows={4}
                maxLength={500}
                className={estilos.textareaElemento}
                placeholder="Descripción del tipo de equipo"
                value={datosFormulario.descripcion}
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

export default ModalNuevoTipoEquipo;

