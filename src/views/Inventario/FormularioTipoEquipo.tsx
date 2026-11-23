import React, { useState, useEffect, useRef } from 'react';
import { Tag, FileText, Layers } from 'lucide-react';
import { FormularioNuevoTipoEquipo, TipoEquipo } from '../../types/tipoEquipo';
import { ModalFormulario } from '../../components/ModalFormulario';
import { sonTextosIguales } from '../../lib/utilsBusqueda';
import estilos from '../../components/ModalFormulario.module.css';
import estilosLocales from './FormularioTipoEquipo.module.css';
import { ICONOS_DISPONIBLES, MAPA_ICONOS } from './TabTipos';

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
  icono: 'Layers',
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
  const [mostrarIconos, setMostrarIconos] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const esEdicion = !!datosIniciales && Object.keys(datosIniciales).length > 0;

  useEffect(() => {
    const handleClickFuera = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setMostrarIconos(false);
      }
    };
    document.addEventListener("mousedown", handleClickFuera);
    return () => document.removeEventListener("mousedown", handleClickFuera);
  }, []);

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
          sonTextosIguales(tipo.nombre, datosFormulario.nombre),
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

  const iconosUsados = tiposEquipoExistentes
    .filter(t => t.id !== tipoEquipoIdActual && t.icono)
    .map(t => t.icono as string);

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={esEdicion ? 'Editar tipo de equipo' : 'Nuevo tipo de equipo'}
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      textoBotonConfirmar={esEdicion ? 'Guardar cambios' : 'Crear'}
    >
      <div className={estilos.field} ref={panelRef}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Nombre </span>
          <span className={estilos.required}>*</span>
        </p>
        <div className={estilosLocales.contenedorNombreYSelector}>
          <div className={estilosLocales.flexNombreInput}>
            <div className={estilosLocales.iconoSelectorContenedor}>
              <button
                type="button"
                className={estilosLocales.botonIconoSeleccionado}
                onClick={() => setMostrarIconos(!mostrarIconos)}
                disabled={estaGuardando}
                aria-label="Seleccionar ícono de tipo de equipo"
              >
                {(() => {
                  const IconComponent = datosFormulario.icono && MAPA_ICONOS[datosFormulario.icono] ? MAPA_ICONOS[datosFormulario.icono] : Layers;
                  return <IconComponent size={18} />;
                })()}
              </button>
            </div>
            <div className={`${estilos.input} ${estilosLocales.inputNombre} ${erroresValidacion.nombre ? estilos.inputConError : ''}`}>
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
          </div>
          {mostrarIconos && (
            <div className={estilosLocales.panelIconos}>
              <button
                type="button"
                className={estilosLocales.opcionSinIcono}
                onClick={() => {
                  manejarCambio({ target: { name: 'icono', value: '' } } as any);
                  setMostrarIconos(false);
                }}
              >
                Sin ícono (Por defecto)
              </button>
              {ICONOS_DISPONIBLES.map(nombreIcono => {
                const Icon = MAPA_ICONOS[nombreIcono];
                const estaEnUso = iconosUsados.includes(nombreIcono);
                const estaSeleccionado = datosFormulario.icono === nombreIcono;
                return (
                  <button
                    key={nombreIcono}
                    type="button"
                    className={`${estilosLocales.opcionIcono} ${estaSeleccionado ? estilosLocales.opcionIconoActivo : ''} ${estaEnUso ? estilosLocales.opcionIconoDeshabilitado : ''}`}
                    disabled={estaEnUso}
                    title={estaEnUso ? 'Icono ya en uso' : nombreIcono}
                    onClick={() => {
                      manejarCambio({ target: { name: 'icono', value: nombreIcono } } as any);
                      setMostrarIconos(false);
                    }}
                  >
                    <Icon size={16} />
                  </button>
                );
              })}
            </div>
          )}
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
