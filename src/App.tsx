import React, { useState } from 'react';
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
import { VistaUsuarios } from './views/Usuarios/VistaUsuarios';
import { VistaEspecialidades } from './views/Especialidades/VistaEspecialidades';
import { VistaTipoEquipo } from './views/TipoEquipo/VistaTipoEquipo';
import { VistaEquipos } from './views/Equipos/VistaEquipos';
import { VistaProveedores } from './views/Proveedores/VistaProveedores';
import { VistaEdificios } from './views/Edificios/VistaEdificios';
import { VistaUbicaciones } from './views/Ubicaciones/VistaUbicaciones';
import { VistaEmpresasExternas } from './views/EmpresasExternas/VistaEmpresasExternas';
import { VistaFallasGenericas } from './views/FallasGenericas/VistaFallasGenericas';
import { VistaUsuarioAutorizado } from './views/UsuarioAutorizado/VistaUsuarioAutorizado';
import estilos from './App.module.css';

const ContenidoPrincipal: React.FC = () => {
  const { usuario, sesion, estaCargando } = useAutenticacion();
  const [seccionActiva, setSeccionActiva] =
    useState<TipoSeccionBarraLateral>('usuarios');

  if (estaCargando) {
    return (
      <div className={estilos.contenedorCargando}>
        <CuboAnimado size={50} modo="cargando" />
        <span className={estilos.textoCargando}>Cargando PRISMA...</span>
      </div>
    );
  }

  if (!sesion || !usuario) {
    return <VistaLogin />;
  }

  // Vista para Usuario Autorizado
  if (usuario.rol === 'Usuario autorizado') {
    return <VistaUsuarioAutorizado />;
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
