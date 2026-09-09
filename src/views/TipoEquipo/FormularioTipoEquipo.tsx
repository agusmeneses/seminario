import React, { useState, useEffect } from 'react';
import { Tag, FileText } from 'lucide-react';
import { FormularioNuevoTipoEquipo, TipoEquipo } from '../../types/tipoEquipo';
import { ModalFormulario } from '../../components/ModalFormulario';
import estilos from '../../components/ModalFormulario.module.css';

interface PropiedadesFormularioTipoEquipo {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardar: (datosTipoEquipo: FormularioNuevoTipoEquipo) => Promise<void> | void;
  datosIniciales?: Partial<FormularioNuevoTipoEquipo>;
  tiposEquipoExistentes: TipoEquipo[];
  tipoEquipoIdActual?: number;
}

const estadoInicialFormulario: FormularioNuevoTipoEquipo = {
  nombre: '',
  descripcion: '',
};

export const FormularioTipoEquipo: React.FC<PropiedadesFormularioTipoEquipo> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardar,
  datosIniciales,
  tiposEquipoExistentes,
  tipoEquipoIdActual,
}) => {
  const [datosFormulario, setDatosFormulario] = useState<FormularioNuevoTipoEquipo>(estadoInicialFormulario);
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
    } else if (datosFormulario.nombre.trim().length > 120) {
      nuevosErrores.nombre = 'Máx 120 carac.';
    } else if (
      tiposEquipoExistentes.some(
        (tipo) =>
          tipo.id !== tipoEquipoIdActual &&
          tipo.nombre.trim().toLowerCase() === datosFormulario.nombre.trim().toLowerCase(),
      )
    ) {
      nuevosErrores.nombre = 'Ya existe ese nombre.';
    }

    if (datosFormulario.descripcion.trim().length > 500) {
      nuevosErrores.descripcion = 'Máx 500 carac.';
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    await alGuardar(datosFormulario);
  };

  const renderizarErrorCampo = (campo: keyof FormularioNuevoTipoEquipo) => {
    const error = erroresValidacion[campo];
    if (!error) return null;
    return <span className={estilos.etiquetaErrorFormato}>{error}</span>;
  };

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={esEdicion ? 'Editar tipo de equipo' : 'Nuevo tipo de equipo'}
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      textoBotonConfirmar={esEdicion ? 'Guardar cambios' : 'Crear'}
    >
      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Nombre </span>
          <span className={estilos.required}>*</span>
        </p>
        <div className={`${estilos.input} ${erroresValidacion.nombre ? estilos.inputConError : ''}`}>
          <Tag size={14} className={estilos.iconoInput} />
          <input
            name="nombre"
            type="text"
            maxLength={120}
            className={estilos.inputElemento}
            placeholder="Ej. Impresora, Router, etc."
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
            rows={4}
            maxLength={500}
            className={estilos.textareaElemento}
            placeholder="Descripción del tipo de equipo..."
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

export default FormularioTipoEquipo;
