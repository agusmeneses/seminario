import React, { useState, useEffect, useRef } from 'react';
import { Building2, Layers, DoorClosed, ChevronDown } from 'lucide-react';
import { FormularioNuevaUbicacion, Ubicacion } from '../../types/ubicacion';
import { Edificio } from '../../types/edificio';
import { ModalFormulario } from '../../components/ModalFormulario';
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
  const [menuEdificioAbierto, setMenuEdificioAbierto] = useState<boolean>(false);

  const refSelectEdificio = useRef<HTMLDivElement>(null);
  const esEdicion = !!datosIniciales && Object.keys(datosIniciales).length > 0;

  useEffect(() => {
    if (estaAbierto) {
      if (datosIniciales) {
        setDatosFormulario({ ...estadoInicialFormulario, ...datosIniciales });
      } else {
        setDatosFormulario(estadoInicialFormulario);
      }
      setErroresValidacion({});
      setMenuEdificioAbierto(false);
    }
  }, [estaAbierto, datosIniciales]);

  useEffect(() => {
    const manejarClicFuera = (evento: MouseEvent) => {
      if (refSelectEdificio.current && !refSelectEdificio.current.contains(evento.target as Node)) {
        setMenuEdificioAbierto(false);
      }
    };

    document.addEventListener('mousedown', manejarClicFuera);
    return () => document.removeEventListener('mousedown', manejarClicFuera);
  }, []);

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

  const seleccionarEdificio = (idEdificioSeleccionado: string) => {
    setDatosFormulario((prev) => ({
      ...prev,
      idEdificio: idEdificioSeleccionado,
    }));
    setMenuEdificioAbierto(false);
    if (erroresValidacion.idEdificio) {
      setErroresValidacion((prev) => {
        const nuevos = { ...prev };
        delete nuevos.idEdificio;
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
          ubicacion.oficina.trim().toLowerCase() ===
            datosFormulario.oficina.trim().toLowerCase(),
      )
    ) {
      nuevosErrores.idEdificio =
        'Ya existe esa combinación de piso y oficina en este edificio.';
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    await alGuardar(datosFormulario);
  };

  const edificioSeleccionado = listaEdificios.find((item) => String(item.id) === datosFormulario.idEdificio);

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
      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Edificio </span>
          <span className={estilos.required}>*</span>
        </p>
        <div className={estilos.contenedorSelectPersonalizado} ref={refSelectEdificio}>
          <button
            type="button"
            className={`${estilos.botonSelectPersonalizado} ${erroresValidacion.idEdificio ? estilos.inputConError : ''}`}
            onClick={() => setMenuEdificioAbierto((previo) => !previo)}
            disabled={estaGuardando}
          >
            <Building2 size={14} className={estilos.iconoInputPersonalizado} />
            <span className={`${estilos.textoSelectPersonalizado} ${!edificioSeleccionado ? estilos.textoPlaceholderClaro : ''}`}>
              {edificioSeleccionado ? edificioSeleccionado.nombre : 'Seleccione un edificio...'}
            </span>
            <ChevronDown size={14} className={`${estilos.dropdownIconPersonalizado} ${menuEdificioAbierto ? estilos.dropdownIconRotado : ''}`} />
          </button>

          {menuEdificioAbierto && (
            <div className={estilos.listaOpcionesPersonalizada}>
              {listaEdificios.length === 0 ? (
                <div className={estilos.opcionVacia}>No hay edificios disponibles</div>
              ) : (
                listaEdificios.map((edificioItem) => {
                  const estaSeleccionado = String(edificioItem.id) === datosFormulario.idEdificio;
                  return (
                    <button
                      key={edificioItem.id}
                      type="button"
                      className={`${estilos.opcionPersonalizada} ${estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ''}`}
                      onClick={() => seleccionarEdificio(String(edificioItem.id))}
                    >
                      {edificioItem.nombre}
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>
        {renderizarErrorCampo('idEdificio')}
      </div>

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
