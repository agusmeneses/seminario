import React, { useState, useEffect } from 'react';
import { Layers, DoorClosed } from 'lucide-react';
import { FormularioNuevaUbicacion, Ubicacion } from '../../types/ubicacion';
import { Edificio } from '../../types/edificio';
import { ModalFormulario } from '../../components/ModalFormulario';
import { sonTextosIguales } from '../../lib/utilsBusqueda';
import estilos from '../../components/ModalFormulario.module.css';

interface PropiedadesFormularioUbicacion {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardar: (datosUbicacion: FormularioNuevaUbicacion) => Promise<void> | void;
  listaEdificios: Edificio[];
  datosIniciales?: Partial<FormularioNuevaUbicacion>;
  ubicacionesExistentes: Ubicacion[];
  ubicacionIdActual?: number;
}

const estadoInicialFormulario: FormularioNuevaUbicacion = {
  piso: '',
  oficina: '',
  idEdificio: '',
};

export const FormularioUbicacion: React.FC<PropiedadesFormularioUbicacion> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardar,
  listaEdificios,
  datosIniciales,
  ubicacionesExistentes,
  ubicacionIdActual,
}) => {
  const [datosFormulario, setDatosFormulario] = useState<FormularioNuevaUbicacion>(estadoInicialFormulario);
  const [erroresValidacion, setErroresValidacion] = useState<Record<string, string>>({});

  const esEdicion = !!ubicacionIdActual;

  useEffect(() => {
    if (estaAbierto) {
      if (datosIniciales) {
        setDatosFormulario({ ...estadoInicialFormulario, ...datosIniciales });
      } else {
        setDatosFormulario(estadoInicialFormulario);
      }
      setErroresValidacion({});
    }
  }, [estaAbierto, datosIniciales, listaEdificios]);

  const manejarCambioInput = (evento: React.ChangeEvent<HTMLInputElement>) => {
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

    if (!datosFormulario.idEdificio.trim()) {
      nuevosErrores.idEdificio = 'Debe seleccionar un edificio.';
    }

    if (!datosFormulario.piso.trim()) {
      nuevosErrores.piso = 'Campo obligatorio.';
    } else if (!/^-?\d+$/.test(datosFormulario.piso.trim())) {
      nuevosErrores.piso = 'Debe ser entero.';
    }

    if (!datosFormulario.oficina.trim()) {
      nuevosErrores.oficina = 'Campo obligatorio.';
    }

    if (
      datosFormulario.idEdificio.trim() &&
      datosFormulario.piso.trim() &&
      datosFormulario.oficina.trim() &&
      ubicacionesExistentes.some(
        (ubicacion) =>
          ubicacion.id !== ubicacionIdActual &&
          String(ubicacion.idEdificio) === datosFormulario.idEdificio.trim() &&
          String(ubicacion.piso) === datosFormulario.piso.trim() &&
          sonTextosIguales(ubicacion.oficina, datosFormulario.oficina),
      )
    ) {
      nuevosErrores.oficina =
        'Ya existe esa combinación de piso y oficina en este edificio.';
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    await alGuardar(datosFormulario);
  };

  const renderizarErrorCampo = (campo: keyof FormularioNuevaUbicacion) => {
    const error = erroresValidacion[campo];
    if (!error) return null;

    return <span className={estilos.etiquetaErrorFormato}>{error}</span>;
  };

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={esEdicion ? 'Editar ubicación' : 'Nueva ubicación'}
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      textoBotonConfirmar={esEdicion ? 'Guardar cambios' : 'Crear'}
    >


      <div className={estilos.fieldRow}>
        <div className={estilos.halfField}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Piso </span>
            <span className={estilos.required}>*</span>
          </p>
          <div className={`${estilos.input} ${erroresValidacion.piso ? estilos.inputConError : ''}`}>
            <Layers size={14} className={estilos.iconoInput} />
            <input
              name="piso"
              type="text"
              inputMode="numeric"
              className={estilos.inputElemento}
              placeholder="Ej. 1 (0 para PB)"
              value={datosFormulario.piso}
              onChange={manejarCambioInput}
              disabled={estaGuardando}
            />
          </div>
          {renderizarErrorCampo('piso')}
        </div>

        <div className={estilos.halfField}>
          <p className={estilos.halfLabel}>
            <span className={estilos.labelText}>Oficina </span>
            <span className={estilos.required}>*</span>
          </p>
          <div className={`${estilos.input} ${erroresValidacion.oficina ? estilos.inputConError : ''}`}>
            <DoorClosed size={14} className={estilos.iconoInput} />
            <input
              name="oficina"
              type="text"
              inputMode="text"
              className={estilos.inputElemento}
              placeholder="Ej. 102A"
              value={datosFormulario.oficina}
              onChange={manejarCambioInput}
              disabled={estaGuardando}
            />
          </div>
          {renderizarErrorCampo('oficina')}
        </div>
      </div>
    </ModalFormulario>
  );
};

export default FormularioUbicacion;
