import React, { useState, useEffect } from 'react';
import { Tag, FileText } from 'lucide-react';
import { FormularioNuevaEspecialidad, Especialidad } from '../../types/usuario';
import { ModalFormulario } from '../../components/ModalFormulario';
import estilos from '../../components/ModalFormulario.module.css';

interface PropiedadesFormularioEspecialidad {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardar: (datosEspecialidad: FormularioNuevaEspecialidad) => Promise<void> | void;
  datosIniciales?: Partial<FormularioNuevaEspecialidad>;
  especialidadesExistentes: Especialidad[];
  especialidadIdActual?: string;
}

const estadoInicialFormulario: FormularioNuevaEspecialidad = {
  nombre: '',
  descripcion: '',
};

export const FormularioEspecialidad: React.FC<PropiedadesFormularioEspecialidad> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardar,
  datosIniciales,
  especialidadesExistentes,
  especialidadIdActual,
}) => {
  const [datosFormulario, setDatosFormulario] = useState<FormularioNuevaEspecialidad>(estadoInicialFormulario);
  const [erroresValidacion, setErroresValidacion] = useState<Record<string, string>>({});

  const esEdicion = !!datosIniciales && Object.keys(datosIniciales).length > 0;

  useEffect(() => {
    if (estaAbierto) {
      if (datosIniciales) {
        setDatosFormulario({ ...estadoInicialFormulario, ...datosIniciales });
      } else {
        setDatosFormulario(estadoInicialFormulario);
      }
      setErroresValidacion({});
    }
  }, [estaAbierto, datosIniciales]);

  const manejarCambio = (
    evento: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name: nombreCampo, value: valorCampo } = evento.target;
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

  const manejarEnvio = async (eventoSubmit: React.FormEvent<HTMLFormElement>) => {
    eventoSubmit.preventDefault();
    const nuevosErrores: Record<string, string> = {};

    if (!datosFormulario.nombre.trim()) {
      nuevosErrores.nombre = 'Campo obligatorio.';
    } else if (datosFormulario.nombre.trim().length > 60) {
      nuevosErrores.nombre = 'Máx 60 carac.';
    } else if (
      especialidadesExistentes.some(
        (esp) =>
          String(esp.id) !== especialidadIdActual &&
          esp.nombre.trim().toLowerCase() === datosFormulario.nombre.trim().toLowerCase(),
      )
    ) {
      nuevosErrores.nombre = 'Ya existe ese nombre.';
    }

    if (datosFormulario.descripcion.trim().length > 255) {
      nuevosErrores.descripcion = 'Máx 255 carac.';
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    await alGuardar(datosFormulario);
  };

  const renderizarErrorCampo = (campo: keyof FormularioNuevaEspecialidad) => {
    const error = erroresValidacion[campo];
    if (!error) return null;
    return <span className={estilos.etiquetaErrorFormato}>{error}</span>;
  };

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={esEdicion ? 'Editar especialidad' : 'Nueva especialidad'}
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      textoBotonConfirmar={esEdicion ? 'Guardar cambios' : 'Crear'}
    >
      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Nombre de la especialidad </span>
          <span className={estilos.required}>*</span>
        </p>
        <div className={`${estilos.input} ${erroresValidacion.nombre ? estilos.inputConError : ''}`}>
          <Tag size={14} className={estilos.iconoInput} />
          <input
            name="nombre"
            type="text"
            maxLength={60}
            className={estilos.inputElemento}
            placeholder="Ej. Redes, Software, etc."
            value={datosFormulario.nombre}
            onChange={manejarCambio}
            disabled={estaGuardando}
          />
        </div>
        {renderizarErrorCampo('nombre')}
      </div>

      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Descripción </span>
        </p>
        <div className={`${estilos.textareaContenedor} ${erroresValidacion.descripcion ? estilos.inputConError : ''}`}>
          <FileText size={14} className={estilos.iconoInputTextarea} />
          <textarea
            name="descripcion"
            maxLength={255}
            className={estilos.textareaElemento}
            placeholder="Breve descripción de la especialidad..."
            value={datosFormulario.descripcion}
            onChange={manejarCambio}
            disabled={estaGuardando}
          />
        </div>
        {renderizarErrorCampo('descripcion')}
      </div>
    </ModalFormulario>
  );
};

export default FormularioEspecialidad;
