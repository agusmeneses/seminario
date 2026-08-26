import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Search } from 'lucide-react';
import { Sidebar, TipoSeccionSidebar } from '../Sidebar/Sidebar';
import { HeaderSeccion } from '../HeaderSeccion/HeaderSeccion';
import { TablaUbicaciones } from '../TablaUbicaciones/TablaUbicaciones';
import { ModalNuevaUbicacion } from '../ModalNuevaUbicacion/ModalNuevaUbicacion';
import { supabaseCliente } from '../../lib/supabaseCliente';
import { UbicacionTabla, EdificioTabla } from '../../types/database';
import { Ubicacion, FormularioNuevaUbicacion, Edificio } from '../../types/ubicacion';
import estilos from './VistaUbicaciones.module.css';

interface PropiedadesVistaUbicaciones {
  alCambiarSeccionGlobal?: (seccion: TipoSeccionSidebar) => void;
}

export const VistaUbicaciones: React.FC<PropiedadesVistaUbicaciones> = ({
  alCambiarSeccionGlobal,
}) => {
  // Estado para la barra lateral
  const [seccionActiva, setSeccionActiva] = useState<TipoSeccionSidebar>('ubicaciones');

  // Estados de datos obtenidos de Supabase
  const [listaUbicaciones, setListaUbicaciones] = useState<Ubicacion[]>([]);
  const [listaEdificios, setListaEdificios] = useState<Edificio[]>([]);
  const [ubicacionSeleccionada, setUbicacionSeleccionada] = useState<Ubicacion | null>(null);

  // Estados de interfaz
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  // Búsqueda
  const [terminoBusqueda, setTerminoBusqueda] = useState<string>('');

  // Modal de creación
  const [modalAbierto, setModalAbierto] = useState<boolean>(false);

  // Borrado masivo
  const [modoBorrado, setModoBorrado] = useState<boolean>(false);
  const [idsSeleccionados, setIdsSeleccionados] = useState<number[]>([]);

  // Carga concurrente de registros desde public."Ubicacion" y public."Edificio" en Supabase
  const cargarUbicacionesDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const [respuestaUbicaciones, respuestaEdificios] = await Promise.all([
        supabaseCliente.from('Ubicacion').select('*').order('UBI_ID', { ascending: true }),
        supabaseCliente.from('Edificio').select('*').order('ED_ID', { ascending: true }),
      ]);

      if (respuestaUbicaciones.error) {
        throw new Error(`Error al consultar tabla Ubicacion: ${respuestaUbicaciones.error.message}`);
      }

      const edificiosMapeados: Edificio[] = (
        (respuestaEdificios.data as EdificioTabla[]) || []
      ).map((registroEdificio) => ({
        id: Number(registroEdificio.ED_ID),
        direccion: registroEdificio.ED_direccion,
        cuitEmpresa: Number(registroEdificio.EMP_CUIT),
      }));

      setListaEdificios(edificiosMapeados);

      // Mapa de direcciones por idEdificio para optimizar la búsqueda
      const mapaDirecciones = new Map<number, string>();
      edificiosMapeados.forEach((edificioItem) => {
        mapaDirecciones.set(edificioItem.id, edificioItem.direccion);
      });

      const registrosMapeados: Ubicacion[] = (
        (respuestaUbicaciones.data as UbicacionTabla[]) || []
      ).map((registroUbicacion) => ({
        id: Number(registroUbicacion.UBI_ID),
        piso: Number(registroUbicacion.UBI_piso),
        oficina: Number(registroUbicacion.UBI_oficina),
        idEdificio: Number(registroUbicacion.ED_ID),
        direccionEdificio: mapaDirecciones.get(Number(registroUbicacion.ED_ID)),
      }));

      setListaUbicaciones(registrosMapeados);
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
    cargarUbicacionesDesdeSupabase();
  }, [cargarUbicacionesDesdeSupabase]);

  // Filtrado dinámico por texto de búsqueda
  const ubicacionesFiltradas = useMemo(() => {
    const busquedaNormalizada = terminoBusqueda.toLowerCase().trim();
    if (!busquedaNormalizada) {
      return listaUbicaciones;
    }

    return listaUbicaciones.filter((itemUbicacion) => {
      return (
        String(itemUbicacion.id).includes(busquedaNormalizada) ||
        String(itemUbicacion.idEdificio).includes(busquedaNormalizada) ||
        (itemUbicacion.direccionEdificio &&
          itemUbicacion.direccionEdificio.toLowerCase().includes(busquedaNormalizada)) ||
        String(itemUbicacion.piso).includes(busquedaNormalizada) ||
        String(itemUbicacion.oficina).includes(busquedaNormalizada)
      );
    });
  }, [listaUbicaciones, terminoBusqueda]);

  // Manejador para crear una nueva ubicación en Supabase
  const manejarCrearUbicacion = async (nuevaUbicacion: FormularioNuevaUbicacion) => {
    setEstaGuardando(true);
    try {
      const { error: errorInsercion } = await supabaseCliente.from('Ubicacion').insert([
        {
          UBI_piso: parseInt(nuevaUbicacion.piso.trim(), 10),
          UBI_oficina: parseInt(nuevaUbicacion.oficina.trim(), 10),
          ED_ID: parseInt(nuevaUbicacion.idEdificio.trim(), 10),
        },
      ]);

      if (errorInsercion) {
        throw new Error(`Error al insertar en Ubicacion: ${errorInsercion.message}`);
      }

      await cargarUbicacionesDesdeSupabase();
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Error al registrar la nueva ubicación.';
      console.error(descripcionError);
      alert(descripcionError);
    } finally {
      setEstaGuardando(false);
    }
  };

  // Manejador para eliminar un solo registro desde el menú contextual
  const manejarEliminarUbicacion = async (idEliminar: number) => {
    try {
      const { data: filasBorradas, error: errorEliminacion } = await supabaseCliente
        .from('Ubicacion')
        .delete()
        .eq('UBI_ID', idEliminar)
        .select();

      if (errorEliminacion) {
        throw new Error(`Error al eliminar de Ubicacion: ${errorEliminacion.message}`);
      }

      if (!filasBorradas || filasBorradas.length === 0) {
        throw new Error(
          'Supabase no permitió eliminar la ubicación (0 filas afectadas). Verifique las políticas RLS (Row Level Security) de DELETE para la tabla Ubicacion en Supabase SQL Editor.'
        );
      }

      setListaUbicaciones((previos) => previos.filter((item) => item.id !== idEliminar));
      setIdsSeleccionados((previos) => previos.filter((id) => id !== idEliminar));

      if (ubicacionSeleccionada?.id === idEliminar) {
        setUbicacionSeleccionada(null);
      }
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Error al eliminar la ubicación.';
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

  const manejarAlternarSeleccion = (idUbicacion: number) => {
    setIdsSeleccionados((previos) =>
      previos.includes(idUbicacion)
        ? previos.filter((item) => item !== idUbicacion)
        : [...previos, idUbicacion]
    );
  };

  const manejarAlternarSeleccionarTodos = () => {
    const todosSeleccionados =
      ubicacionesFiltradas.length > 0 &&
      ubicacionesFiltradas.every((item) => idsSeleccionados.includes(item.id));

    if (todosSeleccionados) {
      setIdsSeleccionados([]);
    } else {
      setIdsSeleccionados(ubicacionesFiltradas.map((item) => item.id));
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
        .from('Ubicacion')
        .delete()
        .in('UBI_ID', idsSeleccionados)
        .select();

      if (errorEliminacion) {
        throw new Error(`Error al realizar eliminación masiva: ${errorEliminacion.message}`);
      }

      if (!filasBorradas || filasBorradas.length === 0) {
        throw new Error(
          'Supabase no permitió la eliminación masiva (0 filas afectadas). Verifique las políticas RLS (Row Level Security) de DELETE para la tabla Ubicacion en Supabase SQL Editor.'
        );
      }

      setListaUbicaciones((previos) =>
        previos.filter((item) => !idsSeleccionados.includes(item.id))
      );

      if (
        ubicacionSeleccionada &&
        idsSeleccionados.includes(ubicacionSeleccionada.id)
      ) {
        setUbicacionSeleccionada(null);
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
            titulo="Ubicaciones"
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
              placeholder="Buscar por edificio, piso u oficina"
              value={terminoBusqueda}
              onChange={(evento) => setTerminoBusqueda(evento.target.value)}
              aria-label="Buscar ubicación por edificio, piso u oficina"
            />
          </div>

          {/* Tabla de registros de Ubicación */}
          <TablaUbicaciones
            ubicaciones={ubicacionesFiltradas}
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={cargarUbicacionesDesdeSupabase}
            ubicacionSeleccionadaId={ubicacionSeleccionada?.id}
            alSeleccionarUbicacion={(itemClickeado) => {
              setUbicacionSeleccionada((previo) =>
                previo?.id === itemClickeado.id ? null : itemClickeado
              );
            }}
            alEliminarUbicacion={manejarEliminarUbicacion}
            modoBorrado={modoBorrado}
            idsSeleccionados={idsSeleccionados}
            alAlternarSeleccion={manejarAlternarSeleccion}
            alAlternarSeleccionarTodos={manejarAlternarSeleccionarTodos}
          />
        </div>
      </main>

      {/* Modal para registrar nueva ubicación con selector de edificio */}
      <ModalNuevaUbicacion
        estaAbierto={modalAbierto}
        estaGuardando={estaGuardando}
        alCerrar={() => setModalAbierto(false)}
        alGuardarUbicacion={manejarCrearUbicacion}
        listaEdificios={listaEdificios}
      />
    </div>
  );
};

export default VistaUbicaciones;
