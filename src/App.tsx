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
import { BarraSuperiorMovil, PieMovilUsuario } from './components/BarraMovilUsuario';
import { useEsMovil } from './hooks/useEsMovil';
import { TipoFiltroRol } from './types/usuario';
import { LimiteError } from './components/LimiteError';
import estilos from './App.module.css';
import estilosMovil from './components/BarraMovilUsuario.module.css';

const VistaAnalitica = React.lazy(() =>
  import('./views/Analitica/VistaAnalitica').then((mod) => ({ default: mod.VistaAnalitica }))
);

const ContenidoPrincipal: React.FC = () => {
  const { usuario, sesion, estaCargando } = useAutenticacion();
  const esMovil = useEsMovil();
  const [seccionActiva, setSeccionActiva] =
    useState<TipoSeccionBarraLateral>('analitica');
  const [esInvitacion, setEsInvitacion] = useState<boolean>(false);
  const [idORInicial, setIdORInicial] = useState<string | null>(null);

  const manejarNavegarAOR = (orId: string) => {
    setIdORInicial(orId);
    sessionStorage.setItem('prisma_or_abrir', orId);
    setSeccionActiva('ordenes_reparacion');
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
        setSeccionActiva(detalle.seccion);
      }
    };

    window.addEventListener('prisma:navegar', manejarNavegacion);
    return () => {
      window.removeEventListener('prisma:navegar', manejarNavegacion);
    };
  }, []);

  // Sincronizar la sección inicial según el rol al ingresar al sistema
  useEffect(() => {
    if (!usuario) return;
    if (usuario.rol === 'Administrador') {
      setSeccionActiva('analitica');
    } else if (usuario.rol === 'Técnico') {
      setSeccionActiva('tareas_tecnico');
    } else if (usuario.rol === 'Usuario autorizado') {
      setSeccionActiva('tickets');
    }
  }, [usuario?.idAuth, usuario?.rol]);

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
          <BarraSuperiorMovil />
          <div className={estilosMovil.contenidoMovil}>
            <VistaMisTickets />
          </div>
          <PieMovilUsuario />
        </div>
      );
    }
    return (
      <div className={estilos.layoutPrincipal}>
        <BarraLateral
          seccionActiva="tickets"
          alCambiarSeccion={setSeccionActiva}
        />
        <div className={estilos.areaContenidoPrincipal}>
          <VistaMisTickets />
        </div>
      </div>
    );
  }

  // Vista para Técnico (acceso prioritario a Tareas, y acceso a Equipos y a Órdenes de reparación)
  const seccionActual =
    usuario.rol === 'Técnico'
      ? (seccionActiva === 'equipos_gestion' || seccionActiva === 'ordenes_reparacion'
          ? seccionActiva
          : 'tareas_tecnico')
      : (seccionActiva === 'tareas_tecnico' ? 'ordenes_reparacion' : seccionActiva);

  const renderizarVista = () => {
    if (usuario.rol === 'Técnico') {
      if (seccionActual === 'ordenes_reparacion') {
        return (
          <VistaMantenimientos
            seccionActiva="ordenes_reparacion"
            alCambiarSeccion={setSeccionActiva}
            idORInicial={idORInicial}
            alLimpiarORInicial={() => setIdORInicial(null)}
          />
        );
      }
      if (seccionActual === 'equipos_gestion') {
        return (
          <VistaInventario
            seccionActiva="equipos_gestion"
            alCambiarSeccion={setSeccionActiva}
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
        return (
          <React.Suspense
            fallback={
              <div className={estilos.contenedorCargando}>
                <CuboAnimado size={48} modo="cargando" />
                <span className={estilos.textoCargando}>Cargando panel de análisis...</span>
              </div>
            }
          >
            <VistaAnalitica alCambiarSeccion={setSeccionActiva} alNavegarAOR={manejarNavegarAOR} />
          </React.Suspense>
        );
      case 'equipos':
      case 'equipos_gestion':
      case 'proveedores':
      case 'edificios':
        return (
          <VistaInventario
            seccionActiva={seccionActual}
            alCambiarSeccion={setSeccionActiva}
            alNavegarAOR={manejarNavegarAOR}
          />
        );
      case 'ordenes_reparacion':
      case 'tickets':
      case 'planes_preventivos':
        return (
          <VistaMantenimientos
            seccionActiva={seccionActual}
            alCambiarSeccion={setSeccionActiva}
            idORInicial={idORInicial}
            alLimpiarORInicial={() => setIdORInicial(null)}
          />
        );
      case 'empresas_externas':
        return <VistaEmpresasExternas />;
      case 'fallas_genericas':
      case 'tareas_genericas':
        return <VistaCatalogos seccionActiva={seccionActual} alCambiarSeccion={setSeccionActiva} />;
      case 'especialidades':
        return (
          <VistaUsuarios
            alCambiarSeccion={setSeccionActiva}
            filtroRolInicial="Especialidades"
          />
        );
      default:
        return (
          <VistaUsuarios
            alCambiarSeccion={setSeccionActiva}
            filtroRolInicial={filtroRolInicial[seccionActual]}
          />
        );
    }
  };

  return (
    <div className={estilos.layoutPrincipal}>
      <BarraLateral
        seccionActiva={seccionActual}
        alCambiarSeccion={setSeccionActiva}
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

