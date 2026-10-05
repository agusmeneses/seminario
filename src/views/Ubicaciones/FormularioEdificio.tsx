import React, { useState, useEffect } from 'react';
import { Building, MapPin } from 'lucide-react';
import { FormularioNuevoEdificio, Edificio } from '../../types/edificio';
import { ModalFormulario } from '../../components/ModalFormulario';
import { sonTextosIguales } from '../../lib/utilsBusqueda';
import estilos from '../../components/ModalFormulario.module.css';

interface PropiedadesFormularioEdificio {
  estaAbierto: boolean;
  alCerrar: () => void;
  alGuardar: (datos: FormularioNuevoEdificio) => void;
  edificioEditando?: { id: number } & FormularioNuevoEdificio | null;
  estaGuardando?: boolean;
  edificiosExistentes: Edificio[];
}

const estadoInicialFormulario: FormularioNuevoEdificio = {
  nombre: '',
  direccion: '',
  cuitEmpresa: '',
};

export const FormularioEdificio: React.FC<PropiedadesFormularioEdificio> = ({
  estaAbierto,
  alCerrar,
  alGuardar,
  edificioEditando,
  estaGuardando = false,
  edificiosExistentes,
}) => {
  const [datosFormulario, setDatosFormulario] = useState<FormularioNuevoEdificio>(estadoInicialFormulario);
  const [erroresValidacion, setErroresValidacion] = useState<Record<string, string>>({});

  useEffect(() => {
    if (estaAbierto) {
      if (edificioEditando) {
        setDatosFormulario({
          nombre: edificioEditando.nombre || '',
          direccion: edificioEditando.direccion,
          cuitEmpresa: String(edificioEditando.cuitEmpresa),
        });
      } else {
        setDatosFormulario(estadoInicialFormulario);
      }
      setErroresValidacion({});
    }
  }, [estaAbierto, edificioEditando]);

  const manejarCambioInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setDatosFormulario((previo) => ({ ...previo, [name]: value }));

    if (erroresValidacion[name]) {
      setErroresValidacion((previo) => {
        const nuevos = { ...previo };
        delete nuevos[name];
        return nuevos;
      });
    }
  };

  const manejarEnvio = () => {
    const nuevosErrores: Record<string, string> = {};

    if (!datosFormulario.nombre.trim())
      nuevosErrores.nombre = 'Campo obligatorio.';
    else if (
      edificiosExistentes.some(
        (edificio) =>
          edificio.id !== edificioEditando?.id &&
          sonTextosIguales(edificio.nombre, datosFormulario.nombre),
      )
    )
      nuevosErrores.nombre = 'Ya existe ese nombre.';

    if (!datosFormulario.direccion.trim()) nuevosErrores.direccion = 'Campo obligatorio.';

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    alGuardar(datosFormulario);
  };

  const renderizarErrorCampo = (campo: keyof FormularioNuevoEdificio) => {
    const error = erroresValidacion[campo];
    if (!error) return null;
    return <span className={estilos.etiquetaErrorFormato}>{error}</span>;
  };

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={edificioEditando ? 'Editar Edificio' : 'Nuevo Edificio'}
      textoBotonConfirmar={edificioEditando ? 'Guardar' : 'Agregar Edificio'}
      alEnviar={(e) => { e.preventDefault(); manejarEnvio(); }}
      estaGuardando={estaGuardando}
    >
      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Nombre </span>
          <span className={estilos.required}>*</span>
        </p>
          <div className={`${estilos.input} ${erroresValidacion.nombre ? estilos.inputConError : ''}`}>
            <Building size={14} className={estilos.iconoInput} />
            <input
              name="nombre"
              type="text"
              className={estilos.inputElemento}
              placeholder="Ej. Edificio Central"
              value={datosFormulario.nombre}
              onChange={manejarCambioInput}
              disabled={estaGuardando}
            />
          </div>
          {renderizarErrorCampo('nombre')}
      </div>

      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Dirección </span>
          <span className={estilos.required}>*</span>
        </p>
          <div className={`${estilos.input} ${erroresValidacion.direccion ? estilos.inputConError : ''}`}>
            <MapPin size={14} className={estilos.iconoInput} />
            <input
              name="direccion"
              type="text"
              className={estilos.inputElemento}
              placeholder="Ej. Foo Street 12"
              value={datosFormulario.direccion}
              onChange={manejarCambioInput}
              disabled={estaGuardando}
            />
          </div>
          {renderizarErrorCampo('direccion')}
      </div>
    </ModalFormulario>
  );
};
