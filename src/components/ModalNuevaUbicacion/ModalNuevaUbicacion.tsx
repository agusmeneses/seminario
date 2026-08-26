import React, { useState, useRef, useEffect } from 'react';
import { Building2, Layers, DoorClosed, Plus, ChevronDown } from 'lucide-react';
import { FormularioNuevaUbicacion, Edificio } from '../../types/ubicacion';
import estilos from './ModalNuevaUbicacion.module.css';

interface PropiedadesModalNuevaUbicacion {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardarUbicacion: (datosUbicacion: FormularioNuevaUbicacion) => Promise<void> | void;
  listaEdificios: Edificio[];
}

const estadoInicialFormulario: FormularioNuevaUbicacion = {
  piso: '',
  oficina: '',
  idEdificio: '',
};

export const ModalNuevaUbicacion: React.FC<PropiedadesModalNuevaUbicacion> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardarUbicacion,
  listaEdificios,
}) => {
  const [datosFormulario, setDatosFormulario] =
    useState<FormularioNuevaUbicacion>(estadoInicialFormulario);
  const [erroresValidacion, setErroresValidacion] = useState<Record<string, string>>({});
  const [menuEdificioAbierto, setMenuEdificioAbierto] = useState<boolean>(false);

  const refSelectEdificio = useRef<HTMLDivElement>(null);

  // Cerrar el menú desplegable al hacer clic fuera del componente
  useEffect(() => {
    const manejarClicFuera = (eventoMousedown: MouseEvent) => {
      if (
        refSelectEdificio.current &&
        !refSelectEdificio.current.contains(eventoMousedown.target as Node)
      ) {
        setMenuEdificioAbierto(false);
      }
    };

    document.addEventListener('mousedown', manejarClicFuera);
    return () => {
      document.removeEventListener('mousedown', manejarClicFuera);
    };
  }, []);

  if (!estaAbierto) {
    return null;
  }

  // Manejador de cambio para los inputs de texto
  const manejarCambioInput = (eventoCambio: React.ChangeEvent<HTMLInputElement>) => {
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

  // Manejador para seleccionar un edificio del menú desplegable personalizado
  const seleccionarEdificio = (idEdificioSeleccionado: string) => {
    setDatosFormulario((datosAnteriores) => ({
      ...datosAnteriores,
      idEdificio: idEdificioSeleccionado,
    }));
    setMenuEdificioAbierto(false);

    if (erroresValidacion.idEdificio) {
      setErroresValidacion((erroresAnteriores) => {
        const nuevosErrores = { ...erroresAnteriores };
        delete nuevosErrores.idEdificio;
        return nuevosErrores;
      });
    }
  };

  // Validar y enviar los datos de la nueva ubicación
  const manejarEnvio = async (eventoSubmit: React.FormEvent<HTMLFormElement>) => {
    eventoSubmit.preventDefault();

    const nuevosErrores: Record<string, string> = {};

    // 1. Validar selección de Edificio
    if (!datosFormulario.idEdificio.trim()) {
      nuevosErrores.idEdificio = 'Debe seleccionar un edificio.';
    }

    // 2. Validar Piso
    if (!datosFormulario.piso.trim()) {
      nuevosErrores.piso = 'El número de piso es obligatorio.';
    } else if (!/^-?\d+$/.test(datosFormulario.piso.trim())) {
      nuevosErrores.piso = 'Debe ser un número entero (ej. 0 para PB).';
    }

    // 3. Validar Oficina
    if (!datosFormulario.oficina.trim()) {
      nuevosErrores.oficina = 'El número de oficina es obligatorio.';
    } else if (!/^-?\d+$/.test(datosFormulario.oficina.trim())) {
      nuevosErrores.oficina = 'Debe ser un número entero.';
    }

    if (Object.keys(nuevosErrores).length > 0) {
      setErroresValidacion(nuevosErrores);
      return;
    }

    await alGuardarUbicacion(datosFormulario);
    setDatosFormulario(estadoInicialFormulario);
    setErroresValidacion({});
    setMenuEdificioAbierto(false);
    alCerrar();
  };

  const manejarCancelar = () => {
    setDatosFormulario(estadoInicialFormulario);
    setErroresValidacion({});
    setMenuEdificioAbierto(false);
    alCerrar();
  };

  // Buscar información del edificio seleccionado
  const edificioSeleccionado = listaEdificios.find(
    (item) => String(item.id) === datosFormulario.idEdificio
  );

  return (
    <div
      className={estilos.overlayBackdrop}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tituloModalNuevaUbicacion"
      onClick={manejarCancelar}
    >
      <div
        className={estilos.formulario}
        onClick={(eventoClickTarjeta) => eventoClickTarjeta.stopPropagation()}
      >
        {/* Cabecera del modal */}
        <div className={estilos.header}>
          <div id="tituloModalNuevaUbicacion" className={estilos.title}>
            Nueva ubicación
          </div>
        </div>

        {/* Formulario de registro */}
        <form onSubmit={manejarEnvio} className={estilos.formContent} noValidate>
          {/* Campo: Edificio (Selector Personalizado con Estilos) */}
          <div className={estilos.field}>
            <p className={estilos.label}>
              <span className={estilos.labelText}>Edificio </span>
              <span className={estilos.required}>*</span>
              {erroresValidacion.idEdificio && (
                <span className={estilos.validationText}> ({erroresValidacion.idEdificio})</span>
              )}
            </p>
            <div className={estilos.contenedorSelectPersonalizado} ref={refSelectEdificio}>
              <button
                type="button"
                className={`${estilos.botonSelectPersonalizado} ${
                  erroresValidacion.idEdificio ? estilos.inputConError : ''
                }`}
                onClick={() => setMenuEdificioAbierto((previo) => !previo)}
                disabled={estaGuardando}
                aria-haspopup="listbox"
                aria-expanded={menuEdificioAbierto}
              >
                <Building2 size={14} className={estilos.iconoInputPersonalizado} />
                <span
                  className={`${estilos.textoSelectPersonalizado} ${
                    !edificioSeleccionado ? estilos.textoPlaceholder : ''
                  }`}
                >
                  {edificioSeleccionado
                    ? `${edificioSeleccionado.direccion} (ID: ${edificioSeleccionado.id})`
                    : 'Seleccione un edificio...'}
                </span>
                <ChevronDown
                  size={14}
                  className={`${estilos.dropdownIconPersonalizado} ${
                    menuEdificioAbierto ? estilos.dropdownIconRotado : ''
                  }`}
                />
              </button>

              {menuEdificioAbierto && (
                <div className={estilos.listaOpcionesPersonalizada} role="listbox">
                  {listaEdificios.length === 0 ? (
                    <div className={estilos.opcionVacia}>No hay edificios disponibles</div>
                  ) : (
                    listaEdificios.map((edificioItem) => {
                      const estaSeleccionado =
                        String(edificioItem.id) === datosFormulario.idEdificio;
                      return (
                        <button
                          key={edificioItem.id}
                          type="button"
                          role="option"
                          aria-selected={estaSeleccionado}
                          className={`${estilos.opcionPersonalizada} ${
                            estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ''
                          }`}
                          onClick={() => seleccionarEdificio(String(edificioItem.id))}
                        >
                          {edificioItem.direccion} (ID: {edificioItem.id})
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Fila: Piso y Oficina */}
          <div className={estilos.fieldRow}>
            {/* Campo: Piso */}
            <div className={estilos.halfField}>
              <p className={estilos.halfLabel}>
                <span className={estilos.labelText}>Piso </span>
                <span className={estilos.required}>*</span>
                {erroresValidacion.piso && (
                  <span className={estilos.validationText}> ({erroresValidacion.piso})</span>
                )}
              </p>
              <div
                className={`${estilos.input} ${
                  erroresValidacion.piso ? estilos.inputConError : ''
                }`}
              >
                <Layers size={14} className={estilos.iconoInput} />
                <input
                  id="inputPisoUbicacion"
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
            </div>

            {/* Campo: Oficina */}
            <div className={estilos.halfField}>
              <p className={estilos.halfLabel}>
                <span className={estilos.labelText}>Oficina </span>
                <span className={estilos.required}>*</span>
                {erroresValidacion.oficina && (
                  <span className={estilos.validationText}> ({erroresValidacion.oficina})</span>
                )}
              </p>
              <div
                className={`${estilos.input} ${
                  erroresValidacion.oficina ? estilos.inputConError : ''
                }`}
              >
                <DoorClosed size={14} className={estilos.iconoInput} />
                <input
                  id="inputOficinaUbicacion"
                  name="oficina"
                  type="text"
                  inputMode="numeric"
                  className={estilos.inputElemento}
                  placeholder="Ej. 102"
                  value={datosFormulario.oficina}
                  onChange={manejarCambioInput}
                  disabled={estaGuardando}
                />
              </div>
            </div>
          </div>

          {/* Pie de acciones del modal */}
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
                {estaGuardando ? 'Guardando...' : 'Crear'}
              </div>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ModalNuevaUbicacion;
