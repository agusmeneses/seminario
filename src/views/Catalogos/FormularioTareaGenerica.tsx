import React, { useState, useEffect, useRef } from 'react';
import { Tag, FileText, Briefcase, ChevronDown, X, Layers } from 'lucide-react';
import { FormularioNuevaTareaGenerica, TareaGenerica, OpcionEspecialidad } from '../../types/tarea';
import { ModalFormulario } from '../../components/ModalFormulario';
import { MAPA_ICONOS_ESPECIALIDADES } from '../../utils/iconosEspecialidades';
import { sonTextosIguales, normalizarTexto } from '../../lib/utilsBusqueda';
import estilos from '../../components/ModalFormulario.module.css';

interface PropiedadesFormularioTareaGenerica {
  estaAbierto: boolean;
  estaGuardando?: boolean;
  alCerrar: () => void;
  alGuardar: (datosTarea: FormularioNuevaTareaGenerica) => Promise<void> | void;
  datosIniciales?: Partial<FormularioNuevaTareaGenerica>;
  tareasExistentes: TareaGenerica[];
  tareaIdActual?: number;
  listaEspecialidades: OpcionEspecialidad[];
}

const estadoInicialFormulario: FormularioNuevaTareaGenerica = {
  nombre: '',
  especialidadId: '',
  descripcion: '',
};

