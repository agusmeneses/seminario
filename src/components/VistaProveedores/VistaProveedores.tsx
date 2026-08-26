import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Search } from 'lucide-react';
import { Sidebar, TipoSeccionSidebar } from '../Sidebar/Sidebar';
import { HeaderSeccion } from '../HeaderSeccion/HeaderSeccion';
import { TablaProveedores } from '../TablaProveedores/TablaProveedores';
import { ModalNuevoProveedor } from '../ModalNuevoProveedor/ModalNuevoProveedor';
import { supabaseCliente } from '../../lib/supabaseCliente';
import { ProveedorTabla, ProveedorInsercion } from '../../types/database';
import { Proveedor, FormularioNuevoProveedor } from '../../types/proveedor';
import estilos from './VistaProveedores.module.css';

interface PropiedadesVistaProveedores {
  alCambiarSeccionGlobal?: (seccion: TipoSeccionSidebar) => void;
}

export const VistaProveedores: React.FC<PropiedadesVistaProveedores> = ({
  alCambiarSeccionGlobal,
}) => {
  // Estado para la sección activa de la barra lateral
  const [seccionActiva, setSeccionActiva] = useState<TipoSeccionSidebar>('proveedores');

  // Estados de datos obtenidos de Supabase
  const [listaProveedores, setListaProveedores] = useState<Proveedor[]>([]);
  const [proveedorSeleccionado, setProveedorSeleccionado] = useState<Proveedor | null>(null);

  // Estados de control de interfaz de usuario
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

  // Carga de registros desde la tabla public."Proveedor" en Supabase
  const cargarProveedoresDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      const { data: datosObtenidos, error: errorConsulta } = await supabaseCliente
        .from('Proveedor')
        .select('*')
        .order('PROV_CUIT', { ascending: true });

      if (errorConsulta) {
        throw new Error(`Error al consultar tabla Proveedor: ${errorConsulta.message}`);
      }

      const registrosMapeados: Proveedor[] = ((datosObtenidos as ProveedorTabla[]) || []).map(
        (registro) => ({
          cuit: registro.PROV_CUIT,
          nombre: registro.PROV_nombre,
          correo: registro.PROV_correo,
          telefono: registro.PROV_telefono || '',
          direccion: registro.PROV_direccion || '',
        })
      );

      setListaProveedores(registrosMapeados);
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
    cargarProveedoresDesdeSupabase();
  }, [cargarProveedoresDesdeSupabase]);

  // Filtrado dinámico por texto de búsqueda
  const proveedoresFiltrados = useMemo(() => {
    const busquedaNormalizada = terminoBusqueda.toLowerCase().trim();
    if (!busquedaNormalizada) {
      return listaProveedores;
    }

    return listaProveedores.filter((item) => {
      return (
        item.nombre.toLowerCase().includes(busquedaNormalizada) ||
        item.correo.toLowerCase().includes(busquedaNormalizada) ||
        item.telefono.toLowerCase().includes(busquedaNormalizada) ||
        item.direccion.toLowerCase().includes(busquedaNormalizada) ||
        String(item.cuit).includes(busquedaNormalizada)
      );
    });
  }, [listaProveedores, terminoBusqueda]);

  // Crear un nuevo proveedor en la base de datos de Supabase
  const manejarCrearProveedor = async (nuevoProveedor: FormularioNuevoProveedor) => {
    setEstaGuardando(true);
    try {
      const objetoInsert: ProveedorInsercion = {
        PROV_nombre: nuevoProveedor.nombre.trim(),
        PROV_correo: nuevoProveedor.correo.trim(),
        PROV_telefono: nuevoProveedor.telefono.trim() || null,
        PROV_direccion: nuevoProveedor.direccion.trim() || null,
      };

      if (nuevoProveedor.cuit.trim()) {
        objetoInsert.PROV_CUIT = Number(nuevoProveedor.cuit.trim());
      }

      const { error: errorInsercion } = await supabaseCliente
        .from('Proveedor')
        .insert([objetoInsert]);

      if (errorInsercion) {
        throw new Error(`Error al insertar en Proveedor: ${errorInsercion.message}`);
      }

      await cargarProveedoresDesdeSupabase();
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Error al registrar el nuevo proveedor en Supabase.';
      console.error(descripcionError);
      alert(descripcionError);
    } finally {
      setEstaGuardando(false);
    }
  };

  // Eliminación directa de un único proveedor desde el menú contextual
  const manejarEliminarProveedor = async (cuitEliminar: number) => {
    try {
      const { data: filasBorradas, error: errorEliminacion } = await supabaseCliente
        .from('Proveedor')
        .delete()
        .eq('PROV_CUIT', cuitEliminar)
        .select();

      if (errorEliminacion) {
        throw new Error(`Error al eliminar Proveedor: ${errorEliminacion.message}`);
      }

      if (!filasBorradas || filasBorradas.length === 0) {
        throw new Error(
          'Supabase no permitió eliminar el proveedor (0 filas afectadas). Verifique las políticas RLS (Row Level Security) de DELETE para la tabla Proveedor en Supabase SQL Editor.'
        );
      }

      setListaProveedores((previos) => previos.filter((item) => item.cuit !== cuitEliminar));
      setIdsSeleccionados((previos) => previos.filter((cuit) => cuit !== cuitEliminar));

      if (proveedorSeleccionado?.cuit === cuitEliminar) {
        setProveedorSeleccionado(null);
      }
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Error al eliminar el proveedor.';
      console.error(descripcionError);
      alert(descripcionError);
    }
  };

  // Manejo de modo borrado masivo
  const manejarActivarModoBorrado = () => {
    setModoBorrado(true);
    setIdsSeleccionados([]);
  };

  const manejarCancelarBorradoMasivo = () => {
    setModoBorrado(false);
    setIdsSeleccionados([]);
  };

  const manejarAlternarSeleccion = (cuit: number) => {
    setIdsSeleccionados((previos) =>
      previos.includes(cuit) ? previos.filter((item) => item !== cuit) : [...previos, cuit]
    );
  };

  const manejarAlternarSeleccionarTodos = () => {
    const todosSeleccionados =
      proveedoresFiltrados.length > 0 &&
      proveedoresFiltrados.every((item) => idsSeleccionados.includes(item.cuit));

    if (todosSeleccionados) {
      setIdsSeleccionados([]);
    } else {
      setIdsSeleccionados(proveedoresFiltrados.map((item) => item.cuit));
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
        .from('Proveedor')
        .delete()
        .in('PROV_CUIT', idsSeleccionados)
        .select();

      if (errorEliminacion) {
        throw new Error(`Error al realizar eliminación masiva: ${errorEliminacion.message}`);
      }

      if (!filasBorradas || filasBorradas.length === 0) {
        throw new Error(
          'Supabase no permitió la eliminación masiva (0 filas afectadas). Verifique las políticas RLS (Row Level Security) de DELETE para la tabla Proveedor en Supabase SQL Editor.'
        );
      }

      setListaProveedores((previos) =>
        previos.filter((item) => !idsSeleccionados.includes(item.cuit))
      );

      if (
        proveedorSeleccionado &&
        idsSeleccionados.includes(proveedorSeleccionado.cuit)
      ) {
        setProveedorSeleccionado(null);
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
            titulo="Proveedores"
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
              aria-label="Buscar proveedor por nombre, correo, CUIT, teléfono o dirección"
            />
          </div>

          {/* Tabla de proveedores */}
          <TablaProveedores
            proveedores={proveedoresFiltrados}
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={cargarProveedoresDesdeSupabase}
            proveedorSeleccionadoCuit={proveedorSeleccionado?.cuit}
            alSeleccionarProveedor={(itemClickeado) => {
              setProveedorSeleccionado((previo) =>
                previo?.cuit === itemClickeado.cuit ? null : itemClickeado
              );
            }}
            alEliminarProveedor={manejarEliminarProveedor}
            modoBorrado={modoBorrado}
            idsSeleccionados={idsSeleccionados}
            alAlternarSeleccion={manejarAlternarSeleccion}
            alAlternarSeleccionarTodos={manejarAlternarSeleccionarTodos}
          />
        </div>
      </main>

      {/* Modal para crear nuevo proveedor */}
      <ModalNuevoProveedor
        estaAbierto={modalAbierto}
        estaGuardando={estaGuardando}
        alCerrar={() => setModalAbierto(false)}
        alGuardarProveedor={manejarCrearProveedor}
      />
    </div>
  );
};

export default VistaProveedores;
