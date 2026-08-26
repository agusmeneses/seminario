import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Search } from 'lucide-react';
import { Sidebar, TipoSeccionSidebar } from '../Sidebar/Sidebar';
import { HeaderSeccion } from '../HeaderSeccion/HeaderSeccion';
import { TablaEspecialidades } from '../TablaEspecialidades/TablaEspecialidades';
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
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);
  const [mensajeDeError, setMensajeDeError] = useState<string | null>(null);

  // Búsqueda
  const [terminoBusqueda, setTerminoBusqueda] = useState<string>('');

  // Modal de creación
  const [modalEspecialidadAbierto, setModalEspecialidadAbierto] = useState<boolean>(false);

  // Borrado masivo
  const [modoBorrado, setModoBorrado] = useState<boolean>(false);
  const [idsSeleccionados, setIdsSeleccionados] = useState<string[]>([]);

  // Carga de especialidades y datos de empresa desde Supabase
  const cargarEspecialidadesDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeDeError(null);

    try {
      const [respuestaEspecialidades, respuestaEmpresas] = await Promise.all([
        supabaseCliente.from('Especialidad').select('*').order('ESP_ID', { ascending: true }),
        supabaseCliente.from('Empresa').select('*').limit(1),
      ]);

      const listaEmpresas = (respuestaEmpresas.data as EmpresaTabla[]) || [];
      if (listaEmpresas.length > 0 && listaEmpresas[0].EMP_CUIT) {
        setCuitEmpresaActual(listaEmpresas[0].EMP_CUIT);
      }

      if (respuestaEspecialidades.error) {
        throw new Error(
          `Error al consultar tabla Especialidad: ${respuestaEspecialidades.error.message}`
        );
      }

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

  useEffect(() => {
    cargarEspecialidadesDesdeSupabase();
  }, [cargarEspecialidadesDesdeSupabase]);

  // Filtrado reactivo de especialidades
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

  // Creación de una nueva especialidad
  const manejarCrearEspecialidad = async (datosEspecialidad: FormularioNuevaEspecialidad) => {
    setEstaGuardando(true);
    try {
      const { error: errorInsercion } = await supabaseCliente
        .from('Especialidad')
        .insert([
          {
            ESP_nombre: datosEspecialidad.nombre.trim(),
            ESP_descripcion: datosEspecialidad.descripcion.trim() || null,
            EMP_CUIT: cuitEmpresaActual,
          },
        ]);

      if (errorInsercion) {
        throw new Error(`Error al insertar Especialidad: ${errorInsercion.message}`);
      }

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

  // Eliminación individual
  const manejarEliminarEspecialidad = async (identificadorEspecialidad: string) => {
    try {
      const idNumerico = Number(identificadorEspecialidad);

      const { data: filasBorradas, error: errorEliminacion } = isNaN(idNumerico)
        ? await supabaseCliente
            .from('Especialidad')
            .delete()
            .eq('id', identificadorEspecialidad)
            .select()
        : await supabaseCliente
            .from('Especialidad')
            .delete()
            .eq('ESP_ID', idNumerico)
            .select();

      if (errorEliminacion) {
        throw new Error(`Error al eliminar Especialidad: ${errorEliminacion.message}`);
      }

      if (!filasBorradas || filasBorradas.length === 0) {
        throw new Error(
          'Supabase no permitió eliminar la especialidad (0 filas afectadas). Verifique las políticas RLS en Supabase SQL Editor.'
        );
      }

      setListaEspecialidades((previas) =>
        previas.filter((item) => item.id !== identificadorEspecialidad)
      );
      setIdsSeleccionados((previos) => previos.filter((id) => id !== identificadorEspecialidad));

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

  // Activar modo borrado masivo
  const manejarActivarModoBorrado = () => {
    setModoBorrado(true);
    setIdsSeleccionados([]);
  };

  // Cancelar borrado masivo
  const manejarCancelarBorradoMasivo = () => {
    setModoBorrado(false);
    setIdsSeleccionados([]);
  };

  // Alternar selección individual en borrado masivo
  const manejarAlternarSeleccion = (id: string) => {
    setIdsSeleccionados((previos) =>
      previos.includes(id) ? previos.filter((item) => item !== id) : [...previos, id]
    );
  };

  // Alternar selección de todas las filas en borrado masivo
  const manejarAlternarSeleccionarTodos = () => {
    if (idsSeleccionados.length === especialidadesFiltradas.length) {
      setIdsSeleccionados([]);
    } else {
      setIdsSeleccionados(especialidadesFiltradas.map((item) => item.id));
    }
  };

  // Confirmar borrado masivo
  const manejarConfirmarBorradoMasivo = async () => {
    if (idsSeleccionados.length === 0) return;

    const confirmacion = window.confirm(
      `¿Está seguro de que desea eliminar ${idsSeleccionados.length} especialidad(es)?`
    );
    if (!confirmacion) return;

    setEstaEliminando(true);
    try {
      const idsNumericos = idsSeleccionados.map((id) => Number(id)).filter((id) => !isNaN(id));

      const { data: filasBorradas, error: errorEliminacion } = idsNumericos.length > 0
        ? await supabaseCliente
            .from('Especialidad')
            .delete()
            .in('ESP_ID', idsNumericos)
            .select()
        : await supabaseCliente
            .from('Especialidad')
            .delete()
            .in('id', idsSeleccionados)
            .select();

      if (errorEliminacion) {
        throw new Error(`Error al eliminar especialidades: ${errorEliminacion.message}`);
      }

      if (!filasBorradas || filasBorradas.length === 0) {
        throw new Error(
          'Supabase no permitió la eliminación masiva (0 filas afectadas). Verifique las políticas RLS en Supabase SQL Editor.'
        );
      }

      setListaEspecialidades((previas) =>
        previas.filter((item) => !idsSeleccionados.includes(item.id))
      );

      if (
        especialidadSeleccionada &&
        idsSeleccionados.includes(especialidadSeleccionada.id)
      ) {
        setEspecialidadSeleccionada(null);
      }

      setModoBorrado(false);
      setIdsSeleccionados([]);
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Error durante el borrado masivo en Supabase.';
      console.error(descripcionError);
      alert(descripcionError);
    } finally {
      setEstaEliminando(false);
    }
  };

  const manejarCambioSeccion = (seccion: TipoSeccionSidebar) => {
    setSeccionActiva(seccion);
    if (alCambiarSeccionGlobal) {
      alCambiarSeccionGlobal(seccion);
    }
  };

  return (
    <div className={estilos.contenedorPrincipal}>
      {/* Barra lateral */}
      <Sidebar
        seccionActiva={seccionActiva}
        alCambiarSeccion={manejarCambioSeccion}
        nombreUsuario="Maria Fernanda Sosa"
        rolUsuario="Administrador"
        inicialesUsuario="MS"
      />

      {/* Contenido principal */}
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          {/* Cabecera de la sección */}
          <HeaderSeccion
            titulo="Especialidades"
            alHacerClicAgregar={() => setModalEspecialidadAbierto(true)}
            alHacerClicBorrar={manejarActivarModoBorrado}
            modoBorrado={modoBorrado}
            alConfirmarBorradoMasivo={manejarConfirmarBorradoMasivo}
            alCancelarBorradoMasivo={manejarCancelarBorradoMasivo}
            deshabilitarConfirmar={idsSeleccionados.length === 0 || estaEliminando}
          />

          {/* Campo de búsqueda */}
          <div className={estilos.envoltorioBusqueda}>
            <Search size={15} className={estilos.iconoBusqueda} aria-hidden="true" />
            <input
              type="text"
              className={estilos.inputBusqueda}
              placeholder="Buscar"
              value={terminoBusqueda}
              onChange={(e) => setTerminoBusqueda(e.target.value)}
              aria-label="Buscar especialidad por nombre o descripción"
            />
          </div>

          {/* Tabla de Especialidades */}
          <TablaEspecialidades
            especialidades={especialidadesFiltradas}
            estaCargando={estaCargando}
            mensajeError={mensajeDeError}
            alReintentar={cargarEspecialidadesDesdeSupabase}
            especialidadSeleccionadaId={especialidadSeleccionada?.id}
            alSeleccionarEspecialidad={(itemClickeado) => {
              setEspecialidadSeleccionada((previo) =>
                previo?.id === itemClickeado.id ? null : itemClickeado
              );
            }}
            alEliminarEspecialidad={manejarEliminarEspecialidad}
            modoBorrado={modoBorrado}
            idsSeleccionados={idsSeleccionados}
            alAlternarSeleccion={manejarAlternarSeleccion}
            alAlternarSeleccionarTodos={manejarAlternarSeleccionarTodos}
          />
        </div>
      </main>

      {/* Modal para creación de nueva especialidad */}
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
