import React, { useState, useEffect } from 'react';
import { ProveedorNotificacion } from './context/ContextoNotificacion';
import {
  ProveedorAutenticacion,
  useAutenticacion,
} from './context/ContextoAutenticacion';
import {
  BarraLateral,
  TipoSeccionBarraLateral,
} from './components/BarraLateral';
import { CuboAnimado } from './components/CuboAnimado';
import { VistaLogin } from './views/Login/VistaLogin';
import { VistaEstablecerContrasena } from './views/EstablecerContrasena/VistaEstablecerContrasena';
import { VistaUsuarios } from './views/Usuarios/VistaUsuarios';
import { VistaEspecialidades } from './views/Especialidades/VistaEspecialidades';
import { VistaTipoEquipo } from './views/TipoEquipo/VistaTipoEquipo';
import { VistaEquipos } from './views/Equipos/VistaEquipos';
import { VistaProveedores } from './views/Proveedores/VistaProveedores';
import { VistaEdificios } from './views/Edificios/VistaEdificios';
import { VistaUbicaciones } from './views/Ubicaciones/VistaUbicaciones';
import { VistaOR } from './views/OR/VistaOR';
import { VistaEmpresasExternas } from './views/EmpresasExternas/VistaEmpresasExternas';
import { VistaFallasGenericas } from './views/FallasGenericas/VistaFallasGenericas';
import { VistaTareasGenericas } from './views/TareasGenericas/VistaTareasGenericas';
import { VistaTickets } from './views/Tickets/VistaTickets';
import estilos from './App.module.css';

const ContenidoPrincipal: React.FC = () => {
  const { usuario, sesion, estaCargando } = useAutenticacion();
  const [seccionActiva, setSeccionActiva] =
    useState<TipoSeccionBarraLateral>('usuarios');
  const [esInvitacion, setEsInvitacion] = useState<boolean>(false);

  // Detectar si el usuario llegó desde un enlace de invitación de Supabase
  useEffect(() => {
    // Verificar el hash inicial al montar el componente
    const hash = window.location.hash;
    if (hash && (hash.includes('type=invite') || hash.includes('type=recovery'))) {
      setEsInvitacion(true);
    }

    // Escuchar el evento personalizado que dispara VistaEstablecerContrasena
    // al completar el flujo (NO usamos hashchange para evitar race condition
    // con el SDK de Supabase que borra el hash automáticamente)
    const manejarContrasenaEstablecida = () => setEsInvitacion(false);
    window.addEventListener('prisma:passwordset', manejarContrasenaEstablecida);
    return () => window.removeEventListener('prisma:passwordset', manejarContrasenaEstablecida);
  }, []);

  if (estaCargando) {
    return (
      <div className={estilos.contenedorCargando}>
        <CuboAnimado size={50} modo="cargando" />
        <span className={estilos.textoCargando}>Cargando...</span>
      </div>
    );
  }

  // Si es una invitación, mostrar la vista para establecer contraseña
  if (esInvitacion) {
    return <VistaEstablecerContrasena />;
  }

  if (!sesion || !usuario) {
    return <VistaLogin />;
  }

  // Vista para Usuario Autorizado (HU-42: registra y sigue sus tickets)
  if (usuario.rol === 'Usuario autorizado') {
    return <VistaTickets modo="usuario" />;
  }

  // Vista para Técnico (acceso restringido a Equipos)
  const seccionActual =
    usuario.rol === 'Técnico' ? 'equipos_gestion' : seccionActiva;

  const renderizarVista = () => {
    if (usuario.rol === 'Técnico') {
      return <VistaEquipos />;
    }

    switch (seccionActual) {
      case 'especialidades':
        return <VistaEspecialidades />;
      case 'equipos':
        return <VistaTipoEquipo />;
      case 'equipos_gestion':
        return <VistaEquipos />;
      case 'ordenes_reparacion':
        return <VistaOR />;
      case 'tickets':
        return <VistaTickets modo="admin" />;
      case 'proveedores':
        return <VistaProveedores />;
      case 'edificios':
        return <VistaEdificios />;
      case 'ubicaciones':
        return <VistaUbicaciones />;
      case 'empresas_externas':
        return <VistaEmpresasExternas />;
      case 'fallas_genericas':
        return <VistaFallasGenericas />;
      case 'tareas_genericas':
        return <VistaTareasGenericas />;
      default:
        return <VistaUsuarios />;
    }
  };

  return (
    <div className={estilos.layoutPrincipal}>
      <BarraLateral
        seccionActiva={seccionActual}
        alCambiarSeccion={setSeccionActiva}
      />
      <div className={estilos.areaContenidoPrincipal}>{renderizarVista()}</div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ProveedorAutenticacion>
      <ProveedorNotificacion>
        <ContenidoPrincipal />
      </ProveedorNotificacion>
    </ProveedorAutenticacion>
  );
};

export default App;
