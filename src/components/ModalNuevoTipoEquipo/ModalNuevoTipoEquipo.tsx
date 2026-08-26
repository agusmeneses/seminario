import React, { useState } from 'react';
import { Tag, FileText, Plus, X } from 'lucide-react';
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
      nuevosErrores.nombre = 'El nombre no puede superar los 120 caracteres.';
    }

    if (datosFormulario.descripcion.trim().length > 500) {
      nuevosErrores.descripcion = 'La descripción no puede superar los 500 caracteres.';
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
        className={estilos.tarjetaModal}
        onClick={(eventoClickTarjeta) => eventoClickTarjeta.stopPropagation()}
      >
        {/* Cabecera */}
        <header className={estilos.cabeceraModal}>
          <h2 id="tituloModalNuevoTipoEquipo" className={estilos.tituloModal}>
            Nuevo tipo de equipo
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
            <label htmlFor="inputNombreTipoEquipo" className={estilos.etiquetaCampo}>
              Nombre <span className={estilos.asteriscoObligatorio}>*</span>
            </label>
            <div className={estilos.envoltorioInput}>
              <Tag size={16} className={estilos.iconoCampo} aria-hidden="true" />
              <input
                id="inputNombreTipoEquipo"
                name="nombre"
                type="text"
                maxLength={120}
                className={`${estilos.inputTexto} ${
                  erroresValidacion.nombre ? estilos.inputConError : ''
                }`}
                placeholder="Nombre"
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
            <label htmlFor="textareaDescripcionTipoEquipo" className={estilos.etiquetaCampo}>
              Descripción
            </label>
            <div className={estilos.envoltorioTextarea}>
              <FileText size={16} className={estilos.iconoCampoTextarea} aria-hidden="true" />
              <textarea
                id="textareaDescripcionTipoEquipo"
                name="descripcion"
                rows={4}
                maxLength={500}
                className={`${estilos.textarea} ${
                  erroresValidacion.descripcion ? estilos.inputConError : ''
                }`}
                placeholder="Descripción de lo especialidad o tipo de equipo"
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

export default ModalNuevoTipoEquipo;
