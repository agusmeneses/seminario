import React, { useState } from 'react';
import { Tag, FileText, Plus, X } from 'lucide-react';
import { FormularioNuevaEspecialidad } from '../../types/usuario';
import estilos from './ModalNuevaEspecialidad.module.css';

interface PropiedadesModalNuevaEspecialidad {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardarEspecialidad: (datosEspecialidad: FormularioNuevaEspecialidad) => Promise<void> | void;
}

const estadoInicialEspecialidad: FormularioNuevaEspecialidad = {
  nombre: '',
  descripcion: '',
};

export const ModalNuevaEspecialidad: React.FC<PropiedadesModalNuevaEspecialidad> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardarEspecialidad,
}) => {
  const [datosFormulario, setDatosFormulario] = useState<FormularioNuevaEspecialidad>(estadoInicialEspecialidad);
  const [erroresValidacion, setErroresValidacion] = useState<Record<string, string>>({});

  if (!estaAbierto) {
    return null;
  }

  // Manejador de cambio para input y textarea
  const manejarCambio = (
    eventoCambio: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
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

  // Validar y enviar los datos de la nueva especialidad
  const manejarEnvio = async (eventoSubmit: React.FormEvent<HTMLFormElement>) => {
    eventoSubmit.preventDefault();

    const nuevosErrores: Record<string, string> = {};

    if (!datosFormulario.nombre.trim()) {
      nuevosErrores.nombre = 'El nombre de la especialidad es obligatorio.';
    } else if (datosFormulario.nombre.trim().length > 120) {
      nuevosErrores.nombre = 'El nombre de la especialidad no puede superar los 120 caracteres.';
    }

    if (!datosFormulario.descripcion.trim()) {
      nuevosErrores.descripcion = 'La descripción es obligatoria.';
    } else if (datosFormulario.descripcion.trim().length > 500) {
      nuevosErrores.descripcion = 'La descripción no puede superar los 500 caracteres.';
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    await alGuardarEspecialidad(datosFormulario);
    setDatosFormulario(estadoInicialEspecialidad);
    setErroresValidacion({});
    alCerrar();
  };

  const manejarCancelar = () => {
    setDatosFormulario(estadoInicialEspecialidad);
    setErroresValidacion({});
    alCerrar();
  };

  return (
    <div
      className={estilos.overlayBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tituloModalNuevaEspecialidad"
      onClick={manejarCancelar}
    >
      <div
        className={estilos.tarjetaModal}
        onClick={(eventoClickTarjeta) => eventoClickTarjeta.stopPropagation()}
      >
        <header className={estilos.cabeceraModal}>
          <h2 id="tituloModalNuevaEspecialidad" className={estilos.tituloModal}>
            Nueva especialidad
          </h2>
          <button
            type="button"
            className={estilos.botonCerrarIcono}
            onClick={manejarCancelar}
            aria-label="Cerrar modal"
            disabled={estaGuardando}
          >
            <X size={18} />
          </button>
        </header>

        <form onSubmit={manejarEnvio} className={estilos.formularioModal} noValidate>
          {/* Campo: Nombre */}
          <div className={estilos.grupoCampo}>
            <label htmlFor="inputNombreEspecialidad" className={estilos.etiquetaCampo}>
              Nombre <span className={estilos.asteriscoObligatorio}>*</span>
            </label>
            <div className={estilos.envoltorioInput}>
              <Tag size={16} className={estilos.iconoCampo} aria-hidden="true" />
              <input
                id="inputNombreEspecialidad"
                name="nombre"
                type="text"
                maxLength={120}
                className={`${estilos.inputTexto} ${
                  erroresValidacion.nombre ? estilos.inputConError : ''
                }`}
                placeholder="Nombre de la especialidad"
                value={datosFormulario.nombre}
                onChange={manejarCambio}
                disabled={estaGuardando}
              />
            </div>
            {erroresValidacion.nombre && (
              <span className={estilos.mensajeError}>{erroresValidacion.nombre}</span>
            )}
          </div>

          {/* Campo: Descripción */}
          <div className={estilos.grupoCampo}>
            <label htmlFor="textareaDescripcion" className={estilos.etiquetaCampo}>
              Descripción <span className={estilos.asteriscoObligatorio}>*</span>
            </label>
            <div className={estilos.envoltorioTextarea}>
              <FileText size={16} className={estilos.iconoCampoTextarea} aria-hidden="true" />
              <textarea
                id="textareaDescripcion"
                name="descripcion"
                rows={4}
                maxLength={500}
                className={`${estilos.textarea} ${
                  erroresValidacion.descripcion ? estilos.inputConError : ''
                }`}
                placeholder="Descripción de la especialidad"
                value={datosFormulario.descripcion}
                onChange={manejarCambio}
                disabled={estaGuardando}
              />
            </div>
            {erroresValidacion.descripcion && (
              <span className={estilos.mensajeError}>{erroresValidacion.descripcion}</span>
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

export default ModalNuevaEspecialidad;
