import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { Sidebar, TipoSeccionSidebar } from '../Sidebar/Sidebar';
import { HeaderSeccion } from '../HeaderSeccion/HeaderSeccion';
import { TarjetasMetricas } from '../TarjetasMetricas/TarjetasMetricas';
import { BarraFiltros } from '../BarraFiltros/BarraFiltros';
import { TablaUsuarios } from '../TablaUsuarios/TablaUsuarios';
import { ModalNuevoUsuario } from '../ModalNuevoUsuario/ModalNuevoUsuario';
import { ModalNuevaEspecialidad } from '../ModalNuevaEspecialidad/ModalNuevaEspecialidad';
import { supabaseCliente } from '../../lib/supabaseCliente';
import {
  AdminTabla,
  TecnicoTabla,
  UsuarioAutorizadoTabla,
  EmpresaTabla,
} from '../../types/database';
import {
  Usuario,
  RolUsuario,
  TipoFiltroRol,
  FormularioNuevoUsuario,
  FormularioNuevaEspecialidad,
  MetricasUsuarios,
} from '../../types/usuario';
import estilos from './VistaUsuarios.module.css';

// CUIT por defecto en caso de no existir registros en la tabla Empresa
const CUIT_EMPRESA_POR_DEFECTO = 20429945284;

interface PropiedadesVistaUsuarios {
  alCambiarSeccionGlobal?: (seccionSeleccionada: TipoSeccionSidebar) => void;
}

