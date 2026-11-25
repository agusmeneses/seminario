import React, { useState, useEffect } from 'react';
import { ProveedorNotificacion } from './context/ContextoNotificacion';
import { ProveedorNotificacionesOperativas } from './context/ContextoNotificacionesOperativas';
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
import { VistaInventario } from './views/Inventario/VistaInventario';
import { VistaMantenimientos } from './views/Mantenimientos/VistaMantenimientos';
import { VistaEmpresasExternas } from './views/EmpresasExternas/VistaEmpresasExternas';
import { VistaCatalogos } from './views/Catalogos/VistaCatalogos';
import { VistaMisTickets } from './views/Mantenimientos/Tickets/VistaMisTickets';
import { VistaTareasTecnico } from './views/TareasTecnico/VistaTareasTecnico';
import { VistaPerfil } from './views/Perfil/VistaPerfil';
import {
  BarraSuperiorMovil,
  PieMovilUsuario,
  PieMovilTecnico,
} from './components/BarraMovilUsuario';
import { useEsMovil } from './hooks/useEsMovil';
import { TipoFiltroRol } from './types/usuario';
import { LimiteError } from './components/LimiteError';
import estilos from './App.module.css';
import estilosMovil from './components/BarraMovilUsuario.module.css';

const VistaAnalitica = React.lazy(() =>
  import('./views/Analitica/VistaAnalitica').then((mod) => ({ default: mod.VistaAnalitica }))
);

const VistaDesempenoTecnico = React.lazy(() =>
  import('./views/Analitica/VistaDesempenoTecnico').then((mod) => ({
    default: mod.VistaDesempenoTecnico,
  }))
);

const SECCIONES_VALIDAS: Set<TipoSeccionBarraLateral> = new Set([
  'analitica',
  'analitica_mantenimientos',
  'analitica_tecnicos',
  'desempeno_tecnico',
  'usuarios',
  'usuarios_administradores',
  'usuarios_tecnicos',
  'usuarios_autorizados',
  'especialidades',
  'equipos',
  'equipos_gestion',
  'ordenes_reparacion',
  'tickets',
  'planes_preventivos',
  'proveedores',
  'edificios',
  'empresas_externas',
  'fallas_genericas',
  'tareas_genericas',
  'tareas_tecnico',
  'perfil',
]);

const esSeccionPermitidaParaRol = (
  seccion: TipoSeccionBarraLateral,
  rol?: string
): boolean => {
  if (seccion === 'perfil') return true;
  if (!rol || rol === 'Administrador') return true;
  if (rol === 'Técnico') {
    return (
      seccion === 'tareas_tecnico' ||
      seccion === 'desempeno_tecnico' ||
      seccion === 'ordenes_reparacion' ||
      seccion === 'equipos_gestion' ||
      seccion === 'equipos'
    );
  }
  if (rol === 'Usuario autorizado') {
    return seccion === 'tickets';
  }
  return false;
};