export const FormularioTareaGenerica: React.FC<PropiedadesFormularioTareaGenerica> = ({
  estaAbierto,
  estaGuardando = false,
  alCerrar,
  alGuardar,
  datosIniciales,
  tareasExistentes,
  tareaIdActual,
  listaEspecialidades,
}) => {
  const [datosFormulario, setDatosFormulario] = useState<FormularioNuevaTareaGenerica>(estadoInicialFormulario);
  const [erroresValidacion, setErroresValidacion] = useState<Record<string, string>>({});
  const [menuEspecialidadAbierto, setMenuEspecialidadAbierto] = useState<boolean>(false);
  const [busquedaEspecialidad, setBusquedaEspecialidad] = useState<string>('');
  const refSelectEspecialidad = useRef<HTMLDivElement>(null);

  const esEdicion = tareaIdActual !== undefined || (!!datosIniciales && Object.keys(datosIniciales).length > 0);

  useEffect(() => {
    if (estaAbierto) {
      if (datosIniciales) {
        setDatosFormulario({
          nombre: datosIniciales.nombre || '',
          especialidadId: datosIniciales.especialidadId !== undefined ? String(datosIniciales.especialidadId) : '',
          descripcion: datosIniciales.descripcion || '',
        });
        const esp = listaEspecialidades.find(e => String(e.id) === String(datosIniciales.especialidadId));
        setBusquedaEspecialidad(esp ? esp.nombre : '');
      } else {
        setDatosFormulario(estadoInicialFormulario);
        setBusquedaEspecialidad('');
      }
      setErroresValidacion({});
      setMenuEspecialidadAbierto(false);
    }
  }, [estaAbierto, datosIniciales, tareaIdActual, listaEspecialidades]);

  // Manejo de cierre al hacer clic fuera del menú de especialidades
  useEffect(() => {
    const manejarClicFuera = (evento: MouseEvent) => {
      if (
        refSelectEspecialidad.current &&
        !refSelectEspecialidad.current.contains(evento.target as Node)
      ) {
        setMenuEspecialidadAbierto(false);
      }
    };

    document.addEventListener('mousedown', manejarClicFuera);
    return () => {
      document.removeEventListener('mousedown', manejarClicFuera);
    };
  }, []);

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

  const seleccionarEspecialidad = (idEspecialidad: string | number, nombreEspecialidad: string) => {
    setDatosFormulario((prev) => ({
      ...prev,
      especialidadId: idEspecialidad,
    }));
    setBusquedaEspecialidad(nombreEspecialidad);
    setMenuEspecialidadAbierto(false);

    if (erroresValidacion.especialidadId) {
      setErroresValidacion((prev) => {
        const nuevos = { ...prev };
        delete nuevos.especialidadId;
        return nuevos;
      });
    }
  };

  const manejarCambioBusqueda = (evento: React.ChangeEvent<HTMLInputElement>) => {
    setBusquedaEspecialidad(evento.target.value);
    setDatosFormulario(prev => ({ ...prev, especialidadId: '' }));
    setMenuEspecialidadAbierto(true);
  };

  const manejarEnvio = async (eventoSubmit: React.FormEvent<HTMLFormElement>) => {
    eventoSubmit.preventDefault();
    const nuevosErrores: Record<string, string> = {};

    // 1. Validación de Nombre
    const nombreTrim = datosFormulario.nombre.trim();
    if (!nombreTrim) {
      nuevosErrores.nombre = 'Campo obligatorio.';
    } else if (nombreTrim.length > 120) {
      nuevosErrores.nombre = 'Máx 120 carac.';
    } else if (
      tareasExistentes.some(
        (tarea) =>
          tarea.id !== tareaIdActual &&
          sonTextosIguales(tarea.nombre, nombreTrim)
      )
    ) {
      nuevosErrores.nombre = 'Ya existe ese nombre.';
    }

    // 2. Validación de Especialidad
    const especialidadIdStr = String(datosFormulario.especialidadId).trim();
    if (!especialidadIdStr) {
      nuevosErrores.especialidadId = 'Debe seleccionar una especialidad.';
    }

    // 3. Validación de Descripción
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
      nombre: nombreTrim,
      especialidadId: Number(especialidadIdStr),
      descripcion: descripcionTrim,
    });
  };

  const renderizarErrorCampo = (campo: keyof FormularioNuevaTareaGenerica) => {
    const error = erroresValidacion[campo];
    if (!error) return null;
    return <span className={estilos.etiquetaErrorFormato}>{error}</span>;
  };

  return (
    <ModalFormulario
      estaAbierto={estaAbierto}
      alCerrar={alCerrar}
      titulo={esEdicion ? 'Editar tarea genérica' : 'Nueva tarea genérica'}
      alEnviar={manejarEnvio}
      estaGuardando={estaGuardando}
      textoBotonConfirmar={esEdicion ? 'Guardar cambios' : 'Crear'}
    >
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
            placeholder="Ej. Reemplazo de cables, Limpieza de filtros..."
            value={datosFormulario.nombre}
            onChange={manejarCambio}
            disabled={estaGuardando}
          />
        </div>
        {renderizarErrorCampo('nombre')}
      </div>

      {/* Selector de Especialidad */}
      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Especialidad</span>
          <span className={estilos.required}>*</span>
        </p>
        <div className={estilos.contenedorSelectPersonalizado} ref={refSelectEspecialidad}>
          <div
            className={`${estilos.input} ${erroresValidacion.especialidadId ? estilos.inputConError : ''}`}
            onClick={() => !estaGuardando && setMenuEspecialidadAbierto(true)}
          >
            <Briefcase size={14} className={estilos.iconoInput} style={{ color: datosFormulario.especialidadId ? 'var(--color-secundario-claro, #4fa89f)' : undefined }} />
            <input
              type="text"
              className={estilos.inputElemento}
              placeholder="Seleccione una especialidad..."
              value={busquedaEspecialidad}
              onChange={manejarCambioBusqueda}
              onFocus={() => setMenuEspecialidadAbierto(true)}
              disabled={estaGuardando}
              style={{
                cursor: estaGuardando ? 'not-allowed' : 'text',
                paddingRight: (datosFormulario.especialidadId || busquedaEspecialidad) && !estaGuardando ? 48 : 28,
              }}
            />
            {(datosFormulario.especialidadId || busquedaEspecialidad) && !estaGuardando && (
              <button
                type="button"
                className={estilos.btnClearInput}
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  setDatosFormulario(prev => ({ ...prev, especialidadId: '' }));
                  setBusquedaEspecialidad('');
                  setMenuEspecialidadAbierto(true);
                }}
                title="Borrar selección de especialidad"
                aria-label="Borrar selección de especialidad"
              >
                <X size={13} />
              </button>
            )}
            <ChevronDown
              size={14}
              className={`${estilos.dropdownIconPersonalizado} ${menuEspecialidadAbierto ? estilos.dropdownIconRotado : ''}`}
              style={{ position: 'absolute', right: '8px', cursor: 'pointer' }}
              onClick={(e) => { e.stopPropagation(); !estaGuardando && setMenuEspecialidadAbierto((prev) => !prev); }}
            />
          </div>

          {menuEspecialidadAbierto && (
            <div className={estilos.listaOpcionesPersonalizada}>
              {(() => {
                const terminoEsp = normalizarTexto(datosFormulario.especialidadId ? '' : busquedaEspecialidad);
                const espFiltradas = listaEspecialidades.filter(e => normalizarTexto(e.nombre).includes(terminoEsp));
                if (espFiltradas.length === 0) {
                  return <div className={estilos.opcionVacia}>No hay especialidades disponibles</div>;
                }
                return espFiltradas.map((especialidadItem) => {
                  const estaSeleccionado = String(especialidadItem.id) === String(datosFormulario.especialidadId);
                  const Icono = especialidadItem.icono && MAPA_ICONOS_ESPECIALIDADES[especialidadItem.icono] ? MAPA_ICONOS_ESPECIALIDADES[especialidadItem.icono] : Layers;
                  return (
                    <button
                      key={especialidadItem.id}
                      type="button"
                      className={`${estilos.opcionPersonalizada} ${
                        estaSeleccionado ? estilos.opcionPersonalizadaSeleccionada : ''
                      }`}
                      onClick={() => seleccionarEspecialidad(especialidadItem.id, especialidadItem.nombre)}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                        <Icono size={14} />
                        {especialidadItem.nombre}
                      </div>
                    </button>
                  );
                });
              })()}
            </div>
          )}
        </div>
        {renderizarErrorCampo('especialidadId')}
      </div>

      {/* Campo Descripción */}
      <div className={estilos.field}>
        <p className={estilos.label}>
          <span className={estilos.labelText}>Descripción</span>
          <span className={estilos.required}>*</span>
        </p>
        <div
          className={`${estilos.textareaContenedor} ${
            erroresValidacion.descripcion ? estilos.inputConError : ''
          }`}
        >
          <FileText size={14} className={estilos.iconoInputTextarea} />
          <textarea
            name="descripcion"
            rows={4}
            maxLength={500}
            className={estilos.textareaElemento}
            placeholder="Descripción detallada de la tarea genérica..."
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

export default FormularioTareaGenerica;
