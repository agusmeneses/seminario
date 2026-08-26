import React, { useState, useMemo } from 'react';
import { Sidebar, TipoSeccionSidebar } from '../Sidebar/Sidebar';
import { HeaderSeccion } from '../HeaderSeccion/HeaderSeccion';
import { TarjetasMetricas } from '../TarjetasMetricas/TarjetasMetricas';
import { BarraFiltros } from '../BarraFiltros/BarraFiltros';
import { TablaUsuarios } from '../TablaUsuarios/TablaUsuarios';
import { ModalNuevoUsuario } from '../ModalNuevoUsuario/ModalNuevoUsuario';
import { ModalNuevaEspecialidad } from '../ModalNuevaEspecialidad/ModalNuevaEspecialidad';
import {
  Usuario,
  TipoFiltroRol,
  FormularioNuevoUsuario,
  FormularioNuevaEspecialidad,
  MetricasUsuarios,
} from '../../types/usuario';
import estilos from './VistaUsuarios.module.css';

// Datos iniciales de demostración según el diseño de Figma
const usuariosIniciales: Usuario[] = [
  {
    id: '1',
    legajo: '26779',
    nombre: 'Maria Fernanda Sosa',
    tipo: 'Administrador',
    correo: 'mariafernandasosa@empresa.com',
    telefono: '3794056344',
  },
  {
    id: '2',
    legajo: '26780',
    nombre: 'Carlos Eduardo Benítez',
    tipo: 'Administrador',
    correo: 'carlos.benitez@empresa.com',
    telefono: '3794112233',
  },
  {
    id: '3',
    legajo: '26781',
    nombre: 'Luciana Gómez',
    tipo: 'Técnico',
    correo: 'luciana.gomez@empresa.com',
    telefono: '3794334455',
  },
  {
    id: '4',
    legajo: '26782',
    nombre: 'Juan Pablo Morales',
    tipo: 'Técnico',
    correo: 'juan.morales@empresa.com',
    telefono: '3794556677',
  },
  {
    id: '5',
    legajo: '26783',
    nombre: 'Valeria Soledad Rivas',
    tipo: 'Técnico',
    correo: 'valeria.rivas@empresa.com',
    telefono: '3794778899',
  },
  {
    id: '6',
    legajo: '26784',
    nombre: 'Martín Alejandro Romero',
    tipo: 'Usuario autorizado',
    correo: 'martin.romero@empresa.com',
    telefono: '3794990011',
  },
  {
    id: '7',
    legajo: '26785',
    nombre: 'Camila Belén Álvarez',
    tipo: 'Usuario autorizado',
    correo: 'camila.alvarez@empresa.com',
    telefono: '3794223344',
  },
  {
    id: '8',
    legajo: '26786',
    nombre: 'Federico Daniel Paz',
    tipo: 'Usuario autorizado',
    correo: 'federico.paz@empresa.com',
    telefono: '3794667788',
  },
];

export const VistaUsuarios: React.FC = () => {
  // Estado principal de navegación
  const [seccionActiva, setSeccionActiva] = useState<TipoSeccionSidebar>('usuarios');

  // Estados de gestión de usuarios
  const [listaUsuarios, setListaUsuarios] = useState<Usuario[]>(usuariosIniciales);
  const [usuarioSeleccionado, setUsuarioSeleccionado] = useState<Usuario | null>(null);

  // Estados de filtros
  const [terminoBusqueda, setTerminoBusqueda] = useState<string>('');
  const [filtroRol, setFiltroRol] = useState<TipoFiltroRol>('Todos');

  // Estados de visibilidad de modales
  const [modalUsuarioAbierto, setModalUsuarioAbierto] = useState<boolean>(false);
  const [modalEspecialidadAbierto, setModalEspecialidadAbierto] = useState<boolean>(false);

  // Cálculo dinámico de métricas estadísticas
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

  // Filtrado de usuarios según búsqueda y rol seleccionado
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

  // Manejador para agregar un nuevo usuario
  const manejarCrearUsuario = (nuevoUsuario: FormularioNuevoUsuario) => {
    const usuarioCreado: Usuario = {
      id: Date.now().toString(),
      ...nuevoUsuario,
    };
    setListaUsuarios((usuariosAnteriores) => [usuarioCreado, ...usuariosAnteriores]);
  };

  // Manejador para agregar una nueva especialidad
  const manejarCrearEspecialidad = (datosEspecialidad: FormularioNuevaEspecialidad) => {
    console.info('Nueva especialidad registrada con éxito:', datosEspecialidad);
  };

  // Manejador para eliminar usuario por ID
  const manejarEliminarUsuario = (idUsuarioEliminar: string) => {
    setListaUsuarios((usuariosAnteriores) =>
      usuariosAnteriores.filter((usuarioActual) => usuarioActual.id !== idUsuarioEliminar)
    );
    if (usuarioSeleccionado?.id === idUsuarioEliminar) {
      setUsuarioSeleccionado(null);
    }
  };

  // Manejador para borrar el usuario actualmente seleccionado
  const manejarBorrarSeleccionado = () => {
    if (usuarioSeleccionado) {
      manejarEliminarUsuario(usuarioSeleccionado.id);
    }
  };

  return (
    <div className={estilos.contenedorPrincipal}>
      {/* Barra lateral de navegación */}
      <Sidebar
        seccionActiva={seccionActiva}
        alCambiarSeccion={(seccionSeleccionada) => setSeccionActiva(seccionSeleccionada)}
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
            alHacerClicBorrar={manejarBorrarSeleccionado}
            deshabilitarBorrar={!usuarioSeleccionado}
          />

          {/* Cuadrícula de tarjetas métricas */}
          <TarjetasMetricas metricas={metricas} />

          {/* Barra de búsqueda y selector de rol */}
          <BarraFiltros
            terminoBusqueda={terminoBusqueda}
            alCambiarBusqueda={(nuevoTermino) => setTerminoBusqueda(nuevoTermino)}
            filtroRol={filtroRol}
            alCambiarFiltroRol={(nuevoRol) => setFiltroRol(nuevoRol)}
          />

          {/* Tabla de visualización de usuarios */}
          <TablaUsuarios
            usuarios={usuariosFiltrados}
            usuarioSeleccionadoId={usuarioSeleccionado?.id}
            alSeleccionarUsuario={(usuarioClickeado) => {
              setUsuarioSeleccionado((usuarioPrevio) =>
                usuarioPrevio?.id === usuarioClickeado.id ? null : usuarioClickeado
              );
            }}
            alEliminarUsuario={manejarEliminarUsuario}
          />
        </div>
      </main>

      {/* Modal para crear nuevo usuario */}
      <ModalNuevoUsuario
        estaAbierto={modalUsuarioAbierto}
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
