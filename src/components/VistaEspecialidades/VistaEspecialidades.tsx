import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Search, MoreVertical, Tag, AlertCircle, RefreshCw } from 'lucide-react';
import { Sidebar, TipoSeccionSidebar } from '../Sidebar/Sidebar';
import { HeaderSeccion } from '../HeaderSeccion/HeaderSeccion';
import { ModalNuevaEspecialidad } from '../ModalNuevaEspecialidad/ModalNuevaEspecialidad';
import { supabaseCliente } from '../../lib/supabaseCliente';
import { EspecialidadTabla, EmpresaTabla } from '../../types/database';
import { Especialidad, FormularioNuevaEspecialidad } from '../../types/usuario';
import estilos from './VistaEspecialidades.module.css';

// CUIT de fallback en caso de no existir registros previos en la tabla Empresa
const CUIT_EMPRESA_POR_DEFECTO = 20123456789;

interface PropiedadesVistaEspecialidades {
  alCambiarSeccionGlobal?: (seccionSeleccionada: TipoSeccionSidebar) => void;
}

export const VistaEspecialidades: React.FC<PropiedadesVistaEspecialidades> = ({
  alCambiarSeccionGlobal,
}) => {
  // Estado para la sección activa en el menú lateral
  const [seccionActiva, setSeccionActiva] = useState<TipoSeccionSidebar>('especialidades');

  // Estados de datos de especialidades obtenidos desde la base de datos
  const [listaEspecialidades, setListaEspecialidades] = useState<Especialidad[]>([]);
  const [especialidadSeleccionada, setEspecialidadSeleccionada] = useState<Especialidad | null>(null);
  const [cuitEmpresaActual, setCuitEmpresaActual] = useState<number>(CUIT_EMPRESA_POR_DEFECTO);

  // Estados de la interfaz de usuario
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [mensajeDeError, setMensajeDeError] = useState<string | null>(null);

  // Estados de búsqueda y menú contextual
  const [terminoBusqueda, setTerminoBusqueda] = useState<string>('');
  const [identificadorMenuAbierto, setIdentificadorMenuAbierto] = useState<string | null>(null);

  // Estado de visibilidad para el modal de creación de nueva especialidad
  const [modalEspecialidadAbierto, setModalEspecialidadAbierto] = useState<boolean>(false);

  // Carga de especialidades y datos de empresa desde Supabase
  const cargarEspecialidadesDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeDeError(null);

    try {
      // Consultas concurrentes a la tabla Especialidad y Empresa
      const [respuestaEspecialidades, respuestaEmpresas] = await Promise.all([
        supabaseCliente.from('Especialidad').select('*'),
        supabaseCliente.from('Empresa').select('*').limit(1),
      ]);

      // Verificación de existencia de CUIT de empresa asociada
      const listaEmpresas = (respuestaEmpresas.data as EmpresaTabla[]) || [];
      if (listaEmpresas.length > 0 && listaEmpresas[0].EMP_CUIT) {
        setCuitEmpresaActual(listaEmpresas[0].EMP_CUIT);
      }

      // Si ocurre un error al consultar la tabla Especialidad
      if (respuestaEspecialidades.error) {
        throw new Error(
          `Error al consultar tabla Especialidad: ${respuestaEspecialidades.error.message}`
        );
      }

      // Mapeo seguro de los registros obtenidos
      const datosObtenidos = (respuestaEspecialidades.data as EspecialidadTabla[]) || [];
      const especialidadesMapeadas: Especialidad[] = datosObtenidos.map(
        (registroEspecialidad, posicionIndice) => ({
          id: String(
            registroEspecialidad.ESP_ID ||
              registroEspecialidad.id ||
              posicionIndice + 1
          ),
          nombre:
            registroEspecialidad.ESP_nombre ||
            registroEspecialidad.nombre ||
            'Sin nombre',
          descripcion:
            registroEspecialidad.ESP_descripcion ||
            registroEspecialidad.descripcion ||
            'Sin descripción',
          cuitEmpresa: registroEspecialidad.EMP_CUIT,
        })
      );

      setListaEspecialidades(especialidadesMapeadas);
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Ocurrió un error inesperado al consultar Supabase.';
      console.error('Error al cargar especialidades:', descripcionError);
      setMensajeDeError(descripcionError);
    } finally {
      setEstaCargando(false);
    }
  }, []);

  // Carga inicial al montar el componente
  useEffect(() => {
    cargarEspecialidadesDesdeSupabase();
  }, [cargarEspecialidadesDesdeSupabase]);

  // Cierre del menú contextual al hacer clic fuera
  useEffect(() => {
    const manejarClickGlobal = () => {
      setIdentificadorMenuAbierto(null);
    };

    window.addEventListener('click', manejarClickGlobal);
    return () => {
      window.removeEventListener('click', manejarClickGlobal);
    };
  }, []);

  // Filtrado reactivo de especialidades según el término de búsqueda ingresado
  const especialidadesFiltradas = useMemo(() => {
    const busquedaNormalizada = terminoBusqueda.toLowerCase().trim();
    if (!busquedaNormalizada) {
      return listaEspecialidades;
    }

    return listaEspecialidades.filter((especialidadActual) => {
      const coincideNombre = especialidadActual.nombre
        .toLowerCase()
        .includes(busquedaNormalizada);
      const coincideDescripcion = especialidadActual.descripcion
        .toLowerCase()
        .includes(busquedaNormalizada);
      const coincideIdentificador = especialidadActual.id
        .toLowerCase()
        .includes(busquedaNormalizada);

      return coincideNombre || coincideDescripcion || coincideIdentificador;
    });
  }, [listaEspecialidades, terminoBusqueda]);

  // Manejador para el cambio en el campo de texto de búsqueda
  const manejarCambioBusqueda = (eventoCambio: React.ChangeEvent<HTMLInputElement>) => {
    setTerminoBusqueda(eventoCambio.target.value);
  };

  // Creación de una nueva especialidad e inserción en Supabase
  const manejarCrearEspecialidad = async (datosEspecialidad: FormularioNuevaEspecialidad) => {
    setEstaGuardando(true);
    try {
      const { error: errorInsercion } = await supabaseCliente
        .from('Especialidad')
        .insert([
          {
            ESP_nombre: datosEspecialidad.nombre.trim(),
            ESP_descripcion: datosEspecialidad.descripcion.trim(),
            EMP_CUIT: cuitEmpresaActual,
          },
        ]);

      if (errorInsercion) {
        throw new Error(`Error al insertar Especialidad: ${errorInsercion.message}`);
      }

      // Recarga de los registros actualizados desde la base de datos
      await cargarEspecialidadesDesdeSupabase();
      setModalEspecialidadAbierto(false);
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Error al registrar la especialidad.';
      console.error(descripcionError);
      alert(descripcionError);
    } finally {
      setEstaGuardando(false);
    }
  };

  // Eliminación física de una especialidad en Supabase
  const manejarEliminarEspecialidad = async (identificadorEspecialidad: string) => {
    try {
      const idNumerico = Number(identificadorEspecialidad);

      // Eliminación en Supabase usando la columna correspondiente
      const { error: errorEliminacion } = isNaN(idNumerico)
        ? await supabaseCliente
            .from('Especialidad')
            .delete()
            .eq('id', identificadorEspecialidad)
        : await supabaseCliente
            .from('Especialidad')
            .delete()
            .eq('ESP_ID', idNumerico);

      if (errorEliminacion) {
        throw new Error(`Error al eliminar Especialidad: ${errorEliminacion.message}`);
      }

      // Actualización inmediata del estado local
      setListaEspecialidades((especialidadesPrevias) =>
        especialidadesPrevias.filter(
          (especialidadActual) => especialidadActual.id !== identificadorEspecialidad
        )
      );

      if (especialidadSeleccionada?.id === identificadorEspecialidad) {
        setEspecialidadSeleccionada(null);
      }
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Error al eliminar la especialidad de Supabase.';
      console.error(descripcionError);
      alert(descripcionError);
    }
  };

  // Eliminación del elemento actualmente seleccionado
  const manejarBorrarSeleccionado = async () => {
    if (especialidadSeleccionada) {
      await manejarEliminarEspecialidad(especialidadSeleccionada.id);
    }
  };

  // Alterna la selección de una fila
  const manejarSeleccionarFila = (especialidadClickeada: Especialidad) => {
    setEspecialidadSeleccionada((especialidadPrevia) =>
      especialidadPrevia?.id === especialidadClickeada.id ? null : especialidadClickeada
    );
  };

  // Alterna el menú desplegable contextual de una fila
  const manejarAlternarMenu = (eventoClick: React.MouseEvent, identificadorFila: string) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto((identificadorPrevio) =>
      identificadorPrevio === identificadorFila ? null : identificadorFila
    );
  };

  // Ejecuta la opción de eliminar desde el menú desplegable
  const manejarAccionMenuEliminar = (
    eventoClick: React.MouseEvent,
    identificadorObjetivo: string
  ) => {
    eventoClick.stopPropagation();
    setIdentificadorMenuAbierto(null);
    manejarEliminarEspecialidad(identificadorObjetivo);
  };

  // Manejador del cambio de sección desde la barra lateral
  const manejarCambioSeccion = (seccionSeleccionada: TipoSeccionSidebar) => {
    setSeccionActiva(seccionSeleccionada);
    if (alCambiarSeccionGlobal) {
      alCambiarSeccionGlobal(seccionSeleccionada);
    }
  };

  return (
    <div className={estilos.contenedorPrincipal}>
      {/* Barra lateral de navegación reutilizada del catálogo */}
      <Sidebar
        seccionActiva={seccionActiva}
        alCambiarSeccion={manejarCambioSeccion}
        nombreUsuario="Maria Fernanda Sosa"
        rolUsuario="Administrador"
        inicialesUsuario="MS"
      />

      {/* Contenedor principal semántico */}
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          {/* Cabecera de la sección con título y botones de acción */}
          <HeaderSeccion
            titulo="Especialidades"
            alHacerClicAgregar={() => setModalEspecialidadAbierto(true)}
            alHacerClicBorrar={manejarBorrarSeleccionado}
            deshabilitarBorrar={!especialidadSeleccionada}
          />

          {/* Sección de búsqueda */}
          <section className={estilos.seccionFiltros} aria-label="Búsqueda de especialidades">
            <div className={estilos.envoltorioBusqueda}>
              <Search size={18} className={estilos.iconoBusqueda} aria-hidden="true" />
              <input
                type="text"
                className={estilos.inputBusqueda}
                placeholder="Buscar"
                value={terminoBusqueda}
                onChange={manejarCambioBusqueda}
                aria-label="Buscar especialidades por identificador, nombre o descripción"
              />
            </div>
          </section>

          {/* Tabla de visualización de datos de Especialidades */}
          <section className={estilos.contenedorTabla} aria-label="Tabla de especialidades">
            <div className={estilos.envoltorioScroll}>
              <table className={estilos.tablaPrincipal}>
                <thead>
                  <tr className={estilos.filaCabecera}>
                    <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaCabeceraId}`}>
                      Id
                    </th>
                    <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaCabeceraNombre}`}>
                      Nombre
                    </th>
                    <th scope="col" className={estilos.celdaCabecera}>
                      Descripción
                    </th>
                    <th scope="col" className={`${estilos.celdaCabecera} ${estilos.celdaAccionesCabecera}`}>
                      <span className={estilos.textoOcultoAccesibilidad}>Acciones</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {/* Estado 1: Cargando datos desde Supabase */}
                  {estaCargando && (
                    <tr>
                      <td colSpan={4} className={estilos.celdaCarga}>
                        <div className={estilos.contenedorCarga}>
                          <div className={estilos.spinnerCarga} role="status" aria-label="Cargando..." />
                          <p className={estilos.textoCarga}>Cargando especialidades...</p>
                          <span className={estilos.subtextoCarga}>
                            Obteniendo registros desde la base de datos de Supabase.
                          </span>
                        </div>
                      </td>
                    </tr>
                  )}

                  {/* Estado 2: Error de conexión o consulta */}
                  {!estaCargando && mensajeDeError && (
                    <tr>
                      <td colSpan={4} className={estilos.celdaError}>
                        <div className={estilos.contenedorError}>
                          <AlertCircle size={36} className={estilos.iconoError} />
                          <p className={estilos.textoError}>Error al cargar la información</p>
                          <span className={estilos.descripcionError}>{mensajeDeError}</span>
                          <button
                            type="button"
                            className={estilos.botonReintentar}
                            onClick={cargarEspecialidadesDesdeSupabase}
                          >
                            <RefreshCw size={15} />
                            <span>Reintentar conexión</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  )}

                  {/* Estado 3: Lista vacía o sin coincidencias de búsqueda */}
                  {!estaCargando && !mensajeDeError && especialidadesFiltradas.length === 0 && (
                    <tr>
                      <td colSpan={4} className={estilos.celdaVacia}>
                        <div className={estilos.contenedorEstadoVacio}>
                          <Tag size={32} className={estilos.iconoVacio} />
                          <p className={estilos.textoEstadoVacio}>No se encontraron especialidades</p>
                          <span className={estilos.subtextoEstadoVacio}>
                            No hay registros disponibles o no coinciden con la búsqueda.
                          </span>
                        </div>
                      </td>
                    </tr>
                  )}

                  {/* Estado 4: Filas de datos de especialidades */}
                  {!estaCargando &&
                    !mensajeDeError &&
                    especialidadesFiltradas.length > 0 &&
                    especialidadesFiltradas.map((especialidadElemento) => {
                      const estaFilaSeleccionada =
                        especialidadSeleccionada?.id === especialidadElemento.id;
                      const estaMenuAbierto =
                        identificadorMenuAbierto === especialidadElemento.id;

                      return (
                        <tr
                          key={especialidadElemento.id}
                          className={`${estilos.filaDato} ${
                            estaFilaSeleccionada ? estilos.filaSeleccionada : ''
                          }`}
                          onClick={() => manejarSeleccionarFila(especialidadElemento)}
                        >
                          <td className={`${estilos.celdaDato} ${estilos.celdaId}`}>
                            {especialidadElemento.id}
                          </td>
                          <td className={`${estilos.celdaDato} ${estilos.celdaNombre}`}>
                            {especialidadElemento.nombre}
                          </td>
                          <td className={`${estilos.celdaDato} ${estilos.celdaDescripcion}`}>
                            {especialidadElemento.descripcion}
                          </td>
                          <td className={`${estilos.celdaDato} ${estilos.celdaAcciones}`}>
                            <div className={estilos.posicionadorMenu}>
                              <button
                                type="button"
                                className={estilos.botonMenuAcciones}
                                aria-label={`Acciones para ${especialidadElemento.nombre}`}
                                aria-expanded={estaMenuAbierto}
                                onClick={(eventoClickBoton) =>
                                  manejarAlternarMenu(eventoClickBoton, especialidadElemento.id)
                                }
                              >
                                <MoreVertical size={16} />
                              </button>

                              {estaMenuAbierto && (
                                <div className={estilos.menuDesplegable} role="menu">
                                  <button
                                    type="button"
                                    role="menuitem"
                                    className={estilos.opcionMenuEliminar}
                                    onClick={(eventoClickOpcion) =>
                                      manejarAccionMenuEliminar(
                                        eventoClickOpcion,
                                        especialidadElemento.id
                                      )
                                    }
                                  >
                                    Eliminar especialidad
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      </main>

      {/* Ventana modal para creación de nueva especialidad */}
      <ModalNuevaEspecialidad
        estaAbierto={modalEspecialidadAbierto}
        estaGuardando={estaGuardando}
        alCerrar={() => setModalEspecialidadAbierto(false)}
        alGuardarEspecialidad={manejarCrearEspecialidad}
      />
    </div>
  );
};

export default VistaEspecialidades;