const obtenerSeccionValida = (rol?: string): TipoSeccionBarraLateral | null => {
  const hash = window.location.hash.replace(/^#\/?/, '').trim();
  if (
    hash &&
    !hash.includes('=') &&
    !hash.includes('&') &&
    SECCIONES_VALIDAS.has(hash as TipoSeccionBarraLateral)
  ) {
    const seccionHash = hash as TipoSeccionBarraLateral;
    if (esSeccionPermitidaParaRol(seccionHash, rol)) {
      return seccionHash;
    }
  }

  const guardada = sessionStorage.getItem('prisma_seccion_activa');
  if (
    guardada &&
    SECCIONES_VALIDAS.has(guardada as TipoSeccionBarraLateral)
  ) {
    const seccionGuardada = guardada as TipoSeccionBarraLateral;
    if (esSeccionPermitidaParaRol(seccionGuardada, rol)) {
      return seccionGuardada;
    }
  }

  return null;
};

const ContenidoPrincipal: React.FC = () => {
  const { usuario, sesion, estaCargando } = useAutenticacion();
  const esMovil = useEsMovil();
  const [seccionActiva, setSeccionActiva] = useState<TipoSeccionBarraLateral>(
    () => obtenerSeccionValida() || 'analitica'
  );
  const [esInvitacion, setEsInvitacion] = useState<boolean>(false);
  const [idORInicial, setIdORInicial] = useState<string | null>(null);
  const [drawerMovilAbierto, setDrawerMovilAbierto] = useState<boolean>(false);

  const cambiarSeccion = React.useCallback((nuevaSeccion: TipoSeccionBarraLateral) => {
    setSeccionActiva(nuevaSeccion);
    setDrawerMovilAbierto(false);
    sessionStorage.setItem('prisma_seccion_activa', nuevaSeccion);
    if (window.location.hash !== `#${nuevaSeccion}`) {
      window.history.replaceState(null, '', `#${nuevaSeccion}`);
    }
  }, []);


  const manejarNavegarAOR = (orId: string) => {
    setIdORInicial(orId);
    sessionStorage.setItem('prisma_or_abrir', orId);
    cambiarSeccion('ordenes_reparacion');
    window.dispatchEvent(
      new CustomEvent('prisma:abrir-or', {
        detail: { idOR: orId },
      })
    );
  };

  const manejarNavegarATicket = (ticketId: number) => {
    sessionStorage.setItem('prisma_ticket_abrir', String(ticketId));
    cambiarSeccion('tickets');
    window.dispatchEvent(
      new CustomEvent('prisma:abrir-ticket', {
        detail: { ticketId },
      })
    );
  };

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

  // Escuchar eventos de navegación interna (notificaciones operativas y accesos directos)
  useEffect(() => {
    const manejarNavegacion = (e: Event) => {
      const eventoPersonalizado = e as CustomEvent<{
        seccion: TipoSeccionBarraLateral;
        idOR?: string;
        ticketId?: number;
        lintarNro?: string;
      }>;
      const detalle = eventoPersonalizado.detail;
      if (!detalle) return;

      if (detalle.idOR) {
        setIdORInicial(detalle.idOR);
        sessionStorage.setItem('prisma_or_abrir', detalle.idOR);
        window.dispatchEvent(
          new CustomEvent('prisma:abrir-or', {
            detail: { idOR: detalle.idOR },
          })
        );
      }
      if (detalle.ticketId) {
        sessionStorage.setItem('prisma_ticket_abrir', String(detalle.ticketId));
        window.dispatchEvent(
          new CustomEvent('prisma:abrir-ticket', {
            detail: { ticketId: detalle.ticketId },
          })
        );
      }
      if (detalle.lintarNro) {
        sessionStorage.setItem('prisma_tarea_abrir', detalle.lintarNro);
        window.dispatchEvent(
          new CustomEvent('prisma:abrir-tarea', {
            detail: { orId: detalle.idOR, lintarNro: detalle.lintarNro },
          })
        );
      }
      if (detalle.seccion) {
        cambiarSeccion(detalle.seccion);
      }
    };

    window.addEventListener('prisma:navegar', manejarNavegacion);
    return () => {
      window.removeEventListener('prisma:navegar', manejarNavegacion);
    };
  }, []);

  // Sincronizar la sección al ingresar o recargar respetando la URL o sesión previa
  useEffect(() => {
    if (!usuario) return;
    const seccionPrevia = obtenerSeccionValida(usuario.rol);
    if (seccionPrevia) {
      cambiarSeccion(seccionPrevia);
    } else {
      const seccionPorDefecto: TipoSeccionBarraLateral =
        usuario.rol === 'Técnico'
          ? 'tareas_tecnico'
          : usuario.rol === 'Usuario autorizado'
          ? 'tickets'
          : 'analitica';
      cambiarSeccion(seccionPorDefecto);
    }
  }, [usuario?.idAuth, usuario?.rol, cambiarSeccion]);

  // Escuchar cambios de hash (navegación del navegador atrás/adelante)
  useEffect(() => {
    const manejarHashChange = () => {
      if (!usuario) return;
      const seccionUrl = obtenerSeccionValida(usuario.rol);
      if (seccionUrl && seccionUrl !== seccionActiva) {
        cambiarSeccion(seccionUrl);
      }
    };
    window.addEventListener('hashchange', manejarHashChange);
    return () => window.removeEventListener('hashchange', manejarHashChange);
  }, [usuario, seccionActiva, cambiarSeccion]);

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
    // HU-43: en celular se usa barra superior + pie (sin panel lateral)
    if (esMovil) {
      return (
        <div className={estilosMovil.contenedorMovil}>
          <BarraSuperiorMovil mostrarBotonPerfil={true} />
          <div className={estilosMovil.contenidoMovil}>
            {seccionActiva === 'perfil' ? (
              <VistaPerfil alCambiarSeccion={cambiarSeccion} />
            ) : (
              <VistaMisTickets />
            )}
          </div>
          <PieMovilUsuario
            seccionActiva={seccionActiva}
            alCambiarSeccion={cambiarSeccion}
          />
        </div>
      );
    }
    return (
      <div className={estilos.layoutPrincipal}>
        <BarraLateral
          seccionActiva={seccionActiva === 'perfil' ? 'perfil' : 'tickets'}
          alCambiarSeccion={cambiarSeccion}
        />
        <div className={estilos.areaContenidoPrincipal}>
          {seccionActiva === 'perfil' ? (
            <VistaPerfil alCambiarSeccion={cambiarSeccion} />
          ) : (
            <VistaMisTickets />
          )}
        </div>
      </div>
    );
  }

  // Vista para Técnico (acceso prioritario a Tareas, Mi desempeño, Equipos y Órdenes de reparación)
  const seccionActual =
    seccionActiva === 'perfil'
      ? 'perfil'
      :
    usuario.rol === 'Técnico'
      ? (seccionActiva === 'equipos_gestion' ||
         seccionActiva === 'ordenes_reparacion' ||
         seccionActiva === 'desempeno_tecnico'
          ? seccionActiva
          : 'tareas_tecnico')
      : (seccionActiva === 'tareas_tecnico' || seccionActiva === 'desempeno_tecnico'
          ? 'ordenes_reparacion'
          : seccionActiva);

  const renderizarVista = () => {
    if (seccionActual === 'perfil') {
      return <VistaPerfil alCambiarSeccion={cambiarSeccion} />;
    }
    if (usuario.rol === 'Técnico') {
      if (seccionActual === 'desempeno_tecnico') {
        return (
          <React.Suspense
            fallback={
              <div className={estilos.contenedorCargando}>
                <CuboAnimado size={48} modo="cargando" />
                <span className={estilos.textoCargando}>Cargando mi desempeño...</span>
              </div>
            }
          >
            <VistaDesempenoTecnico />
          </React.Suspense>
        );
      }
      if (seccionActual === 'ordenes_reparacion') {
        return (
          <VistaMantenimientos
            seccionActiva="ordenes_reparacion"
            alCambiarSeccion={cambiarSeccion}
            idORInicial={idORInicial}
            alLimpiarORInicial={() => setIdORInicial(null)}
          />
        );
      }
      if (seccionActual === 'equipos_gestion') {
        return (
          <VistaInventario
            seccionActiva="equipos_gestion"
            alCambiarSeccion={cambiarSeccion}
            alNavegarAOR={manejarNavegarAOR}
          />
        );
      }
      return <VistaTareasTecnico />;
    }

    const filtroRolInicial: Record<string, TipoFiltroRol> = {
      usuarios_administradores: 'Administrador',
      usuarios_tecnicos: 'Técnico',
      usuarios_autorizados: 'Usuario autorizado',
    };

    switch (seccionActual) {
      case 'analitica':
      case 'analitica_mantenimientos':
      case 'analitica_tecnicos':
        return (
          <React.Suspense
            fallback={
              <div className={estilos.contenedorCargando}>
                <CuboAnimado size={48} modo="cargando" />
                <span className={estilos.textoCargando}>Cargando panel de análisis...</span>
              </div>
            }
          >
            <VistaAnalitica
              seccionActiva={seccionActual}
              alCambiarSeccion={cambiarSeccion}
              alNavegarAOR={manejarNavegarAOR}
            />
          </React.Suspense>
        );
      case 'equipos':
      case 'equipos_gestion':
      case 'proveedores':
      case 'edificios':
        return (
          <VistaInventario
            seccionActiva={seccionActual}
            alCambiarSeccion={cambiarSeccion}
            alNavegarAOR={manejarNavegarAOR}
          />
        );
      case 'ordenes_reparacion':
      case 'tickets':
      case 'planes_preventivos':
        return (
          <VistaMantenimientos
            seccionActiva={seccionActual}
            alCambiarSeccion={cambiarSeccion}
            idORInicial={idORInicial}
            alLimpiarORInicial={() => setIdORInicial(null)}
          />
        );
      case 'empresas_externas':
        return <VistaEmpresasExternas alNavegarAOR={manejarNavegarAOR} />;
      case 'fallas_genericas':
      case 'tareas_genericas':
        return <VistaCatalogos seccionActiva={seccionActual} alCambiarSeccion={cambiarSeccion} />;
      case 'especialidades':
        return (
          <VistaUsuarios
            alCambiarSeccion={cambiarSeccion}
            filtroRolInicial="Especialidades"
            alNavegarAOR={manejarNavegarAOR}
            alNavegarATicket={manejarNavegarATicket}
          />
        );
      default:
        return (
          <VistaUsuarios
            alCambiarSeccion={cambiarSeccion}
            filtroRolInicial={filtroRolInicial[seccionActual]}
            alNavegarAOR={manejarNavegarAOR}
            alNavegarATicket={manejarNavegarATicket}
          />
        );
    }
  };

  if (esMovil && usuario.rol === 'Técnico') {
    return (
      <div className={estilosMovil.contenedorMovil}>
        <BarraSuperiorMovil mostrarBotonPerfil={true} />
        <div className={estilosMovil.contenidoMovil}>
          <LimiteError key={seccionActual}>
            {renderizarVista()}
          </LimiteError>
        </div>
        <PieMovilTecnico
          seccionActiva={seccionActual}
          alCambiarSeccion={cambiarSeccion}
        />
      </div>
    );
  }

  return (
    <div className={estilos.layoutPrincipal}>
      {esMovil && (
        <BarraSuperiorMovil
          alAbrirMenu={() => setDrawerMovilAbierto(true)}
          mostrarBotonPerfil={true}
        />
      )}
      <BarraLateral
        seccionActiva={seccionActual}
        alCambiarSeccion={cambiarSeccion}
        abiertoEnMovil={drawerMovilAbierto}
        alCerrarMovil={() => setDrawerMovilAbierto(false)}
      />
      <div className={estilos.areaContenidoPrincipal}>
        <LimiteError key={seccionActual}>
          {renderizarVista()}
        </LimiteError>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <ProveedorAutenticacion>
      <ProveedorNotificacion>
        <ProveedorNotificacionesOperativas>
          <ContenidoPrincipal />
        </ProveedorNotificacionesOperativas>
      </ProveedorNotificacion>
    </ProveedorAutenticacion>
  );
};

export default App;

