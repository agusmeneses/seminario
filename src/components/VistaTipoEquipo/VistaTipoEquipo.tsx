import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Search } from 'lucide-react';
import { Sidebar, TipoSeccionSidebar } from '../Sidebar/Sidebar';
import { HeaderSeccion } from '../HeaderSeccion/HeaderSeccion';
import { TablaTipoEquipo } from '../TablaTipoEquipo/TablaTipoEquipo';
import { ModalNuevoTipoEquipo } from '../ModalNuevoTipoEquipo/ModalNuevoTipoEquipo';
import { ModalEditarTipoEquipo } from '../ModalEditarTipoEquipo/ModalEditarTipoEquipo';
import { ModalConfirmacion } from '../ModalConfirmacion/ModalConfirmacion';
import { supabaseCliente } from '../../lib/supabaseCliente';
import { TipoEquipoTabla } from '../../types/database';
import { TipoEquipo, FormularioNuevoTipoEquipo } from '../../types/tipoEquipo';
import estilos from './VistaTipoEquipo.module.css';

interface PropiedadesVistaTipoEquipo {
  alCambiarSeccionGlobal?: (seccion: TipoSeccionSidebar) => void;
}

export const VistaTipoEquipo: React.FC<PropiedadesVistaTipoEquipo> = ({
  alCambiarSeccionGlobal,
}) => {
  // Estado para la barra lateral
  const [seccionActiva, setSeccionActiva] = useState<TipoSeccionSidebar>('equipos');

  // Estados de datos obtenidos de Supabase
  const [listaTiposEquipo, setListaTiposEquipo] = useState<TipoEquipo[]>([]);
  const [tipoEquipoSeleccionado, setTipoEquipoSeleccionado] = useState<TipoEquipo | null>(null);

  // Estados de interfaz
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  // Búsqueda
  const [terminoBusqueda, setTerminoBusqueda] = useState<string>('');

  // Modal de creación
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

  // Modal de edición (HU-17)
  const [modalEditarAbierto, setModalEditarAbierto] = useState<boolean>(false);
  const [tipoEquipoAEditar, setTipoEquipoAEditar] = useState<TipoEquipo | null>(null);

  // Alerta de confirmación para edición con equipos asociados (Escenario 2)
  const [alertaConfirmacionAbierta, setAlertaConfirmacionAbierta] = useState<boolean>(false);
  const [edicionPendiente, setEdicionPendiente] = useState<{
    id: number;
    datos: { nombre: string; descripcion: string };
    equiposAfectados: number;
  } | null>(null);

  // Borrado masivo
  const [modoBorrado, setModoBorrado] = useState<boolean>(false);
  const [idsSeleccionados, setIdsSeleccionados] = useState<number[]>([]);

  // Carga de registros desde la tabla public."Tipo_Equipo" en Supabase
  const cargarTiposEquipoDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const { data: datosObtenidos, error: errorConsulta } = await supabaseCliente
        .from('Tipo_Equipo')
        .select('*')
        .order('TEQ_ID', { ascending: true });

      if (errorConsulta) {
        throw new Error(`Error al consultar tabla Tipo_Equipo: ${errorConsulta.message}`);
      }

      const registrosMapeados: TipoEquipo[] = ((datosObtenidos as TipoEquipoTabla[]) || []).map(
        (registro) => ({
          id: registro.TEQ_ID,
          nombre: registro.TEQ_nombre,
          descripcion: registro.TEQ_descripcion || '',
        })
      );

      setListaTiposEquipo(registrosMapeados);
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Ocurrió un error inesperado al consultar Supabase.';
      console.error(descripcionError);
      setMensajeError(descripcionError);
    } finally {
      setEstaCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarTiposEquipoDesdeSupabase();
  }, [cargarTiposEquipoDesdeSupabase]);

  // Filtrado dinámico por texto de búsqueda
  const tiposEquipoFiltrados = useMemo(() => {
    const busquedaNormalizada = terminoBusqueda.toLowerCase().trim();
    if (!busquedaNormalizada) {
      return listaTiposEquipo;
    }

    return listaTiposEquipo.filter((item) => {
      return (
        item.nombre.toLowerCase().includes(busquedaNormalizada) ||
        item.descripcion.toLowerCase().includes(busquedaNormalizada) ||
        String(item.id).includes(busquedaNormalizada)
      );
    });
  }, [listaTiposEquipo, terminoBusqueda]);

  // Manejador para crear un nuevo tipo de equipo en Supabase
  const manejarCrearTipoEquipo = async (nuevoTipo: FormularioNuevoTipoEquipo) => {
    setEstaGuardando(true);
    try {
      const { error: errorInsercion } = await supabaseCliente.from('Tipo_Equipo').insert([
        {
          TEQ_nombre: nuevoTipo.nombre.trim(),
          TEQ_descripcion: nuevoTipo.descripcion.trim() || null,
        },
      ]);

      if (errorInsercion) {
        throw new Error(`Error al insertar en Tipo_Equipo: ${errorInsercion.message}`);
      }

      await cargarTiposEquipoDesdeSupabase();
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Error al registrar el nuevo tipo de equipo.';
      console.error(descripcionError);
      alert(descripcionError);
    } finally {
      setEstaGuardando(false);
    }
  };

  // Ejecuta la actualización en Supabase (Escenario 1 y tras confirmación de Escenario 2)
  const ejecutarModificacionTipoEquipo = async (
    id: number,
    datos: { nombre: string; descripcion: string }
  ) => {
    try {
      const { error: errorModificacion } = await supabaseCliente
        .from('Tipo_Equipo')
        .update({
          TEQ_nombre: datos.nombre.trim(),
          TEQ_descripcion: datos.descripcion.trim() || null,
        })
        .eq('TEQ_ID', id);

      if (errorModificacion) {
        throw new Error(`Error al actualizar Tipo_Equipo: ${errorModificacion.message}`);
      }

      // Aplica el cambio para todos los registros futuros
      setListaTiposEquipo((previos) =>
        previos.map((item) =>
          item.id === id
            ? { ...item, nombre: datos.nombre.trim(), descripcion: datos.descripcion.trim() }
            : item
        )
      );

      if (tipoEquipoSeleccionado?.id === id) {
        setTipoEquipoSeleccionado((previo) =>
          previo ? { ...previo, nombre: datos.nombre.trim(), descripcion: datos.descripcion.trim() } : null
        );
      }
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Error al actualizar el tipo de equipo.';
      console.error(descripcionError);
      alert(descripcionError);
    }
  };

  // Abre el modal de edición para el tipo de equipo seleccionado
  const manejarAbrirModalEditar = (tipo: TipoEquipo) => {
    setTipoEquipoAEditar(tipo);
    setModalEditarAbierto(true);
  };

  // Manejador invocado desde el modal al confirmar guardar cambios
  const manejarGuardarEdicionModal = async (
    id: number,
    datosEditados: FormularioNuevoTipoEquipo
  ) => {
    try {
      // Escenario 2: Consultar si existen equipos asociados a este tipo
      const { count, error } = await supabaseCliente
        .from('Equipo')
        .select('EQP_ID', { count: 'exact', head: true })
        .eq('TEQ_ID', id);

      if (error) {
        console.warn('Advertencia al consultar tabla Equipo:', error.message);
      }

      const cantidadAsociados = count ?? 0;

      // Si tiene equipos asociados, cierra el modal de edición y despliega la alerta
      if (cantidadAsociados > 0) {
        setModalEditarAbierto(false);
        setEdicionPendiente({
          id,
          datos: datosEditados,
          equiposAfectados: cantidadAsociados,
        });
        setAlertaConfirmacionAbierta(true);
        return;
      }

      // Escenario 1: Sin equipos asociados, el cambio aplica directamente
      await ejecutarModificacionTipoEquipo(id, datosEditados);
      setModalEditarAbierto(false);
      setTipoEquipoAEditar(null);
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Error al procesar la edición del tipo de equipo.';
      console.error(descripcionError);
      alert(descripcionError);
    }
  };

  const manejarConfirmarAlertaEdicion = async () => {
    if (edicionPendiente) {
      await ejecutarModificacionTipoEquipo(edicionPendiente.id, edicionPendiente.datos);
      setEdicionPendiente(null);
      setTipoEquipoAEditar(null);
    }
    setAlertaConfirmacionAbierta(false);
  };

  const manejarCancelarAlertaEdicion = () => {
    setEdicionPendiente(null);
    setAlertaConfirmacionAbierta(false);
  };

  // Manejador para eliminar un solo registro desde el menú contextual
  const manejarEliminarTipoEquipo = async (idEliminar: number) => {
    try {
      const { data: filasBorradas, error: errorEliminacion } = await supabaseCliente
        .from('Tipo_Equipo')
        .delete()
        .eq('TEQ_ID', idEliminar)
        .select();

      if (errorEliminacion) {
        throw new Error(`Error al eliminar de Tipo_Equipo: ${errorEliminacion.message}`);
      }

      if (!filasBorradas || filasBorradas.length === 0) {
        throw new Error(
          'Supabase no permitió eliminar el tipo de equipo (0 filas afectadas). Verifique las políticas RLS (Row Level Security) de DELETE para la tabla Tipo_Equipo en Supabase SQL Editor.'
        );
      }

      setListaTiposEquipo((previos) => previos.filter((item) => item.id !== idEliminar));
      setIdsSeleccionados((previos) => previos.filter((id) => id !== idEliminar));

      if (tipoEquipoSeleccionado?.id === idEliminar) {
        setTipoEquipoSeleccionado(null);
      }
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Error al eliminar el tipo de equipo.';
      console.error(descripcionError);
      alert(descripcionError);
    }
  };

  // Manejo de modo de borrado masivo
  const manejarActivarModoBorrado = () => {
    setModoBorrado(true);
    setIdsSeleccionados([]);
  };

  const manejarCancelarBorradoMasivo = () => {
    setModoBorrado(false);
    setIdsSeleccionados([]);
  };

  const manejarAlternarSeleccion = (id: number) => {
    setIdsSeleccionados((previos) =>
      previos.includes(id) ? previos.filter((item) => item !== id) : [...previos, id]
    );
  };

  const manejarAlternarSeleccionarTodos = () => {
    const todosSeleccionados =
      tiposEquipoFiltrados.length > 0 &&
      tiposEquipoFiltrados.every((item) => idsSeleccionados.includes(item.id));

    if (todosSeleccionados) {
      setIdsSeleccionados([]);
    } else {
      setIdsSeleccionados(tiposEquipoFiltrados.map((item) => item.id));
    }
  };

  // Confirmar eliminación masiva en Supabase
  const manejarConfirmarBorradoMasivo = async () => {
    if (idsSeleccionados.length === 0) {
      return;
    }

    setEstaEliminando(true);
    try {
      const { data: filasBorradas, error: errorEliminacion } = await supabaseCliente
        .from('Tipo_Equipo')
        .delete()
        .in('TEQ_ID', idsSeleccionados)
        .select();

      if (errorEliminacion) {
        throw new Error(`Error al realizar eliminación masiva: ${errorEliminacion.message}`);
      }

      if (!filasBorradas || filasBorradas.length === 0) {
        throw new Error(
          'Supabase no permitió la eliminación masiva (0 filas afectadas). Verifique las políticas RLS (Row Level Security) de DELETE para la tabla Tipo_Equipo en Supabase SQL Editor.'
        );
      }

      setListaTiposEquipo((previos) =>
        previos.filter((item) => !idsSeleccionados.includes(item.id))
      );

      if (
        tipoEquipoSeleccionado &&
        idsSeleccionados.includes(tipoEquipoSeleccionado.id)
      ) {
        setTipoEquipoSeleccionado(null);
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
          {/* Cabecera */}
          <HeaderSeccion
            titulo="Tipos de equipos"
            alHacerClicAgregar={() => setModalAbierto(true)}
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
              onChange={(evento) => setTerminoBusqueda(evento.target.value)}
              aria-label="Buscar tipo de equipo por nombre o descripción"
            />
          </div>

          {/* Tabla de registros Tipo_Equipo */}
          <TablaTipoEquipo
            tiposEquipo={tiposEquipoFiltrados}
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={cargarTiposEquipoDesdeSupabase}
            tipoEquipoSeleccionadoId={tipoEquipoSeleccionado?.id}
            alSeleccionarTipoEquipo={(itemClickeado) => {
              setTipoEquipoSeleccionado((previo) =>
                previo?.id === itemClickeado.id ? null : itemClickeado
              );
            }}
            alEliminarTipoEquipo={manejarEliminarTipoEquipo}
            alEditarTipoEquipo={manejarAbrirModalEditar}
            modoBorrado={modoBorrado}
            idsSeleccionados={idsSeleccionados}
            alAlternarSeleccion={manejarAlternarSeleccion}
            alAlternarSeleccionarTodos={manejarAlternarSeleccionarTodos}
          />
        </div>
      </main>

      {/* Modal para crear nuevo tipo de equipo */}
      <ModalNuevoTipoEquipo
        estaAbierto={modalAbierto}
        estaGuardando={estaGuardando}
        alCerrar={() => setModalAbierto(false)}
        alGuardarTipoEquipo={manejarCrearTipoEquipo}
      />

      {/* Modal para modificar tipo de equipo (HU-17) */}
      <ModalEditarTipoEquipo
        estaAbierto={modalEditarAbierto}
        estaGuardando={estaGuardando}
        tipoEquipo={tipoEquipoAEditar}
        alCerrar={() => {
          setModalEditarAbierto(false);
          setTipoEquipoAEditar(null);
        }}
        alGuardarCambios={manejarGuardarEdicionModal}
      />

      {/* Alerta de confirmación para edición con equipos asociados (Escenario 2) */}
      <ModalConfirmacion
        estaAbierto={alertaConfirmacionAbierta}
        titulo="Advertencia: Equipos asociados"
        mensaje={`Este tipo de equipo tiene ${
          edicionPendiente?.equiposAfectados ?? 1
        } equipo(s) asociado(s). Modificar su nombre actualizará la clasificación para todos los registros. ¿Deseas confirmar la modificación o cancelar?`}
        textoConfirmar="Confirmar"
        textoCancelar="Cancelar"
        alConfirmar={manejarConfirmarAlertaEdicion}
        alCancelar={manejarCancelarAlertaEdicion}
        variante="advertencia"
      />
    </div>
  );
};

export default VistaTipoEquipo;