export const VistaUsuarios: React.FC<PropiedadesVistaUsuarios> = ({
  alCambiarSeccionGlobal,
}) => {
  // Estado para la sección activa de la barra lateral
  const [seccionActiva, setSeccionActiva] = useState<TipoSeccionSidebar>('usuarios');

  // Estados de datos obtenidos de Supabase
  const [listaUsuarios, setListaUsuarios] = useState<Usuario[]>([]);
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState<Usuario | null>(null);
  const [cuitEmpresaActual, setCuitEmpresaActual] = useState<number>(CUIT_EMPRESA_POR_DEFECTO);

  // Estados de control de interfaz de usuario
  const [estaCargando, setEstaCargando] = useState<boolean>(true);
  const [estaGuardando, setEstaGuardando] = useState<boolean>(false);
  const [estaEliminando, setEstaEliminando] = useState<boolean>(false);
  const [mensajeError, setMensajeError] = useState<string | null>(null);

  // Estados para búsqueda y filtrado por rol
  const [terminoBusqueda, setTerminoBusqueda] = useState<string>('');
  const [filtroRol, setFiltroRol] = useState<TipoFiltroRol>('Todos');

  // Estados de visibilidad de ventanas modales
  const [modalUsuarioAbierto, setModalUsuarioAbierto] = useState<boolean>(false);
  const [modalEspecialidadAbierto, setModalEspecialidadAbierto] = useState<boolean>(false);

  // Estados para el modo de borrado masivo
  const [modoBorrado, setModoBorrado] = useState<boolean>(false);
  const [idsSeleccionados, setIdsSeleccionados] = useState<string[]>([]);

  // Función para obtener la lista unificada de usuarios desde las tablas de Supabase
  const cargarUsuariosDesdeSupabase = useCallback(async () => {
    setEstaCargando(true);
    setMensajeError(null);

    try {
      // Consulta concurrente a las tres tablas de roles y la tabla de Empresa
      const [
        respuestaAdministradores,
        respuestaTecnicos,
        respuestaAutorizados,
        respuestaEmpresas,
      ] = await Promise.all([
        supabaseCliente.from('Admin').select('*'),
        supabaseCliente.from('Tecnico').select('*'),
        supabaseCliente.from('Usuario_Autorizado').select('*'),
        supabaseCliente.from('Empresa').select('*').limit(1),
      ]);

      // Verificación de errores en las consultas
      if (respuestaAdministradores.error) {
        throw new Error(
          `Error al consultar tabla Admin: ${respuestaAdministradores.error.message}`
        );
      }
      if (respuestaTecnicos.error) {
        throw new Error(
          `Error al consultar tabla Tecnico: ${respuestaTecnicos.error.message}`
        );
      }
      if (respuestaAutorizados.error) {
        throw new Error(
          `Error al consultar tabla Usuario_Autorizado: ${respuestaAutorizados.error.message}`
        );
      }

      // Asignación del CUIT de la empresa si existe en la base de datos
      const listaEmpresasObtenidas = (respuestaEmpresas.data as EmpresaTabla[]) || [];
      if (listaEmpresasObtenidas.length > 0 && listaEmpresasObtenidas[0].EMP_CUIT) {
        setCuitEmpresaActual(listaEmpresasObtenidas[0].EMP_CUIT);
      }

      // Mapeo y transformación de registros de Administradores
      const administradoresMapeados: Usuario[] = (
        (respuestaAdministradores.data as AdminTabla[]) || []
      ).map((registroAdmin) => ({
        id: `admin-${registroAdmin.ADM_LEG}-${registroAdmin.EMP_CUIT}`,
        legajo: String(registroAdmin.ADM_LEG),
        nombre: registroAdmin.ADM_nya,
        tipo: 'Administrador' as RolUsuario,
        correo: registroAdmin.ADM_correo,
        telefono: registroAdmin.ADM_telefono || 'Sin teléfono',
        cuitEmpresa: registroAdmin.EMP_CUIT,
      }));

      // Mapeo y transformación de registros de Técnicos
      const tecnicosMapeados: Usuario[] = (
        (respuestaTecnicos.data as TecnicoTabla[]) || []
      ).map((registroTecnico) => ({
        id: `tecnico-${registroTecnico.TEC_LEG}-${registroTecnico.EMP_CUIT}`,
        legajo: String(registroTecnico.TEC_LEG),
        nombre: registroTecnico.TEC_nya,
        tipo: 'Técnico' as RolUsuario,
        correo: registroTecnico.TEC_correo,
        telefono: registroTecnico.TEC_telefono || 'Sin teléfono',
        cuitEmpresa: registroTecnico.EMP_CUIT,
      }));

      // Mapeo y transformación de registros de Usuarios Autorizados
      const autorizadosMapeados: Usuario[] = (
        (respuestaAutorizados.data as UsuarioAutorizadoTabla[]) || []
      ).map((registroAutorizado) => ({
        id: `autorizado-${registroAutorizado.USRAUT_LEG}-${registroAutorizado.EMP_CUIT}`,
        legajo: String(registroAutorizado.USRAUT_LEG),
        nombre: registroAutorizado.USRAUT_nya,
        tipo: 'Usuario autorizado' as RolUsuario,
        correo: registroAutorizado.USRAUT_correo,
        telefono: registroAutorizado.USRAUT_telefono || 'Sin teléfono',
        cuitEmpresa: registroAutorizado.EMP_CUIT,
      }));

      // Combinación y ordenamiento de todos los usuarios
      const todosLosUsuarios: Usuario[] = [
        ...administradoresMapeados,
        ...tecnicosMapeados,
        ...autorizadosMapeados,
      ];

      setListaUsuarios(todosLosUsuarios);
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Ocurrió un error inesperado al conectar con Supabase.';
      console.error('Error al cargar datos desde Supabase:', descripcionError);
      setMensajeError(descripcionError);
    } finally {
      setEstaCargando(false);
    }
  }, []);

  // Carga inicial de datos al montar el componente
  useEffect(() => {
    cargarUsuariosDesdeSupabase();
  }, [cargarUsuariosDesdeSupabase]);

  // Cálculo dinámico de métricas basado en los usuarios reales en memoria
  const metricas: MetricasUsuarios = useMemo(() => {
    const administradores = listaUsuarios.filter(
      (usuarioActual) => usuarioActual.tipo === 'Administrador'
    ).length;
    const tecnicos = listaUsuarios.filter(
      (usuarioActual) => usuarioActual.tipo === 'Técnico'
    ).length;
    const autorizados = listaUsuarios.filter(
      (usuarioActual) => usuarioActual.tipo === 'Usuario autorizado'
    ).length;

    return {
      totales: listaUsuarios.length,
      administradores,
      tecnicos,
      autorizados,
    };
  }, [listaUsuarios]);

  // Filtrado de usuarios según el texto de búsqueda y el rol seleccionado
  const usuariosFiltrados = useMemo(() => {
    return listaUsuarios.filter((usuarioActual) => {
      const coincideRol =
        filtroRol === 'Todos' || usuarioActual.tipo === filtroRol;

      const busquedaNormalizada = terminoBusqueda.toLowerCase().trim();
      const coincideBusqueda =
        busquedaNormalizada === '' ||
        usuarioActual.nombre.toLowerCase().includes(busquedaNormalizada) ||
        usuarioActual.correo.toLowerCase().includes(busquedaNormalizada) ||
        usuarioActual.legajo.toLowerCase().includes(busquedaNormalizada) ||
        usuarioActual.telefono.toLowerCase().includes(busquedaNormalizada);

      return coincideRol && coincideBusqueda;
    });
  }, [listaUsuarios, filtroRol, terminoBusqueda]);

  // Inserción de un nuevo usuario en la tabla correspondiente de Supabase
  const manejarCrearUsuario = async (nuevoUsuario: FormularioNuevoUsuario) => {
    setEstaGuardando(true);
    try {
      const legajoNumerico = Number(nuevoUsuario.legajo);
      const cuitDestino = cuitEmpresaActual;

      if (nuevoUsuario.tipo === 'Administrador') {
        const { error: errorInsercion } = await supabaseCliente
          .from('Admin')
          .insert([
            {
              ADM_LEG: legajoNumerico,
              EMP_CUIT: cuitDestino,
              ADM_nya: nuevoUsuario.nombre,
              ADM_correo: nuevoUsuario.correo,
              ADM_telefono: nuevoUsuario.telefono || null,
            },
          ]);

        if (errorInsercion) {
          throw new Error(`Error al insertar Administrador: ${errorInsercion.message}`);
        }
      } else if (nuevoUsuario.tipo === 'Técnico') {
        const { error: errorInsercion } = await supabaseCliente
          .from('Tecnico')
          .insert([
            {
              TEC_LEG: legajoNumerico,
              EMP_CUIT: cuitDestino,
              TEC_nya: nuevoUsuario.nombre,
              TEC_correo: nuevoUsuario.correo,
              TEC_telefono: nuevoUsuario.telefono || null,
              TEC_estaDisponible: true,
            },
          ]);

        if (errorInsercion) {
          throw new Error(`Error al insertar Técnico: ${errorInsercion.message}`);
        }
      } else {
        const { error: errorInsercion } = await supabaseCliente
          .from('Usuario_Autorizado')
          .insert([
            {
              USRAUT_LEG: legajoNumerico,
              EMP_CUIT: cuitDestino,
              USRAUT_nya: nuevoUsuario.nombre,
              USRAUT_correo: nuevoUsuario.correo,
              USRAUT_telefono: nuevoUsuario.telefono || null,
            },
          ]);

        if (errorInsercion) {
          throw new Error(`Error al insertar Usuario Autorizado: ${errorInsercion.message}`);
        }
      }

      // Recarga automática de la lista desde la base de datos
      await cargarUsuariosDesdeSupabase();
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Error al registrar el nuevo usuario en Supabase.';
      console.error(descripcionError);
      alert(descripcionError);
    } finally {
      setEstaGuardando(false);
    }
  };

  // Creación de especialidad (reservado para futura integración)
  const manejarCrearEspecialidad = (datosEspecialidad: FormularioNuevaEspecialidad) => {
    console.info('Nueva especialidad registrada:', datosEspecialidad);
  };

  // Eliminación directa de un único usuario (desde el menú desplegable de 3 puntitos)
  const manejarEliminarUsuario = async (identificadorUsuarioEliminar: string) => {
    const usuarioObjetivo = listaUsuarios.find(
      (usuarioActual) => usuarioActual.id === identificadorUsuarioEliminar
    );

    if (!usuarioObjetivo) {
      return;
    }

    try {
      const legajoNumerico = Number(usuarioObjetivo.legajo);
      let fueBorradoCorrectamente = false;

      if (usuarioObjetivo.tipo === 'Administrador') {
        let consultaDelete = supabaseCliente
          .from('Admin')
          .delete()
          .eq('ADM_LEG', legajoNumerico);

        if (usuarioObjetivo.cuitEmpresa) {
          consultaDelete = consultaDelete.eq('EMP_CUIT', usuarioObjetivo.cuitEmpresa);
        }

        const { data: filasBorradas, error: errorEliminacion } = await consultaDelete.select();

        if (errorEliminacion) {
          throw new Error(`Error al eliminar Administrador: ${errorEliminacion.message}`);
        }
        if (filasBorradas && filasBorradas.length > 0) {
          fueBorradoCorrectamente = true;
        }
      } else if (usuarioObjetivo.tipo === 'Técnico') {
        let consultaDelete = supabaseCliente
          .from('Tecnico')
          .delete()
          .eq('TEC_LEG', legajoNumerico);

        if (usuarioObjetivo.cuitEmpresa) {
          consultaDelete = consultaDelete.eq('EMP_CUIT', usuarioObjetivo.cuitEmpresa);
        }

        const { data: filasBorradas, error: errorEliminacion } = await consultaDelete.select();

        if (errorEliminacion) {
          throw new Error(`Error al eliminar Técnico: ${errorEliminacion.message}`);
        }
        if (filasBorradas && filasBorradas.length > 0) {
          fueBorradoCorrectamente = true;
        }
      } else {
        let consultaDelete = supabaseCliente
          .from('Usuario_Autorizado')
          .delete()
          .eq('USRAUT_LEG', legajoNumerico);

        if (usuarioObjetivo.cuitEmpresa) {
          consultaDelete = consultaDelete.eq('EMP_CUIT', usuarioObjetivo.cuitEmpresa);
        }

        const { data: filasBorradas, error: errorEliminacion } = await consultaDelete.select();

        if (errorEliminacion) {
          throw new Error(`Error al eliminar Usuario Autorizado: ${errorEliminacion.message}`);
        }
        if (filasBorradas && filasBorradas.length > 0) {
          fueBorradoCorrectamente = true;
        }
      }

      if (!fueBorradoCorrectamente) {
        throw new Error(
          'Supabase no permitió eliminar el usuario (0 filas afectadas). Verifique las políticas RLS (Row Level Security) de DELETE en el editor de SQL de Supabase.'
        );
      }

      // Actualización del estado local
      setListaUsuarios((usuariosPrevios) =>
        usuariosPrevios.filter(
          (usuarioActual) => usuarioActual.id !== identificadorUsuarioEliminar
        )
      );

      setIdsSeleccionados((idsPrevios) =>
        idsPrevios.filter((idItem) => idItem !== identificadorUsuarioEliminar)
      );

      if (usuarioSeleccionado?.id === identificadorUsuarioEliminar) {
        setUsuarioSeleccionado(null);
      }
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Error al eliminar el usuario de Supabase.';
      console.error(descripcionError);
      alert(descripcionError);
    }
  };

  // Editar un usuario existente en Supabase (soporta actualización o cambio de tabla si cambió de Rol)
  const manejarEditarUsuario = async (
    usuarioOriginal: Usuario,
    datosEditados: Partial<Usuario>
  ) => {
    setEstaGuardando(true);
    try {
      const legajoOriginalNum = Number(usuarioOriginal.legajo);
      const legajoNuevoNum = Number(datosEditados.legajo || usuarioOriginal.legajo);
      const cuitEmpresa = usuarioOriginal.cuitEmpresa || cuitEmpresaActual;
      const nuevoTipo = datosEditados.tipo || usuarioOriginal.tipo;

      const nombreNuevo = (datosEditados.nombre || usuarioOriginal.nombre).trim();
      const correoNuevo = (datosEditados.correo || usuarioOriginal.correo).trim();
      const telefonoNuevo = (
        datosEditados.telefono !== undefined ? datosEditados.telefono : usuarioOriginal.telefono
      ).trim();

      // Si el rol/tipo cambió (ej. de Administrador a Técnico):
      if (usuarioOriginal.tipo !== nuevoTipo) {
        // 1. Eliminar de la tabla del rol anterior
        if (usuarioOriginal.tipo === 'Administrador') {
          await supabaseCliente.from('Admin').delete().eq('ADM_LEG', legajoOriginalNum);
        } else if (usuarioOriginal.tipo === 'Técnico') {
          await supabaseCliente.from('Tecnico').delete().eq('TEC_LEG', legajoOriginalNum);
        } else {
          await supabaseCliente.from('Usuario_Autorizado').delete().eq('USRAUT_LEG', legajoOriginalNum);
        }

        // 2. Insertar en la tabla del nuevo rol
        if (nuevoTipo === 'Administrador') {
          const { error } = await supabaseCliente.from('Admin').insert([
            {
              ADM_LEG: legajoNuevoNum,
              EMP_CUIT: cuitEmpresa,
              ADM_nya: nombreNuevo,
              ADM_correo: correoNuevo,
              ADM_telefono: telefonoNuevo || null,
            },
          ]);
          if (error) throw new Error(`Error al mover a Administrador: ${error.message}`);
        } else if (nuevoTipo === 'Técnico') {
          const { error } = await supabaseCliente.from('Tecnico').insert([
            {
              TEC_LEG: legajoNuevoNum,
              EMP_CUIT: cuitEmpresa,
              TEC_nya: nombreNuevo,
              TEC_correo: correoNuevo,
              TEC_telefono: telefonoNuevo || null,
              TEC_estaDisponible: true,
            },
          ]);
          if (error) throw new Error(`Error al mover a Técnico: ${error.message}`);
        } else {
          const { error } = await supabaseCliente.from('Usuario_Autorizado').insert([
            {
              USRAUT_LEG: legajoNuevoNum,
              EMP_CUIT: cuitEmpresa,
              USRAUT_nya: nombreNuevo,
              USRAUT_correo: correoNuevo,
              USRAUT_telefono: telefonoNuevo || null,
            },
          ]);
          if (error) throw new Error(`Error al mover a Usuario Autorizado: ${error.message}`);
        }
      } else {
        // Mismo rol: hacer UPDATE
        if (nuevoTipo === 'Administrador') {
          const { error } = await supabaseCliente
            .from('Admin')
            .update({
              ADM_LEG: legajoNuevoNum,
              ADM_nya: nombreNuevo,
              ADM_correo: correoNuevo,
              ADM_telefono: telefonoNuevo || null,
            })
            .eq('ADM_LEG', legajoOriginalNum);
          if (error) throw new Error(`Error al actualizar Administrador: ${error.message}`);
        } else if (nuevoTipo === 'Técnico') {
          const { error } = await supabaseCliente
            .from('Tecnico')
            .update({
              TEC_LEG: legajoNuevoNum,
              TEC_nya: nombreNuevo,
              TEC_correo: correoNuevo,
              TEC_telefono: telefonoNuevo || null,
            })
            .eq('TEC_LEG', legajoOriginalNum);
          if (error) throw new Error(`Error al actualizar Técnico: ${error.message}`);
        } else {
          const { error } = await supabaseCliente
            .from('Usuario_Autorizado')
            .update({
              USRAUT_LEG: legajoNuevoNum,
              USRAUT_nya: nombreNuevo,
              USRAUT_correo: correoNuevo,
              USRAUT_telefono: telefonoNuevo || null,
            })
            .eq('USRAUT_LEG', legajoOriginalNum);
          if (error) throw new Error(`Error al actualizar Usuario Autorizado: ${error.message}`);
        }
      }

      await cargarUsuariosDesdeSupabase();
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Error al actualizar el usuario en Supabase.';
      console.error(descripcionError);
      alert(descripcionError);
    } finally {
      setEstaGuardando(false);
    }
  };

  // Manejo del modo borrado masivo
  const manejarActivarModoBorrado = () => {
    setModoBorrado(true);
    setIdsSeleccionados([]);
  };

  const manejarCancelarBorradoMasivo = () => {
    setModoBorrado(false);
    setIdsSeleccionados([]);
  };

  const manejarAlternarSeleccion = (identificadorUsuario: string) => {
    setIdsSeleccionados((idsPrevios) =>
      idsPrevios.includes(identificadorUsuario)
        ? idsPrevios.filter((idItem) => idItem !== identificadorUsuario)
        : [...idsPrevios, identificadorUsuario]
    );
  };

  const manejarAlternarSeleccionarTodos = () => {
    const todosVisiblesSeleccionados =
      usuariosFiltrados.length > 0 &&
      usuariosFiltrados.every((usuarioItem) =>
        idsSeleccionados.includes(usuarioItem.id)
      );

    if (todosVisiblesSeleccionados) {
      setIdsSeleccionados([]);
    } else {
      setIdsSeleccionados(usuariosFiltrados.map((usuarioItem) => usuarioItem.id));
    }
  };

  // Confirmar la eliminación masiva de todos los usuarios chequeados
  const manejarConfirmarBorradoMasivo = async () => {
    if (idsSeleccionados.length === 0) {
      return;
    }

    setEstaEliminando(true);
    try {
      const usuariosABorrar = listaUsuarios.filter((u) =>
        idsSeleccionados.includes(u.id)
      );

      let totalFilasBorradas = 0;

      for (const usuarioActual of usuariosABorrar) {
        const legajoNumerico = Number(usuarioActual.legajo);

        if (usuarioActual.tipo === 'Administrador') {
          let consultaDelete = supabaseCliente
            .from('Admin')
            .delete()
            .eq('ADM_LEG', legajoNumerico);

          if (usuarioActual.cuitEmpresa) {
            consultaDelete = consultaDelete.eq('EMP_CUIT', usuarioActual.cuitEmpresa);
          }

          const { data } = await consultaDelete.select();
          if (data && data.length > 0) totalFilasBorradas += data.length;
        } else if (usuarioActual.tipo === 'Técnico') {
          let consultaDelete = supabaseCliente
            .from('Tecnico')
            .delete()
            .eq('TEC_LEG', legajoNumerico);

          if (usuarioActual.cuitEmpresa) {
            consultaDelete = consultaDelete.eq('EMP_CUIT', usuarioActual.cuitEmpresa);
          }

          const { data } = await consultaDelete.select();
          if (data && data.length > 0) totalFilasBorradas += data.length;
        } else {
          let consultaDelete = supabaseCliente
            .from('Usuario_Autorizado')
            .delete()
            .eq('USRAUT_LEG', legajoNumerico);

          if (usuarioActual.cuitEmpresa) {
            consultaDelete = consultaDelete.eq('EMP_CUIT', usuarioActual.cuitEmpresa);
          }

          const { data } = await consultaDelete.select();
          if (data && data.length > 0) totalFilasBorradas += data.length;
        }
      }

      if (totalFilasBorradas === 0) {
        throw new Error(
          'Supabase no permitió la eliminación masiva (0 filas afectadas). Verifique las políticas RLS (Row Level Security) de DELETE en el editor de SQL de Supabase.'
        );
      }

      // Actualizar estado local removiendo todos los borrados
      setListaUsuarios((usuariosPrevios) =>
        usuariosPrevios.filter(
          (usuarioItem) => !idsSeleccionados.includes(usuarioItem.id)
        )
      );

      if (usuarioSeleccionado && idsSeleccionados.includes(usuarioSeleccionado.id)) {
        setUsuarioSeleccionado(null);
      }

      // Salir del modo de borrado masivo
      setModoBorrado(false);
      setIdsSeleccionados([]);
    } catch (errorCapturado: unknown) {
      const descripcionError =
        errorCapturado instanceof Error
          ? errorCapturado.message
          : 'Error durante la eliminación masiva en Supabase.';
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
      {/* Barra lateral de navegación */}
      <Sidebar
        seccionActiva={seccionActiva}
        alCambiarSeccion={manejarCambioSeccion}
        nombreUsuario="Maria Fernanda Sosa"
        rolUsuario="Administrador"
        inicialesUsuario="MS"
      />

      {/* Área de contenido central */}
      <main className={estilos.areaContenido}>
        <div className={estilos.envoltorioContenido}>
          {/* Cabecera con título y acciones principales */}
          <HeaderSeccion
            titulo="Usuarios"
            alHacerClicAgregar={() => setModalUsuarioAbierto(true)}
            alHacerClicBorrar={manejarActivarModoBorrado}
            modoBorrado={modoBorrado}
            alConfirmarBorradoMasivo={manejarConfirmarBorradoMasivo}
            alCancelarBorradoMasivo={manejarCancelarBorradoMasivo}
            deshabilitarConfirmar={idsSeleccionados.length === 0 || estaEliminando}
          />

          {/* Cuadrícula de tarjetas métricas dinámicas */}
          <TarjetasMetricas metricas={metricas} />

          {/* Barra de búsqueda y selector de rol */}
          <BarraFiltros
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={(nuevoTermino) => setTerminoBusqueda(nuevoTermino)}
            filtroRol={filtroRol}
            alCambiarFiltroRol={(nuevoRol) => setFiltroRol(nuevoRol)}
          />

          {/* Tabla conectada a Supabase con checkboxes para borrado masivo */}
          <TablaUsuarios
            usuarios={usuariosFiltrados}
            estaCargando={estaCargando}
            mensajeError={mensajeError}
            alReintentar={cargarUsuariosDesdeSupabase}
            usuarioSeleccionadoId={usuarioSeleccionado?.id}
            alSeleccionarUsuario={(usuarioClickeado) => {
              setUsuarioSeleccionado((usuarioPrevio) =>
                usuarioPrevio?.id === usuarioClickeado.id ? null : usuarioClickeado
              );
            }}
            alEliminarUsuario={manejarEliminarUsuario}
            alEditarUsuario={manejarEditarUsuario}
            modoBorrado={modoBorrado}
            idsSeleccionados={idsSeleccionados}
            alAlternarSeleccion={manejarAlternarSeleccion}
            alAlternarSeleccionarTodos={manejarAlternarSeleccionarTodos}
          />
        </div>
      </main>

      {/* Modal para crear nuevo usuario en la base de datos */}
      <ModalNuevoUsuario
        estaAbierto={modalUsuarioAbierto}
        estaGuardando={estaGuardando}
        alCerrar={() => setModalUsuarioAbierto(false)}
        alGuardarUsuario={manejarCrearUsuario}
      />

      {/* Modal para crear nueva especialidad */}
      <ModalNuevaEspecialidad
        estaAbierto={modalEspecialidadAbierto}
        alCerrar={() => setModalEspecialidadAbierto(false)}
        alGuardarEspecialidad={manejarCrearEspecialidad}
      />
    </div>
  );
};

export default VistaUsuarios;
