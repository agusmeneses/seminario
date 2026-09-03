import React, { useState, useEffect } from 'react';
import { Tag, FileText, Check } from 'lucide-react';
import { TipoEquipo, FormularioNuevoTipoEquipo } from '../../types/tipoEquipo';
import estilos from './ModalEditarTipoEquipo.module.css';

interface PropiedadesModalEditarTipoEquipo {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  tipoEquipo: TipoEquipo | null;
  alCerrar: () => void;
  alGuardarCambios: (id: number, datos: FormularioNuevoTipoEquipo) => Promise<void> | void;
}

export const ModalEditarTipoEquipo: React.FC<PropiedadesModalEditarTipoEquipo> = ({
  estaAbierto,
  estaGuardando = false,
  tipoEquipo,
  alCerrar,
  alGuardarCambios,
}) => {
  const [datosFormulario, setDatosFormulario] = useState<FormularioNuevoTipoEquipo>({
    nombre: '',
    descripcion: '',
  });
  const [erroresValidacion, setErroresValidacion] = useState<Record<string, string>>({});

  useEffect(() => {
    if (tipoEquipo && estaAbierto) {
      setDatosFormulario({
        nombre: tipoEquipo.nombre,
        descripcion: tipoEquipo.descripcion || '',
      });
      setErroresValidacion({});
    }
  }, [tipoEquipo, estaAbierto]);

  if (!estaAbierto || !tipoEquipo) {
    return null;
  }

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

  const manejarEnvio = async (eventoSubmit: React.FormEvent<HTMLFormElement>) => {
    eventoSubmit.preventDefault();

    const nuevosErrores: Record<string, string> = {};

    // Escenario 3: Intento de borrar atributo esencial (nombre)
    if (!datosFormulario.nombre.trim()) {
      nuevosErrores.nombre = 'El nombre es un atributo obligatorio de sistema y no puede eliminarse.';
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

    await alGuardarCambios(tipoEquipo.id, {
      nombre: datosFormulario.nombre.trim(),
      descripcion: datosFormulario.descripcion.trim(),
    });
  };

  const manejarCancelar = () => {
    setErroresValidacion({});
    alCerrar();
  };

  return (
    <div
      className={estilos.overlayBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tituloModalEditarTipoEquipo"
      onClick={manejarCancelar}
    >
      <div
        className={estilos.formulario}
        onClick={(eventoClickTarjeta) => eventoClickTarjeta.stopPropagation()}
      >
        {/* Cabecera */}
        <div className={estilos.header}>
          <div id="tituloModalEditarTipoEquipo" className={estilos.title}>
            Modificar tipo de equipo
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
                id="inputEditarNombreTipoEquipo"
                name="nombre"
                type="text"
                maxLength={120}
                className={estilos.inputElemento}
                placeholder="Nombre del tipo de equipo"
                value={datosFormulario.nombre}
                onChange={manejarCambio}
                disabled={estaGuardando}
                autoFocus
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
                id="textareaEditarDescripcionTipoEquipo"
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
              <Check size={14} className={estilos.createIcon} />
              <div className={estilos.createText}>
                {estaGuardando ? 'Guardando...' : 'Guardar cambios'}
              </div>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ModalEditarTipoEquipo;
