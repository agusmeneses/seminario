import React, { useState } from "react";
import { Tag, FileText, Plus } from "lucide-react";
import { FormularioNuevaEspecialidad } from "../../types/usuario";
import estilos from "./ModalNuevaEspecialidad.module.css";

interface PropiedadesModalNuevaEspecialidad {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardarEspecialidad: (
    datosEspecialidad: FormularioNuevaEspecialidad,
  ) => Promise<void> | void;
}

const estadoInicialEspecialidad: FormularioNuevaEspecialidad = {
  nombre: "",
  descripcion: "",
};

export const ModalNuevaEspecialidad: React.FC<
  PropiedadesModalNuevaEspecialidad
> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardarEspecialidad,
}) => {
  const [datosFormulario, setDatosFormulario] =
    useState<FormularioNuevaEspecialidad>(estadoInicialEspecialidad);
  const [erroresValidacion, setErroresValidacion] = useState<
    Record<string, string>
  >({});

  if (!estaAbierto) {
    return null;
  }

  // Manejador de cambio para input y textarea
  const manejarCambio = (
    eventoCambio: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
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
  const manejarEnvio = async (
    eventoSubmit: React.FormEvent<HTMLFormElement>,
  ) => {
    eventoSubmit.preventDefault();

    const nuevosErrores: Record<string, string> = {};

    if (!datosFormulario.nombre.trim()) {
      nuevosErrores.nombre = "El nombre de la especialidad es obligatorio.";
    } else if (datosFormulario.nombre.trim().length > 120) {
      nuevosErrores.nombre = "Máximo 120 caracteres.";
    }

    if (!datosFormulario.descripcion.trim()) {
      nuevosErrores.descripcion = "La descripción es obligatoria.";
    } else if (datosFormulario.descripcion.trim().length > 500) {
      nuevosErrores.descripcion = "Máximo 500 caracteres.";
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
        className={estilos.formulario}
        onClick={(eventoClickTarjeta) => eventoClickTarjeta.stopPropagation()}
      >
        {/* Cabecera */}
        <div className={estilos.header}>
          <div id="tituloModalNuevaEspecialidad" className={estilos.title}>
            Nueva especialidad
          </div>
        </div>

        {/* Formulario */}
        <form
          onSubmit={manejarEnvio}
          className={estilos.formContent}
          noValidate
        >
          {/* Campo: Nombre */}
          <div className={estilos.field}>
            <p className={estilos.label}>
              <span className={estilos.labelText}>Nombre </span>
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
              <Tag size={14} className={estilos.iconoInput} />
              <input
                id="inputNombreEspecialidad"
                name="nombre"
                type="text"
                maxLength={120}
                className={estilos.inputElemento}
                placeholder="Nombre de la especialidad"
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
              <span className={estilos.required}>*</span>
              {erroresValidacion.descripcion && (
                <span className={estilos.validationText}>
                  {" "}
                  ({erroresValidacion.descripcion})
                </span>
              )}
            </p>
            <div
              className={`${estilos.textareaContenedor} ${erroresValidacion.descripcion ? estilos.inputConError : ""}`}
            >
              <FileText size={14} className={estilos.iconoInputTextarea} />
              <textarea
                id="textareaDescripcion"
                name="descripcion"
                rows={4}
                maxLength={500}
                className={estilos.textareaElemento}
                placeholder="Descripción de la especialidad"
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
                {estaGuardando ? "Guardando..." : "Crear"}
              </div>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ModalNuevaEspecialidad;
