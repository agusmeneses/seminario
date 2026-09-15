import React, { useState, useEffect } from 'react';
import { Tag, FileText, Hash } from 'lucide-react';
import { FormularioNuevaFalla, Falla } from '../../types/falla';
import { ModalFormulario } from '../../components/ModalFormulario';
import estilos from '../../components/ModalFormulario.module.css';

interface PropiedadesFormularioFallaGenerica {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardar: (datosFalla: FormularioNuevaFalla) => Promise<void> | void;
  datosIniciales?: Partial<FormularioNuevaFalla>;
  fallasExistentes: Falla[];
  fallaIdActual?: number;
}

const estadoInicialFormulario: FormularioNuevaFalla = {
  id: '',
  nombre: '',
  descripcion: '',
};

export const FormularioFallaGenerica: React.FC<PropiedadesFormularioFallaGenerica> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardar,
  datosIniciales,
  fallasExistentes,
  fallaIdActual,
}) => {
  const [datosFormulario, setDatosFormulario] = useState<FormularioNuevaFalla>(estadoInicialFormulario);
  const [erroresValidacion, setErroresValidacion] = useState<Record<string, string>>({});

  const esEdicion = fallaIdActual !== undefined || (!!datosIniciales && Object.keys(datosIniciales).length > 0);

  useEffect(() => {
    if (estaAbierto) {
      if (datosIniciales) {
        setDatosFormulario({
          id: fallaIdActual ? String(fallaIdActual) : (datosIniciales.id || ''),
          nombre: datosIniciales.nombre || '',
          descripcion: datosIniciales.descripcion || '',
        });
      } else {
        setDatosFormulario(estadoInicialFormulario);
      }
      setErroresValidacion({});
    }
  }, [estaAbierto, datosIniciales, fallaIdActual]);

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

    // Validación de ID en caso de creación con ID manual
    if (!esEdicion && datosFormulario.id && datosFormulario.id.trim()) {
      const idTrim = datosFormulario.id.trim();
      if (!/^\d+$/.test(idTrim) || Number(idTrim) <= 0) {
        nuevosErrores.id = 'Debe ser un número entero positivo.';
      } else if (fallasExistentes.some((f) => f.id === Number(idTrim))) {
        nuevosErrores.id = 'Ya existe ese ID.';
      }
    }

    // Nombre obligatorio
    const nombreTrim = datosFormulario.nombre.trim();
    if (!nombreTrim) {
      nuevosErrores.nombre = 'Campo obligatorio.';
    } else if (nombreTrim.length > 120) {
      nuevosErrores.nombre = 'Máx 120 carac.';
    } else if (
      fallasExistentes.some(
        (falla) =>
          falla.id !== fallaIdActual &&
          falla.nombre.trim().toLowerCase() === nombreTrim.toLowerCase()
      )
    ) {
      nuevosErrores.nombre = 'Ya existe ese nombre.';
    }

    // Descripción obligatoria
    const descripcionTrim = datosFormulario.descripcion.trim();
    if (!descripcionTrim) {
      nuevosErrores.descripcion = 'Campo obligatorio.';
    } else if (descripcionTrim.length > 500) {
      nuevosErrores.descripcion = 'Máx 500 carac.';
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    await alGuardar({
      ...datosFormulario,
      nombre: nombreTrim,
      descripcion: descripcionTrim,
    });
  };

  const renderizarErrorCampo = (campo: keyof FormularioNuevaFalla) => {
    const error = erroresValidacion[campo];
    if (!error) return null;
    return <span className={estilos.etiquetaErrorFormato}>{error}</span>;
  };

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={esEdicion ? 'Editar falla genérica' : 'Nueva falla genérica'}
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      textoBotonConfirmar={esEdicion ? 'Guardar cambios' : 'Crear'}
    >
      {/* Campo ID: Bloqueado/no editable en edición */}
      {esEdicion ? (
        <div className={estilos.field}>
          <p className={estilos.label}>
            <span className={estilos.labelText}>ID</span>
          </p>
          <div className={estilos.input}>
            <Hash size={14} className={estilos.iconoInput} />
            <input
              name="id"
              type="text"
              className={estilos.inputElemento}
              value={fallaIdActual !== undefined ? String(fallaIdActual) : datosFormulario.id}
              disabled={true}
              readOnly
            />
          </div>
        </div>
      ) : (
        <div className={estilos.field}>
          <p className={estilos.label}>
            <span className={estilos.labelText}>ID</span>
            <span className={estilos.labelText} style={{ opacity: 0.65, fontSize: '10px', marginLeft: '6px' }}>
              (Opcional - autogenerado por defecto)
            </span>
          </p>
          <div className={`${estilos.input} ${erroresValidacion.id ? estilos.inputConError : ''}`}>
            <Hash size={14} className={estilos.iconoInput} />
            <input
              name="id"
              type="text"
              inputMode="numeric"
              className={estilos.inputElemento}
              placeholder="Autogenerado"
              value={datosFormulario.id || ''}
              onChange={manejarCambio}
              disabled={estaGuardando}
            />
          </div>
          {renderizarErrorCampo('id')}
        </div>
      )}

      {/* Campo Nombre */}
      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Nombre</span>
          <span className={estilos.required}>*</span>
        </p>
        <div className={`${estilos.input} ${erroresValidacion.nombre ? estilos.inputConError : ''}`}>
          <Tag size={14} className={estilos.iconoInput} />
          <input
            name="nombre"
            type="text"
            maxLength={120}
            className={estilos.inputElemento}
            placeholder="Ej. Falla de alimentación, Error de software..."
            value={datosFormulario.nombre}
            onChange={manejarCambio}
            disabled={estaGuardando}
          />
        </div>
        {renderizarErrorCampo('nombre')}
      </div>

      {/* Campo Descripción */}
      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Descripción</span>
          <span className={estilos.required}>*</span>
        </p>
        <div className={`${estilos.textareaContenedor} ${erroresValidacion.descripcion ? estilos.inputConError : ''}`}>
          <FileText size={14} className={estilos.iconoInputTextarea} />
          <textarea
            name="descripcion"
            rows={4}
            maxLength={500}
            className={estilos.textareaElemento}
            placeholder="Descripción detallada de la falla genérica..."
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
