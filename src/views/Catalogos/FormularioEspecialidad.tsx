import React, { useState, useEffect, useRef } from 'react';
import { Tag, FileText, Briefcase } from 'lucide-react';
import { FormularioNuevaEspecialidad, Especialidad } from '../../types/especialidad';
import { ModalFormulario } from '../../components/ModalFormulario';
import { sonTextosIguales } from '../../lib/utilsBusqueda';
import estilos from '../../components/ModalFormulario.module.css';
import estilosLocales from './FormularioEspecialidad.module.css';
import { ICONOS_ESPECIALIDADES_DISPONIBLES, MAPA_ICONOS_ESPECIALIDADES } from '../../utils/iconosEspecialidades';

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
  icono: null,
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
    } else if (datosFormulario.nombre.trim().length > 60) {
      nuevosErrores.nombre = 'Máx 60 carac.';
    } else if (
      especialidadesExistentes.some(
        (esp) =>
          String(esp.id) !== especialidadIdActual &&
          sonTextosIguales(esp.nombre, datosFormulario.nombre),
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

  const iconosUsados = especialidadesExistentes
    .filter(e => String(e.id) !== especialidadIdActual && e.icono)
    .map(e => e.icono as string);

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={esEdicion ? 'Editar especialidad' : 'Nueva especialidad'}
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      textoBotonConfirmar={esEdicion ? 'Guardar cambios' : 'Crear'}
    >
      <div className={estilos.field} ref={panelRef}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Nombre de la especialidad </span>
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
                aria-label="Seleccionar ícono de especialidad"
              >
                {(() => {
                  const IconComponent = datosFormulario.icono && MAPA_ICONOS_ESPECIALIDADES[datosFormulario.icono] ? MAPA_ICONOS_ESPECIALIDADES[datosFormulario.icono] : Briefcase;
                  return <IconComponent size={18} />;
                })()}
              </button>
            </div>

            <div className={`${estilos.input} ${erroresValidacion.nombre ? estilos.inputConError : ''} ${estilosLocales.inputNombre}`}>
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
          </div>
          {mostrarIconos && (
            <div className={estilosLocales.panelIconos}>
              <button
                type="button"
                className={`${estilosLocales.opcionSinIcono} ${
                  !datosFormulario.icono ? estilosLocales.opcionIconoActivo : ''
                }`}
                onClick={() => {
                  setDatosFormulario((prev) => ({ ...prev, icono: null }));
                  setMostrarIconos(false);
                }}
                title="Sin ícono"
              >
                <Briefcase size={16} className={estilosLocales.iconoMargen} /> Sin ícono
              </button>
              {ICONOS_ESPECIALIDADES_DISPONIBLES.map((nombreIcono) => {
                const IconoRenderizar = MAPA_ICONOS_ESPECIALIDADES[nombreIcono];
                const estaEnUso = iconosUsados.includes(nombreIcono);
                return (
                  <button
                    key={nombreIcono}
                    type="button"
                    className={`${estilosLocales.opcionIcono} ${
                      datosFormulario.icono === nombreIcono ? estilosLocales.opcionIconoActivo : ''
                    } ${estaEnUso && datosFormulario.icono !== nombreIcono ? estilosLocales.opcionIconoDeshabilitado : ''}`}
                    onClick={() => {
                      setDatosFormulario((prev) => ({ ...prev, icono: nombreIcono }));
                      setMostrarIconos(false);
                    }}
                    title={estaEnUso ? `${nombreIcono} (En uso)` : nombreIcono}
                  >
                    <IconoRenderizar size={16} />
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
